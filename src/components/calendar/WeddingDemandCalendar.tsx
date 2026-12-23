'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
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

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const PEAK_SOLAR_MONTHS = new Set([1, 2, 3, 10, 11, 12]);

type SpotlightFilter = 'ALL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'AVAILABLE';

export interface CalendarConceptPhotosProp {
  ceremony?: string;
  weekend?: string;
  prewedding?: string;
}

export interface WeddingDemandCalendarProps {
  initialData?: WeddingCalendarMonthSummary;
  conceptPhotos?: CalendarConceptPhotosProp;
  onSelectHoldDate?: (day: WeddingCalendarDay) => void;
  title?: string;
  subtitle?: string;
}

function getAuspiciousHours(day: WeddingCalendarDay): string {
  if (day.demandLevel === 'LOW') {
    return '06:30 – 09:30 • 15:30 – 17:30';
  }
  if (day.lunar.isHoangDao) {
    return '07:30 – 10:30 • 16:30 – 19:30';
  }
  return '08:00 – 11:00 • 16:00 – 19:00';
}

function getCapacityStatus(day: WeddingCalendarDay): {
  label: string;
  ratioPercent: number;
  barColor: string;
  textColor: string;
} {
  const maxSlots = Math.max(1, day.maxSlots || 3);
  if (day.demandLevel === 'FULL' || day.remainingSlots <= 0) {
    return {
      label: `Đã kín lịch — Đủ ${maxSlots}/${maxSlots} ekip`,
      ratioPercent: 100,
      barColor: 'bg-[#44403C]',
      textColor: 'text-[#57534E]',
    };
  }
  if (day.demandLevel === 'HIGH') {
    const remaining = Math.min(day.remainingSlots, Math.max(1, maxSlots - Math.max(day.bookedCount, maxSlots - 1)));
    const used = Math.max(day.bookedCount, maxSlots - remaining);
    return {
      label: `Cao điểm — Chỉ còn ${remaining} suất ekip cuối`,
      ratioPercent: Math.min(92, Math.round((used / maxSlots) * 100)),
      barColor: 'bg-[#9B2C2C]',
      textColor: 'text-[#8B1E1E]',
    };
  }
  if (day.demandLevel === 'MEDIUM') {
    const used = Math.max(day.bookedCount, 1);
    const remaining = Math.max(1, maxSlots - used);
    return {
      label: `Nhu cầu khá — Còn ${remaining}/${maxSlots} ekip chủ lực`,
      ratioPercent: Math.round((used / maxSlots) * 100),
      barColor: 'bg-[#A68256]',
      textColor: 'text-[#7C4D12]',
    };
  }
  return {
    label: `Thoáng lịch — Sẵn sàng ${day.remainingSlots}/${maxSlots} ekip chủ lực`,
    ratioPercent: Math.max(16, Math.round((day.bookedCount / maxSlots) * 100)),
    barColor: 'bg-[#2F6F5E]',
    textColor: 'text-[#1E4D40]',
  };
}

export function WeddingDemandCalendar({
  initialData,
  conceptPhotos,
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
  const [spotlightFilter, setSpotlightFilter] = useState<SpotlightFilter>('ALL');
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState<boolean>(false);
  const [pickerYear, setPickerYear] = useState<number>(year);
  const [modalDay, setModalDay] = useState<WeddingCalendarDay | null>(null);
  const [holdToast, setHoldToast] = useState<string | null>(null);
  const [copiedZaloNote, setCopiedZaloNote] = useState<boolean>(false);

  const cleanPhone = (contact.zaloPhone || contact.hotline || '0901577993').replace(/[^0-9]/g, '');
  const hotlineDisplay = contact.hotlineDisplay || '0901 577 993';
  const zaloBaseUrl = contact.zaloUrl || `https://zalo.me/${cleanPhone}`;
  const selectableYears = useMemo(() => [today.year, today.year + 1], [today.year]);

  useEffect(() => {
    if (isMonthPickerOpen) {
      setPickerYear(year);
    }
  }, [isMonthPickerOpen, year]);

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

  // Pad trailing cells so the seamless hairline grid ends on a clean full week row
  const trailingEmptyCount = useMemo(() => {
    if (!summary) return 0;
    const total = leadingEmptyCount + summary.days.length;
    const rem = total % 7;
    return rem === 0 ? 0 : 7 - rem;
  }, [leadingEmptyCount, summary]);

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

  // Resolve real concept banner image & caption for the selected day (DB-only, zero broken fallback paths)
  const conceptBanner = useMemo(() => {
    const level: DemandLevel = selectedDay?.demandLevel || 'HIGH';
    if (level === 'HIGH') {
      return {
        src: conceptPhotos?.ceremony || conceptPhotos?.weekend || conceptPhotos?.prewedding || '',
        tag: 'Lễ Gia Tiên & Phóng Sự Cưới',
      };
    }
    if (level === 'LOW') {
      return {
        src: conceptPhotos?.prewedding || conceptPhotos?.weekend || conceptPhotos?.ceremony || '',
        tag: 'Pre-Wedding Ngoại Cảnh Riêng Tư',
      };
    }
    return {
      src: conceptPhotos?.weekend || conceptPhotos?.prewedding || conceptPhotos?.ceremony || '',
      tag: 'Studio Couture & Tiệc Cuối Tuần',
    };
  }, [selectedDay?.demandLevel, conceptPhotos]);

  const spotlightOptions: { id: SpotlightFilter; label: string; dot?: string; star?: boolean }[] = [
    { id: 'ALL', label: 'Tất Cả' },
    { id: 'HIGH', label: 'Lịch Đỏ — Đại Cát', star: true },
    { id: 'MEDIUM', label: 'Lịch Cam — Ngày Tốt', dot: 'bg-[#A68256]' },
    { id: 'LOW', label: 'Lịch Xanh — Thoáng Ekip', dot: 'bg-[#2F6F5E]' },
    { id: 'AVAILABLE', label: 'Chỉ Ngày Còn Trống' },
  ];

  const isDayHighlighted = (day: WeddingCalendarDay): boolean => {
    if (spotlightFilter === 'ALL') return true;
    if (spotlightFilter === 'AVAILABLE') return day.demandLevel !== 'FULL';
    return day.demandLevel === spotlightFilter;
  };

  const capacity = selectedDay ? getCapacityStatus(selectedDay) : null;

  return (
    <section className="w-full space-y-6">
      {/* Header Row */}
      <div className="space-y-2 max-w-2xl">
        <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
          <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
          <span>BESPOKE WEDDING ALMANAC • LỊCH ĐỎ – LỊCH XANH</span>
        </div>
        <h2 className="font-serif text-[28px] sm:text-4xl font-normal leading-[1.18] text-[#1C1917]">
          {title}
        </h2>
        <p className="text-sm text-[#57534E] font-light leading-relaxed">
          {subtitle}
        </p>
      </div>

      {/* Interactive Spotlight Filter Bar (Replaces Static Legend — Swipeable on Mobile) */}
      <div
        role="group"
        aria-label="Lọc nổi bật theo nhóm ngày"
        className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x gap-2 px-5 -mx-5 md:mx-0 md:px-0 md:flex-wrap"
      >
        {spotlightOptions.map((opt) => {
          const isActive = spotlightFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSpotlightFilter(opt.id)}
              aria-pressed={isActive}
              className={`shrink-0 snap-start min-h-[40px] px-4 py-2 rounded-full border text-xs transition-all duration-300 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917] font-medium shadow-xs'
                  : 'bg-[#FDFBF7] text-[#57534E] border-[#A68256]/25 hover:border-[#A68256]/65 hover:text-[#1C1917]'
              }`}
            >
              {opt.star && (
                <span
                  aria-hidden="true"
                  className={isActive ? 'text-[#E6C896]' : 'text-[#8B1E1E]'}
                >
                  PM
                </span>
              )}
              {opt.dot && (
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full shrink-0 ${opt.dot}`}
                />
              )}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Split: 7-Col Seamless Hairline Almanac Grid + 5-Col Visual Concept Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* =================================================================
            LEFT COLUMN (7/12): SEAMLESS FINE-ART HAIRLINE PAPER GRID
        ================================================================= */}
        <div className="lg:col-span-7 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/28 overflow-visible shadow-[0_14px_40px_rgba(28,25,23,0.04)]">
          {/* Spacious Month Header with Popover Picker (Clear Breathing Room Above Hairline) */}
          <div
            ref={pickerRef}
            className="relative px-4 sm:px-6 py-5 border-b border-[#A68256]/20 bg-[#FAF7F2] rounded-t-2xl flex items-center justify-between gap-3"
          >
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Xem tháng trước"
              className="w-10 h-10 rounded-full border border-[#A68256]/35 bg-[#FDFBF7] hover:bg-[#1C1917] hover:text-[#FAF7F2] text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1.5">
              <button
                type="button"
                onClick={() => setIsMonthPickerOpen((open) => !open)}
                aria-expanded={isMonthPickerOpen}
                aria-label="Chọn nhanh tháng và năm"
                className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full hover:bg-[#F3EDE4]/80 transition-colors cursor-pointer"
              >
                <span className="font-serif text-xl sm:text-2xl text-[#1C1917] tracking-tight">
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
                <p className="text-[11px] tracking-[0.06em] text-[#78716C] pb-0.5">
                  <span className="text-[#8B1E1E] font-medium">{summary.highCount} Lịch Đỏ</span>
                  <span className="mx-2 text-[#A68256]/60">·</span>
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

            {/* Interactive Quick Month & Year Popover */}
            {isMonthPickerOpen && (
              <div className="absolute left-1/2 -translate-x-1/2 top-[calc(100%+8px)] z-30 w-[min(92vw,360px)] rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-[0_24px_60px_rgba(28,25,23,0.16)] p-4 space-y-4">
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

          {/* Weekday Header Row */}
          <div className="grid grid-cols-7 border-b border-[#A68256]/18 bg-[#FDFBF7]">
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`py-3 text-center text-[10px] sm:text-[11px] uppercase tracking-[0.18em] font-medium ${
                  idx >= 5 ? 'text-[#8B1E1E]' : 'text-[#8C8275]'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Seamless Hairline Paper Grid */}
          {loading && !summary ? (
            <div className="py-24 flex items-center justify-center gap-2 text-sm text-[#57534E]">
              <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
              <span>Đang tải ấn phẩm lịch...</span>
            </div>
          ) : (
            <div className="relative grid grid-cols-7 bg-[#FDFBF7]">
              {loading && (
                <div className="absolute inset-0 z-20 bg-[#FDFBF7]/65 backdrop-blur-[1px] flex items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#A68256]" />
                </div>
              )}

              {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
                <div
                  key={`pad-start-${idx}`}
                  className="min-h-[58px] sm:min-h-[78px] border-r border-b border-[#A68256]/15 bg-[#FAF7F2]/40"
                />
              ))}

              {summary?.days.map((day, index) => {
                const isSelected = selectedDay?.dateKey === day.dateKey;
                const isSpotlightMatch = isDayHighlighted(day);
                const cellIndexInGrid = leadingEmptyCount + index;
                const isLastCol = cellIndexInGrid % 7 === 6;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => handleSelectDay(day, true)}
                    aria-label={`Ngày ${day.displayDate}, ${day.lunar.fullLabel}, ${DEMAND_META[day.demandLevel].shortLabel}`}
                    aria-pressed={isSelected}
                    className={`group relative min-h-[58px] sm:min-h-[78px] px-1 py-2 sm:p-2.5 border-b border-[#A68256]/15 ${
                      isLastCol ? '' : 'border-r border-[#A68256]/15'
                    } transition-all duration-300 flex flex-col items-center justify-between cursor-pointer focus-visible:outline-none ${
                      !isSelected && day.demandLevel === 'HIGH'
                        ? 'bg-[#8B1E1E]/[0.04] hover:bg-[#8B1E1E]/[0.08]'
                        : !isSelected
                          ? 'bg-transparent hover:bg-[#F3EDE4]/55'
                          : ''
                    } ${!isSpotlightMatch && !isSelected ? 'opacity-30' : 'opacity-100'}`}
                  >
                    {/* Animated Sliding Velvet Highlight */}
                    {isSelected && (
                      <motion.span
                        layoutId="selectedCalendarDay"
                        transition={{ duration: 0.34, ease: LUXURY_EASE }}
                        className="absolute inset-1 rounded-xl bg-[#1C1917] border border-[#A68256] shadow-[0_8px_22px_rgba(28,25,23,0.2)] z-0"
                      />
                    )}

                    {/* Top Row: Solar Day (Serif) + Refined Indicator */}
                    <div className="relative z-10 w-full flex items-start justify-between px-0.5">
                      <span
                        className={`font-serif text-[16px] sm:text-xl leading-none transition-colors ${
                          isSelected
                            ? 'text-[#FAF7F2] font-normal'
                            : day.demandLevel === 'HIGH'
                              ? 'text-[#8B1E1E] font-medium'
                              : day.demandLevel === 'FULL'
                                ? 'text-[#8C8275]/60 line-through font-normal'
                                : 'text-[#1C1917] font-normal'
                        }`}
                      >
                        {day.day}
                      </span>

                      {day.demandLevel === 'HIGH' ? (
                        <span
                          aria-hidden="true"
                          className={`text-[10px] leading-none transition-colors ${
                            isSelected ? 'text-[#D4B996]' : 'text-[#9B2C2C]'
                          }`}
                        >
                          PM
                        </span>
                      ) : day.demandLevel === 'MEDIUM' ? (
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full mt-1 ${
                            isSelected ? 'bg-[#D4B996]' : 'bg-[#A68256]'
                          }`}
                        />
                      ) : day.demandLevel === 'LOW' ? (
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full mt-1 ${
                            isSelected ? 'bg-[#D4B996]' : 'bg-[#2F6F5E]'
                          }`}
                        />
                      ) : null}
                    </div>

                    {/* Lunar Date (Concise, Zero Truncation) */}
                    <span
                      className={`relative z-10 text-[9px] sm:text-[10px] leading-none tracking-tight transition-colors ${
                        isSelected ? 'text-[#D4B996]' : 'text-[#8C8275]'
                      }`}
                    >
                      {day.lunar.shortLabel}
                    </span>

                    {/* Micro-Tag (Today or 1–2 word auspicious tag) */}
                    {day.isToday ? (
                      <span
                        className={`relative z-10 text-[8px] sm:text-[9px] uppercase tracking-[0.1em] leading-none font-medium ${
                          isSelected ? 'text-[#E6C896]' : 'text-[#A68256]'
                        }`}
                      >
                        Hôm nay
                      </span>
                    ) : day.shortCellTag ? (
                      <span
                        className={`relative z-10 hidden sm:inline-block text-[9px] leading-none font-medium ${
                          isSelected
                            ? 'text-[#E6C896]'
                            : day.demandLevel === 'HIGH'
                              ? 'text-[#8B1E1E]/90'
                              : 'text-[#8C8275]'
                        }`}
                      >
                        {day.shortCellTag}
                      </span>
                    ) : (
                      <span className="relative z-10 hidden sm:block h-[9px]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}

              {Array.from({ length: trailingEmptyCount }).map((_, idx) => {
                const isLast = idx === trailingEmptyCount - 1;
                return (
                  <div
                    key={`pad-end-${idx}`}
                    className={`min-h-[58px] sm:min-h-[78px] border-b border-[#A68256]/15 bg-[#FAF7F2]/40 ${
                      isLast ? '' : 'border-r border-[#A68256]/15'
                    }`}
                  />
                );
              })}
            </div>
          )}

          {/* Quick-Pick Auspicious Pills ("Ngày Đại Cát Nổi Bật Trong Tháng") */}
          {quickPickAuspiciousDays.length > 0 && (
            <div className="px-4 sm:px-5 py-4 bg-[#FAF7F2]/85 rounded-b-2xl space-y-2.5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                Ngày Đại Cát Nổi Bật Trong Tháng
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
                          : 'bg-[#FDFBF7] text-[#8B1E1E] border-[#9B2C2C]/25 hover:border-[#9B2C2C]/60 hover:bg-[#FDF4F4]'
                      }`}
                    >
                      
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
            RIGHT COLUMN (5/12): BESPOKE ALMANAC CARD WITH REAL-PHOTO BANNER
        ================================================================= */}
        <div
          ref={dossierRef}
          className="lg:col-span-5 scroll-mt-24 rounded-2xl overflow-hidden bg-[#FDFBF7] border border-[#A68256]/30 shadow-[0_18px_48px_rgba(28,25,23,0.06)]"
        >
          {/* Real-Photo Concept Banner (aspect-[21/9], Portrait-Safe object-[50%_18%]) */}
          <div className="relative aspect-[21/9] w-full overflow-hidden bg-gradient-to-br from-[#2A2522] via-[#1C1917] to-[#2F2822]">
            {conceptBanner.src ? (
              <AnimatePresence mode="wait">
                <motion.img
                  key={conceptBanner.src}
                  src={conceptBanner.src}
                  alt={conceptBanner.tag}
                  initial={{ opacity: 0.4, scale: 1.04 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0.4 }}
                  transition={{ duration: 0.65, ease: LUXURY_EASE }}
                  className="w-full h-full object-cover object-[50%_18%] select-none pointer-events-none"
                />
              </AnimatePresence>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="font-serif text-sm tracking-[0.28em] uppercase text-[#D4B996]/70">
                  PlusMoments Atelier
                </span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1917]/65 via-[#1C1917]/15 to-transparent"
            />
            <div className="absolute bottom-3 left-5 right-5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1C1917]/75 backdrop-blur-md border border-[#D4B996]/35 text-[10px] uppercase tracking-[0.18em] text-[#FAF7F2]">
                
                <span>{conceptBanner.tag}</span>
              </span>
            </div>
          </div>

          {/* Animated Selected Day Details */}
          <div className="p-6 sm:p-7">
            <AnimatePresence mode="wait">
              {selectedDay && capacity ? (
                <motion.div
                  key={selectedDay.dateKey}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: LUXURY_EASE }}
                  className="space-y-6"
                >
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

                  {/* Hero Solar Date + Full Lunar & Can Chi + Giờ Hoàng Đạo */}
                  <div className="flex items-start gap-5 pb-6 border-b border-[#A68256]/20">
                    <div className="shrink-0 text-center pr-5 border-r border-[#A68256]/20">
                      <span className="block font-serif text-5xl font-normal leading-none text-[#1C1917]">
                        {pad2(selectedDay.day)}
                      </span>
                      <span className="block mt-2 text-[10px] uppercase tracking-[0.2em] text-[#8C8275]">
                        Th {pad2(selectedDay.month)} / {selectedDay.year}
                      </span>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <p className="font-serif text-lg sm:text-xl text-[#1C1917] leading-snug">
                        {selectedDay.lunar.fullLabel}
                      </p>
                      <p className="text-xs text-[#57534E] font-light leading-relaxed">
                        Ngày {selectedDay.lunar.canChiDay}, Tháng {selectedDay.lunar.canChiMonth}, Năm{' '}
                        {selectedDay.lunar.canChiYear}
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-xs text-[#78716C] font-light pt-0.5">
                        <Clock className="w-3.5 h-3.5 text-[#A68256] shrink-0" aria-hidden="true" />
                        <span>Giờ đẹp: {getAuspiciousHours(selectedDay)}</span>
                      </p>
                    </div>
                  </div>

                  {/* Studio Capacity Indicator Bar */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                        Tình Trạng Lịch Ekip
                      </span>
                      <span className={`font-medium ${capacity.textColor}`}>
                        {capacity.label}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#EFE7DB] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${capacity.barColor}`}
                        style={{ width: `${capacity.ratioPercent}%` }}
                      />
                    </div>
                    <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-[1.72] pt-0.5">
                      {selectedDay.advice}
                    </p>
                  </div>

                  {/* Concept Suggestion (Hairline Separated) */}
                  <div className="pt-5 border-t border-[#A68256]/18 space-y-1.5">
                    <p className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                      <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gợi Ý Concept Phù Hợp</span>
                    </p>
                    <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-[1.72]">
                      {selectedDay.conceptSuggestion}
                    </p>
                  </div>

                  {/* Confirmation Toast */}
                  {holdToast && (
                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F2F7F5] border border-[#2F6F5E]/30 text-xs text-[#1E4D40]">
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{holdToast}</span>
                    </div>
                  )}

                  {/* Clean Action Cluster (Zero Duplicate Icons) */}
                  <div className="pt-1 space-y-3">
                    <button
                      type="button"
                      onClick={() => handleHoldClick(selectedDay)}
                      className="w-full min-h-[48px] px-6 py-3.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs uppercase tracking-[0.2em] font-medium inline-flex items-center justify-center transition-all duration-300 shadow-[0_10px_28px_rgba(166,130,86,0.28)] cursor-pointer"
                    >
                      <span>Giữ Lịch Ngày {selectedDay.displayDate}</span>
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
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Standalone Consultation Modal */}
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
