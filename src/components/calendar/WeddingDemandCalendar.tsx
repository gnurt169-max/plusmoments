'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
  Sparkles,
  Compass,
  Check,
  Clock,
} from 'lucide-react';
import { useContact } from '@/context/ContactContext';
import { trackZaloClick } from '@/lib/tracking';
import {
  DEMAND_META,
  WEEKDAY_FULL_VI,
  getTodayVietnamParts,
  pad2,
  type DemandLevel,
  type WeddingCalendarDay,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const PEAK_SOLAR_MONTHS = new Set([1, 2, 3, 10, 11, 12]);

const LEGEND_ITEMS: { level: DemandLevel; label: string; dot: string; swatch: string }[] = [
  { level: 'HIGH', label: 'Lịch Đỏ — Đại Cát / Cao Điểm', dot: 'bg-[#9B2C2C]', swatch: 'bg-[#FDF4F4] border-[#9B2C2C]/30' },
  { level: 'MEDIUM', label: 'Lịch Cam — Cuối Tuần / Ngày Tốt', dot: 'bg-[#B7791F]', swatch: 'bg-[#FAF3E8] border-[#B7791F]/30' },
  { level: 'LOW', label: 'Lịch Xanh — Thoáng Ekip', dot: 'bg-[#2F6F5E]', swatch: 'bg-[#F2F7F5] border-[#2F6F5E]/25' },
  { level: 'FULL', label: 'Đã Kín Lịch', dot: 'bg-[#44403C]', swatch: 'bg-[#EFECE6] border-[#1C1917]/15' },
];

export interface WeddingDemandCalendarProps {
  initialData?: WeddingCalendarMonthSummary;
  onSelectHoldDate?: (day: WeddingCalendarDay) => void;
  title?: string;
  subtitle?: string;
}

function getGoldenHourHint(demandLevel: DemandLevel, isWeekend: boolean): string {
  if (demandLevel === 'FULL') {
    return 'Khung giờ linh hoạt dự phòng: 07:00 – 09:30 hoặc chuyển sang ngày kế cận.';
  }
  if (demandLevel === 'LOW') {
    return 'Khung giờ vàng gợi ý: 06:30 – 09:30 (nắng sớm trong trẻo) & 15:30 – 17:30 (hoàng hôn dịu).';
  }
  return isWeekend
    ? 'Khung giờ đẹp: Lễ Gia Tiên 07:30 – 10:30 • Tiệc Tối & First-Look 16:30 – 21:00.'
    : 'Khung giờ vàng gợi ý: 08:00 – 11:00 (Studio / Phim trường) & 15:30 – 17:30 (Ngoại cảnh).';
}

export function WeddingDemandCalendar({
  initialData,
  onSelectHoldDate,
  title = 'Tra Cứu Lịch Đỏ – Lịch Xanh Mùa Cưới',
  subtitle = 'Ấn phẩm tra cứu ngày Hoàng Đạo, Âm lịch Việt Nam và tình trạng Ekip thực tế để hai bạn chủ động giữ trọn ngày đẹp.',
}: WeddingDemandCalendarProps) {
  const { contact } = useContact();
  const today = useMemo(() => getTodayVietnamParts(), []);

  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>({
    year: initialData?.year ?? today.year,
    month: initialData?.month ?? today.month,
  });
  const { year, month } = viewMonth;

  const [summary, setSummary] = useState<WeddingCalendarMonthSummary | null>(initialData ?? null);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const requestSeqRef = useRef<number>(0);
  const loadedKeyRef = useRef<string | null>(
    initialData ? `${initialData.year}-${initialData.month}` : null
  );
  const dossierRef = useRef<HTMLDivElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => {
    if (initialData) {
      const todayDay = initialData.days.find((d) => d.isToday);
      return todayDay?.dateKey || initialData.days[0]?.dateKey || today.dateKey;
    }
    return today.dateKey;
  });
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState<boolean>(false);
  const [pickerYear, setPickerYear] = useState<number>(year);
  const [modalDay, setModalDay] = useState<WeddingCalendarDay | null>(null);
  const [holdToast, setHoldToast] = useState<string | null>(null);
  const [copiedZaloNote, setCopiedZaloNote] = useState<boolean>(false);

  const cleanPhone = (contact.zaloPhone || contact.hotline || '0901577993').replace(/[^0-9]/g, '');
  const hotlineDisplay = contact.hotlineDisplay || '0901 577 993';
  const zaloBaseUrl = contact.zaloUrl || `https://zalo.me/${cleanPhone}`;
  const selectableYears = useMemo(() => [today.year, today.year + 1], [today.year]);

  // Keep pickerYear synced when month picker opens
  useEffect(() => {
    if (isMonthPickerOpen) {
      setPickerYear(year);
    }
  }, [isMonthPickerOpen, year]);

  // Close month picker on outside click or Escape
  useEffect(() => {
    if (!isMonthPickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setIsMonthPickerOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMonthPickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isMonthPickerOpen]);

  const fetchMonth = useCallback(async (targetYear: number, targetMonth: number) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const res = await fetch(`/api/calendar?year=${targetYear}&month=${targetMonth}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (seq !== requestSeqRef.current) return;
      if (json.success && json.data) {
        loadedKeyRef.current = `${json.data.year}-${json.data.month}`;
        setSummary(json.data);
        setSelectedDateKey((prev) => {
          const exists = json.data.days.some((d: WeddingCalendarDay) => d.dateKey === prev);
          if (exists) return prev;
          const todayInMonth = json.data.days.find((d: WeddingCalendarDay) => d.isToday);
          return todayInMonth ? todayInMonth.dateKey : json.data.days[0]?.dateKey || prev;
        });
      }
    } catch (err) {
      if (seq === requestSeqRef.current) {
        console.error('[WeddingDemandCalendar] Fetch error:', err);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const requestedKey = `${year}-${month}`;
    if (loadedKeyRef.current === requestedKey) {
      return;
    }
    fetchMonth(year, month);
  }, [year, month, fetchMonth]);

  const selectedDay = useMemo(() => {
    if (!summary) return null;
    return summary.days.find((d) => d.dateKey === selectedDateKey) || summary.days[0] || null;
  }, [summary, selectedDateKey]);

  const leadingEmptyCount = useMemo(() => {
    if (!summary || summary.days.length === 0) return 0;
    const firstDow = summary.days[0].dayOfWeek;
    return firstDow === 0 ? 6 : firstDow - 1;
  }, [summary]);

  // Extract 4–5 standout Auspicious (Lịch Đỏ / Đại Cát) dates in the current month for 1-tap quick pick
  const quickPickAuspiciousDays = useMemo(() => {
    if (!summary) return [];
    const candidates = summary.days.filter(
      (d) => d.demandLevel === 'HIGH' || (d.demandLevel === 'MEDIUM' && d.lunar.isHoangDao)
    );
    const scored = [...candidates].sort((a, b) => {
      const score = (d: WeddingCalendarDay) =>
        (d.demandLevel === 'HIGH' ? 20 : 0) +
        (d.shortCellTag === 'Đại Cát' ? 12 : 0) +
        (d.isWeekend ? 8 : 0) +
        (d.lunar.isHoangDao ? 6 : 0) +
        (!d.isPast ? 4 : 0);
      const diff = score(b) - score(a);
      return diff !== 0 ? diff : a.day - b.day;
    });
    return scored.slice(0, 5).sort((a, b) => a.day - b.day);
  }, [summary]);

  const handlePrevMonth = () => {
    setIsMonthPickerOpen(false);
    setViewMonth((prev) =>
      prev.month === 1
        ? { year: prev.year - 1, month: 12 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setIsMonthPickerOpen(false);
    setViewMonth((prev) =>
      prev.month === 12
        ? { year: prev.year + 1, month: 1 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handlePickMonth = (targetYear: number, targetMonth: number) => {
    setViewMonth({ year: targetYear, month: targetMonth });
    setIsMonthPickerOpen(false);
  };

  const handleSelectDay = (day: WeddingCalendarDay, scrollOnMobile = false) => {
    setSelectedDateKey(day.dateKey);
    if (scrollOnMobile && typeof window !== 'undefined' && window.innerWidth < 1024) {
      setTimeout(() => {
        dossierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    }
  };

  const handleHoldClick = (day: WeddingCalendarDay) => {
    if (onSelectHoldDate) {
      onSelectHoldDate(day);
      setHoldToast(`Đã chọn ngày ${day.displayDate} (${day.lunar.shortLabel} ÂL) vào biểu mẫu giữ lịch.`);
      setTimeout(() => setHoldToast(null), 3600);
    } else {
      setModalDay(day);
    }
  };

  const handleZaloHold = (day: WeddingCalendarDay) => {
    const presetMessage = `Chào PlusMoments, mình muốn kiểm tra lịch & giữ ekip cho ngày ${day.displayDate} (${day.lunar.fullLabel}).`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(presetMessage).catch(() => {});
      setCopiedZaloNote(true);
      setTimeout(() => setCopiedZaloNote(false), 2600);
    }
    trackZaloClick(cleanPhone, 'wedding_demand_calendar', contact.googleAdsZaloConversionLabel);
  };

  return (
    <section className="w-full space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
            <span>✦ BESPOKE WEDDING ALMANAC • LỊCH ĐỎ – LỊCH XANH</span>
          </div>
          <h2 className="font-serif text-[28px] sm:text-4xl font-normal leading-[1.18] text-[#1C1917]">
            {title}
          </h2>
          <p className="text-sm text-[#57534E] font-light leading-relaxed">
            {subtitle}
          </p>
        </div>

        {/* Quick Filter Toggle */}
        <button
          type="button"
          onClick={() => setOnlyAvailable((v) => !v)}
          aria-pressed={onlyAvailable}
          className={`self-start md:self-auto shrink-0 min-h-[40px] px-4 py-2 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
            onlyAvailable
              ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
              : 'bg-[#FDFBF7] text-[#57534E] border-[#A68256]/35 hover:border-[#A68256]'
          }`}
        >
          {onlyAvailable ? '✓ Đang lọc ngày còn trống ekip' : 'Chỉ hiện ngày còn trống ekip'}
        </button>
      </div>

      {/* Tinted Silk Legend Strip (Swipeable on mobile) */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x gap-2 px-5 -mx-5 md:mx-0 md:px-0 md:flex-wrap">
        {LEGEND_ITEMS.map((item) => (
          <span
            key={item.level}
            className={`shrink-0 snap-start inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-[11px] text-[#57534E] whitespace-nowrap ${item.swatch}`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${item.dot}`} aria-hidden="true" />
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      {/* Main Split: 7-Col Tinted Silk Calendar + 5-Col Almanac Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* =================================================================
            LEFT COLUMN (7/12): TINTED SILK CALENDAR + MONTH PICKER + QUICK PICKS
        ================================================================= */}
        <div className="lg:col-span-7 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 overflow-visible shadow-[0_14px_40px_rgba(28,25,23,0.04)]">
          {/* Interactive Month Header with Popover Picker */}
          <div
            ref={pickerRef}
            className="relative px-4 sm:px-6 py-4 border-b border-[#A68256]/20 bg-[#F3EDE4]/75 rounded-t-2xl flex items-center justify-between"
          >
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Xem tháng trước"
              className="w-10 h-10 rounded-full border border-[#A68256]/35 bg-[#FDFBF7] hover:bg-[#1C1917] hover:text-[#FAF7F2] text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setIsMonthPickerOpen((open) => !open)}
                aria-expanded={isMonthPickerOpen}
                aria-label="Chọn nhanh tháng và năm"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full hover:bg-[#FAF7F2]/80 transition-colors cursor-pointer"
              >
                <span className="font-serif text-xl sm:text-2xl text-[#1C1917]">
                  {summary?.monthLabel || `Tháng ${pad2(month)}, ${year}`}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#A68256] transition-transform duration-300 ${
                    isMonthPickerOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {summary && (
                <p className="text-[11px] text-[#78716C] mt-0.5">
                  <span className="text-[#8B1E1E] font-medium">{summary.highCount} Lịch Đỏ</span>
                  {' • '}
                  <span className="text-[#1E4D40] font-medium">{summary.lowCount} Lịch Xanh</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Xem tháng sau"
              className="w-10 h-10 rounded-full border border-[#A68256]/35 bg-[#FDFBF7] hover:bg-[#1C1917] hover:text-[#FAF7F2] text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Quick Month & Year Popover */}
            {isMonthPickerOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] z-30 w-[min(92vw,360px)] rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-[0_24px_60px_rgba(28,25,23,0.16)] p-4 space-y-4">
                {/* Year Switcher */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#A68256]/18">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                    Chọn Tháng &amp; Năm
                  </span>
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#F3EDE4] border border-[#A68256]/20">
                    {selectableYears.map((yOpt) => (
                      <button
                        key={yOpt}
                        type="button"
                        onClick={() => setPickerYear(yOpt)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                          pickerYear === yOpt
                            ? 'bg-[#1C1917] text-[#FAF7F2]'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {yOpt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 12 Months Grid */}
                <div className="grid grid-cols-4 gap-2">
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((mOpt) => {
                    const isCurrentSelection = pickerYear === year && mOpt === month;
                    const isPeak = PEAK_SOLAR_MONTHS.has(mOpt);
                    return (
                      <button
                        key={mOpt}
                        type="button"
                        onClick={() => handlePickMonth(pickerYear, mOpt)}
                        className={`relative py-2.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                          isCurrentSelection
                            ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                            : 'bg-[#FAF7F2] text-[#1C1917] border-[#A68256]/20 hover:border-[#A68256] hover:bg-[#F3EDE4]'
                        }`}
                      >
                        <span>Th {mOpt}</span>
                        {isPeak && (
                          <span
                            title="Mùa cưới cao điểm"
                            className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ${
                              isCurrentSelection ? 'bg-[#D4B996]' : 'bg-[#9B2C2C]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Footer Hint & Quick Jump */}
                <div className="pt-2 border-t border-[#A68256]/18 flex items-center justify-between gap-2 text-[10px] text-[#78716C]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#9B2C2C]" />
                    <span>Mùa cưới cao điểm</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePickMonth(today.year, today.month)}
                    className="uppercase tracking-[0.16em] text-[#A68256] hover:text-[#1C1917] font-semibold cursor-pointer"
                  >
                    Về Hôm Nay
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 border-b border-[#A68256]/18 bg-[#FAF7F2]">
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`py-2.5 text-center text-[11px] uppercase tracking-[0.16em] font-medium ${
                  idx >= 5 ? 'text-[#8B1E1E]' : 'text-[#8C8275]'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Tinted Silk Paper Days Grid */}
          {loading && !summary ? (
            <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#57534E]">
              <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
              <span>Đang tải ấn phẩm lịch...</span>
            </div>
          ) : (
            <div className="relative grid grid-cols-7 gap-1 sm:gap-1.5 p-1.5 sm:p-3.5 bg-[#FDFBF7]">
              {loading && (
                <div className="absolute inset-0 z-10 bg-[#FDFBF7]/65 backdrop-blur-[1px] flex items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#A68256]" />
                </div>
              )}

              {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
                <div key={`pad-${idx}`} className="min-h-[54px] sm:min-h-[76px]" />
              ))}

              {summary?.days.map((day) => {
                const meta = DEMAND_META[day.demandLevel];
                const isSelected = selectedDay?.dateKey === day.dateKey;
                const isDimmed = onlyAvailable && day.demandLevel === 'FULL';

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => handleSelectDay(day, true)}
                    aria-label={`Ngày ${day.displayDate}, ${day.lunar.fullLabel}, ${meta.shortLabel}`}
                    aria-pressed={isSelected}
                    className={`relative min-h-[54px] sm:min-h-[76px] px-1 py-1.5 sm:p-2 rounded-xl border transition-all duration-200 flex flex-col items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917] shadow-md ring-2 ring-[#A68256] ring-offset-1 ring-offset-[#FDFBF7] z-10'
                        : `${meta.cellBg} ${meta.cellBorder}`
                    } ${isDimmed ? 'opacity-30' : ''}`}
                  >
                    {/* Top Row: Solar Day (Serif) + Delicate Star / Status Dot */}
                    <div className="w-full flex items-start justify-between px-0.5">
                      <span
                        className={`font-serif text-[15px] sm:text-lg leading-none ${
                          isSelected ? 'text-[#FAF7F2] font-normal' : `${meta.dayNumberColor} font-normal`
                        }`}
                      >
                        {day.day}
                      </span>

                      {day.demandLevel === 'HIGH' ? (
                        <span
                          aria-hidden="true"
                          className={`text-[10px] leading-none ${
                            isSelected ? 'text-[#D4B996]' : 'text-[#9B2C2C]'
                          }`}
                        >
                          ✦
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                            isSelected ? 'bg-[#D4B996]' : meta.dotBg
                          }`}
                        />
                      )}
                    </div>

                    {/* Middle/Bottom: Concise Lunar Date (Zero Truncation) */}
                    <span
                      className={`text-[9px] sm:text-[10px] leading-none font-normal tracking-tight ${
                        isSelected ? 'text-[#D4B996]' : 'text-[#78716C]'
                      }`}
                    >
                      {day.lunar.shortLabel}
                    </span>

                    {/* Micro-Tag (Max 1–2 words: "Đại Cát", "Mùng 1", "Rằm", "Lễ", "Kín" or subtle "Hôm nay") */}
                    {day.isToday ? (
                      <span
                        className={`text-[8px] sm:text-[9px] uppercase tracking-[0.08em] leading-none font-medium ${
                          isSelected ? 'text-[#E6C896]' : 'text-[#A68256]'
                        }`}
                      >
                        Hôm nay
                      </span>
                    ) : day.shortCellTag ? (
                      <span
                        className={`hidden sm:inline-block text-[9px] leading-none font-medium ${
                          isSelected
                            ? 'text-[#E6C896]'
                            : day.demandLevel === 'HIGH'
                              ? 'text-[#8B1E1E]'
                              : 'text-[#78716C]'
                        }`}
                      >
                        {day.shortCellTag}
                      </span>
                    ) : (
                      <span className="hidden sm:block h-[9px]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick-Pick Auspicious Pills ("Ngày Đại Cát Nổi Bật Trong Tháng") */}
          {quickPickAuspiciousDays.length > 0 && (
            <div className="px-4 sm:px-5 py-3.5 border-t border-[#A68256]/20 bg-[#FAF7F2]/80 rounded-b-2xl space-y-2.5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                ✦ Ngày Đại Cát Nổi Bật Trong Tháng
              </p>
              <div className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x gap-2 pb-0.5 sm:flex-wrap">
                {quickPickAuspiciousDays.map((day) => {
                  const active = selectedDay?.dateKey === day.dateKey;
                  return (
                    <button
                      key={`qp-${day.dateKey}`}
                      type="button"
                      onClick={() => handleSelectDay(day, true)}
                      className={`shrink-0 snap-start px-3 py-1.5 rounded-full text-[11px] border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-[#FDF4F4] text-[#8B1E1E] border-[#9B2C2C]/25 hover:border-[#9B2C2C]/60'
                      }`}
                    >
                      <span className={active ? 'text-[#D4B996] mr-1' : 'text-[#9B2C2C] mr-1'}>✦</span>
                      <span className="font-medium">
                        {pad2(day.day)}/{pad2(day.month)}
                      </span>
                      <span className={`ml-1 text-[10px] ${active ? 'text-[#D4B996]' : 'text-[#78716C]'}`}>
                        ({day.lunar.shortLabel} ÂL)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* =================================================================
            RIGHT COLUMN (5/12): BESPOKE ALMANAC DOSSIER (TORN-PAGE CARD)
        ================================================================= */}
        <div
          ref={dossierRef}
          className="lg:col-span-5 scroll-mt-24 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 p-1.5 shadow-[0_14px_40px_rgba(28,25,23,0.05)]"
        >
          <div className="rounded-[13px] border border-[#A68256]/18 p-6 sm:p-7 space-y-6">
            {selectedDay ? (
              <>
                {/* Top Almanac Masthead: Weekday + Status Pill */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-semibold">
                    {WEEKDAY_FULL_VI[selectedDay.dayOfWeek]}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium ${
                      DEMAND_META[selectedDay.demandLevel].badgeBg
                    } ${DEMAND_META[selectedDay.demandLevel].badgeText}`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${DEMAND_META[selectedDay.demandLevel].dotBg}`}
                      aria-hidden="true"
                    />
                    <span>{DEMAND_META[selectedDay.demandLevel].label}</span>
                  </span>
                </div>

                {/* Large Serif Solar Date + Lunar & Can Chi Block */}
                <div className="flex items-start gap-5 pb-6 border-b border-[#A68256]/22">
                  <div className="shrink-0 text-center pr-5 border-r border-[#A68256]/22">
                    <span className="block font-serif text-5xl sm:text-6xl font-normal leading-none text-[#1C1917]">
                      {pad2(selectedDay.day)}
                    </span>
                    <span className="block mt-2 text-[10px] uppercase tracking-[0.2em] text-[#8C8275]">
                      Th {pad2(selectedDay.month)} / {selectedDay.year}
                    </span>
                  </div>

                  <div className="space-y-1.5 min-w-0 pt-0.5">
                    <p className="font-serif text-lg sm:text-xl text-[#1C1917] leading-snug">
                      {selectedDay.lunar.fullLabel}
                    </p>
                    <p className="text-xs text-[#57534E] font-light leading-relaxed">
                      Ngày {selectedDay.lunar.canChiDay}, Tháng {selectedDay.lunar.canChiMonth}, Năm{' '}
                      {selectedDay.lunar.canChiYear}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-1.5">
                      {selectedDay.lunar.isHoangDao && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FAF3E8] border border-[#A68256]/35 text-[10px] uppercase tracking-[0.12em] text-[#7C4D12] font-medium">
                          ✦ Ngày Hoàng Đạo
                        </span>
                      )}
                      {selectedDay.badgeLabel && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F3EDE4] border border-[#A68256]/25 text-[10px] text-[#1C1917]">
                          {selectedDay.badgeLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Editorial Insights (Hairline-separated, Zero Heavy Gray Boxes) */}
                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                      Tình Trạng Lịch Ekip
                    </p>
                    <p className="text-sm text-[#57534E] font-light leading-[1.72]">
                      {selectedDay.advice}
                    </p>
                  </div>

                  <div className="pt-5 border-t border-[#A68256]/18 space-y-2">
                    <p className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                      <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gợi Ý Concept &amp; Khung Giờ Chụp</span>
                    </p>
                    <p className="text-sm text-[#57534E] font-light leading-[1.72]">
                      {selectedDay.conceptSuggestion}
                    </p>
                    <p className="inline-flex items-start gap-1.5 text-xs text-[#78716C] font-light pt-1">
                      <Clock className="w-3.5 h-3.5 text-[#A68256] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{getGoldenHourHint(selectedDay.demandLevel, selectedDay.isWeekend)}</span>
                    </p>
                  </div>
                </div>

                {/* Confirmation Toast when autofilled on /lien-he */}
                {holdToast && (
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F2F7F5] border border-[#2F6F5E]/30 text-xs text-[#1E4D40]">
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{holdToast}</span>
                  </div>
                )}

                {/* Balanced Dual Action Cluster */}
                <div className="pt-2 space-y-3">
                  <button
                    type="button"
                    onClick={() => handleHoldClick(selectedDay)}
                    className="w-full min-h-[48px] px-6 py-3.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2 transition-all duration-300 shadow-[0_10px_28px_rgba(166,130,86,0.28)] cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#F7E7C8]" aria-hidden="true" />
                    <span>✦ Giữ Lịch Ngày {selectedDay.displayDate}</span>
                  </button>

                  <a
                    href={zaloBaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleZaloHold(selectedDay)}
                    className="w-full min-h-[44px] px-5 py-3 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/45 text-[#1C1917] text-xs uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    {copiedZaloNote ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#2F6F5E]" aria-hidden="true" />
                        <span>Đã Chép Ngày — Mở Zalo ({hotlineDisplay})</span>
                      </>
                    ) : (
                      <>
                        <MessageCircle className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
                        <span>Chat Zalo Tư Vấn Nhanh ({hotlineDisplay})</span>
                      </>
                    )}
                  </a>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {/* Built-in Consultation Modal when used standalone (e.g. /lich-cuoi) */}
      {modalDay && (
        <ConsultationModal
          isOpen={Boolean(modalDay)}
          onClose={() => setModalDay(null)}
          defaultWeddingDate={modalDay.displayDate}
          title={`Giữ Lịch Ngày ${modalDay.displayDate}`}
          subtitle={`Ngày ${modalDay.displayDate} (${modalDay.lunar.fullLabel}) — Để lại thông tin để chuyên viên PlusMoments kiểm tra & giữ trọn Ekip cho hai bạn.`}
          source="wedding_demand_calendar"
        />
      )}
    </section>
  );
}

export default WeddingDemandCalendar;
