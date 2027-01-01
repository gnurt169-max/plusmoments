/**
 * PlusMoments Vietnamese Lunar & Auspicious Wedding Demand Calendar Engine
 * Pure TypeScript — Zero External API Dependency — Timezone: Asia/Ho_Chi_Minh (UTC+7)
 */

export type DemandLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'FULL';

export const PENDING_HOLD_TTL_MINUTES = 15;
export const PENDING_HOLD_TTL_MS = PENDING_HOLD_TTL_MINUTES * 60 * 1000;

export const CONFIRMED_ORDER_STATUSES = new Set<string>([
  'PAID',
  'IN_PROGRESS',
  'COMPLETED',
]);

export const BOOKED_LEAD_STATUSES = new Set<string>(['BOOKED']);

export function isConfirmedBookingRef(
  ref: Pick<CalendarBookingRef, 'type' | 'status'>
): boolean {
  const normalizedStatus = ref.status?.trim().toUpperCase() || '';
  if (ref.type === 'ORDER') {
    return CONFIRMED_ORDER_STATUSES.has(normalizedStatus);
  }
  if (ref.type === 'LEAD') {
    return BOOKED_LEAD_STATUSES.has(normalizedStatus);
  }
  return false;
}

export interface LunarDateInfo {
  lunarDay: number;
  lunarMonth: number;
  lunarYear: number;
  isLeapMonth: boolean;
  jdn: number;
  canChiYear: string;
  canChiMonth: string;
  canChiDay: string;
  isHoangDao: boolean;
  shortLabel: string; // e.g. "1/10", "15/10", "22"
  fullLabel: string; // e.g. "15/10 Âm lịch (Bính Ngọ)"
}

export interface CalendarDayOverrideInput {
  dateKey: string;
  demandLevel: string;
  customLabel?: string | null;
  maxSlots?: number;
  adminNote?: string | null;
}

export interface CalendarBookingRef {
  id: string;
  type: 'ORDER' | 'LEAD';
  customerName: string;
  phone: string;
  packageName?: string | null;
  status: string;
  orderCode?: string | null;
  amount?: number | null;
  notes?: string | null;
  createdAt?: string | null;
}

export type WeddingCalendarBookingRef = CalendarBookingRef;

export interface DemandScoreReason {
  label: string;
  delta: number;
}

export interface WeddingCalendarDay {
  dateKey: string; // "YYYY-MM-DD"
  displayDate: string; // "DD/MM/YYYY"
  day: number;
  month: number;
  year: number;
  dayOfWeek: number; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  isToday: boolean;
  isPast: boolean;
  isWeekend: boolean;
  lunar: LunarDateInfo;
  holidayLabel: string | null;
  auspiciousLabel: string | null;
  badgeLabel: string | null;
  shortCellTag: string | null; // Guaranteed 1-2 word micro-badge ("Đại Cát", "Mùng 1", "Rằm", "Lễ", "Kín", "Tạm đóng", "Nghỉ Tết")
  demandLevel: DemandLevel;
  defaultDemandLevel: DemandLevel;
  demandScore?: number;
  scoreReasons?: DemandScoreReason[];
  isTamNuong?: boolean;
  isNguyetKy?: boolean;
  isTetBreak?: boolean;
  isOverridden: boolean;
  customLabel: string | null;
  maxSlots: number;
  bookedCount: number;
  pendingCount?: number;
  activeHoldCount?: number;
  leadCount: number;
  remainingSlots: number;
  availableSlots?: number;
  holdExpiresAt?: string | null;
  advice: string;
  conceptSuggestion: string;
  adminNote?: string | null;
  bookings?: CalendarBookingRef[];
}

export interface WeddingCalendarMonthSummary {
  year: number;
  month: number; // 1-12
  monthLabel: string;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  fullCount: number;
  totalBooked: number;
  totalLeads: number;
  days: WeddingCalendarDay[];
}

export const WEEKDAY_FULL_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
] as const;

export const DEMAND_META: Record<
  DemandLevel,
  {
    label: string;
    shortLabel: string;
    description: string;
    hex: string;
    cellBg: string;
    cellBorder: string;
    dayNumberColor: string;
    badgeBg: string;
    badgeText: string;
    dotBg: string;
    textAccent: string;
  }
> = {
  HIGH: {
    label: 'Lịch Đỏ — Cao Điểm',
    shortLabel: 'Lịch Đỏ',
    description: 'Ngày đại cát / Cao điểm — Nên giữ lịch sớm',
    hex: '#9B2C2C',
    cellBg: 'bg-[#FDF4F4] hover:bg-[#FCEAEA]',
    cellBorder: 'border-[#9B2C2C]/25',
    dayNumberColor: 'text-[#8B1E1E]',
    badgeBg: 'bg-[#FDF4F4] border border-[#9B2C2C]/30',
    badgeText: 'text-[#8B1E1E]',
    dotBg: 'bg-[#9B2C2C]',
    textAccent: 'text-[#8B1E1E]',
  },
  MEDIUM: {
    label: 'Lịch Cam — Ngày Tốt',
    shortLabel: 'Lịch Cam',
    description: 'Cuối tuần / Ngày tốt — Nhu cầu khá cao',
    hex: '#B7791F',
    cellBg: 'bg-[#FAF3E8] hover:bg-[#F5E9D6]',
    cellBorder: 'border-[#B7791F]/25',
    dayNumberColor: 'text-[#7C4D12]',
    badgeBg: 'bg-[#FAF3E8] border border-[#B7791F]/35',
    badgeText: 'text-[#7C4D12]',
    dotBg: 'bg-[#B7791F]',
    textAccent: 'text-[#7C4D12]',
  },
  LOW: {
    label: 'Lịch Xanh — Thoáng Ekip',
    shortLabel: 'Lịch Xanh',
    description: 'Ngày thoáng — Chụp Pre-wedding lý tưởng',
    hex: '#2F6F5E',
    cellBg: 'bg-[#F2F7F5] hover:bg-[#E7F1ED]',
    cellBorder: 'border-[#2F6F5E]/20',
    dayNumberColor: 'text-[#1E4D40]',
    badgeBg: 'bg-[#F2F7F5] border border-[#2F6F5E]/30',
    badgeText: 'text-[#1E4D40]',
    dotBg: 'bg-[#2F6F5E]',
    textAccent: 'text-[#1E4D40]',
  },
  FULL: {
    label: 'Đã Kín Lịch',
    shortLabel: 'Kín Lịch',
    description: 'Đã nhận đủ ekip trong ngày',
    hex: '#44403C',
    cellBg: 'bg-[#EFECE6] hover:bg-[#E7E3DC]',
    cellBorder: 'border-[#1C1917]/10',
    dayNumberColor: 'text-[#8C8275] line-through',
    badgeBg: 'bg-[#EFECE6] border border-[#1C1917]/15',
    badgeText: 'text-[#57534E]',
    dotBg: 'bg-[#44403C]',
    textAccent: 'text-[#57534E]',
  },
};

// ============================================================================
// 1. VIETNAMESE ASTRONOMICAL LUNAR CALENDAR ENGINE (HỒ NGỌC ĐỨC, UTC+7)
// ============================================================================

const PI = Math.PI;
const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

// Standard Vietnamese Hoàng Đạo Chi indices (0=Tý .. 11=Hợi) grouped by Lunar Month (1..12)
// Thanh Long, Minh Đường, Kim Quỹ, Bảo Quang, Ngọc Đường, Tư Mệnh
const HOANG_DAO_CHI_BY_LUNAR_MONTH: Record<number, number[]> = {
  1: [0, 1, 4, 5, 7, 10],
  7: [0, 1, 4, 5, 7, 10],
  2: [2, 3, 6, 7, 9, 0],
  8: [2, 3, 6, 7, 9, 0],
  3: [4, 5, 8, 9, 11, 2],
  9: [4, 5, 8, 9, 11, 2],
  4: [6, 7, 10, 11, 1, 4],
  10: [6, 7, 10, 11, 1, 4],
  5: [8, 9, 0, 1, 3, 6],
  11: [8, 9, 0, 1, 3, 6],
  6: [10, 11, 2, 3, 5, 8],
  12: [10, 11, 2, 3, 5, 8],
};

function INT(d: number): number {
  return Math.floor(d);
}

export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = INT((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    INT((153 * m + 2) / 5) +
    365 * y +
    INT(y / 4) -
    INT(y / 100) +
    INT(y / 400) -
    32045;
  if (jd < 2299161) {
    jd = dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - 32083;
  }
  return jd;
}

function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  let deltat: number;
  if (T < -11) {
    deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
  } else {
    deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
  }
  return Jd1 + C1 - deltat;
}

function getNewMoonDay(k: number, timeZone: number): number {
  return INT(newMoon(k) + 0.5 + timeZone / 24);
}

function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = L0 + DL;
  L = L * dr;
  L = L - PI * 2 * INT(L / (PI * 2));
  return L;
}

function getSunLongitude(dayNumber: number, timeZone: number): number {
  return INT((sunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 6);
}

function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = INT(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitude(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

export function convertSolarToLunar(
  dd: number,
  mm: number,
  yy: number,
  timeZone = 7
): LunarDateInfo {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = INT((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = INT((monthStart - a11) / 29);
  let isLeapMonth = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        isLeapMonth = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }

  const yearCanIdx = (lunarYear + 6) % 10;
  const canChiYear = `${CAN[yearCanIdx]} ${CHI[(lunarYear + 8) % 12]}`;
  // Ngũ Hổ Độn rule for Vietnamese Lunar Month Can Chi (Month 1 = Dần = index 2)
  const monthCanIdx = (yearCanIdx * 2 + 2 + (lunarMonth - 1)) % 10;
  const monthChiIdx = (lunarMonth + 1) % 12;
  const canChiMonth = `${CAN[monthCanIdx]} ${CHI[monthChiIdx]}`;
  const dayCanIdx = (dayNumber + 9) % 10;
  const dayChiIdx = (dayNumber + 1) % 12;
  const canChiDay = `${CAN[dayCanIdx]} ${CHI[dayChiIdx]}`;
  const isHoangDao = (HOANG_DAO_CHI_BY_LUNAR_MONTH[lunarMonth] || []).includes(dayChiIdx);

  const leapSuffix = isLeapMonth ? 'N' : '';
  const shortLabel = `${lunarDay}/${lunarMonth}${leapSuffix}`;
  const fullLabel = `${lunarDay}/${lunarMonth}${isLeapMonth ? ' nhuận' : ''} Âm lịch`;

  return {
    lunarDay,
    lunarMonth,
    lunarYear,
    isLeapMonth,
    jdn: dayNumber,
    canChiYear,
    canChiMonth,
    canChiDay,
    isHoangDao,
    shortLabel,
    fullLabel,
  };
}

// ============================================================================
// 2. HOLIDAYS, LUCKY DATES & WEIGHTED DEMAND SCORING ENGINE
// ============================================================================

const TAM_NUONG_LUNAR_DAYS = new Set<number>([3, 7, 13, 18, 22, 27]);
const NGUYET_KY_LUNAR_DAYS = new Set<number>([5, 14, 23]);
const PEAK_WEDDING_LUNAR_MONTHS = new Set<number>([9, 10, 11, 12, 1, 2, 3]);

const SOLAR_HOLIDAYS: Record<string, string> = {
  '01-01': 'Tết Dương Lịch',
  '14-02': 'Lễ Tình Nhân 14/2',
  '08-03': 'Quốc Tế Phụ Nữ 8/3',
  '30-04': 'Lễ 30/4',
  '01-05': 'Quốc Tế Lao Động 1/5',
  '02-09': 'Quốc Khánh 2/9',
  '20-10': 'Phụ Nữ Việt Nam 20/10',
  '24-12': 'Đêm Giáng Sinh',
  '25-12': 'Lễ Giáng Sinh',
};

const LUCKY_DOUBLE_DATES: Record<string, string> = {
  '14-02': 'Ngày Đôi Valentine 14/02',
  '08-08': 'Ngày Số Đẹp 08/08',
  '09-09': 'Ngày Số Đẹp 09/09',
  '10-10': 'Ngày Đẹp Thập Toàn 10/10',
  '11-11': 'Ngày Số Đẹp 11/11',
  '12-12': 'Ngày Đại Cát 12/12',
};

function getLunarEventLabel(lunar: LunarDateInfo): string | null {
  if (lunar.isLeapMonth) {
    if (lunar.lunarDay === 1) return 'Mùng 1 nhuận';
    if (lunar.lunarDay === 15) return 'Rằm nhuận';
    return null;
  }
  if (lunar.lunarMonth === 1 && lunar.lunarDay === 1) return 'Mùng 1 Tết Nguyên Đán';
  if (lunar.lunarMonth === 1 && lunar.lunarDay === 2) return 'Mùng 2 Tết Nguyên Đán';
  if (lunar.lunarMonth === 1 && lunar.lunarDay === 3) return 'Mùng 3 Tết Nguyên Đán';
  if (lunar.lunarMonth === 1 && lunar.lunarDay === 15) return 'Rằm Tháng Giêng';
  if (lunar.lunarMonth === 3 && lunar.lunarDay === 10) return 'Giỗ Tổ Hùng Vương';
  if (lunar.lunarMonth === 7 && lunar.lunarDay === 15) return 'Lễ Vu Lan';
  if (lunar.lunarMonth === 8 && lunar.lunarDay === 15) return 'Tết Trung Thu';
  if (lunar.lunarDay === 1) return `Mùng 1 tháng ${lunar.lunarMonth} ÂL`;
  if (lunar.lunarDay === 15) return `Rằm tháng ${lunar.lunarMonth} ÂL`;
  return null;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function formatDisplayDate(year: number, month: number, day: number): string {
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

const VIETNAM_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

function sanitizeLabelText(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[✦✨★☆🌟]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || null;
}

function formatShortCustomTag(customLabel: string): string | null {
  const cleaned = customLabel
    .replace(/[✦✨★☆🌟]/g, '')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return null;

  const words = cleaned.split(' ').filter(Boolean);
  if (words.length === 0) return null;

  const twoWords = words
    .slice(0, 2)
    .join(' ')
    .replace(/[^\p{L}\p{N}\s]+$/gu, '')
    .trim();
  if (twoWords.length <= 12) {
    return twoWords;
  }

  const firstWord = words[0].replace(/[^\p{L}\p{N}]+$/gu, '').trim();
  if (firstWord.length <= 12) {
    return firstWord;
  }

  return firstWord.slice(0, 12).trim();
}

export function getTodayVietnamParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  dateKey: string;
} {
  const dateKey = VIETNAM_DATE_FORMATTER.format(now); // YYYY-MM-DD
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, month: m, day: d, dateKey };
}

/**
 * Safely parse user-entered wedding/shoot date strings into canonical "YYYY-MM-DD"
 * Supports: "2026-12-12", "12/12/2026", "12-12-2026", "12.12.2026", ISO strings with timezone
 */
export function parseFlexibleDateKey(raw?: string | Date | null): string | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    return VIETNAM_DATE_FORMATTER.format(raw);
  }

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. Full ISO datetime with explicit timezone (Z or +/-HH:MM or +/-HHMM) -> convert to Asia/Ho_Chi_Minh
  const isoDateTimeWithTzMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:?\d{2})$/i
  );
  if (isoDateTimeWithTzMatch) {
    const rawYear = Number(isoDateTimeWithTzMatch[1]);
    const rawMonth = Number(isoDateTimeWithTzMatch[2]);
    const rawDay = Number(isoDateTimeWithTzMatch[3]);
    if (!isValidCalendarDate(rawYear, rawMonth, rawDay)) {
      return null;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }
    const vnDateKey = VIETNAM_DATE_FORMATTER.format(parsed);
    const vnYear = Number(vnDateKey.slice(0, 4));
    if (vnYear >= 2020 && vnYear <= 2040) {
      return vnDateKey;
    }
    return null;
  }

  // 2. Plain date tokens (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY) with non-digit boundaries
  // Scan in order of appearance and return the first valid calendar date in 2020..2040
  const dateTokenRegex =
    /(?<!\d)(?:(\d{4})([-/.])(\d{1,2})([-/.])(\d{1,2})|(\d{1,2})([-/.])(\d{1,2})([-/.])(\d{4}))(?!\d)/g;

  for (const match of trimmed.matchAll(dateTokenRegex)) {
    let year: number;
    let month: number;
    let day: number;
    let sep1: string;
    let sep2: string;

    if (match[1]) {
      year = Number(match[1]);
      sep1 = match[2];
      month = Number(match[3]);
      sep2 = match[4];
      day = Number(match[5]);
    } else {
      day = Number(match[6]);
      sep1 = match[7];
      month = Number(match[8]);
      sep2 = match[9];
      year = Number(match[10]);
    }

    if (sep1 !== sep2) continue;
    if (year >= 2020 && year <= 2040 && isValidCalendarDate(year, month, day)) {
      return formatDateKey(year, month, day);
    }
  }

  return null;
}

function getConceptSuggestion(
  month: number,
  level: DemandLevel,
  isWeekend: boolean,
  isPast: boolean,
  maxSlots: number,
  isTetBreak: boolean,
  isHeld: boolean
): string {
  if (isPast) {
    return 'Ngày đã qua — chọn ngày sắp tới để xem gợi ý concept phù hợp theo mùa.';
  }
  if (level === 'FULL' && maxSlots === 0) {
    return 'Studio tạm ngưng nhận lịch ngày này — hai bạn có thể chọn ngày kế cận còn trống ekip.';
  }
  if (level === 'FULL') {
    return 'Ekip đã kín lịch — bạn có thể chọn ngày kề cận hoặc chụp Pre-wedding Studio trong tuần để nhận trọn ánh sáng đẹp.';
  }
  if (isTetBreak) {
    return 'Studio nghỉ Tết Nguyên Đán (Mùng 1–3) — hai bạn có thể chọn lịch từ Mùng 4 trở đi để chụp Du xuân hoặc Pre-wedding.';
  }
  if (isHeld) {
    return `Suất ekip cuối đang tạm giữ ${PENDING_HOLD_TTL_MINUTES} phút chờ thanh toán VietQR — hai bạn có thể chờ hết giờ giữ chỗ hoặc tham khảo ngày Lịch Xanh liền kề.`;
  }

  const isDrySeason = month >= 11 || month <= 4;

  if (level === 'LOW') {
    if (isDrySeason) {
      return 'Ngoại cảnh Đà Lạt, Biển Hồ Tràm / Phú Quốc hoặc Phim trường ánh sáng tự nhiên — thời tiết mùa khô trong trẻo, không gian riêng tư.';
    }
    return 'Studio Hàn Quốc Minimalism, Haute Couture hoặc Phim trường trong nhà — chủ động ánh sáng, tránh rủi ro mưa bất chợt mùa mưa.';
  }
  if (level === 'HIGH') {
    return isWeekend
      ? 'Phóng Sự Cưới Lễ Vu Quy / Thành Hôn trọn ngày — nên chốt sớm để giữ trọn Ekip Ảnh + Quay Phim đồng bộ.'
      : 'Phóng Sự Cưới & Tiệc Tối Ballroom — ngày đại cát được nhiều cặp đôi chọn tổ chức hôn lễ.';
  }
  if (isDrySeason) {
    return isWeekend
      ? 'Phóng Sự Cưới hoặc Pre-wedding Ngoại cảnh Đà Lạt / Biển Hồ Tràm / Phim trường ánh sáng tự nhiên cuối tuần — mùa khô nắng đẹp thuận lợi.'
      : 'Pre-wedding Ngoại cảnh hoặc Phim trường ánh sáng tự nhiên trong ngày — thời tiết mùa khô dễ sắp xếp khung giờ.';
  }
  return isWeekend
    ? 'Phóng Sự Cưới hoặc Pre-wedding Studio Hàn Quốc Minimalism / Phim trường trong nhà cuối tuần — tránh rủi ro mưa bất chợt.'
    : 'Chụp Pre-wedding Studio Haute Couture hoặc Phim trường trong nhà — chủ động lịch trình, an toàn trước thời tiết mùa mưa.';
}

function calculateDemandScore(params: {
  bookedCount: number;
  maxSlots: number;
  leadCount: number;
  dayOfWeek: number;
  lunar: LunarDateInfo;
  luckyDouble: string | null;
  solarHoliday: string | null;
  isPeakWeddingSeason: boolean;
  isTetBreak: boolean;
  isTamNuong: boolean;
  isNguyetKy: boolean;
}): { score: number; reasons: DemandScoreReason[] } {
  const {
    bookedCount,
    maxSlots,
    leadCount,
    dayOfWeek,
    lunar,
    luckyDouble,
    solarHoliday,
    isPeakWeddingSeason,
    isTetBreak,
    isTamNuong,
    isNguyetKy,
  } = params;

  if (isTetBreak) {
    return {
      score: 0,
      reasons: [{ label: 'Nghỉ Tết Nguyên Đán (Mùng 1–3)', delta: 0 }],
    };
  }

  let rawScore = 0;
  const reasons: DemandScoreReason[] = [];

  if (bookedCount > 0) {
    const delta = Math.min(75, bookedCount * 25);
    rawScore += delta;
    reasons.push({ label: `${bookedCount} đơn đã chốt`, delta });
  }

  if (maxSlots >= 2 && bookedCount > 0 && maxSlots - bookedCount === 1) {
    rawScore += 15;
    reasons.push({ label: 'Chỉ còn 1 suất ekip cuối', delta: 15 });
  }

  if (leadCount > 0) {
    const delta = Math.min(30, leadCount * 10);
    rawScore += delta;
    reasons.push({ label: `${leadCount} khách đang quan tâm`, delta });
  }

  if (lunar.isHoangDao) {
    rawScore += 25;
    reasons.push({ label: 'Ngày Hoàng Đạo', delta: 25 });
  }

  if (luckyDouble) {
    rawScore += 30;
    reasons.push({ label: luckyDouble, delta: 30 });
  } else if (solarHoliday) {
    rawScore += 20;
    reasons.push({ label: solarHoliday, delta: 20 });
  }

  if (dayOfWeek === 0) {
    rawScore += 25;
    reasons.push({ label: 'Cuối tuần (Chủ Nhật)', delta: 25 });
  } else if (dayOfWeek === 6) {
    rawScore += 20;
    reasons.push({ label: 'Cuối tuần (Thứ 7)', delta: 20 });
  }

  if (isPeakWeddingSeason) {
    rawScore += 15;
    reasons.push({ label: 'Mùa cưới cao điểm', delta: 15 });
  }

  if (isTamNuong) {
    rawScore -= 25;
    reasons.push({ label: 'Ngày Tam Nương (kiêng cưới)', delta: -25 });
  }

  if (isNguyetKy) {
    rawScore -= 25;
    reasons.push({ label: 'Ngày Nguyệt Kỵ (kiêng cưới)', delta: -25 });
  }

  if (lunar.lunarMonth === 7) {
    rawScore -= 20;
    reasons.push({ label: 'Tháng 7 Âm lịch (thấp điểm)', delta: -20 });
  }

  if (lunar.isLeapMonth) {
    reasons.push({ label: 'Tháng nhuận Âm lịch', delta: 0 });
  }

  return {
    score: Math.max(0, Math.min(100, rawScore)),
    reasons,
  };
}

function getDayAdvice(params: {
  level: DemandLevel;
  bookedCount: number;
  maxSlots: number;
  remainingSlots: number;
  availableSlots: number;
  activeHoldCount: number;
  holidayLabel: string | null;
  isHoangDao: boolean;
  isWeekend: boolean;
  isPast: boolean;
  isManuallyOverridden: boolean;
  isTetBreak: boolean;
  isTamNuong: boolean;
  isNguyetKy: boolean;
  lunarMonth: number;
}): string {
  const {
    level,
    bookedCount,
    maxSlots,
    remainingSlots,
    availableSlots,
    activeHoldCount,
    holidayLabel,
    isHoangDao,
    isWeekend,
    isPast,
    isManuallyOverridden,
    isTetBreak,
    isTamNuong,
    isNguyetKy,
    lunarMonth,
  } = params;

  if (isPast) {
    return 'Ngày đã qua — vui lòng chọn ngày từ hôm nay trở đi để kiểm tra suất ekip và đặt lịch.';
  }
  if (level === 'FULL') {
    if (maxSlots === 0) {
      return 'Studio tạm ngưng nhận lịch trong ngày này. Vui lòng chọn ngày liền kề hoặc liên hệ Concierge.';
    }
    if (bookedCount >= maxSlots) {
      return `Đã nhận đủ ${bookedCount}/${maxSlots} ekip trong ngày. Liên hệ Concierge để kiểm tra lịch dự phòng hoặc ngày đẹp liền kề.`;
    }
    return 'Ngày này hiện đã tạm khóa nhận lịch. Liên hệ Concierge để kiểm tra suất dự phòng hoặc ngày đẹp liền kề.';
  }
  if (isTetBreak) {
    return 'Dịp nghỉ Tết Nguyên Đán (Mùng 1–3) — Studio tạm nghỉ lễ đầu năm, vui lòng chọn ngày từ Mùng 4 trở đi hoặc liên hệ Concierge để đặt lịch chụp Du xuân / Pre-wedding.';
  }
  if (maxSlots > 0 && remainingSlots > 0 && availableSlots === 0 && activeHoldCount > 0) {
    return `Suất ekip cuối của ngày này đang được tạm giữ ${PENDING_HOLD_TTL_MINUTES} phút chờ thanh toán VietQR và sẽ tự động mở lại nếu giao dịch không hoàn tất. Hai bạn có thể chờ hết giờ giữ chỗ hoặc chọn ngày gợi ý liền kề.`;
  }
  if (level === 'HIGH') {
    if (remainingSlots <= 0) {
      return `Lịch Đỏ — Hiện đã đủ ${bookedCount}/${maxSlots} ekip, vui lòng liên hệ Concierge để xác nhận phương án dự phòng hoặc đổi sang ngày gần nhất.`;
    }
    if (isTamNuong || isNguyetKy) {
      const tabooName = isTamNuong ? 'Tam Nương' : 'Nguyệt Kỵ';
      if (bookedCount >= 2) {
        return `Lịch Đỏ — Nhu cầu đặt lịch đang cao (đã có ${bookedCount} cặp đôi giữ lịch, còn ${remainingSlots} ekip trống). Lưu ý đây là ngày ${tabooName}, hai bạn nên cân nhắc yếu tố ngày kiêng nếu tổ chức lễ cưới.`;
      }
      return `Lịch Đỏ — Nhu cầu đặt lịch trong ngày đang cao, tuy nhiên đây là ngày ${tabooName} — hai bạn nên cân nhắc yếu tố ngày kiêng nếu tổ chức lễ cưới hoặc ưu tiên cho lịch chụp Pre-wedding.`;
    }
    if (bookedCount >= 2) {
      return `Lịch Đỏ — Đã có ${bookedCount} cặp đôi giữ lịch (còn ${remainingSlots} ekip trống), nên đặt cọc giữ chỗ ngay.`;
    }
    const highReason =
      holidayLabel ||
      (isHoangDao
        ? 'Ngày Hoàng Đạo đại cát mùa cưới'
        : isWeekend
          ? 'Cuối tuần cao điểm mùa cưới'
          : isManuallyOverridden
            ? 'Ngày cao điểm theo điều phối Studio'
            : 'Ngày cao điểm mùa cưới');
    return `Lịch Đỏ — ${highReason}, nên đặt giữ ekip trước 1–2 tháng.`;
  }
  if (level === 'MEDIUM') {
    if (isTamNuong || isNguyetKy) {
      const tabooName = isTamNuong ? 'Tam Nương' : 'Nguyệt Kỵ';
      return `Lịch Cam — Nhu cầu đặt lịch khá ổn định nhưng rơi vào ngày ${tabooName}, phù hợp chụp Pre-wedding hơn tổ chức lễ cưới — khuyến nghị liên hệ sớm để chọn khung giờ tốt.`;
    }
    const mediumReason =
      holidayLabel ||
      (isWeekend
        ? 'Ngày cuối tuần thuận lợi cưới hỏi'
        : isHoangDao
          ? 'Ngày Hoàng Đạo thuận lợi cưới hỏi'
          : bookedCount >= 1
            ? `Đã có ${bookedCount}/${maxSlots} ekip được giữ lịch`
            : 'Ngày thuận lợi cưới hỏi');
    return `Lịch Cam — ${mediumReason}, nhu cầu khá cao — khuyến nghị liên hệ sớm để chọn khung giờ tốt.`;
  }
  if (isTamNuong || isNguyetKy || lunarMonth === 7) {
    const lowContext = isTamNuong
      ? 'Ngày Tam Nương ít tiệc cưới'
      : isNguyetKy
        ? 'Ngày Nguyệt Kỵ ít tiệc cưới'
        : 'Tháng 7 Âm lịch ít tiệc cưới';
    return `Lịch Xanh — ${lowContext}, Studio và điểm ngoại cảnh thoáng lịch — lựa chọn lý tưởng để chụp Pre-wedding riêng tư với ekip chăm sóc kỹ 1-1.`;
  }
  if (isWeekend) {
    return 'Lịch Xanh — Cuối tuần hiện còn thoáng lịch, thuận tiện chụp Pre-wedding hoặc giữ trọn ekip chủ lực.';
  }
  return 'Lịch Xanh — Ngày trong tuần thoáng lịch, lý tưởng chụp Pre-wedding riêng tư tại Studio & Ngoại cảnh không đông đúc.';
}

export function normalizeDemandLevel(raw?: string | null): DemandLevel | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase();
  if (upper === 'HIGH' || upper === 'HIGH_DEMAND') return 'HIGH';
  if (upper === 'MEDIUM' || upper === 'MEDIUM_DEMAND') return 'MEDIUM';
  if (upper === 'LOW' || upper === 'LOW_DEMAND') return 'LOW';
  if (upper === 'FULL') return 'FULL';
  return null;
}

export function buildWeddingCalendarMonth(
  params: {
    year: number;
    month: number; // 1-12
    overrides?: CalendarDayOverrideInput[];
    bookingsByDate?: Record<string, CalendarBookingRef[]>;
    includeAdminDetails?: boolean;
    now?: Date;
  },
  options?: { now?: Date }
): WeddingCalendarMonthSummary {
  const {
    year,
    month,
    overrides = [],
    bookingsByDate = {},
    includeAdminDetails = false,
  } = params;
  const nowDate = options?.now ?? params.now ?? new Date();
  const nowMs = nowDate.getTime();
  const today = getTodayVietnamParts(nowDate);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const overrideMap = new Map<string, CalendarDayOverrideInput>();
  for (const ov of overrides) {
    overrideMap.set(ov.dateKey, ov);
  }

  let highCount = 0;
  let mediumCount = 0;
  let lowCount = 0;
  let fullCount = 0;
  let totalBooked = 0;
  let totalLeads = 0;

  const days: WeddingCalendarDay[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = formatDateKey(year, month, day);
    const displayDate = formatDisplayDate(year, month, day);
    const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const lunar = convertSolarToLunar(day, month, year, 7);

    const ddmm = `${pad2(day)}-${pad2(month)}`;
    const solarHoliday = SOLAR_HOLIDAYS[ddmm] || null;
    const luckyDouble = LUCKY_DOUBLE_DATES[ddmm] || null;
    const lunarEvent = getLunarEventLabel(lunar);

    const isTetBreak =
      lunar.lunarMonth === 1 && !lunar.isLeapMonth && lunar.lunarDay >= 1 && lunar.lunarDay <= 3;
    const isTetExtended =
      lunar.lunarMonth === 1 && !lunar.isLeapMonth && lunar.lunarDay >= 1 && lunar.lunarDay <= 5;
    const isPeakWeddingSeason =
      PEAK_WEDDING_LUNAR_MONTHS.has(lunar.lunarMonth) && !isTetExtended;
    const isTamNuong = TAM_NUONG_LUNAR_DAYS.has(lunar.lunarDay);
    const isNguyetKy = NGUYET_KY_LUNAR_DAYS.has(lunar.lunarDay);

    const isRegularLunarMarker =
      Boolean(lunarEvent) &&
      (lunarEvent!.startsWith('Mùng 1 tháng') ||
        lunarEvent!.startsWith('Rằm tháng') ||
        lunarEvent === 'Mùng 1 nhuận' ||
        lunarEvent === 'Rằm nhuận');

    const holidayLabel = solarHoliday || (lunarEvent && !isRegularLunarMarker ? lunarEvent : null);
    const auspiciousLabel = luckyDouble
      ? luckyDouble
      : isTetBreak
        ? lunarEvent
        : isTamNuong
          ? 'Ngày Tam Nương'
          : isNguyetKy
            ? 'Ngày Nguyệt Kỵ'
            : lunar.isHoangDao
              ? 'Ngày Hoàng Đạo'
              : lunarEvent;

    const dayRefs = bookingsByDate[dateKey] || [];
    const bookedCount = dayRefs.filter((r) => isConfirmedBookingRef(r)).length;
    const pendingCount = dayRefs.filter(
      (r) => r.type === 'ORDER' && r.status?.trim().toUpperCase() === 'PENDING'
    ).length;
    const leadCount = dayRefs.filter(
      (r) =>
        r.type === 'LEAD' &&
        !isConfirmedBookingRef(r) &&
        r.status?.trim().toUpperCase() !== 'CANCELLED'
    ).length;

    const override = overrideMap.get(dateKey);
    const maxSlots = Math.max(0, override?.maxSlots ?? 3);

    // 1. Compute weighted demand score (0..100) + transparent Vietnamese reasons
    const { score: demandScore, reasons: scoreReasons } = calculateDemandScore({
      bookedCount,
      maxSlots,
      leadCount,
      dayOfWeek,
      lunar,
      luckyDouble,
      solarHoliday,
      isPeakWeddingSeason,
      isTetBreak,
      isTamNuong,
      isNguyetKy,
    });

    // 2. Classify default demand level from score thresholds + hard slot lock
    let defaultDemandLevel: DemandLevel = 'LOW';
    if (maxSlots === 0 || bookedCount >= maxSlots) {
      defaultDemandLevel = 'FULL';
    } else if (isTetBreak) {
      defaultDemandLevel = 'LOW';
    } else if (demandScore >= 65) {
      defaultDemandLevel = 'HIGH';
    } else if (demandScore >= 35) {
      defaultDemandLevel = 'MEDIUM';
    } else {
      defaultDemandLevel = 'LOW';
    }

    // 3. Apply Admin manual override if present (maxSlots === 0 or bookedCount >= maxSlots always locks to FULL)
    const normalizedOverride = normalizeDemandLevel(override?.demandLevel);
    const demandLevel: DemandLevel =
      maxSlots === 0 || bookedCount >= maxSlots
        ? 'FULL'
        : normalizedOverride || defaultDemandLevel;

    if (demandLevel === 'HIGH') highCount++;
    else if (demandLevel === 'MEDIUM') mediumCount++;
    else if (demandLevel === 'LOW') lowCount++;
    else fullCount++;

    totalBooked += bookedCount;
    totalLeads += leadCount;

    const isPast = dateKey < today.dateKey;
    const remainingSlots = Math.max(0, maxSlots - bookedCount);

    // 15-minute Soft-Hold calculation for active PENDING VietQR orders (deduped by ref.id)
    const seenActiveHoldIds = new Set<string>();
    let earliestHoldExpiryMs: number | null = null;
    for (const ref of dayRefs) {
      if (
        ref.type !== 'ORDER' ||
        ref.status?.trim().toUpperCase() !== 'PENDING' ||
        !ref.createdAt
      ) {
        continue;
      }
      if (seenActiveHoldIds.has(ref.id)) continue;
      const createdMs = Date.parse(ref.createdAt);
      if (!Number.isFinite(createdMs)) continue;
      const expiresMs = createdMs + PENDING_HOLD_TTL_MS;
      if (expiresMs > nowMs) {
        seenActiveHoldIds.add(ref.id);
        if (earliestHoldExpiryMs === null || expiresMs < earliestHoldExpiryMs) {
          earliestHoldExpiryMs = expiresMs;
        }
      }
    }
    const activeHoldCount = seenActiveHoldIds.size;
    const holdExpiresAt =
      earliestHoldExpiryMs !== null
        ? new Date(earliestHoldExpiryMs).toISOString()
        : null;
    const availableSlots = Math.max(0, maxSlots - bookedCount - activeHoldCount);
    const isHeld =
      !isPast &&
      maxSlots > 0 &&
      demandLevel !== 'FULL' &&
      remainingSlots > 0 &&
      availableSlots === 0 &&
      activeHoldCount > 0;

    const isManuallyOverridden = Boolean(override);

    const customLabel = sanitizeLabelText(override?.customLabel);
    const leapDayBadge = lunar.isLeapMonth
      ? lunar.lunarDay === 1
        ? 'Mùng 1 nhuận'
        : lunar.lunarDay === 15
          ? 'Rằm nhuận'
          : null
      : null;
    const tabooBadge = isTamNuong
      ? 'Ngày Tam Nương'
      : isNguyetKy
        ? 'Ngày Nguyệt Kỵ'
        : null;

    const badgeLabel = sanitizeLabelText(
      customLabel ||
        (isTetBreak ? holidayLabel || 'Nghỉ Tết Nguyên Đán' : null) ||
        luckyDouble ||
        holidayLabel ||
        leapDayBadge ||
        tabooBadge ||
        (demandLevel === 'HIGH' && lunar.isHoangDao ? 'Hoàng Đạo Đại Cát' : null) ||
        (lunar.isHoangDao && isWeekend ? 'Ngày Hoàng Đạo' : null)
    );

    const shortCustomTag = customLabel ? formatShortCustomTag(customLabel) : null;
    // Guaranteed concise 1-2 word micro-badge for calendar cells (<= 12 chars, zero AI icons)
    const shortCellTag: string | null =
      maxSlots === 0
        ? 'Tạm đóng'
        : demandLevel === 'FULL'
          ? 'Kín'
          : isHeld
            ? 'Giữ chỗ'
            : shortCustomTag
              ? shortCustomTag
              : isTetBreak
                ? 'Nghỉ Tết'
                : ddmm === '14-02'
                  ? 'Valentine'
                  : holidayLabel
                    ? 'Lễ'
                    : lunar.lunarDay === 1
                      ? 'Mùng 1'
                      : lunar.lunarDay === 15
                        ? 'Rằm'
                        : luckyDouble
                          ? 'Ngày Đôi'
                          : demandLevel === 'HIGH' && lunar.isHoangDao && !isTamNuong && !isNguyetKy
                            ? 'Đại Cát'
                            : null;

    days.push({
      dateKey,
      displayDate,
      day,
      month,
      year,
      dayOfWeek,
      isToday: dateKey === today.dateKey,
      isPast,
      isWeekend,
      lunar,
      holidayLabel,
      auspiciousLabel,
      badgeLabel,
      shortCellTag,
      demandLevel,
      defaultDemandLevel,
      demandScore,
      scoreReasons,
      isTamNuong,
      isNguyetKy,
      isTetBreak,
      isOverridden: isManuallyOverridden,
      customLabel,
      maxSlots,
      bookedCount,
      pendingCount,
      activeHoldCount,
      leadCount,
      remainingSlots,
      availableSlots,
      holdExpiresAt,
      advice: getDayAdvice({
        level: demandLevel,
        bookedCount,
        maxSlots,
        remainingSlots,
        availableSlots,
        activeHoldCount,
        holidayLabel: customLabel || luckyDouble || holidayLabel,
        isHoangDao: lunar.isHoangDao,
        isWeekend,
        isPast,
        isManuallyOverridden,
        isTetBreak,
        isTamNuong,
        isNguyetKy,
        lunarMonth: lunar.lunarMonth,
      }),
      conceptSuggestion: getConceptSuggestion(
        month,
        demandLevel,
        isWeekend,
        isPast,
        maxSlots,
        isTetBreak,
        isHeld
      ),
      ...(includeAdminDetails
        ? {
            adminNote: override?.adminNote || null,
            bookings: dayRefs,
          }
        : {}),
    });
  }

  return {
    year,
    month,
    monthLabel: `Tháng ${pad2(month)}, ${year}`,
    highCount,
    mediumCount,
    lowCount,
    fullCount,
    totalBooked,
    totalLeads,
    days,
  };
}
