import { prisma } from '@/lib/prisma';
import {
  BOOKED_LEAD_STATUSES,
  CONFIRMED_ORDER_STATUSES,
  buildWeddingCalendarMonth,
  pad2,
  parseFlexibleDateKey,
  type CalendarBookingRef,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

const LEAD_QUERY_TAKE_LIMIT = 600;
const ORDER_QUERY_TAKE_LIMIT = 400;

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
 * Group Leads and Orders by dateKey for a target month and deduplicate
 * `LeadBooking(BOOKED)` records that match a confirmed `Order` for the same customer on the same date.
 */
export function buildBookingsByDateForMonth(params: {
  year: number;
  month: number;
  leads: CalendarLeadRecord[];
  orders: CalendarOrderRecord[];
}): Record<string, CalendarBookingRef[]> {
  const { year, month, leads, orders } = params;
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

    const dedupedRefs: CalendarBookingRef[] = [];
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
          // Confirmed Order is the primary slot record for this customer on this date
          continue;
        }
      }

      dedupedRefs.push(entry.ref);
    }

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
  const albums = await prisma.album
    .findMany({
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
    })
    .catch(() => []);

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
}): Promise<WeddingCalendarMonthSummary> {
  const { year, month, includeAdminDetails = false } = params;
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

  const bookingsByDate = buildBookingsByDateForMonth({
    year,
    month,
    leads,
    orders,
  });

  return buildWeddingCalendarMonth({
    year,
    month,
    overrides,
    bookingsByDate,
    includeAdminDetails,
  });
}
