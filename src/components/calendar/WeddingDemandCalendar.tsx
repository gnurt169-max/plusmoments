'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
  Sparkles,
  Compass,
  Check,
} from 'lucide-react';
import { useContact } from '@/context/ContactContext';
import { trackZaloClick } from '@/lib/tracking';
import {
  DEMAND_META,
  getTodayVietnamParts,
  type DemandLevel,
  type WeddingCalendarDay,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const LEGEND_ITEMS: { level: DemandLevel; label: string; dot: string }[] = [
  { level: 'HIGH', label: 'Lịch Đỏ (Ngày đẹp / Cao điểm — Nên giữ lịch sớm)', dot: 'bg-[#9B2C2C]' },
  { level: 'MEDIUM', label: 'Lịch Cam (Cuối tuần / Ngày tốt)', dot: 'bg-[#B7791F]' },
  { level: 'LOW', label: 'Lịch Xanh (Ngày thoáng — Chụp Pre-wedding lý tưởng)', dot: 'bg-[#2F6F5E]' },
  { level: 'FULL', label: 'Đã kín lịch', dot: 'bg-[#44403C]' },
];

export interface WeddingDemandCalendarProps {
  initialData?: WeddingCalendarMonthSummary;
  onSelectHoldDate?: (day: WeddingCalendarDay) => void;
  title?: string;
  subtitle?: string;
}

export function WeddingDemandCalendar({
  initialData,
  onSelectHoldDate,
  title = 'Tra Cứu Lịch Đỏ – Lịch Xanh Mùa Cưới',
  subtitle = 'Chọn tháng cưới dự kiến để xem ngày Hoàng Đạo, mật độ đặt lịch thực tế và giữ trọn Ekip chủ lực của PlusMoments.',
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
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => {
    if (initialData) {
      const todayDay = initialData.days.find((d) => d.isToday);
      return todayDay?.dateKey || initialData.days[0]?.dateKey || today.dateKey;
    }
    return today.dateKey;
  });
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [modalDay, setModalDay] = useState<WeddingCalendarDay | null>(null);
  const [copiedZaloNote, setCopiedZaloNote] = useState<boolean>(false);

  const cleanPhone = (contact.zaloPhone || contact.hotline || '0901577993').replace(/[^0-9]/g, '');
  const hotlineDisplay = contact.hotlineDisplay || '0901 577 993';
  const zaloBaseUrl = contact.zaloUrl || `https://zalo.me/${cleanPhone}`;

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
    // Only skip fetch if the currently rendered summary ALREADY matches the requested (year, month)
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

  const handlePrevMonth = () => {
    setViewMonth((prev) =>
      prev.month === 1
        ? { year: prev.year - 1, month: 12 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setViewMonth((prev) =>
      prev.month === 12
        ? { year: prev.year + 1, month: 1 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleHoldClick = (day: WeddingCalendarDay) => {
    if (onSelectHoldDate) {
      onSelectHoldDate(day);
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
            <span>✦ LỊCH ĐỎ – LỊCH XANH PLUSMOMENTS</span>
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

      {/* Legend Strip (Swipeable on mobile) */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar snap-x gap-2.5 px-5 -mx-5 md:mx-0 md:px-0 md:flex-wrap">
        {LEGEND_ITEMS.map((item) => (
          <span
            key={item.level}
            className="shrink-0 snap-start inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FDFBF7] border border-[#A68256]/22 text-[11px] text-[#57534E] whitespace-nowrap"
          >
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} aria-hidden="true" />
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      {/* Main Split: 7-Col Calendar Grid + 5-Col Selected Date Editorial Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* LEFT: CALENDAR CARD */}
        <div className="lg:col-span-7 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 overflow-hidden">
          {/* Month Bar */}
          <div className="px-4 sm:px-6 py-4 border-b border-[#A68256]/20 bg-[#F3EDE4]/70 flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Xem tháng trước"
              className="w-10 h-10 rounded-full border border-[#A68256]/35 bg-[#FDFBF7] hover:bg-[#1C1917] hover:text-[#FAF7F2] text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="text-center">
              <p className="font-serif text-xl sm:text-2xl text-[#1C1917]">
                {summary?.monthLabel || `Tháng ${String(month).padStart(2, '0')}, ${year}`}
              </p>
              {summary && (
                <p className="text-[11px] text-[#8C8275] mt-0.5">
                  {summary.highCount} ngày Lịch Đỏ • {summary.lowCount} ngày Lịch Xanh thoáng ekip
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Xem tháng sau"
              className="w-10 h-10 rounded-full border border-[#A68256]/35 bg-[#FDFBF7] hover:bg-[#1C1917] hover:text-[#FAF7F2] text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 border-b border-[#A68256]/18 bg-[#FAF7F2]">
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`py-2.5 text-center text-[11px] uppercase tracking-[0.16em] font-medium ${
                  idx >= 5 ? 'text-[#9B2C2C]' : 'text-[#8C8275]'
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          {loading && !summary ? (
            <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#57534E]">
              <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
              <span>Đang tải Lịch Đỏ – Lịch Xanh...</span>
            </div>
          ) : (
            <div className="relative grid grid-cols-7 gap-1 sm:gap-1.5 p-2.5 sm:p-4">
              {loading && (
                <div className="absolute inset-0 z-10 bg-[#FAF7F2]/60 backdrop-blur-[1px] flex items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-[#A68256]" />
                </div>
              )}

              {Array.from({ length: leadingEmptyCount }).map((_, idx) => (
                <div key={`pad-${idx}`} className="min-h-[54px] sm:min-h-[72px]" />
              ))}

              {summary?.days.map((day) => {
                const meta = DEMAND_META[day.demandLevel];
                const isSelected = selectedDay?.dateKey === day.dateKey;
                const isDimmed = onlyAvailable && day.demandLevel === 'FULL';

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(day.dateKey)}
                    aria-label={`Ngày ${day.displayDate}, ${day.lunar.fullLabel}, ${meta.shortLabel}`}
                    aria-pressed={isSelected}
                    className={`relative min-h-[54px] sm:min-h-[72px] p-1.5 sm:p-2 rounded-xl border transition-all duration-200 flex flex-col items-center justify-between cursor-pointer ${
                      meta.cellBg
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#1C1917] border-[#1C1917] shadow-sm scale-[1.02]'
                        : meta.cellBorder
                    } ${isDimmed ? 'opacity-30' : ''}`}
                  >
                    <div className="w-full flex items-center justify-between">
                      <span
                        className={`text-sm sm:text-base font-serif leading-none ${
                          day.isToday
                            ? 'px-1.5 py-0.5 rounded bg-[#1C1917] text-[#FAF7F2]'
                            : 'text-[#1C1917]'
                        }`}
                      >
                        {day.day}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${meta.dotBg}`}
                        aria-hidden="true"
                      />
                    </div>

                    <span className="text-[9px] sm:text-[10px] text-[#78716C] font-mono leading-none mt-1">
                      {day.lunar.shortLabel}
                    </span>

                    {day.badgeLabel && (
                      <span className="hidden sm:block w-full text-[9px] text-[#57534E] truncate text-center leading-tight mt-0.5">
                        {day.badgeLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: SELECTED DATE EDITORIAL DOSSIER PANEL */}
        <div className="lg:col-span-5 rounded-2xl bg-[#F3EDE4] border border-[#A68256]/28 p-6 sm:p-8 space-y-6">
          {selectedDay ? (
            <>
              <div className="space-y-2.5 pb-5 border-b border-[#A68256]/22">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-[0.22em] text-[#A68256] font-semibold">
                    ✦ CHI TIẾT NGÀY ĐANG CHỌN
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
                    <span>{DEMAND_META[selectedDay.demandLevel].shortLabel}</span>
                  </span>
                </div>

                <h3 className="font-serif text-3xl font-normal text-[#1C1917]">
                  Ngày {selectedDay.displayDate}
                </h3>

                <p className="text-xs sm:text-sm text-[#57534E] font-light">
                  Âm lịch:{' '}
                  <strong className="font-medium text-[#1C1917]">
                    {selectedDay.lunar.fullLabel}
                  </strong>{' '}
                  • Ngày {selectedDay.lunar.canChiDay}
                </p>

                {/* Auspicious & Holiday Chips */}
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedDay.lunar.isHoangDao && (
                    <span className="px-2.5 py-1 rounded-full bg-[#FDFBF7] border border-[#A68256]/35 text-[11px] text-[#856740] font-medium">
                      ✦ Ngày Hoàng Đạo
                    </span>
                  )}
                  {selectedDay.badgeLabel && (
                    <span className="px-2.5 py-1 rounded-full bg-[#FDFBF7] border border-[#A68256]/30 text-[11px] text-[#1C1917]">
                      {selectedDay.badgeLabel}
                    </span>
                  )}
                </div>
              </div>

              {/* Demand Advice & Concept Suggestion */}
              <div className="space-y-4">
                <div className="rounded-xl bg-[#FDFBF7] border border-[#A68256]/20 p-4 space-y-1.5">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#A68256] font-semibold">
                    Nhận Định Nhu Cầu Ekip
                  </p>
                  <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-relaxed">
                    {selectedDay.advice}
                  </p>
                </div>

                <div className="rounded-xl bg-[#FDFBF7] border border-[#A68256]/20 p-4 space-y-1.5">
                  <p className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#A68256] font-semibold">
                    <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Gợi Ý Concept Chụp Phù Hợp</span>
                  </p>
                  <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-relaxed">
                    {selectedDay.conceptSuggestion}
                  </p>
                </div>
              </div>

              {/* Direct Conversion CTAs */}
              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleHoldClick(selectedDay)}
                  className="w-full min-h-[48px] px-6 py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2 transition-colors duration-300 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#D4B996]" aria-hidden="true" />
                  <span>Giữ Lịch Ngày {selectedDay.displayDate} Ngay ✦</span>
                </button>

                <a
                  href={zaloBaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleZaloHold(selectedDay)}
                  className="w-full min-h-[44px] px-5 py-3 rounded-full bg-[#FDFBF7] hover:bg-[#FAF7F2] border border-[#A68256]/45 text-[#1C1917] text-xs uppercase tracking-[0.15em] font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {copiedZaloNote ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#2F6F5E]" aria-hidden="true" />
                      <span>Đã Chép Ngày — Mở Zalo {hotlineDisplay}</span>
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
                      <span>Nhắn Zalo Giữ Ngày ({hotlineDisplay})</span>
                    </>
                  )}
                </a>
              </div>
            </>
          ) : null}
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
