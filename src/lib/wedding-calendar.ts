/**
 * PlusMoments Vietnamese Lunar & Auspicious Wedding Demand Calendar Engine
 * Pure TypeScript — Zero External API Dependency — Timezone: Asia/Ho_Chi_Minh (UTC+7)
 */

export type DemandLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'FULL';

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
  shortCellTag: string | null; // Guaranteed 1-2 word micro-badge ("Đại Cát", "Mùng 1", "Rằm", "Lễ", "Kín")
  demandLevel: DemandLevel;
  defaultDemandLevel: DemandLevel;
  isOverridden: boolean;
  customLabel: string | null;
  maxSlots: number;
  bookedCount: number;
  leadCount: number;
  remainingSlots: number;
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
// 2. HOLIDAYS, LUCKY DATES & DEMAND SCORING ENGINE
// ============================================================================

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
  if (lunar.isLeapMonth) return null;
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

export function getTodayVietnamParts(): { year: number; month: number; day: number; dateKey: string } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dateKey = formatter.format(new Date()); // YYYY-MM-DD
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, month: m, day: d, dateKey };
}

/**
 * Safely parse user-entered wedding/shoot date strings into canonical "YYYY-MM-DD"
 * Supports: "2026-12-12", "12/12/2026", "12-12-2026", "12.12.2026", ISO strings
 */
export function parseFlexibleDateKey(raw?: string | Date | null): string | null {
  if (!raw) return null;
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return null;
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(raw);
  }

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. YYYY-MM-DD (or ISO prefix)
  const isoMatch = trimmed.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2020 && y <= 2040 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return formatDateKey(y, m, d);
    }
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const vnMatch = trimmed.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (vnMatch) {
    const d = Number(vnMatch[1]);
    const m = Number(vnMatch[2]);
    const y = Number(vnMatch[3]);
    if (y >= 2020 && y <= 2040 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return formatDateKey(y, m, d);
    }
  }

  return null;
}

function getConceptSuggestion(month: number, level: DemandLevel, isWeekend: boolean): string {
  if (level === 'FULL') {
    return 'Ekip đã kín lịch — bạn có thể chọn ngày kề cận hoặc chụp Pre-wedding Studio trong tuần để nhận trọn ánh sáng đẹp.';
  }
  if (level === 'LOW') {
    if (month >= 11 || month <= 3) {
      return 'Ngoại cảnh Đà Lạt / Phim trường ánh sáng tự nhiên — không gian vắng vẻ, riêng tư tuyệt đối.';
    }
    if (month >= 4 && month <= 8) {
      return 'Studio Hàn Quốc Minimalism hoặc Ngoại cảnh Biển Hồ Tràm / Phú Quốc — đón nắng vàng trong trẻo không đông đúc.';
    }
    return 'Pre-wedding Studio Haute Couture kết hợp Phim trường — linh hoạt chọn khung giờ đẹp và Ekip chủ lực.';
  }
  if (level === 'HIGH') {
    return isWeekend
      ? 'Phóng Sự Cưới Lễ Vu Quy / Thành Hôn trọn ngày — nên chốt sớm để giữ trọn Ekip Ảnh + Quay Phim đồng bộ.'
      : 'Phóng Sự Cưới & Tiệc Tối Ballroom — ngày đại cát được nhiều cặp đôi chọn tổ chức hôn lễ.';
  }
  return isWeekend
    ? 'Phóng Sự Cưới hoặc Pre-wedding Ngoại cảnh cuối tuần — thuận tiện sắp xếp lịch công việc của hai bạn.'
    : 'Chụp Pre-wedding Studio & Ngoại cảnh nhẹ nhàng trong ngày — cân bằng giữa thời gian và chi phí.';
}

function getDayAdvice(
  level: DemandLevel,
  bookedCount: number,
  maxSlots: number,
  holidayLabel: string | null,
  isHoangDao: boolean
): string {
  if (level === 'FULL') {
    return `Đã nhận đủ ${maxSlots}/${maxSlots} ekip trong ngày. Liên hệ Concierge để kiểm tra lịch dự phòng hoặc ngày đẹp liền kề.`;
  }
  if (level === 'HIGH') {
    const remaining = Math.max(1, maxSlots - bookedCount);
    if (bookedCount >= 2) {
      return `Lịch Đỏ — Đã có ${bookedCount} cặp đôi giữ lịch (chỉ còn ${remaining} ekip trống), nên đặt cọc giữ chỗ ngay.`;
    }
    return `Lịch Đỏ — ${holidayLabel || (isHoangDao ? 'Ngày Hoàng Đạo đại cát mùa cưới' : 'Cuối tuần cao điểm mùa cưới')}, nên đặt giữ ekip trước 1–2 tháng.`;
  }
  if (level === 'MEDIUM') {
    return `Lịch Cam — ${holidayLabel || 'Ngày đẹp cuối tuần / thuận lợi cưới hỏi'}, nhu cầu khá cao — khuyến nghị liên hệ sớm để chọn khung giờ tốt.`;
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

export function buildWeddingCalendarMonth(params: {
  year: number;
  month: number; // 1-12
  overrides?: CalendarDayOverrideInput[];
  bookingsByDate?: Record<string, CalendarBookingRef[]>;
  includeAdminDetails?: boolean;
}): WeddingCalendarMonthSummary {
  const { year, month, overrides = [], bookingsByDate = {}, includeAdminDetails = false } = params;
  const today = getTodayVietnamParts();
  const daysInMonth = new Date(year, month, 0).getDate();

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
    const dayOfWeek = new Date(year, month - 1, day).getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const lunar = convertSolarToLunar(day, month, year, 7);

    const ddmm = `${pad2(day)}-${pad2(month)}`;
    const solarHoliday = SOLAR_HOLIDAYS[ddmm] || null;
    const luckyDouble = LUCKY_DOUBLE_DATES[ddmm] || null;
    const lunarEvent = getLunarEventLabel(lunar);

    const isPeakWeddingSeason =
      !lunar.isLeapMonth &&
      (lunar.lunarMonth >= 9 || lunar.lunarMonth <= 3) &&
      !(lunar.lunarMonth === 1 && lunar.lunarDay <= 5);

    const isTetHoliday = !lunar.isLeapMonth && lunar.lunarMonth === 1 && lunar.lunarDay <= 3;

    const holidayLabel = solarHoliday || (lunarEvent && !lunarEvent.startsWith('Mùng 1 tháng') && !lunarEvent.startsWith('Rằm tháng') ? lunarEvent : null);
    const auspiciousLabel = luckyDouble
      ? luckyDouble
      : lunar.isHoangDao && !isTetHoliday
        ? 'Ngày Hoàng Đạo'
        : lunarEvent;

    const dayRefs = bookingsByDate[dateKey] || [];
    const bookedCount = dayRefs.filter((r) => r.type === 'ORDER' || r.status === 'BOOKED').length;
    const leadCount = dayRefs.filter((r) => r.type === 'LEAD').length;

    const override = overrideMap.get(dateKey);
    const maxSlots = Math.max(0, override?.maxSlots ?? 3);

    // 1. Compute default demand level from calendar rules + real DB bookings
    let defaultDemandLevel: DemandLevel = 'LOW';
    if (bookedCount >= maxSlots && maxSlots > 0) {
      defaultDemandLevel = 'FULL';
    } else if (
      bookedCount >= 2 ||
      Boolean(luckyDouble) ||
      (isPeakWeddingSeason && isWeekend && lunar.isHoangDao) ||
      (isPeakWeddingSeason && dayOfWeek === 0) ||
      (isPeakWeddingSeason && isWeekend && (lunar.lunarMonth === 10 || lunar.lunarMonth === 11 || lunar.lunarMonth === 12))
    ) {
      defaultDemandLevel = 'HIGH';
    } else if (
      isWeekend ||
      Boolean(solarHoliday) ||
      Boolean(holidayLabel) ||
      (isPeakWeddingSeason && lunar.isHoangDao) ||
      bookedCount === 1
    ) {
      defaultDemandLevel = 'MEDIUM';
    } else {
      defaultDemandLevel = 'LOW';
    }

    // 2. Apply Admin manual override if present
    const normalizedOverride = normalizeDemandLevel(override?.demandLevel);
    const demandLevel: DemandLevel = normalizedOverride || defaultDemandLevel;

    if (demandLevel === 'HIGH') highCount++;
    else if (demandLevel === 'MEDIUM') mediumCount++;
    else if (demandLevel === 'LOW') lowCount++;
    else fullCount++;

    totalBooked += bookedCount;
    totalLeads += leadCount;

    const customLabel = override?.customLabel?.trim() || null;
    const badgeLabel =
      customLabel ||
      luckyDouble ||
      holidayLabel ||
      (demandLevel === 'HIGH' && lunar.isHoangDao ? 'Hoàng Đạo Đại Cát' : null) ||
      (lunar.isHoangDao && isWeekend ? 'Ngày Hoàng Đạo' : null);

    // Guaranteed concise 1-2 word micro-badge for calendar cells (zero truncation)
    const shortCellTag: string | null =
      demandLevel === 'FULL'
        ? 'Kín'
        : holidayLabel
          ? 'Lễ'
          : lunar.lunarDay === 1
            ? 'Mùng 1'
            : lunar.lunarDay === 15
              ? 'Rằm'
              : luckyDouble || (demandLevel === 'HIGH' && lunar.isHoangDao)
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
      isPast: dateKey < today.dateKey,
      isWeekend,
      lunar,
      holidayLabel,
      auspiciousLabel,
      badgeLabel,
      shortCellTag,
      demandLevel,
      defaultDemandLevel,
      isOverridden: Boolean(override),
      customLabel,
      maxSlots,
      bookedCount,
      leadCount,
      remainingSlots: Math.max(0, maxSlots - bookedCount),
      advice: getDayAdvice(demandLevel, bookedCount, maxSlots, customLabel || holidayLabel || luckyDouble, lunar.isHoangDao),
      conceptSuggestion: getConceptSuggestion(month, demandLevel, isWeekend),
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
