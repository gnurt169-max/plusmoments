import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  BOOKED_LEAD_STATUSES,
  CONFIRMED_ORDER_STATUSES,
  PENDING_HOLD_TTL_MINUTES,
  PENDING_HOLD_TTL_MS,
  buildWeddingCalendarMonth,
  formatDateKey,
  formatDisplayDate,
  getTodayVietnamParts,
  pad2,
  parseFlexibleDateKey,
  type CalendarBookingRef,
  type DemandLevel,
  type WeddingCalendarDay,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

const LEAD_QUERY_TAKE_LIMIT = 600;
const ORDER_QUERY_TAKE_LIMIT = 400;
export const CALENDAR_MIN_YEAR = 2024;
export const CALENDAR_MAX_YEAR = 2035;
export const MAX_BULK_OVERRIDE_DAYS = 90;

const VALID_DEMAND_LEVELS = new Set<DemandLevel>(['LOW', 'MEDIUM', 'HIGH', 'FULL']);

export function normalizeContactPhone(raw?: string | null): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('0084') && digits.length >= 12) {
    digits = digits.slice(4);
    return digits.startsWith('0') ? digits : `0${digits}`;
  }
  if (digits.startsWith('84') && digits.length >= 10) {
    digits = digits.slice(2);
    return digits.startsWith('0') ? digits : `0${digits}`;
  }
  return digits;
}

export function normalizeContactEmail(raw?: string | null): string | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return normalized.includes('@') ? normalized : null;
}

export interface CalendarLeadRecord {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  customerEmail?: string | null;
  weddingDate: string | null;
  packageInterested?: string | null;
  expectedPackage?: string | null;
  status: string;
  notes?: string | null;
}

export interface CalendarOrderRecord {
  id: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  weddingDate: string | null;
  packageName: string;
  amount: number;
  status: string;
  notes?: string | null;
  createdAt?: Date | string | null;
}

/**
 * Strictly resolve an Order's wedding/shoot dateKey:
 * 1. Parse `order.weddingDate`
 * 2. Fallback only to an explicit valid date inside `order.notes`
 * Never fall back to `paidAt` or `createdAt`.
 */
export function resolveOrderWeddingDateKey(
  order: Pick<CalendarOrderRecord, 'id' | 'orderCode' | 'status' | 'weddingDate' | 'notes'>
): string | null {
  const fromWeddingDate = parseFlexibleDateKey(order.weddingDate);
  if (fromWeddingDate) return fromWeddingDate;

  const fromNotes = parseFlexibleDateKey(order.notes);
  if (fromNotes) return fromNotes;

  console.warn(
    `[wedding-calendar] Order ${order.orderCode || order.id} (id=${order.id}, status=${order.status}) has no valid weddingDate or date in notes — skipped from calendar.`
  );
  return null;
}

interface InternalBookingEntry {
  ref: CalendarBookingRef;
  normalizedPhone: string | null;
  normalizedEmails: string[];
}

/**
 * Group Leads and Orders by dateKey for a target month, deduplicate `LeadBooking(BOOKED)`
 * matching a confirmed `Order` on the same date, and enforce anti-hoarding for 15-minute
 * `PENDING` soft-holds (at most 1 active hold per customer per date; 0 if already confirmed).
 */
export function buildBookingsByDateForMonth(params: {
  year: number;
  month: number;
  leads: CalendarLeadRecord[];
  orders: CalendarOrderRecord[];
  now?: Date;
}): Record<string, CalendarBookingRef[]> {
  const { year, month, leads, orders, now } = params;
  const nowMs = (now ?? new Date()).getTime();
  const monthPrefix = `${year}-${pad2(month)}-`;

  const entriesByDate: Record<string, InternalBookingEntry[]> = {};

  const pushEntry = (dateKey: string, entry: InternalBookingEntry) => {
    if (!dateKey.startsWith(monthPrefix)) return;
    if (!entriesByDate[dateKey]) {
      entriesByDate[dateKey] = [];
    }
    entriesByDate[dateKey].push(entry);
  };

  for (const order of orders) {
    const dateKey = resolveOrderWeddingDateKey(order);
    if (!dateKey) continue;

    const email = normalizeContactEmail(order.customerEmail);
    const createdAtIso =
      order.createdAt instanceof Date
        ? order.createdAt.toISOString()
        : typeof order.createdAt === 'string' && order.createdAt.trim()
          ? order.createdAt
          : null;

    pushEntry(dateKey, {
      ref: {
        id: order.id,
        type: 'ORDER',
        orderCode: order.orderCode,
        customerName: order.customerName,
        phone: order.customerPhone,
        packageName: order.packageName,
        amount: order.amount,
        status: order.status,
        notes: order.notes ?? null,
        createdAt: createdAtIso,
      },
      normalizedPhone: normalizeContactPhone(order.customerPhone),
      normalizedEmails: email ? [email] : [],
    });
  }

  for (const lead of leads) {
    const dateKey = parseFlexibleDateKey(lead.weddingDate);
    if (!dateKey) continue;

    const emails = [
      normalizeContactEmail(lead.email),
      normalizeContactEmail(lead.customerEmail),
    ].filter((v): v is string => Boolean(v));

    pushEntry(dateKey, {
      ref: {
        id: lead.id,
        type: 'LEAD',
        customerName: lead.fullName,
        phone: lead.phone,
        packageName: lead.packageInterested || lead.expectedPackage || null,
        status: lead.status,
        notes: lead.notes ?? null,
      },
      normalizedPhone: normalizeContactPhone(lead.phone),
      normalizedEmails: emails,
    });
  }

  const bookingsByDate: Record<string, CalendarBookingRef[]> = {};

  for (const [dateKey, entries] of Object.entries(entriesByDate)) {
    const confirmedOrderPhones = new Set<string>();
    const confirmedOrderEmails = new Set<string>();

    for (const entry of entries) {
      if (
        entry.ref.type === 'ORDER' &&
        CONFIRMED_ORDER_STATUSES.has(entry.ref.status.trim().toUpperCase())
      ) {
        if (entry.normalizedPhone) confirmedOrderPhones.add(entry.normalizedPhone);
        for (const email of entry.normalizedEmails) {
          confirmedOrderEmails.add(email);
        }
      }
    }

    // 1. Deduplicate Lead(BOOKED) already represented by a confirmed Order on the same date
    const dedupedEntries: InternalBookingEntry[] = [];
    for (const entry of entries) {
      const isBookedLead =
        entry.ref.type === 'LEAD' &&
        BOOKED_LEAD_STATUSES.has(entry.ref.status.trim().toUpperCase());

      if (isBookedLead) {
        const matchedByPhone = Boolean(
          entry.normalizedPhone && confirmedOrderPhones.has(entry.normalizedPhone)
        );
        const matchedByEmail = entry.normalizedEmails.some((email) =>
          confirmedOrderEmails.has(email)
        );
        if (matchedByPhone || matchedByEmail) {
          continue;
        }
      }

      dedupedEntries.push(entry);
    }

    // 2. Collect all customer identifiers that already hold a confirmed slot (Order or remaining Lead BOOKED)
    const confirmedCustomerPhones = new Set<string>(confirmedOrderPhones);
    const confirmedCustomerEmails = new Set<string>(confirmedOrderEmails);
    for (const entry of dedupedEntries) {
      const isBookedLead =
        entry.ref.type === 'LEAD' &&
        BOOKED_LEAD_STATUSES.has(entry.ref.status.trim().toUpperCase());
      if (isBookedLead) {
        if (entry.normalizedPhone) confirmedCustomerPhones.add(entry.normalizedPhone);
        for (const email of entry.normalizedEmails) {
          confirmedCustomerEmails.add(email);
        }
      }
    }

    // 3. Anti-hoarding for active 15-min PENDING orders: oldest first, max 1 hold per customer (0 if already confirmed)
    const activePendingEntries: Array<{ entry: InternalBookingEntry; createdMs: number }> = [];
    for (const entry of dedupedEntries) {
      if (
        entry.ref.type !== 'ORDER' ||
        entry.ref.status.trim().toUpperCase() !== 'PENDING' ||
        !entry.ref.createdAt
      ) {
        continue;
      }
      const createdMs = Date.parse(entry.ref.createdAt);
      if (!Number.isFinite(createdMs)) continue;
      if (createdMs + PENDING_HOLD_TTL_MS > nowMs) {
        activePendingEntries.push({ entry, createdMs });
      }
    }

    activePendingEntries.sort((a, b) => a.createdMs - b.createdMs);

    const activeHoldPhones = new Set<string>();
    const activeHoldEmails = new Set<string>();
    const suppressedPendingHoldIds = new Set<string>();

    for (const { entry } of activePendingEntries) {
      const hasConfirmedSlot =
        Boolean(entry.normalizedPhone && confirmedCustomerPhones.has(entry.normalizedPhone)) ||
        entry.normalizedEmails.some((email) => confirmedCustomerEmails.has(email));

      const hasEarlierPendingHold =
        Boolean(entry.normalizedPhone && activeHoldPhones.has(entry.normalizedPhone)) ||
        entry.normalizedEmails.some((email) => activeHoldEmails.has(email));

      if (hasConfirmedSlot || hasEarlierPendingHold) {
        suppressedPendingHoldIds.add(entry.ref.id);
      } else {
        if (entry.normalizedPhone) activeHoldPhones.add(entry.normalizedPhone);
        for (const email of entry.normalizedEmails) {
          activeHoldEmails.add(email);
        }
      }
    }

    const dedupedRefs: CalendarBookingRef[] = dedupedEntries.map((entry) =>
      suppressedPendingHoldIds.has(entry.ref.id)
        ? { ...entry.ref, createdAt: null }
        : entry.ref
    );

    if (dedupedRefs.length > 0) {
      bookingsByDate[dateKey] = dedupedRefs;
    }
  }

  return bookingsByDate;
}

export interface CalendarConceptPhotos {
  ceremony: string; // HIGH (Lịch Đỏ — Lễ Gia Tiên / Phóng Sự Cưới)
  weekend: string; // MEDIUM (Lịch Cam — Studio / Luxury / Cuối tuần)
  prewedding: string; // LOW (Lịch Xanh — Ngoại cảnh / Pre-wedding lãng mạn)
}

/**
 * Resolve real wedding photographs from published Albums in PostgreSQL
 * to pair each calendar demand mood with authentic PlusMoments imagery.
 * Returns empty strings when DB has no published albums (strictly zero fake fallback photos).
 */
export async function getCalendarConceptPhotos(): Promise<CalendarConceptPhotos> {
  let albums: Array<{
    title: string;
    concept: string | null;
    location: string | null;
    coverImage: string;
  }>;
  try {
    albums = await prisma.album.findMany({
      where: {
        published: true,
        coverImage: { not: '' },
      },
      orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }, { createdAt: 'desc' }],
      take: 24,
      select: {
        title: true,
        concept: true,
        location: true,
        coverImage: true,
      },
    });
  } catch (error) {
    console.error('[wedding-calendar] Failed to query album concept photos:', error);
    throw error;
  }

  const validAlbums = albums.filter((a) => a.coverImage && a.coverImage.trim().length > 0);
  if (validAlbums.length === 0) {
    return {
      ceremony: '',
      weekend: '',
      prewedding: '',
    };
  }

  const pickByKeywords = (keywords: string[], used: Set<string>): string => {
    for (const album of validAlbums) {
      if (used.has(album.coverImage)) continue;
      const hay = `${album.title} ${album.concept || ''} ${album.location || ''}`.toLowerCase();
      if (keywords.some((kw) => hay.includes(kw))) {
        used.add(album.coverImage);
        return album.coverImage;
      }
    }
    const unused = validAlbums.find((a) => !used.has(a.coverImage));
    const chosen = (unused || validAlbums[0]).coverImage;
    used.add(chosen);
    return chosen;
  };

  const used = new Set<string>();
  const ceremony = pickByKeywords(
    ['phóng sự', 'gia tiên', 'vu quy', 'thành hôn', 'lễ cưới', 'áo dài', 'tiệc', 'truyền thống'],
    used
  );
  const prewedding = pickByKeywords(
    ['đà lạt', 'ngoại cảnh', 'pre-wedding', 'prewedding', 'biển', 'vườn', 'thiên nhiên', 'rừng', 'hoàng hôn'],
    used
  );
  const weekend = pickByKeywords(
    ['studio', 'hàn quốc', 'luxury', 'minimal', 'classic', 'phim trường', 'tinh khôi'],
    used
  );

  return {
    ceremony,
    weekend,
    prewedding,
  };
}

export async function getWeddingCalendarMonthData(params: {
  year: number;
  month: number; // 1-12
  includeAdminDetails?: boolean;
  now?: Date;
}): Promise<WeddingCalendarMonthSummary> {
  const { year, month, includeAdminDetails = false, now } = params;
  const monthPrefix = `${year}-${pad2(month)}-`;

  let overrides;
  let leads;
  let orders;

  try {
    [overrides, leads, orders] = await Promise.all([
      prisma.calendarDayOverride.findMany({
        where: {
          dateKey: { startsWith: monthPrefix },
        },
      }),
      prisma.leadBooking.findMany({
        where: {
          status: { not: 'CANCELLED' },
          weddingDate: { not: null },
        },
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          customerEmail: true,
          weddingDate: true,
          packageInterested: true,
          expectedPackage: true,
          status: true,
          notes: true,
        },
        orderBy: { createdAt: 'desc' },
        take: LEAD_QUERY_TAKE_LIMIT,
      }),
      prisma.order.findMany({
        where: {
          status: { in: ['PENDING', 'PAID', 'IN_PROGRESS', 'COMPLETED'] },
        },
        select: {
          id: true,
          orderCode: true,
          customerName: true,
          customerPhone: true,
          customerEmail: true,
          weddingDate: true,
          packageName: true,
          amount: true,
          status: true,
          notes: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: ORDER_QUERY_TAKE_LIMIT,
      }),
    ]);
  } catch (error) {
    console.error(
      `[wedding-calendar] Failed to query calendar data for ${year}-${pad2(month)}:`,
      error
    );
    throw error;
  }

  if (leads.length >= LEAD_QUERY_TAKE_LIMIT) {
    console.warn(
      `[wedding-calendar] LeadBooking query reached take limit (${LEAD_QUERY_TAKE_LIMIT}) for ${year}-${pad2(month)}. Older records may be truncated.`
    );
  }
  if (orders.length >= ORDER_QUERY_TAKE_LIMIT) {
    console.warn(
      `[wedding-calendar] Order query reached take limit (${ORDER_QUERY_TAKE_LIMIT}) for ${year}-${pad2(month)}. Older records may be truncated.`
    );
  }

  const nowDate = now ?? new Date();
  const bookingsByDate = buildBookingsByDateForMonth({
    year,
    month,
    leads,
    orders,
    now: nowDate,
  });

  return buildWeddingCalendarMonth(
    {
      year,
      month,
      overrides,
      bookingsByDate,
      includeAdminDetails,
    },
    { now: nowDate }
  );
}

// ============================================================================
// DATE-KEY ARITHMETIC & VALIDATION HELPERS (Asia/Ho_Chi_Minh SAFE)
// ============================================================================

export function parseDateKeyParts(dateKey: string): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = dateKey.split('-').map(Number);
  return { year, month, day };
}

export function parseStrictDateKey(raw: string): string {
  const dateKey = parseFlexibleDateKey(raw);
  if (!dateKey) {
    throw new Error(
      'Ngày không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD hoặc DD/MM/YYYY.'
    );
  }
  const { year } = parseDateKeyParts(dateKey);
  if (year < CALENDAR_MIN_YEAR || year > CALENDAR_MAX_YEAR) {
    throw new Error(
      `Ngày ${dateKey} nằm ngoài phạm vi hỗ trợ (${CALENDAR_MIN_YEAR}–${CALENDAR_MAX_YEAR}).`
    );
  }
  return dateKey;
}

export function addDaysToDateKey(dateKey: string, offsetDays: number): string {
  const { year, month, day } = parseDateKeyParts(dateKey);
  const utc = new Date(Date.UTC(year, month - 1, day + offsetDays));
  return formatDateKey(
    utc.getUTCFullYear(),
    utc.getUTCMonth() + 1,
    utc.getUTCDate()
  );
}

/**
 * Signed difference in calendar days: positive if `toKey` is after `fromKey`,
 * negative if `toKey` is before `fromKey`.
 */
export function diffDaysBetweenKeys(fromKey: string, toKey: string): number {
  const a = parseDateKeyParts(fromKey);
  const b = parseDateKeyParts(toKey);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / 86_400_000);
}

export function getMonthPairsInRange(
  startKey: string,
  endKey: string
): Array<{ year: number; month: number }> {
  if (startKey > endKey) return [];
  const start = parseDateKeyParts(startKey);
  const end = parseDateKeyParts(endKey);

  const pairs: Array<{ year: number; month: number }> = [];
  let y = start.year;
  let m = start.month;

  while (y < end.year || (y === end.year && m <= end.month)) {
    if (y >= CALENDAR_MIN_YEAR && y <= CALENDAR_MAX_YEAR) {
      pairs.push({ year: y, month: m });
    }
    if (m === 12) {
      y += 1;
      m = 1;
    } else {
      m += 1;
    }
  }

  return pairs;
}

function getMonthMapKey(year: number, month: number): string {
  return `${year}-${pad2(month)}`;
}

// ============================================================================
// SERVICE 1: SUGGEST ALTERNATIVE WEDDING DATES
// ============================================================================

export interface SuggestAlternativeDatesOptions {
  windowDays?: number;
  limit?: number;
  preloadedMonths?: Map<string, WeddingCalendarMonthSummary>;
  includeMedium?: boolean;
}

export interface AlternativeWeddingDateSuggestion {
  dateKey: string;
  dayOffset: number;
  demandLevel: DemandLevel;
  demandScore: number;
  remainingSlots: number;
  maxSlots: number;
  lunarLabel: string;
  isHoangDao: boolean;
  advice: string;
  reason: string;
}

function buildAlternativeReason(day: WeddingCalendarDay, dayOffset: number): string {
  const effectiveSlots = day.availableSlots ?? day.remainingSlots;
  const parts: string[] = [
    day.demandLevel === 'LOW' ? 'Lịch Xanh thoáng ekip' : 'Lịch Cam còn suất',
  ];
  if (day.lunar.isHoangDao && !day.isTamNuong && !day.isNguyetKy) {
    parts.push('Ngày Hoàng Đạo');
  }
  const absOffset = Math.abs(dayOffset);
  parts.push(
    dayOffset > 0
      ? `sau ngày chọn ${absOffset} ngày`
      : `trước ngày chọn ${absOffset} ngày`
  );
  parts.push(`còn ${effectiveSlots}/${day.maxSlots} ekip`);
  return parts.join(' • ');
}

export function rankAlternativeWeddingDays(params: {
  targetDateKey: string;
  startKey: string;
  endKey: string;
  days: WeddingCalendarDay[];
  limit: number;
  includeMedium: boolean;
}): AlternativeWeddingDateSuggestion[] {
  const { targetDateKey, startKey, endKey, days, limit, includeMedium } = params;

  const candidates = days
    .filter((day) => {
      if (day.dateKey === targetDateKey) return false;
      if (day.dateKey < startKey || day.dateKey > endKey) return false;
      if (day.isPast) return false;
      const effectiveAvailable = day.availableSlots ?? day.remainingSlots;
      if (day.maxSlots <= 0 || day.remainingSlots <= 0 || effectiveAvailable <= 0) return false;
      if (day.demandLevel === 'FULL') return false;
      if (day.isTetBreak) return false;
      if (day.demandLevel === 'LOW') return true;
      if (includeMedium && day.demandLevel === 'MEDIUM') return true;
      return false;
    })
    .map((day) => ({
      day,
      dayOffset: diffDaysBetweenKeys(targetDateKey, day.dateKey),
    }));

  const getAuspiciousTier = (day: WeddingCalendarDay): number => {
    const isTaboo = Boolean(day.isTamNuong || day.isNguyetKy);
    if (!isTaboo && day.lunar.isHoangDao) return 0;
    if (!isTaboo) return 1;
    if (day.lunar.isHoangDao) return 2;
    return 3;
  };

  candidates.sort((a, b) => {
    // 1. LOW before MEDIUM
    const levelA = a.day.demandLevel === 'LOW' ? 0 : 1;
    const levelB = b.day.demandLevel === 'LOW' ? 0 : 1;
    if (levelA !== levelB) return levelA - levelB;

    // 2. Non-taboo + Hoàng Đạo preferred
    const tierA = getAuspiciousTier(a.day);
    const tierB = getAuspiciousTier(b.day);
    if (tierA !== tierB) return tierA - tierB;

    // 3. Closest to targetDateKey; prefer date AFTER target on ties
    const absA = Math.abs(a.dayOffset);
    const absB = Math.abs(b.dayOffset);
    if (absA !== absB) return absA - absB;
    if (a.dayOffset !== b.dayOffset) return b.dayOffset - a.dayOffset;

    // 4. Lower demandScore (more open schedule)
    const scoreA = a.day.demandScore ?? 0;
    const scoreB = b.day.demandScore ?? 0;
    if (scoreA !== scoreB) return scoreA - scoreB;

    return a.day.dateKey.localeCompare(b.day.dateKey);
  });

  return candidates.slice(0, limit).map(({ day, dayOffset }) => ({
    dateKey: day.dateKey,
    dayOffset,
    demandLevel: day.demandLevel,
    demandScore: day.demandScore ?? 0,
    remainingSlots: day.availableSlots ?? day.remainingSlots,
    maxSlots: day.maxSlots,
    lunarLabel: day.lunar.fullLabel,
    isHoangDao: day.lunar.isHoangDao,
    advice: day.advice,
    reason: buildAlternativeReason(day, dayOffset),
  }));
}

export async function suggestAlternativeWeddingDates(
  targetDateKey: string,
  options?: SuggestAlternativeDatesOptions
): Promise<AlternativeWeddingDateSuggestion[]> {
  const normalizedTarget = parseStrictDateKey(targetDateKey);

  const rawWindow = options?.windowDays ?? 14;
  const windowDays = Number.isFinite(rawWindow)
    ? Math.max(1, Math.min(30, Math.floor(rawWindow)))
    : 14;

  const rawLimit = options?.limit ?? 3;
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(10, Math.floor(rawLimit)))
    : 3;

  const includeMedium = options?.includeMedium !== false;

  const startKey = addDaysToDateKey(normalizedTarget, -windowDays);
  const endKey = addDaysToDateKey(normalizedTarget, windowDays);
  const monthPairs = getMonthPairsInRange(startKey, endKey);

  const monthCache = new Map<string, WeddingCalendarMonthSummary>(
    options?.preloadedMonths ? options.preloadedMonths.entries() : []
  );

  const missingPairs = monthPairs.filter(
    ({ year, month }) => !monthCache.has(getMonthMapKey(year, month))
  );

  if (missingPairs.length > 0) {
    const loaded = await Promise.all(
      missingPairs.map(({ year, month }) =>
        getWeddingCalendarMonthData({
          year,
          month,
          includeAdminDetails: false,
        })
      )
    );
    for (const summary of loaded) {
      monthCache.set(getMonthMapKey(summary.year, summary.month), summary);
    }
  }

  const allDays: WeddingCalendarDay[] = [];
  for (const { year, month } of monthPairs) {
    const summary = monthCache.get(getMonthMapKey(year, month));
    if (summary) {
      allDays.push(...summary.days);
    }
  }

  return rankAlternativeWeddingDays({
    targetDateKey: normalizedTarget,
    startKey,
    endKey,
    days: allDays,
    limit,
    includeMedium,
  });
}

// ============================================================================
// SERVICE 2: CHECK SINGLE WEDDING DATE AVAILABILITY
// ============================================================================

export type WeddingDateAvailabilityStatus =
  | 'PAST'
  | 'CLOSED'
  | 'TET_BREAK'
  | 'FULL'
  | 'HELD'
  | 'LIMITED'
  | 'AVAILABLE';

export interface CheckWeddingDateAvailabilityOptions {
  suggestLimit?: number;
  windowDays?: number;
  includeRecommendations?: boolean;
  now?: Date;
}

export interface WeddingDateAvailabilityResult {
  dateKey: string;
  isAvailable: boolean;
  status: WeddingDateAvailabilityStatus;
  activeHoldCount: number;
  availableSlots: number;
  holdExpiresAt: string | null;
  day: WeddingCalendarDay;
  alternatives: AlternativeWeddingDateSuggestion[];
  contextualAlbums?: CalendarRecommendedAlbum[];
  recommendedPackage?: CalendarLinkedPackageSummary | null;
  greenPromo?: GreenCalendarPromoOffer | null;
  preWeddingCombo?: PreWeddingComboSuggestion | null;
}

export function resolveWeddingDateAvailabilityState(day: WeddingCalendarDay): {
  status: WeddingDateAvailabilityStatus;
  isAvailable: boolean;
  activeHoldCount: number;
  availableSlots: number;
  holdExpiresAt: string | null;
} {
  const activeHoldCount = day.activeHoldCount ?? 0;
  const availableSlots =
    day.availableSlots ?? Math.max(0, day.remainingSlots - activeHoldCount);
  const holdExpiresAt = day.holdExpiresAt ?? null;

  let status: WeddingDateAvailabilityStatus;
  if (day.isPast) {
    status = 'PAST';
  } else if (day.maxSlots === 0) {
    status = 'CLOSED';
  } else if (day.isTetBreak) {
    status = 'TET_BREAK';
  } else if (day.demandLevel === 'FULL' || day.remainingSlots <= 0) {
    status = 'FULL';
  } else if (availableSlots <= 0) {
    status = 'HELD';
  } else if (day.demandLevel === 'HIGH' || availableSlots === 1) {
    status = 'LIMITED';
  } else {
    status = 'AVAILABLE';
  }

  const isAvailable = status === 'AVAILABLE' || status === 'LIMITED';
  return {
    status,
    isAvailable,
    activeHoldCount,
    availableSlots,
    holdExpiresAt,
  };
}

export async function checkWeddingDateAvailability(
  rawDate: string,
  options?: CheckWeddingDateAvailabilityOptions
): Promise<WeddingDateAvailabilityResult> {
  const dateKey = parseStrictDateKey(rawDate);
  const { year, month } = parseDateKeyParts(dateKey);
  const nowDate = options?.now ?? new Date();
  const includeRecommendations = options?.includeRecommendations !== false;

  const monthData = await getWeddingCalendarMonthData({
    year,
    month,
    includeAdminDetails: false,
    now: nowDate,
  });

  const day = monthData.days.find((d) => d.dateKey === dateKey);
  if (!day) {
    throw new Error(`Không tìm thấy dữ liệu lịch cho ngày ${dateKey}.`);
  }

  const { status, isAvailable, activeHoldCount, availableSlots, holdExpiresAt } =
    resolveWeddingDateAvailabilityState(day);

  const preloadedMonths = new Map<string, WeddingCalendarMonthSummary>([
    [getMonthMapKey(year, month), monthData],
  ]);

  let alternatives: AlternativeWeddingDateSuggestion[] = [];
  if (!isAvailable || status === 'LIMITED' || day.demandLevel === 'HIGH') {
    alternatives = await suggestAlternativeWeddingDates(dateKey, {
      limit: options?.suggestLimit ?? 3,
      windowDays: options?.windowDays ?? 14,
      preloadedMonths,
    });
  }

  if (!includeRecommendations) {
    return {
      dateKey,
      isAvailable,
      status,
      activeHoldCount,
      availableSlots,
      holdExpiresAt,
      day,
      alternatives,
    };
  }

  const canShowShowcase = !day.isPast && !day.isTetBreak;
  const shouldIncludeGreenPromo =
    (!day.isPast && !day.isTetBreak && day.maxSlots > 0 && day.demandLevel === 'LOW') ||
    alternatives.some((alt) => alt.demandLevel === 'LOW');
  const shouldIncludeCombo =
    !day.isPast &&
    !day.isTetBreak &&
    (day.demandLevel === 'HIGH' || day.demandLevel === 'MEDIUM');

  const [showcase, greenPromo, preWeddingCombo] = await Promise.all([
    canShowShowcase
      ? getCalendarContextualShowcase({
          month,
          demandLevel: day.demandLevel,
          isTetBreak: Boolean(day.isTetBreak),
          limit: 3,
        })
      : Promise.resolve(null),
    shouldIncludeGreenPromo
      ? getActiveGreenCalendarPromo(nowDate)
      : Promise.resolve(null),
    shouldIncludeCombo
      ? suggestPreWeddingComboDates(dateKey, {
          preloadedMonths,
          limit: 3,
          now: nowDate,
        })
      : Promise.resolve(null),
  ]);

  const contextualAlbums = showcase ? showcase.albums : [];
  const recommendedPackage = showcase
    ? contextualAlbums[0]?.linkedPackage ?? showcase.fallbackPackage
    : null;

  return {
    dateKey,
    isAvailable,
    status,
    activeHoldCount,
    availableSlots,
    holdExpiresAt,
    day,
    alternatives,
    contextualAlbums,
    recommendedPackage,
    greenPromo,
    preWeddingCombo,
  };
}

// ============================================================================
// TRANSACTIONAL SLOT GUARD FOR ORDER CREATION (15-MIN SOFT-HOLD + ANTI-OVERBOOK)
// ============================================================================

export type WeddingSlotConflictCode =
  | 'SLOT_HELD'
  | 'SLOT_FULL'
  | 'DATE_CLOSED'
  | 'DATE_PAST'
  | 'TET_BREAK';

export class WeddingDateValidationError extends Error {
  public readonly statusCode = 400;
  public readonly rawInput: string;

  constructor(message: string, rawInput: string) {
    super(message);
    this.name = 'WeddingDateValidationError';
    this.rawInput = rawInput;
  }
}

export class WeddingSlotConflictError extends Error {
  public readonly statusCode = 409;
  public readonly code: WeddingSlotConflictCode;
  public readonly dateKey: string;
  public readonly holdExpiresAt: string | null;

  constructor(params: {
    code: WeddingSlotConflictCode;
    message: string;
    dateKey: string;
    holdExpiresAt?: string | null;
  }) {
    super(params.message);
    this.name = 'WeddingSlotConflictError';
    this.code = params.code;
    this.dateKey = params.dateKey;
    this.holdExpiresAt = params.holdExpiresAt ?? null;
  }
}

/**
 * Verify inside a Prisma transaction that a wedding date still has an available
 * slot (accounting for confirmed orders, booked leads, Admin overrides, Tet break,
 * and active 15-minute soft-holds from recent PENDING VietQR orders).
 *
 * Uses a PostgreSQL transaction-scoped advisory lock per `dateKey` to serialize
 * concurrent bookings for the same date without schema changes.
 *
 * Throws `WeddingDateValidationError` (HTTP 400) for malformed/out-of-range dates,
 * and `WeddingSlotConflictError` (HTTP 409) when the date cannot be booked.
 */
export async function assertWeddingDateSlotAvailable(
  tx: Prisma.TransactionClient,
  rawWeddingDate?: string | null,
  options?: { now?: Date }
): Promise<{ checked: boolean; dateKey: string | null; day?: WeddingCalendarDay }> {
  if (
    rawWeddingDate === undefined ||
    rawWeddingDate === null ||
    rawWeddingDate.trim() === ''
  ) {
    return { checked: false, dateKey: null };
  }

  const trimmed = rawWeddingDate.trim();
  const dateKey = parseFlexibleDateKey(trimmed);
  if (!dateKey) {
    throw new WeddingDateValidationError(
      'Ngày cưới / chụp không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD hoặc DD/MM/YYYY.',
      trimmed
    );
  }

  const { year, month, day: dayNum } = parseDateKeyParts(dateKey);
  if (year < CALENDAR_MIN_YEAR || year > CALENDAR_MAX_YEAR) {
    throw new WeddingDateValidationError(
      `Ngày ${dateKey} nằm ngoài phạm vi hỗ trợ (${CALENDAR_MIN_YEAR}–${CALENDAR_MAX_YEAR}).`,
      trimmed
    );
  }

  const displayDate = formatDisplayDate(year, month, dayNum);
  const nowDate = options?.now ?? new Date();
  const today = getTodayVietnamParts(nowDate);

  if (dateKey < today.dateKey) {
    throw new WeddingSlotConflictError({
      code: 'DATE_PAST',
      dateKey,
      message: `Ngày ${displayDate} đã qua. Vui lòng chọn ngày từ hôm nay trở đi để đặt lịch.`,
    });
  }

  // Serialize concurrent bookings targeting the exact same dateKey within this transaction
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`wedding_slot:${dateKey}`}))`;

  const [override, leads, orders] = await Promise.all([
    tx.calendarDayOverride.findUnique({
      where: { dateKey },
    }),
    tx.leadBooking.findMany({
      where: {
        status: { not: 'CANCELLED' },
        weddingDate: { not: null },
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        customerEmail: true,
        weddingDate: true,
        packageInterested: true,
        expectedPackage: true,
        status: true,
        notes: true,
      },
      orderBy: { createdAt: 'desc' },
      take: LEAD_QUERY_TAKE_LIMIT,
    }),
    tx.order.findMany({
      where: {
        status: { in: ['PENDING', 'PAID', 'IN_PROGRESS', 'COMPLETED'] },
      },
      select: {
        id: true,
        orderCode: true,
        customerName: true,
        customerPhone: true,
        customerEmail: true,
        weddingDate: true,
        packageName: true,
        amount: true,
        status: true,
        notes: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: ORDER_QUERY_TAKE_LIMIT,
    }),
  ]);

  if (leads.length >= LEAD_QUERY_TAKE_LIMIT) {
    console.warn(
      `[wedding-calendar] LeadBooking query in assertWeddingDateSlotAvailable reached take limit (${LEAD_QUERY_TAKE_LIMIT}) for ${dateKey}.`
    );
  }
  if (orders.length >= ORDER_QUERY_TAKE_LIMIT) {
    console.warn(
      `[wedding-calendar] Order query in assertWeddingDateSlotAvailable reached take limit (${ORDER_QUERY_TAKE_LIMIT}) for ${dateKey}.`
    );
  }

  const bookingsByDate = buildBookingsByDateForMonth({
    year,
    month,
    leads,
    orders,
    now: nowDate,
  });

  const monthData = buildWeddingCalendarMonth(
    {
      year,
      month,
      overrides: override ? [override] : [],
      bookingsByDate,
      includeAdminDetails: false,
    },
    { now: nowDate }
  );

  const day = monthData.days.find((d) => d.dateKey === dateKey);
  if (!day) {
    throw new Error(`Không tìm thấy dữ liệu lịch cho ngày ${dateKey}.`);
  }

  if (day.maxSlots === 0) {
    throw new WeddingSlotConflictError({
      code: 'DATE_CLOSED',
      dateKey,
      message: `Ngày ${displayDate} hiện đang tạm đóng nhận lịch. Vui lòng chọn ngày khác hoặc liên hệ Concierge.`,
    });
  }

  if (day.isTetBreak) {
    throw new WeddingSlotConflictError({
      code: 'TET_BREAK',
      dateKey,
      message: `Ngày ${displayDate} rơi vào dịp nghỉ Tết Nguyên Đán (Mùng 1–3). Studio tạm nghỉ lễ đầu năm — vui lòng chọn ngày từ Mùng 4 trở đi.`,
    });
  }

  if (day.demandLevel === 'FULL' || day.bookedCount >= day.maxSlots) {
    throw new WeddingSlotConflictError({
      code: 'SLOT_FULL',
      dateKey,
      message: `Ngày ${displayDate} đã kín lịch (${day.bookedCount}/${day.maxSlots} ekip). Vui lòng chọn ngày gợi ý liền kề còn trống.`,
    });
  }

  const activeHoldCount = day.activeHoldCount ?? 0;
  const availableSlots =
    day.availableSlots ?? Math.max(0, day.maxSlots - day.bookedCount - activeHoldCount);

  if (availableSlots <= 0) {
    throw new WeddingSlotConflictError({
      code: 'SLOT_HELD',
      dateKey,
      holdExpiresAt: day.holdExpiresAt ?? null,
      message: `Suất ekip cuối của ngày ${displayDate} đang được khách hàng khác tạm giữ ${PENDING_HOLD_TTL_MINUTES} phút chờ thanh toán VietQR. Vui lòng chờ hết thời gian giữ chỗ hoặc chọn ngày khác.`,
    });
  }

  return { checked: true, dateKey, day };
}

// ============================================================================
// SERVICE 3: BULK UPSERT / CLEAR CALENDAR OVERRIDES (ADMIN ONLY)
// ============================================================================

export interface BulkCalendarOverrideInput {
  dateKeys?: string[];
  startDate?: string;
  endDate?: string;
  demandLevel?: DemandLevel | null;
  maxSlots?: number;
  customLabel?: string | null;
  adminNote?: string | null;
  note?: string | null;
  clearOverrides?: boolean;
}

export interface BulkCalendarOverrideResult {
  processedCount: number;
  dateKeys: string[];
  mode: 'UPSERT' | 'CLEAR';
}

interface NormalizedBulkOverridePlan {
  mode: 'UPSERT' | 'CLEAR';
  dateKeys: string[];
  hasDemandLevel: boolean;
  demandLevel: DemandLevel | null;
  hasMaxSlots: boolean;
  maxSlots: number | undefined;
  hasCustomLabel: boolean;
  customLabel: string | null | undefined;
  hasAdminNote: boolean;
  adminNote: string | null | undefined;
}

export function validateBulkCalendarOverrideInput(
  input: BulkCalendarOverrideInput
): NormalizedBulkOverridePlan {
  if (!input || typeof input !== 'object') {
    throw new Error('Dữ liệu cấu hình hàng loạt không hợp lệ.');
  }

  const keySet = new Set<string>();

  if (input.dateKeys !== undefined) {
    if (!Array.isArray(input.dateKeys)) {
      throw new Error('dateKeys phải là một mảng chuỗi ngày hợp lệ.');
    }
    for (const rawKey of input.dateKeys) {
      if (typeof rawKey !== 'string') {
        throw new Error('Mỗi phần tử trong dateKeys phải là chuỗi ngày hợp lệ.');
      }
      keySet.add(parseStrictDateKey(rawKey));
    }
  }

  const hasStart = input.startDate !== undefined && input.startDate !== '';
  const hasEnd = input.endDate !== undefined && input.endDate !== '';
  if (hasStart !== hasEnd) {
    throw new Error(
      'Cần cung cấp đủ cả startDate và endDate khi thao tác theo khoảng ngày.'
    );
  }
  if (hasStart && hasEnd) {
    const startKey = parseStrictDateKey(input.startDate!);
    const endKey = parseStrictDateKey(input.endDate!);
    if (startKey > endKey) {
      throw new Error(
        `Ngày bắt đầu (${startKey}) không được lớn hơn ngày kết thúc (${endKey}).`
      );
    }
    const spanDays = diffDaysBetweenKeys(startKey, endKey) + 1;
    if (spanDays > MAX_BULK_OVERRIDE_DAYS) {
      throw new Error(
        `Chỉ hỗ trợ thao tác hàng loạt tối đa ${MAX_BULK_OVERRIDE_DAYS} ngày mỗi lần (đang chọn ${spanDays} ngày).`
      );
    }
    for (let offset = 0; offset < spanDays; offset++) {
      keySet.add(addDaysToDateKey(startKey, offset));
    }
  }

  const normalizedKeys = Array.from(keySet).sort();
  if (normalizedKeys.length === 0) {
    throw new Error('Danh sách ngày cần cập nhật không được để trống.');
  }
  if (normalizedKeys.length > MAX_BULK_OVERRIDE_DAYS) {
    throw new Error(
      `Chỉ hỗ trợ thao tác hàng loạt tối đa ${MAX_BULK_OVERRIDE_DAYS} ngày mỗi lần (đang chọn ${normalizedKeys.length} ngày).`
    );
  }

  if (input.clearOverrides === true) {
    return {
      mode: 'CLEAR',
      dateKeys: normalizedKeys,
      hasDemandLevel: false,
      demandLevel: null,
      hasMaxSlots: false,
      maxSlots: undefined,
      hasCustomLabel: false,
      customLabel: undefined,
      hasAdminNote: false,
      adminNote: undefined,
    };
  }

  // Validate maxSlots
  const hasMaxSlots = input.maxSlots !== undefined;
  let validatedMaxSlots: number | undefined;
  if (hasMaxSlots) {
    if (
      typeof input.maxSlots !== 'number' ||
      !Number.isInteger(input.maxSlots) ||
      input.maxSlots < 0 ||
      input.maxSlots > 20
    ) {
      throw new Error('maxSlots phải là số nguyên trong khoảng 0..20.');
    }
    validatedMaxSlots = input.maxSlots;
  }

  // Validate demandLevel
  const hasDemandLevel = input.demandLevel !== undefined;
  let validatedDemandLevel: DemandLevel | null = null;
  if (hasDemandLevel && input.demandLevel !== null) {
    if (typeof input.demandLevel !== 'string') {
      throw new Error('demandLevel không hợp lệ. Chỉ chấp nhận LOW, MEDIUM, HIGH hoặc FULL.');
    }
    const upper = input.demandLevel.trim().toUpperCase() as DemandLevel;
    if (!VALID_DEMAND_LEVELS.has(upper)) {
      throw new Error('demandLevel không hợp lệ. Chỉ chấp nhận LOW, MEDIUM, HIGH hoặc FULL.');
    }
    validatedDemandLevel = upper;
  }

  // Validate customLabel (max 60 chars, strip AI icons)
  const hasCustomLabel = input.customLabel !== undefined;
  let validatedCustomLabel: string | null | undefined;
  if (hasCustomLabel) {
    if (input.customLabel === null) {
      validatedCustomLabel = null;
    } else if (typeof input.customLabel !== 'string') {
      throw new Error('customLabel phải là chuỗi ký tự.');
    } else {
      const cleaned = input.customLabel
        .replace(/[✦✨★☆🌟]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length > 60) {
        throw new Error('customLabel không được vượt quá 60 ký tự.');
      }
      validatedCustomLabel = cleaned || null;
    }
  }

  // Validate adminNote / note alias (max 300 chars, mapped to Prisma `adminNote`)
  const hasAdminNote = input.adminNote !== undefined || input.note !== undefined;
  const rawNote = input.adminNote !== undefined ? input.adminNote : input.note;
  let validatedAdminNote: string | null | undefined;
  if (hasAdminNote) {
    if (rawNote === null) {
      validatedAdminNote = null;
    } else if (typeof rawNote !== 'string') {
      throw new Error('Ghi chú nội bộ (adminNote) phải là chuỗi ký tự.');
    } else {
      const trimmed = rawNote.trim();
      if (trimmed.length > 300) {
        throw new Error('Ghi chú nội bộ (adminNote) không được vượt quá 300 ký tự.');
      }
      validatedAdminNote = trimmed || null;
    }
  }

  if (!hasDemandLevel && !hasMaxSlots && !hasCustomLabel && !hasAdminNote) {
    throw new Error(
      'Cần cung cấp ít nhất một trường cấu hình (demandLevel, maxSlots, customLabel hoặc adminNote) hoặc bật clearOverrides.'
    );
  }

  return {
    mode: 'UPSERT',
    dateKeys: normalizedKeys,
    hasDemandLevel,
    demandLevel: validatedDemandLevel,
    hasMaxSlots,
    maxSlots: validatedMaxSlots,
    hasCustomLabel,
    customLabel: validatedCustomLabel,
    hasAdminNote,
    adminNote: validatedAdminNote,
  };
}

const BULK_UPDATE_CHUNK_SIZE = 20;

export function resolveBulkOverrideUpdateFields(
  plan: Pick<
    NormalizedBulkOverridePlan,
    | 'hasDemandLevel'
    | 'demandLevel'
    | 'hasMaxSlots'
    | 'maxSlots'
    | 'hasCustomLabel'
    | 'customLabel'
    | 'hasAdminNote'
    | 'adminNote'
  >,
  existing: { maxSlots: number; demandLevel: string }
): {
  demandLevel?: string;
  maxSlots?: number;
  customLabel?: string | null;
  adminNote?: string | null;
} {
  const updateData: {
    demandLevel?: string;
    maxSlots?: number;
    customLabel?: string | null;
    adminNote?: string | null;
  } = {};

  if (plan.maxSlots === 0) {
    updateData.demandLevel = 'FULL';
  } else if (plan.hasDemandLevel) {
    updateData.demandLevel = plan.demandLevel ?? '';
  } else if (
    plan.hasMaxSlots &&
    (plan.maxSlots ?? 0) > 0 &&
    existing.maxSlots === 0 &&
    existing.demandLevel.trim().toUpperCase() === 'FULL'
  ) {
    // Reopening a previously closed day (maxSlots 0 -> >0) resets auto-locked FULL back to automatic scoring
    updateData.demandLevel = '';
  }

  if (plan.hasMaxSlots && plan.maxSlots !== undefined) {
    updateData.maxSlots = plan.maxSlots;
  }
  if (plan.hasCustomLabel) {
    updateData.customLabel = plan.customLabel ?? null;
  }
  if (plan.hasAdminNote) {
    updateData.adminNote = plan.adminNote ?? null;
  }

  return updateData;
}

/**
 * Bulk upsert or clear `CalendarDayOverride` rows inside a single Prisma transaction.
 *
 * **SECURITY:** Admin / Super Admin authorization MUST be enforced by the calling
 * API route before invoking this service.
 */
export async function bulkUpsertCalendarOverrides(
  input: BulkCalendarOverrideInput
): Promise<BulkCalendarOverrideResult> {
  const plan = validateBulkCalendarOverrideInput(input);

  try {
    if (plan.mode === 'CLEAR') {
      await prisma.$transaction(
        async (tx) => {
          await tx.calendarDayOverride.deleteMany({
            where: {
              dateKey: { in: plan.dateKeys },
            },
          });
        },
        { maxWait: 10_000, timeout: 30_000 }
      );

      return {
        processedCount: plan.dateKeys.length,
        dateKeys: plan.dateKeys,
        mode: 'CLEAR',
      };
    }

    const effectiveCreateDemandLevel =
      plan.maxSlots === 0 ? 'FULL' : plan.demandLevel ?? '';

    await prisma.$transaction(
      async (tx) => {
        const existingRows = await tx.calendarDayOverride.findMany({
          where: {
            dateKey: { in: plan.dateKeys },
          },
          select: {
            dateKey: true,
            maxSlots: true,
            demandLevel: true,
          },
        });

        const existingMap = new Map(
          existingRows.map((row) => [row.dateKey, row])
        );

        const keysToCreate: string[] = [];
        const keysToUpdate: string[] = [];
        for (const dateKey of plan.dateKeys) {
          if (existingMap.has(dateKey)) {
            keysToUpdate.push(dateKey);
          } else {
            keysToCreate.push(dateKey);
          }
        }

        if (keysToCreate.length > 0) {
          await tx.calendarDayOverride.createMany({
            data: keysToCreate.map((dateKey) => ({
              dateKey,
              demandLevel: effectiveCreateDemandLevel,
              maxSlots: plan.maxSlots ?? 3,
              customLabel: plan.customLabel ?? null,
              adminNote: plan.adminNote ?? null,
            })),
            skipDuplicates: true,
          });
        }

        for (let i = 0; i < keysToUpdate.length; i += BULK_UPDATE_CHUNK_SIZE) {
          const chunk = keysToUpdate.slice(i, i + BULK_UPDATE_CHUNK_SIZE);
          await Promise.all(
            chunk.map((dateKey) => {
              const existing = existingMap.get(dateKey)!;
              const updateData = resolveBulkOverrideUpdateFields(plan, existing);
              return tx.calendarDayOverride.update({
                where: { dateKey },
                data: updateData,
              });
            })
          );
        }
      },
      { maxWait: 10_000, timeout: 30_000 }
    );

    return {
      processedCount: plan.dateKeys.length,
      dateKeys: plan.dateKeys,
      mode: 'UPSERT',
    };
  } catch (error) {
    console.error('[wedding-calendar] bulkUpsertCalendarOverrides failed:', error);
    throw error;
  }
}

// ============================================================================
// SERVICE 4: CALENDAR MONTH ANALYTICS (ADMIN ONLY)
// ============================================================================

export interface CalendarPeakDayMetric {
  dateKey: string;
  demandLevel: DemandLevel;
  demandScore: number;
  bookedCount: number;
  maxSlots: number;
  leadCount: number;
  badgeLabel: string | null;
}

export interface CalendarPromoCandidateDay {
  dateKey: string;
  demandScore: number;
  remainingSlots: number;
  lunarLabel: string;
  isWeekend: boolean;
}

export interface CalendarMonthAnalytics {
  year: number;
  month: number;
  monthLabel: string;
  totalDays: number;
  openDays: number;
  closedDays: number;
  tetBreakDays: number;
  totalCapacity: number;
  totalBookedSlots: number;
  totalPendingOrders: number;
  totalLeads: number;
  occupancyRate: number;
  distribution: Record<DemandLevel, number>;
  confirmedRevenue: number;
  topPeakDays: CalendarPeakDayMetric[];
  promoCandidateCount: number;
  promoCandidateDays: CalendarPromoCandidateDay[];
  promoInsight?: CalendarAdminPromoInsight;
}

export function computeCalendarMonthAnalytics(
  monthData: WeddingCalendarMonthSummary
): CalendarMonthAnalytics {
  let openDays = 0;
  let closedDays = 0;
  let tetBreakDays = 0;
  let totalCapacity = 0;
  let totalBookedSlots = 0;
  let openBookedSlots = 0;
  let totalLeads = 0;

  const seenConfirmedOrderIds = new Set<string>();
  const seenPendingOrderIds = new Set<string>();
  let confirmedRevenue = 0;
  let totalPendingOrders = 0;

  for (const day of monthData.days) {
    if (day.maxSlots === 0) {
      closedDays += 1;
    }
    if (day.isTetBreak) {
      tetBreakDays += 1;
    }
    if (day.maxSlots > 0 && !day.isTetBreak) {
      openDays += 1;
      totalCapacity += day.maxSlots;
      openBookedSlots += Math.min(day.bookedCount, day.maxSlots);
    }

    totalBookedSlots += day.bookedCount;
    totalLeads += day.leadCount;

    if (day.bookings && day.bookings.length > 0) {
      for (const ref of day.bookings) {
        if (ref.type !== 'ORDER') continue;
        const normalizedStatus = ref.status.trim().toUpperCase();
        if (normalizedStatus === 'PENDING') {
          if (!seenPendingOrderIds.has(ref.id)) {
            seenPendingOrderIds.add(ref.id);
            totalPendingOrders += 1;
          }
        } else if (CONFIRMED_ORDER_STATUSES.has(normalizedStatus)) {
          if (!seenConfirmedOrderIds.has(ref.id)) {
            seenConfirmedOrderIds.add(ref.id);
            if (typeof ref.amount === 'number' && Number.isFinite(ref.amount) && ref.amount > 0) {
              confirmedRevenue += ref.amount;
            }
          }
        }
      }
    } else if (day.pendingCount && day.pendingCount > 0) {
      totalPendingOrders += day.pendingCount;
    }
  }

  const occupancyRate =
    totalCapacity > 0
      ? Number(Math.min(100, (openBookedSlots / totalCapacity) * 100).toFixed(1))
      : 0;

  const topPeakDays: CalendarPeakDayMetric[] = [...monthData.days]
    .sort((a, b) => {
      if (b.bookedCount !== a.bookedCount) return b.bookedCount - a.bookedCount;
      const scoreDiff = (b.demandScore ?? 0) - (a.demandScore ?? 0);
      if (scoreDiff !== 0) return scoreDiff;
      if (b.leadCount !== a.leadCount) return b.leadCount - a.leadCount;
      return a.dateKey.localeCompare(b.dateKey);
    })
    .slice(0, 5)
    .map((day) => ({
      dateKey: day.dateKey,
      demandLevel: day.demandLevel,
      demandScore: day.demandScore ?? 0,
      bookedCount: day.bookedCount,
      maxSlots: day.maxSlots,
      leadCount: day.leadCount,
      badgeLabel: day.badgeLabel,
    }));

  const allPromoCandidates = monthData.days.filter(
    (day) =>
      !day.isPast &&
      day.demandLevel === 'LOW' &&
      day.bookedCount === 0 &&
      day.maxSlots > 0 &&
      !day.isTetBreak
  );

  const promoCandidateDays: CalendarPromoCandidateDay[] = allPromoCandidates
    .slice(0, 10)
    .map((day) => ({
      dateKey: day.dateKey,
      demandScore: day.demandScore ?? 0,
      remainingSlots: day.remainingSlots,
      lunarLabel: day.lunar.fullLabel,
      isWeekend: day.isWeekend,
    }));

  return {
    year: monthData.year,
    month: monthData.month,
    monthLabel: monthData.monthLabel,
    totalDays: monthData.days.length,
    openDays,
    closedDays,
    tetBreakDays,
    totalCapacity,
    totalBookedSlots,
    totalPendingOrders,
    totalLeads,
    occupancyRate,
    distribution: {
      HIGH: monthData.highCount,
      MEDIUM: monthData.mediumCount,
      LOW: monthData.lowCount,
      FULL: monthData.fullCount,
    },
    confirmedRevenue,
    topPeakDays,
    promoCandidateCount: allPromoCandidates.length,
    promoCandidateDays,
  };
}

export async function enrichCalendarMonthAnalyticsWithPromoInsight(
  monthData: WeddingCalendarMonthSummary,
  now: Date = new Date()
): Promise<CalendarMonthAnalytics> {
  const baseAnalytics = computeCalendarMonthAnalytics(monthData);
  const { year, month } = monthData;
  const season = resolveVietnamWeddingSeason(month);
  const seasonLabel =
    season === 'DRY_SEASON'
      ? 'Mùa khô (Tháng 11 – Tháng 4) — Ưu tiên Ngoại cảnh & Biển'
      : 'Mùa mưa (Tháng 5 – Tháng 10) — Ưu tiên Studio & Phim trường trong nhà';

  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthStartIso = `${formatDateKey(year, month, 1)}T00:00:00+07:00`;
  const monthEndIso = `${formatDateKey(year, month, lastDayOfMonth)}T23:59:59+07:00`;
  const monthStartDate = new Date(monthStartIso);
  const monthEndDate = new Date(monthEndIso);

  const [showcase, overlappingVouchers] = await Promise.all([
    getCalendarContextualShowcase({
      month,
      demandLevel: 'LOW',
      limit: 1,
    }),
    prisma.voucher
      .findMany({
        where: {
          isActive: true,
          startDate: { lte: monthEndDate },
          endDate: { gte: monthStartDate },
        },
        select: {
          id: true,
          usageLimit: true,
          usedCount: true,
          endDate: true,
        },
      })
      .catch((error) => {
        console.error(
          `[wedding-calendar] Failed to query active vouchers for ${year}-${pad2(month)}:`,
          error
        );
        throw error;
      }),
  ]);

  const activeVouchersCount = overlappingVouchers.filter(
    (v) =>
      (v.usageLimit <= 0 || v.usedCount < v.usageLimit) &&
      v.endDate.getTime() >= Math.min(now.getTime(), monthEndDate.getTime())
  ).length;

  const suggestedVoucherCode = `XANH${pad2(month)}${String(year).slice(-2)}`;
  const suggestedStartDate =
    baseAnalytics.promoCandidateDays[0]?.dateKey || formatDateKey(year, month, 1);
  const suggestedEndDate = formatDateKey(year, month, lastDayOfMonth);

  const promoInsight: CalendarAdminPromoInsight = {
    season,
    seasonLabel,
    recommendedAlbum: showcase.albums[0] ?? null,
    activeVouchersCount,
    suggestedVoucherCode,
    suggestedStartDate,
    suggestedEndDate,
  };

  return {
    ...baseAnalytics,
    promoInsight,
  };
}

/**
 * Compute real-data monthly analytics for the Wedding Demand Calendar (capacity,
 * occupancy rate, confirmed revenue, top peak days, promo candidates, and admin promo insight).
 *
 * **SECURITY:** Admin / Super Admin authorization MUST be enforced by the calling
 * API route before invoking this service.
 */
export async function getCalendarMonthAnalytics(
  year: number,
  month: number
): Promise<CalendarMonthAnalytics> {
  if (
    !Number.isInteger(year) ||
    year < CALENDAR_MIN_YEAR ||
    year > CALENDAR_MAX_YEAR
  ) {
    throw new Error(
      `Năm không hợp lệ. Chỉ hỗ trợ trong khoảng ${CALENDAR_MIN_YEAR}–${CALENDAR_MAX_YEAR}.`
    );
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error('Tháng không hợp lệ. Chỉ chấp nhận giá trị từ 1 đến 12.');
  }

  const monthData = await getWeddingCalendarMonthData({
    year,
    month,
    includeAdminDetails: true,
  });

  return enrichCalendarMonthAnalyticsWithPromoInsight(monthData);
}

// ============================================================================
// SERVICE 5: SEASONAL ALBUM/PACKAGE SHOWCASE, GREEN PROMO & PRE-WEDDING COMBO
// ============================================================================

export type CalendarSeasonType = 'DRY_SEASON' | 'RAINY_SEASON';

export interface CalendarLinkedPackageSummary {
  id: string;
  name: string;
  slug: string;
  category: string;
  price: number;
  originalPrice: number | null;
  discountPercent: number;
  unit: string;
  coverImage: string;
}

export interface CalendarRecommendedAlbum {
  id: string;
  title: string;
  slug: string;
  concept: string;
  location: string;
  coverImage: string;
  views: number;
  seasonTag: 'DRY_SEASON' | 'RAINY_SEASON' | 'CEREMONY';
  linkedPackage: CalendarLinkedPackageSummary | null;
}

export interface GreenCalendarPromoOffer {
  id: string;
  code: string;
  description: string | null;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  applicableTo: string | null;
  endDate: string;
  badgeText: string;
}

export interface PreWeddingComboSuggestion {
  weddingDateKey: string;
  recommendedPreWeddingDates: AlternativeWeddingDateSuggestion[];
  suggestedAlbum: CalendarRecommendedAlbum | null;
  suggestedPackage: CalendarLinkedPackageSummary | null;
  promoOffer: GreenCalendarPromoOffer | null;
  headline: string;
}

export interface CalendarAdminPromoInsight {
  season: CalendarSeasonType;
  seasonLabel: string;
  recommendedAlbum: CalendarRecommendedAlbum | null;
  activeVouchersCount: number;
  suggestedVoucherCode: string;
  suggestedStartDate: string;
  suggestedEndDate: string;
}

export interface CalendarContextualShowcaseResult {
  season: CalendarSeasonType;
  albums: CalendarRecommendedAlbum[];
  fallbackPackage: CalendarLinkedPackageSummary | null;
}

export interface CalendarMonthCommerceBundle {
  greenPromo: GreenCalendarPromoOffer | null;
  dryOrRainySeason: CalendarSeasonType;
  showcaseByLevel: {
    HIGH: CalendarContextualShowcaseResult;
    MEDIUM: CalendarContextualShowcaseResult;
    LOW: CalendarContextualShowcaseResult;
  };
}

const VND_COMPACT_FORMATTER = new Intl.NumberFormat('vi-VN');

export function resolveVietnamWeddingSeason(month: number): CalendarSeasonType {
  return month >= 11 || month <= 4 ? 'DRY_SEASON' : 'RAINY_SEASON';
}

interface RawServicePackageLike {
  id: string;
  name: string;
  slug: string;
  category: string;
  price: number | { toNumber?: () => number } | string;
  originalPrice?: number | { toNumber?: () => number } | string | null;
  unit: string;
  coverImage: string;
  published?: boolean;
  isFeatured?: boolean;
}

interface RawAlbumWithPackageLike {
  id: string;
  title: string;
  slug: string;
  concept: string;
  location: string;
  coverImage: string;
  views: number;
  featured?: boolean;
  orderIndex?: number;
  package?: RawServicePackageLike | null;
}

function toNumericPrice(
  raw: number | { toNumber?: () => number } | string | null | undefined
): number {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (typeof raw === 'string') {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof raw === 'object' && typeof raw.toNumber === 'function') {
    const n = raw.toNumber();
    return Number.isFinite(n) ? n : 0;
  }
  const fallback = Number(raw);
  return Number.isFinite(fallback) ? fallback : 0;
}

export function mapServicePackageToSummary(
  pkg: RawServicePackageLike
): CalendarLinkedPackageSummary {
  const price = Math.max(0, Math.round(toNumericPrice(pkg.price)));
  const rawOriginal =
    pkg.originalPrice !== null && pkg.originalPrice !== undefined
      ? Math.max(0, Math.round(toNumericPrice(pkg.originalPrice)))
      : null;
  const originalPrice = rawOriginal && rawOriginal > 0 ? rawOriginal : null;
  const discountPercent =
    originalPrice && price > 0 && originalPrice > price
      ? Math.round(((originalPrice - price) / originalPrice) * 100)
      : 0;

  return {
    id: pkg.id,
    name: pkg.name,
    slug: pkg.slug,
    category: pkg.category,
    price,
    originalPrice,
    discountPercent,
    unit: pkg.unit,
    coverImage: pkg.coverImage || '',
  };
}

export function formatGreenPromoBadgeText(voucher: {
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  maxDiscountAmount?: number | null;
}): string {
  if (voucher.discountType === 'PERCENT') {
    if (voucher.maxDiscountAmount && voucher.maxDiscountAmount > 0) {
      return `Giảm ${voucher.discountValue}% tối đa ${VND_COMPACT_FORMATTER.format(
        Math.round(voucher.maxDiscountAmount)
      )}đ`;
    }
    return `Giảm ${voucher.discountValue}%`;
  }
  return `Giảm ${VND_COMPACT_FORMATTER.format(Math.round(voucher.discountValue))}đ`;
}

const CEREMONY_KEYWORDS = [
  'phóng sự',
  'gia tiên',
  'vu quy',
  'thành hôn',
  'lễ cưới',
  'tiệc',
  'ballroom',
  'áo dài',
];
const DRY_SEASON_KEYWORDS = [
  'đà lạt',
  'ngoại cảnh',
  'biển',
  'hồ tràm',
  'phú quốc',
  'pre-wedding',
  'prewedding',
  'hoàng hôn',
  'phim trường',
];
const RAINY_SEASON_KEYWORDS = [
  'studio',
  'hàn quốc',
  'minimal',
  'haute',
  'luxury',
  'phim trường',
  'trong nhà',
  'classic',
];

function matchPublishedPackageForContext(
  packages: CalendarLinkedPackageSummary[],
  preferredCategories: string[],
  conceptHint?: string
): CalendarLinkedPackageSummary | null {
  if (packages.length === 0) return null;

  const hintLower = (conceptHint || '').toLowerCase();
  if (hintLower) {
    const byHint = packages.find((pkg) => {
      const cat = pkg.category.toUpperCase();
      if (
        (hintLower.includes('phóng sự') ||
          hintLower.includes('gia tiên') ||
          hintLower.includes('lễ cưới')) &&
        cat.includes('WEDDING_DAY')
      ) {
        return true;
      }
      if (hintLower.includes('studio') && cat.includes('STUDIO')) {
        return true;
      }
      if (
        (hintLower.includes('ngoại cảnh') ||
          hintLower.includes('đà lạt') ||
          hintLower.includes('pre-wedding') ||
          hintLower.includes('prewedding')) &&
        cat.includes('PRE_WEDDING')
      ) {
        return true;
      }
      return false;
    });
    if (byHint) return byHint;
  }

  for (const preferred of preferredCategories) {
    const matched = packages.find((pkg) =>
      pkg.category.toUpperCase().includes(preferred)
    );
    if (matched) return matched;
  }

  return packages[0] ?? null;
}

export function selectContextualShowcaseFromData(params: {
  month: number;
  demandLevel: DemandLevel;
  isTetBreak?: boolean;
  limit?: number;
  albums: RawAlbumWithPackageLike[];
  packages: RawServicePackageLike[];
}): CalendarContextualShowcaseResult {
  const { month, demandLevel, limit = 3, albums, packages } = params;
  const season = resolveVietnamWeddingSeason(month);
  const safeLimit = Math.max(1, Math.min(10, Math.floor(limit)));

  const isCeremonyFocus = demandLevel === 'HIGH';
  const seasonTag: 'DRY_SEASON' | 'RAINY_SEASON' | 'CEREMONY' = isCeremonyFocus
    ? 'CEREMONY'
    : season;

  const keywords = isCeremonyFocus
    ? CEREMONY_KEYWORDS
    : season === 'DRY_SEASON'
      ? DRY_SEASON_KEYWORDS
      : RAINY_SEASON_KEYWORDS;

  const preferredCategories = isCeremonyFocus
    ? ['WEDDING_DAY', 'PRE_WEDDING', 'STUDIO_CONCEPT']
    : season === 'DRY_SEASON'
      ? ['PRE_WEDDING', 'STUDIO_CONCEPT', 'WEDDING_DAY']
      : ['STUDIO_CONCEPT', 'PRE_WEDDING', 'WEDDING_DAY'];

  const activePackageSummaries = packages
    .filter((pkg) => pkg.published !== false)
    .map(mapServicePackageToSummary);

  const validAlbums = albums.filter(
    (album) => Boolean(album.coverImage && album.coverImage.trim().length > 0)
  );

  const scored = validAlbums.map((album) => {
    const hay = `${album.title} ${album.concept || ''} ${album.location || ''}`.toLowerCase();
    let matchCount = 0;
    for (const kw of keywords) {
      if (hay.includes(kw)) matchCount += 1;
    }
    return { album, matchCount };
  });

  scored.sort((a, b) => {
    if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
    const featDiff = Number(Boolean(b.album.featured)) - Number(Boolean(a.album.featured));
    if (featDiff !== 0) return featDiff;
    if ((b.album.views ?? 0) !== (a.album.views ?? 0)) {
      return (b.album.views ?? 0) - (a.album.views ?? 0);
    }
    return (a.album.orderIndex ?? 0) - (b.album.orderIndex ?? 0);
  });

  const recommendedAlbums: CalendarRecommendedAlbum[] = scored
    .slice(0, safeLimit)
    .map(({ album }) => {
      const directLinked =
        album.package && album.package.published !== false
          ? mapServicePackageToSummary(album.package)
          : null;

      const linkedPackage =
        directLinked ||
        matchPublishedPackageForContext(
          activePackageSummaries,
          preferredCategories,
          `${album.concept} ${album.location}`
        );

      return {
        id: album.id,
        title: album.title,
        slug: album.slug,
        concept: album.concept,
        location: album.location,
        coverImage: album.coverImage,
        views: album.views,
        seasonTag,
        linkedPackage,
      };
    });

  const fallbackPackage =
    recommendedAlbums[0]?.linkedPackage ||
    matchPublishedPackageForContext(activePackageSummaries, preferredCategories);

  return {
    season,
    albums: recommendedAlbums,
    fallbackPackage,
  };
}

export async function getCalendarContextualShowcase(params: {
  month: number;
  demandLevel: DemandLevel;
  isTetBreak?: boolean;
  limit?: number;
}): Promise<CalendarContextualShowcaseResult> {
  let albums;
  let packages;
  try {
    [albums, packages] = await Promise.all([
      prisma.album.findMany({
        where: {
          published: true,
          coverImage: { not: '' },
        },
        include: {
          package: true,
        },
        orderBy: [{ featured: 'desc' }, { views: 'desc' }, { orderIndex: 'asc' }],
        take: 30,
      }),
      prisma.servicePackage.findMany({
        where: {
          published: true,
        },
        orderBy: [{ isFeatured: 'desc' }, { price: 'asc' }],
        take: 20,
      }),
    ]);
  } catch (error) {
    console.error('[wedding-calendar] getCalendarContextualShowcase failed:', error);
    throw error;
  }

  return selectContextualShowcaseFromData({
    month: params.month,
    demandLevel: params.demandLevel,
    isTetBreak: params.isTetBreak,
    limit: params.limit,
    albums,
    packages,
  });
}

interface RawVoucherLike {
  id: string;
  code: string;
  description: string | null;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  startDate: Date;
  endDate: Date;
  usageLimit: number;
  usedCount: number;
  applicableTo: string | null;
  isActive: boolean;
}

export function selectBestGreenCalendarPromo(
  vouchers: RawVoucherLike[],
  now: Date = new Date()
): GreenCalendarPromoOffer | null {
  const nowMs = now.getTime();
  const eligible = vouchers.filter(
    (v) =>
      v.isActive &&
      v.startDate.getTime() <= nowMs &&
      v.endDate.getTime() >= nowMs &&
      (v.usageLimit <= 0 || v.usedCount < v.usageLimit)
  );

  if (eligible.length === 0) return null;

  const scorePromoRelevance = (v: RawVoucherLike): number => {
    const hay = `${v.code} ${v.description || ''} ${v.applicableTo || ''}`.toLowerCase();
    if (
      hay.includes('xanh') ||
      hay.includes('pre-wedding') ||
      hay.includes('prewedding') ||
      hay.includes('pre_wedding') ||
      hay.includes('studio')
    ) {
      return 30;
    }
    if (!v.applicableTo || v.applicableTo.trim().toUpperCase() === 'ALL') {
      return 15;
    }
    return 5;
  };

  const estimateDiscountStrength = (v: RawVoucherLike): number => {
    if (v.discountType === 'FIXED') return v.discountValue;
    const referenceSubtotal = 15_000_000;
    const rawPct = Math.round((referenceSubtotal * v.discountValue) / 100);
    if (v.maxDiscountAmount && v.maxDiscountAmount > 0) {
      return Math.min(rawPct, v.maxDiscountAmount);
    }
    return rawPct;
  };

  eligible.sort((a, b) => {
    const relDiff = scorePromoRelevance(b) - scorePromoRelevance(a);
    if (relDiff !== 0) return relDiff;
    const strengthDiff = estimateDiscountStrength(b) - estimateDiscountStrength(a);
    if (strengthDiff !== 0) return strengthDiff;
    return a.endDate.getTime() - b.endDate.getTime();
  });

  const best = eligible[0];
  return {
    id: best.id,
    code: best.code,
    description: best.description,
    discountType: best.discountType,
    discountValue: best.discountValue,
    minOrderAmount: best.minOrderAmount,
    maxDiscountAmount: best.maxDiscountAmount,
    applicableTo: best.applicableTo,
    endDate: best.endDate.toISOString(),
    badgeText: formatGreenPromoBadgeText(best),
  };
}

export async function getActiveGreenCalendarPromo(
  now: Date = new Date()
): Promise<GreenCalendarPromoOffer | null> {
  let vouchers;
  try {
    vouchers = await prisma.voucher.findMany({
      where: {
        isActive: true,
        startDate: { lte: now },
        endDate: { gte: now },
      },
      orderBy: [{ endDate: 'asc' }],
      take: 50,
    });
  } catch (error) {
    console.error('[wedding-calendar] getActiveGreenCalendarPromo failed:', error);
    throw error;
  }

  return selectBestGreenCalendarPromo(vouchers, now);
}

export async function getCalendarMonthCommerceBundle(
  month: number,
  now: Date = new Date()
): Promise<CalendarMonthCommerceBundle> {
  let albums;
  let packages;
  let vouchers;

  try {
    [albums, packages, vouchers] = await Promise.all([
      prisma.album.findMany({
        where: {
          published: true,
          coverImage: { not: '' },
        },
        include: {
          package: true,
        },
        orderBy: [{ featured: 'desc' }, { views: 'desc' }, { orderIndex: 'asc' }],
        take: 30,
      }),
      prisma.servicePackage.findMany({
        where: {
          published: true,
        },
        orderBy: [{ isFeatured: 'desc' }, { price: 'asc' }],
        take: 20,
      }),
      prisma.voucher.findMany({
        where: {
          isActive: true,
          startDate: { lte: now },
          endDate: { gte: now },
        },
        orderBy: [{ endDate: 'asc' }],
        take: 50,
      }),
    ]);
  } catch (error) {
    console.error('[wedding-calendar] getCalendarMonthCommerceBundle failed:', error);
    throw error;
  }

  const dryOrRainySeason = resolveVietnamWeddingSeason(month);
  const greenPromo = selectBestGreenCalendarPromo(vouchers, now);

  return {
    greenPromo,
    dryOrRainySeason,
    showcaseByLevel: {
      HIGH: selectContextualShowcaseFromData({
        month,
        demandLevel: 'HIGH',
        limit: 3,
        albums,
        packages,
      }),
      MEDIUM: selectContextualShowcaseFromData({
        month,
        demandLevel: 'MEDIUM',
        limit: 3,
        albums,
        packages,
      }),
      LOW: selectContextualShowcaseFromData({
        month,
        demandLevel: 'LOW',
        limit: 3,
        albums,
        packages,
      }),
    },
  };
}

export function computePreWeddingComboWindow(
  weddingDateKey: string,
  now: Date = new Date()
): { effectiveStart: string; rawEnd: string } | null {
  const normalizedWeddingKey = parseStrictDateKey(weddingDateKey);
  const rawStart = addDaysToDateKey(normalizedWeddingKey, -60);
  const rawEnd = addDaysToDateKey(normalizedWeddingKey, -30);
  const tomorrowKey = addDaysToDateKey(getTodayVietnamParts(now).dateKey, 1);

  if (rawEnd < tomorrowKey) {
    return null;
  }

  const effectiveStart = rawStart < tomorrowKey ? tomorrowKey : rawStart;
  return { effectiveStart, rawEnd };
}

export async function suggestPreWeddingComboDates(
  weddingDateKey: string,
  options?: {
    preloadedMonths?: Map<string, WeddingCalendarMonthSummary>;
    limit?: number;
    now?: Date;
  }
): Promise<PreWeddingComboSuggestion | null> {
  const normalizedWeddingKey = parseStrictDateKey(weddingDateKey);
  const nowDate = options?.now ?? new Date();
  const window = computePreWeddingComboWindow(normalizedWeddingKey, nowDate);
  if (!window) {
    return null;
  }

  const { effectiveStart, rawEnd } = window;
  const rawLimit = options?.limit ?? 3;
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(10, Math.floor(rawLimit)))
    : 3;

  const monthPairs = getMonthPairsInRange(effectiveStart, rawEnd);
  if (monthPairs.length === 0) return null;

  const monthCache = new Map<string, WeddingCalendarMonthSummary>(
    options?.preloadedMonths ? options.preloadedMonths.entries() : []
  );

  const missingPairs = monthPairs.filter(
    ({ year, month }) => !monthCache.has(getMonthMapKey(year, month))
  );

  if (missingPairs.length > 0) {
    const loaded = await Promise.all(
      missingPairs.map(({ year, month }) =>
        getWeddingCalendarMonthData({
          year,
          month,
          includeAdminDetails: false,
          now: nowDate,
        })
      )
    );
    for (const summary of loaded) {
      monthCache.set(getMonthMapKey(summary.year, summary.month), summary);
    }
  }

  const candidates: Array<{ day: WeddingCalendarDay; dayOffset: number }> = [];
  for (const { year, month } of monthPairs) {
    const summary = monthCache.get(getMonthMapKey(year, month));
    if (!summary) continue;
    for (const day of summary.days) {
      if (day.dateKey < effectiveStart || day.dateKey > rawEnd) continue;
      if (day.isPast || day.isTetBreak) continue;
      const effectiveAvail = day.availableSlots ?? day.remainingSlots;
      if (day.maxSlots <= 0 || effectiveAvail <= 0) continue;
      if (day.demandLevel !== 'LOW') continue;
      candidates.push({
        day,
        dayOffset: diffDaysBetweenKeys(normalizedWeddingKey, day.dateKey),
      });
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  const getAuspiciousTier = (day: WeddingCalendarDay): number => {
    const isTaboo = Boolean(day.isTamNuong || day.isNguyetKy);
    if (!isTaboo && day.lunar.isHoangDao) return 0;
    if (!isTaboo) return 1;
    if (day.lunar.isHoangDao) return 2;
    return 3;
  };

  candidates.sort((a, b) => {
    const tierDiff = getAuspiciousTier(a.day) - getAuspiciousTier(b.day);
    if (tierDiff !== 0) return tierDiff;
    const scoreDiff = (a.day.demandScore ?? 0) - (b.day.demandScore ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    const idealDiffA = Math.abs(Math.abs(a.dayOffset) - 45);
    const idealDiffB = Math.abs(Math.abs(b.dayOffset) - 45);
    if (idealDiffA !== idealDiffB) return idealDiffA - idealDiffB;
    return a.day.dateKey.localeCompare(b.day.dateKey);
  });

  const recommendedPreWeddingDates: AlternativeWeddingDateSuggestion[] = candidates
    .slice(0, limit)
    .map(({ day, dayOffset }) => {
      const effectiveAvail = day.availableSlots ?? day.remainingSlots;
      const daysBefore = Math.abs(dayOffset);
      const parts = ['Lịch Xanh thoáng ekip'];
      if (day.lunar.isHoangDao && !day.isTamNuong && !day.isNguyetKy) {
        parts.push('Ngày Hoàng Đạo');
      }
      parts.push(`trước lễ cưới ${daysBefore} ngày`);
      parts.push(`còn ${effectiveAvail}/${day.maxSlots} ekip`);
      return {
        dateKey: day.dateKey,
        dayOffset,
        demandLevel: day.demandLevel,
        demandScore: day.demandScore ?? 0,
        remainingSlots: effectiveAvail,
        maxSlots: day.maxSlots,
        lunarLabel: day.lunar.fullLabel,
        isHoangDao: day.lunar.isHoangDao,
        advice: day.advice,
        reason: parts.join(' • '),
      };
    });

  const firstPreMonth = parseDateKeyParts(recommendedPreWeddingDates[0].dateKey).month;
  const [showcase, promoOffer] = await Promise.all([
    getCalendarContextualShowcase({
      month: firstPreMonth,
      demandLevel: 'LOW',
      limit: 1,
    }),
    getActiveGreenCalendarPromo(nowDate),
  ]);

  const suggestedAlbum = showcase.albums[0] ?? null;
  const suggestedPackage = suggestedAlbum?.linkedPackage ?? showcase.fallbackPackage;
  const { year: wy, month: wm, day: wd } = parseDateKeyParts(normalizedWeddingKey);
  const weddingDisplay = formatDisplayDate(wy, wm, wd);

  return {
    weddingDateKey: normalizedWeddingKey,
    recommendedPreWeddingDates,
    suggestedAlbum,
    suggestedPackage,
    promoOffer,
    headline: `Gợi ý chụp Pre-Wedding Lịch Xanh trước lễ cưới ${weddingDisplay} (30–60 ngày)`,
  };
}
