'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Pin,
  RotateCcw,
  Save,
  Sparkles,
  Users,
  CreditCard,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  DEMAND_META,
  WEEKDAY_FULL_VI,
  getTodayVietnamParts,
  pad2,
  type DemandLevel,
  type WeddingCalendarDay,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const DEMAND_OPTIONS: { level: DemandLevel; label: string; dot: string }[] = [
  { level: 'HIGH', label: 'Lịch Đỏ (Cao điểm)', dot: 'bg-[#9B2C2C]' },
  { level: 'MEDIUM', label: 'Lịch Cam (Ngày đẹp)', dot: 'bg-[#B7791F]' },
  { level: 'LOW', label: 'Lịch Xanh (Thoáng)', dot: 'bg-[#2F6F5E]' },
  { level: 'FULL', label: 'Kín Lịch (Khóa)', dot: 'bg-[#44403C]' },
];

export default function AdminWeddingCalendarPage() {
  const today = useMemo(() => getTodayVietnamParts(), []);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>({
    year: today.year,
    month: today.month,
  });
  const { year, month } = viewMonth;
  const [summary, setSummary] = useState<WeddingCalendarMonthSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const requestSeqRef = useRef<number>(0);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(today.dateKey);

  // Inspector form state
  const [editLevel, setEditLevel] = useState<DemandLevel>('LOW');
  const [editLabel, setEditLabel] = useState<string>('');
  const [editMaxSlots, setEditMaxSlots] = useState<number>(3);
  const [editAdminNote, setEditAdminNote] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState<boolean>(false);
  const [pickerYear, setPickerYear] = useState<number>(today.year);

  const fetchMonth = useCallback(async (y: number, m: number) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/calendar?year=${y}&month=${m}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (seq !== requestSeqRef.current) return;
      if (json.success && json.data) {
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
        console.error('Failed to load calendar:', err);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchMonth(year, month);
  }, [year, month, fetchMonth]);

  const selectedDay = useMemo(() => {
    if (!summary) return null;
    return summary.days.find((d) => d.dateKey === selectedDateKey) || summary.days[0] || null;
  }, [summary, selectedDateKey]);

  useEffect(() => {
    if (!selectedDay) return;
    setEditLevel(selectedDay.demandLevel);
    setEditLabel(selectedDay.customLabel || '');
    setEditMaxSlots(selectedDay.maxSlots);
    setEditAdminNote(selectedDay.adminNote || '');
  }, [selectedDay]);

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

  const handleJumpToday = () => {
    setViewMonth({ year: today.year, month: today.month });
    setSelectedDateKey(today.dateKey);
  };

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3200);
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey: selectedDay.dateKey,
          demandLevel: editLevel,
          customLabel: editLabel,
          maxSlots: editMaxSlots,
          adminNote: editAdminNote,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể lưu cấu hình ngày.');
      }
      await fetchMonth(year, month);
      showToast('success', `Đã lưu cấu hình cho ngày ${selectedDay.displayDate}`);
    } catch (err: any) {
      showToast('error', err.message || 'Lỗi khi lưu cấu hình.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetOverride = async () => {
    if (!selectedDay) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/calendar?dateKey=${selectedDay.dateKey}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể khôi phục mặc định.');
      }
      await fetchMonth(year, month);
      showToast('success', `Đã khôi phục tự động cho ngày ${selectedDay.displayDate}`);
    } catch (err: any) {
      showToast('error', err.message || 'Lỗi khi khôi phục.');
    } finally {
      setSaving(false);
    }
  };

  // Build leading empty cells for Monday-first grid (T2 -> CN)
  const leadingEmptyCount = useMemo(() => {
    if (!summary || summary.days.length === 0) return 0;
    const firstDow = summary.days[0].dayOfWeek; // 0 = Sun, 1 = Mon, ..., 6 = Sat
    return firstDow === 0 ? 6 : firstDow - 1;
  }, [summary]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1520px] mx-auto space-y-6">
      {/* TOP HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Điều Phối Ekip &amp; Đo Lường Nhu Cầu</span>
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917] mt-1">
            Lịch Đỏ – Lịch Xanh PlusMoments
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] font-light mt-0.5">
            Theo dõi ngày Hoàng Đạo, ngày lễ, số lượng đơn đặt cọc thực tế và ghi đè trạng thái Ekip theo từng ngày.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/lich-cuoi"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-medium text-stone-700 hover:border-[#A68256] hover:text-[#1C1917] transition-colors"
          >
            <span>Xem Trang Khách Hàng</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#A68256]" />
          </Link>

          <button
            type="button"
            onClick={handleJumpToday}
            className="px-4 py-2 rounded-xl bg-[#1C1917] text-[#FAF7F2] text-xs font-medium hover:bg-[#A68256] transition-colors cursor-pointer"
          >
            Hôm Nay
          </button>
        </div>
      </div>

      {/* TOAST FEEDBACK */}
      {toast && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-medium border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* MONTHLY KPI STATS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#9B2C2C]/20 p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#9B2C2C] font-semibold">
              Số ngày Lịch Đỏ trong tháng
            </p>
            <p className="font-serif text-3xl text-[#1C1917] mt-1">
              {summary ? summary.highCount : '—'}
              {summary && summary.fullCount > 0 && (
                <span className="text-xs font-sans text-[#57534E] ml-2">
                  (+{summary.fullCount} kín lịch)
                </span>
              )}
            </p>
          </div>
          <span className="w-10 h-10 rounded-full bg-[#9B2C2C]/10 flex items-center justify-center">
            <span className="w-3.5 h-3.5 rounded-full bg-[#9B2C2C]" />
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#2F6F5E]/20 p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#2F6F5E] font-semibold">
              Số ngày Lịch Xanh thoáng ekip
            </p>
            <p className="font-serif text-3xl text-[#1C1917] mt-1">
              {summary ? summary.lowCount : '—'}
              {summary && (
                <span className="text-xs font-sans text-[#57534E] ml-2">
                  ({summary.mediumCount} lịch cam)
                </span>
              )}
            </p>
          </div>
          <span className="w-10 h-10 rounded-full bg-[#2F6F5E]/10 flex items-center justify-center">
            <span className="w-3.5 h-3.5 rounded-full bg-[#2F6F5E]" />
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-[#A68256]/25 p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#8C6D46] font-semibold">
              Tổng booking đã chốt trong tháng
            </p>
            <p className="font-serif text-3xl text-[#1C1917] mt-1">
              {summary ? summary.totalBooked : '—'}
              {summary && (
                <span className="text-xs font-sans text-[#57534E] ml-2">
                  • {summary.totalLeads} khách hỏi (Leads)
                </span>
              )}
            </p>
          </div>
          <span className="w-10 h-10 rounded-full bg-[#A68256]/12 text-[#A68256] flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </span>
        </div>
      </div>

      {/* MAIN WORKSPACE: CALENDAR GRID + RIGHT INSPECTOR DRAWER */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT: MONTHLY HEATMAP CALENDAR (8/12) */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
          {/* Month Controls & Legend */}
          <div className="relative px-5 py-4 border-b border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF7F2]/80">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Tháng trước"
                className="w-9 h-9 rounded-full border border-[#A68256]/30 bg-white hover:bg-[#F3EDE4] flex items-center justify-center text-[#1C1917] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPickerYear(year);
                  setIsMonthPickerOpen((open) => !open);
                }}
                className="inline-flex items-center justify-center gap-1.5 min-w-[175px] px-3 py-1 rounded-full hover:bg-white transition-colors cursor-pointer"
              >
                <h2 className="font-serif text-xl sm:text-2xl text-[#1C1917]">
                  {summary?.monthLabel || `Tháng ${pad2(month)}, ${year}`}
                </h2>
                <ChevronDown
                  className={`w-4 h-4 text-[#A68256] transition-transform ${
                    isMonthPickerOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Tháng sau"
                className="w-9 h-9 rounded-full border border-[#A68256]/30 bg-white hover:bg-[#F3EDE4] flex items-center justify-center text-[#1C1917] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {isMonthPickerOpen && (
              <div className="absolute left-5 top-[calc(100%+6px)] z-30 w-[320px] rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-xl p-4 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#A68256]/18">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                    Chọn Tháng / Năm
                  </span>
                  <div className="inline-flex gap-1">
                    {[today.year, today.year + 1].map((yOpt) => (
                      <button
                        key={yOpt}
                        type="button"
                        onClick={() => setPickerYear(yOpt)}
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium cursor-pointer ${
                          pickerYear === yOpt
                            ? 'bg-[#1C1917] text-[#FAF7F2]'
                            : 'text-[#57534E] hover:bg-[#F3EDE4]'
                        }`}
                      >
                        {yOpt}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {Array.from({ length: 12 }, (_, idx) => idx + 1).map((mOpt) => (
                    <button
                      key={mOpt}
                      type="button"
                      onClick={() => {
                        setViewMonth({ year: pickerYear, month: mOpt });
                        setIsMonthPickerOpen(false);
                      }}
                      className={`py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                        pickerYear === year && mOpt === month
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-white text-[#1C1917] border-stone-200 hover:border-[#A68256]'
                      }`}
                    >
                      Th {mOpt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Compact Legend */}
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#57534E]">
              {DEMAND_OPTIONS.map((opt) => (
                <span key={opt.level} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                  <span>{DEMAND_META[opt.level].shortLabel}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Weekday Header */}
          <div className="grid grid-cols-7 border-b border-stone-200/70 bg-stone-50/70">
            {WEEKDAYS.map((dayName, idx) => (
              <div
                key={dayName}
                className={`py-2.5 text-center text-[11px] uppercase tracking-widest font-semibold ${
                  idx >= 5 ? 'text-[#9B2C2C]' : 'text-stone-500'
                }`}
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* Calendar Cells */}
          {loading && !summary ? (
            <div className="py-24 flex items-center justify-center gap-2 text-sm text-stone-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
              <span>Đang tải dữ liệu Lịch Đỏ - Lịch Xanh...</span>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1.5 p-2.5 sm:p-3 bg-[#FAF7F2]/40">
              {Array.from({ length: leadingEmptyCount }).map((_, i) => (
                <div key={`empty-${i}`} className="min-h-[86px] sm:min-h-[104px] rounded-xl bg-stone-100/40" />
              ))}

              {summary?.days.map((day) => {
                const meta = DEMAND_META[day.demandLevel];
                const isSelected = selectedDay?.dateKey === day.dateKey;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => setSelectedDateKey(day.dateKey)}
                    className={`relative text-left min-h-[84px] sm:min-h-[100px] p-2 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917] ring-2 ring-[#A68256] shadow-md'
                        : `${meta.cellBg} ${meta.cellBorder}`
                    }`}
                  >
                    {/* Top Row: Solar Day + Lunar Day */}
                    <div className="flex items-start justify-between gap-1">
                      <span
                        className={`text-sm sm:text-base font-serif leading-none ${
                          isSelected ? 'text-[#FAF7F2]' : meta.dayNumberColor
                        }`}
                      >
                        {day.day}
                      </span>

                      <div className="flex items-center gap-1">
                        {day.isOverridden && (
                          <Pin
                            className={`w-3 h-3 shrink-0 ${isSelected ? 'text-[#D4B996]' : 'text-[#A68256]'}`}
                            aria-label="Admin đã ghi đè"
                          />
                        )}
                        <span className={`text-[10px] font-mono ${isSelected ? 'text-[#D4B996]' : 'text-[#78716C]'}`}>
                          {day.lunar.shortLabel}
                        </span>
                      </div>
                    </div>

                    {/* Middle: Concise Non-Truncating Micro-Badge */}
                    {(day.isToday || day.shortCellTag) && (
                      <p
                        className={`text-[9px] sm:text-[10px] leading-tight font-medium mt-1 ${
                          isSelected
                            ? 'text-[#E6C896]'
                            : day.isToday
                              ? 'text-[#A68256]'
                              : day.demandLevel === 'HIGH'
                                ? 'text-[#8B1E1E]'
                                : 'text-[#57534E]'
                        }`}
                      >
                        {day.isToday ? 'Hôm nay' : day.shortCellTag}
                      </p>
                    )}

                    {/* Bottom: Demand Pill + Booking/Lead Counts */}
                    <div className="mt-auto pt-1.5 flex flex-wrap items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${
                          isSelected
                            ? 'bg-white/15 text-[#FAF7F2] border border-white/20'
                            : `${meta.badgeBg} ${meta.badgeText}`
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[#D4B996]' : meta.dotBg}`} />
                        <span className="hidden sm:inline">{meta.shortLabel}</span>
                      </span>

                      {(day.bookedCount > 0 || day.leadCount > 0) && (
                        <span
                          className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded-md border ${
                            isSelected
                              ? 'bg-white/15 text-[#FAF7F2] border-white/20'
                              : 'text-[#1C1917] bg-white/85 border-stone-200/80'
                          }`}
                        >
                          {day.bookedCount}/{day.maxSlots}
                          {day.leadCount > 0 ? ` • ${day.leadCount}L` : ''}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: INSPECTOR DRAWER / QUICK EDIT PANEL (4/12) */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
          {selectedDay ? (
            <>
              <div className="p-5 border-b border-stone-200/80 bg-[#FAF7F2]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                    ✦ Chi Tiết &amp; Ghi Đè Ngày
                  </span>
                  {selectedDay.isOverridden && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#A68256]/15 text-[#856740] text-[10px] font-semibold">
                      <Pin className="w-2.5 h-2.5" />
                      Đã Chỉnh Tay
                    </span>
                  )}
                </div>

                <h3 className="font-serif text-2xl text-[#1C1917] mt-1.5">
                  {WEEKDAY_FULL_VI[selectedDay.dayOfWeek]}, {selectedDay.displayDate}
                </h3>
                <p className="text-xs text-[#57534E] mt-1">
                  Âm lịch: <strong className="font-medium text-[#1C1917]">{selectedDay.lunar.fullLabel}</strong>
                  {' • '}Ngày {selectedDay.lunar.canChiDay}, Tháng {selectedDay.lunar.canChiMonth}
                </p>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {selectedDay.lunar.isHoangDao && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium">
                      ✦ Ngày Hoàng Đạo
                    </span>
                  )}
                  {selectedDay.holidayLabel && (
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-medium">
                      {selectedDay.holidayLabel}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-mono">
                    Booking: {selectedDay.bookedCount}/{selectedDay.maxSlots} • Leads: {selectedDay.leadCount}
                  </span>
                </div>
              </div>

              {/* Override Form */}
              <form onSubmit={handleSaveOverride} className="p-5 space-y-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-2">
                    Trạng Thái Lịch Hiển Thị
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {DEMAND_OPTIONS.map((opt) => {
                      const active = editLevel === opt.level;
                      return (
                        <button
                          key={opt.level}
                          type="button"
                          onClick={() => setEditLevel(opt.level)}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                            active
                              ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                              : 'bg-[#FAF7F2]/60 text-stone-700 border-stone-200 hover:border-[#A68256]'
                          }`}
                        >
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dot}`} />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1.5">
                      Nhãn Hiển Thị Cho Khách
                    </label>
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      placeholder="VD: Ngày Đại Cát — Còn 1 suất cuối"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1.5">
                      Max Ekip
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={editMaxSlots}
                      onChange={(e) => setEditMaxSlots(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono text-stone-900 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1.5">
                    Ghi Chú Nội Bộ (Chỉ Admin Thấy)
                  </label>
                  <textarea
                    rows={2}
                    value={editAdminNote}
                    onChange={(e) => setEditAdminNote(e.target.value)}
                    placeholder="VD: Ekip 1 chụp Đà Lạt, Ekip 2 trống buổi chiều..."
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-none focus:border-[#A68256]"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold uppercase tracking-wider transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Lưu Cấu Hình Ngày</span>
                  </button>

                  {selectedDay.isOverridden && (
                    <button
                      type="button"
                      onClick={handleResetOverride}
                      disabled={saving}
                      title="Khôi phục về tính toán tự động"
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Tự động</span>
                    </button>
                  )}
                </div>
              </form>

              {/* REAL CUSTOMERS LIST FOR THIS DAY */}
              <div className="p-5 border-t border-stone-200/80 bg-stone-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-700">
                    Khách Đặt / Hỏi Ngày {selectedDay.displayDate}
                  </p>
                  <span className="text-[11px] font-mono text-stone-500">
                    {selectedDay.bookings?.length || 0} bản ghi
                  </span>
                </div>

                {!selectedDay.bookings || selectedDay.bookings.length === 0 ? (
                  <p className="text-xs text-stone-500 font-light italic py-2">
                    Chưa có đơn đặt cọc hoặc khách hỏi trùng ngày này.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {selectedDay.bookings.map((ref) => (
                      <Link
                        key={`${ref.type}-${ref.id}`}
                        href={ref.type === 'ORDER' ? '/admin/orders' : '/admin/leads'}
                        className="block p-3 rounded-xl bg-white border border-stone-200/80 hover:border-[#A68256] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917]">
                            {ref.type === 'ORDER' ? (
                              <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Users className="w-3.5 h-3.5 text-[#A68256]" />
                            )}
                            <span>{ref.customerName}</span>
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              ref.type === 'ORDER' || ref.status === 'BOOKED'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {ref.type === 'ORDER' ? `Đơn ${ref.orderCode || ref.status}` : `Lead • ${ref.status}`}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-1 font-mono">
                          {ref.phone} {ref.packageName ? `• ${ref.packageName}` : ''}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
