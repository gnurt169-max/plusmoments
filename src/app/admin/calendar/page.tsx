'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Aperture,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Image as ImageIcon,
  Info,
  Loader2,
  Megaphone,
  Pin,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Tag,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import {
  DEMAND_META,
  WEEKDAY_FULL_VI,
  getTodayVietnamParts,
  pad2,
  type DemandLevel,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';
import type {
  BulkCalendarOverrideInput,
  CalendarMonthAnalytics,
} from '@/lib/wedding-calendar-server';

const MIN_YEAR = 2024;
const MAX_YEAR = 2035;
const MAX_BULK_DAYS = 90;
const YEAR_OPTIONS = Array.from(
  { length: MAX_YEAR - MIN_YEAR + 1 },
  (_, idx) => MIN_YEAR + idx
);

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const DEMAND_OPTIONS: { level: DemandLevel; label: string; dot: string }[] = [
  { level: 'HIGH', label: 'Lịch Đỏ (Cao điểm)', dot: 'bg-[#9B2C2C]' },
  { level: 'MEDIUM', label: 'Lịch Cam (Ngày đẹp)', dot: 'bg-[#B7791F]' },
  { level: 'LOW', label: 'Lịch Xanh (Thoáng)', dot: 'bg-[#2F6F5E]' },
  { level: 'FULL', label: 'Kín Lịch (Khóa)', dot: 'bg-[#44403C]' },
];

const VND_FORMATTER = new Intl.NumberFormat('vi-VN');

function formatCurrencyVnd(amount: number): string {
  return `${VND_FORMATTER.format(Math.round(amount))}₫`;
}

function formatShortDdMm(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

function formatVietnamTimeHhMm(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(parsed);
}

function countInclusiveDays(startDate: string, endDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return null;
  }
  const [y1, m1, d1] = startDate.split('-').map(Number);
  const [y2, m2, d2] = endDate.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / 86_400_000) + 1;
}

function getOrderStatusPresentation(status: string): {
  label: string;
  pillClass: string;
  iconClass: string;
} {
  const upper = status.trim().toUpperCase();
  if (upper === 'PAID') {
    return {
      label: 'Đã cọc',
      pillClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      iconClass: 'text-emerald-600',
    };
  }
  if (upper === 'IN_PROGRESS') {
    return {
      label: 'Đang thực hiện',
      pillClass: 'bg-sky-50 text-sky-700 border border-sky-200',
      iconClass: 'text-sky-600',
    };
  }
  if (upper === 'COMPLETED') {
    return {
      label: 'Hoàn tất',
      pillClass: 'bg-teal-50 text-teal-800 border border-teal-200',
      iconClass: 'text-teal-700',
    };
  }
  if (upper === 'PENDING') {
    return {
      label: 'Chờ thanh toán — chưa tính suất',
      pillClass: 'bg-amber-50 text-amber-800 border border-amber-200',
      iconClass: 'text-amber-600',
    };
  }
  return {
    label: status,
    pillClass: 'bg-stone-100 text-stone-700 border border-stone-200',
    iconClass: 'text-stone-500',
  };
}

export default function AdminWeddingCalendarPage() {
  const today = useMemo(() => getTodayVietnamParts(), []);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>({
    year: today.year,
    month: today.month,
  });
  const { year, month } = viewMonth;

  const [summary, setSummary] = useState<WeddingCalendarMonthSummary | null>(null);
  const [analytics, setAnalytics] = useState<CalendarMonthAnalytics | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<{ code?: number; message: string } | null>(
    null
  );
  const requestSeqRef = useRef<number>(0);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(today.dateKey);

  // Inspector form state
  const [editLevel, setEditLevel] = useState<DemandLevel>('LOW');
  const [editLabel, setEditLabel] = useState<string>('');
  const [editMaxSlots, setEditMaxSlots] = useState<number>(3);
  const [editAdminNote, setEditAdminNote] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  // Toast with proper timeout cleanup
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Month/Year picker popover
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState<boolean>(false);
  const [pickerYear, setPickerYear] = useState<number>(today.year);

  // Bulk override modal state
  const [isBulkModalOpen, setIsBulkModalOpen] = useState<boolean>(false);
  const [bulkMode, setBulkMode] = useState<'UPSERT' | 'CLEAR'>('UPSERT');
  const [bulkStartDate, setBulkStartDate] = useState<string>(today.dateKey);
  const [bulkEndDate, setBulkEndDate] = useState<string>(today.dateKey);
  const [bulkDemandLevel, setBulkDemandLevel] = useState<DemandLevel | 'KEEP' | 'AUTO'>(
    'KEEP'
  );
  const [bulkMaxSlots, setBulkMaxSlots] = useState<string>('');
  const [bulkCustomLabel, setBulkCustomLabel] = useState<string>('');
  const [bulkNote, setBulkNote] = useState<string>('');
  const [bulkSaving, setBulkSaving] = useState<boolean>(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const copyText = useCallback(
    async (value: string, label: string) => {
      try {
        await navigator.clipboard.writeText(value);
        showToast('success', `Đã sao chép ${label}: ${value}`);
      } catch {
        showToast('error', `Không thể sao chép ${label}.`);
      }
    },
    [showToast]
  );

  const fetchMonth = useCallback(async (y: number, m: number) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/admin/calendar?year=${y}&month=${m}&includeAnalytics=true`,
        {
          cache: 'no-store',
        }
      );

      let json: {
        success?: boolean;
        data?: WeddingCalendarMonthSummary;
        analytics?: CalendarMonthAnalytics;
        error?: string;
      } = {};
      try {
        json = await res.json();
      } catch {
        json = {};
      }

      if (seq !== requestSeqRef.current) return;

      if (res.status === 401 || res.status === 403) {
        setSummary(null);
        setAnalytics(null);
        setFetchError({
          code: res.status,
          message:
            json.error ||
            (res.status === 401
              ? 'Phiên đăng nhập quản trị đã hết hạn. Vui lòng đăng nhập lại.'
              : 'Bạn không có quyền truy cập phân hệ Lịch Đỏ – Lịch Xanh.'),
        });
        return;
      }

      if (!res.ok || !json.success || !json.data) {
        setFetchError({
          code: res.status,
          message:
            json.error ||
            'Không thể tải dữ liệu Lịch Đỏ – Lịch Xanh từ hệ thống.',
        });
        return;
      }

      setSummary(json.data);
      setAnalytics(json.analytics ?? null);
      setSelectedDateKey((prev) => {
        const exists = json.data!.days.some((d) => d.dateKey === prev);
        if (exists) return prev;
        const todayInMonth = json.data!.days.find((d) => d.isToday);
        return todayInMonth ? todayInMonth.dateKey : json.data!.days[0]?.dateKey || prev;
      });
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      console.error('Failed to load admin calendar:', err);
      setFetchError({
        message: 'Lỗi kết nối máy chủ khi tải dữ liệu Lịch Đỏ – Lịch Xanh.',
      });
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
    return (
      summary.days.find((d) => d.dateKey === selectedDateKey) || summary.days[0] || null
    );
  }, [summary, selectedDateKey]);

  useEffect(() => {
    if (!selectedDay) return;
    setEditLevel(selectedDay.demandLevel);
    setEditLabel(selectedDay.customLabel || '');
    setEditMaxSlots(selectedDay.maxSlots);
    setEditAdminNote(selectedDay.adminNote || '');
  }, [selectedDay]);

  const canGoPrev = year > MIN_YEAR || month > 1;
  const canGoNext = year < MAX_YEAR || month < 12;

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    setViewMonth((prev) =>
      prev.month === 1
        ? { year: Math.max(MIN_YEAR, prev.year - 1), month: 12 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    if (!canGoNext) return;
    setViewMonth((prev) =>
      prev.month === 12
        ? { year: Math.min(MAX_YEAR, prev.year + 1), month: 1 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleJumpToday = () => {
    setViewMonth({ year: today.year, month: today.month });
    setSelectedDateKey(today.dateKey);
  };

  const openBulkModal = () => {
    const baseKey = selectedDay?.dateKey || today.dateKey;
    setBulkMode('UPSERT');
    setBulkStartDate(baseKey);
    setBulkEndDate(baseKey);
    setBulkDemandLevel('KEEP');
    setBulkMaxSlots('');
    setBulkCustomLabel('');
    setBulkNote('');
    setBulkError(null);
    setIsBulkModalOpen(true);
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDay) return;

    const normalizedMaxSlots = Number.isFinite(editMaxSlots)
      ? Math.max(0, Math.min(20, Math.floor(editMaxSlots)))
      : 3;

    setSaving(true);
    try {
      const res = await fetch('/api/admin/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateKey: selectedDay.dateKey,
          demandLevel: normalizedMaxSlots === 0 ? 'FULL' : editLevel,
          customLabel: editLabel,
          maxSlots: normalizedMaxSlots,
          adminNote: editAdminNote,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể lưu cấu hình ngày.');
      }
      await fetchMonth(year, month);
      showToast('success', `Đã lưu cấu hình cho ngày ${selectedDay.displayDate}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Lỗi khi lưu cấu hình ngày.';
      showToast('error', message);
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
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Lỗi khi khôi phục mặc định.';
      showToast('error', message);
    } finally {
      setSaving(false);
    }
  };

  const bulkSpanDays = useMemo(
    () => countInclusiveDays(bulkStartDate, bulkEndDate),
    [bulkStartDate, bulkEndDate]
  );

  const bulkClientValidationError = useMemo(() => {
    if (!bulkStartDate || !bulkEndDate) {
      return 'Vui lòng chọn đủ ngày bắt đầu và ngày kết thúc.';
    }
    if (bulkSpanDays === null) {
      return 'Định dạng ngày không hợp lệ.';
    }
    if (bulkSpanDays <= 0) {
      return 'Ngày bắt đầu không được lớn hơn ngày kết thúc.';
    }
    if (bulkSpanDays > MAX_BULK_DAYS) {
      return `Chỉ hỗ trợ tối đa ${MAX_BULK_DAYS} ngày mỗi lần (đang chọn ${bulkSpanDays} ngày).`;
    }
    const startYear = Number(bulkStartDate.slice(0, 4));
    const endYear = Number(bulkEndDate.slice(0, 4));
    if (startYear < MIN_YEAR || endYear > MAX_YEAR) {
      return `Khoảng ngày phải nằm trong phạm vi ${MIN_YEAR}–${MAX_YEAR}.`;
    }

    if (bulkMode === 'UPSERT') {
      const hasMaxSlots = bulkMaxSlots.trim() !== '';
      if (hasMaxSlots) {
        const parsed = Number(bulkMaxSlots);
        if (!Number.isInteger(parsed) || parsed < 0 || parsed > 20) {
          return 'Max Ekip phải là số nguyên từ 0 đến 20.';
        }
      }
      if (bulkCustomLabel.trim().length > 60) {
        return 'Nhãn hiển thị không được vượt quá 60 ký tự.';
      }
      if (bulkNote.trim().length > 300) {
        return 'Ghi chú nội bộ không được vượt quá 300 ký tự.';
      }
      const hasAnyField =
        bulkDemandLevel !== 'KEEP' ||
        hasMaxSlots ||
        bulkCustomLabel.trim() !== '' ||
        bulkNote.trim() !== '';
      if (!hasAnyField) {
        return 'Vui lòng nhập ít nhất 1 trường cấu hình để áp dụng hàng loạt.';
      }
    }

    return null;
  }, [
    bulkStartDate,
    bulkEndDate,
    bulkSpanDays,
    bulkMode,
    bulkDemandLevel,
    bulkMaxSlots,
    bulkCustomLabel,
    bulkNote,
  ]);

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bulkClientValidationError) {
      setBulkError(bulkClientValidationError);
      return;
    }

    setBulkSaving(true);
    setBulkError(null);

    try {
      const payload: BulkCalendarOverrideInput = {
        startDate: bulkStartDate,
        endDate: bulkEndDate,
      };

      if (bulkMode === 'CLEAR') {
        payload.clearOverrides = true;
      } else {
        if (bulkDemandLevel === 'AUTO') {
          payload.demandLevel = null;
        } else if (bulkDemandLevel !== 'KEEP') {
          payload.demandLevel = bulkDemandLevel;
        }
        if (bulkMaxSlots.trim() !== '') {
          payload.maxSlots = Number(bulkMaxSlots.trim());
        }
        if (bulkCustomLabel.trim() !== '') {
          payload.customLabel = bulkCustomLabel.trim();
        }
        if (bulkNote.trim() !== '') {
          payload.note = bulkNote.trim();
        }
      }

      const res = await fetch('/api/admin/calendar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể cập nhật hàng loạt.');
      }

      const processedCount = json.data?.processedCount ?? bulkSpanDays ?? 0;
      setIsBulkModalOpen(false);
      await fetchMonth(year, month);
      showToast(
        'success',
        bulkMode === 'CLEAR'
          ? `Đã khôi phục chế độ tự động cho ${processedCount} ngày.`
          : `Đã áp dụng cấu hình hàng loạt cho ${processedCount} ngày.`
      );
    } catch (err: unknown) {
      setBulkError(
        err instanceof Error ? err.message : 'Lỗi máy chủ khi cập nhật hàng loạt.'
      );
    } finally {
      setBulkSaving(false);
    }
  };

  // Build leading empty cells for Monday-first grid (T2 -> CN)
  const leadingEmptyCount = useMemo(() => {
    if (!summary || summary.days.length === 0) return 0;
    const firstDow = summary.days[0].dayOfWeek;
    return firstDow === 0 ? 6 : firstDow - 1;
  }, [summary]);

  // Overbooking & zero-slot warnings for selected day inspector
  const isZeroSlotsEdit = Number.isFinite(editMaxSlots) && editMaxSlots === 0;
  const isSlotsBelowBooked =
    selectedDay !== null &&
    !isZeroSlotsEdit &&
    Number.isFinite(editMaxSlots) &&
    editMaxSlots < selectedDay.bookedCount;
  const isOpeningFullDayRisk =
    selectedDay !== null &&
    !isZeroSlotsEdit &&
    editMaxSlots > 0 &&
    editLevel !== 'FULL' &&
    selectedDay.bookedCount >= editMaxSlots;

  const isAuthDenied = fetchError?.code === 401 || fetchError?.code === 403;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1520px] mx-auto space-y-6 overflow-x-clip">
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
            Theo dõi điểm nhu cầu thực tế, ngày Hoàng Đạo/kiêng cưới, đơn xác nhận và ghi đè trạng thái Ekip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openBulkModal}
            disabled={isAuthDenied}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#A68256]/40 text-xs font-semibold text-[#856740] hover:bg-[#FAF7F2] hover:border-[#A68256] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Điều chỉnh hàng loạt</span>
          </button>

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
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-xl text-xs font-medium border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* REAL ERROR / PERMISSION DENIED BANNER (ZERO SILENT FALLBACK) */}
      {fetchError && (
        <div
          className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isAuthDenied
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-3">
            {isAuthDenied ? (
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5 text-amber-700" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
            )}
            <div>
              <p className="text-sm font-semibold">
                {isAuthDenied
                  ? 'Quyền truy cập bị từ chối'
                  : 'Không thể tải dữ liệu Lịch Đỏ – Lịch Xanh'}
              </p>
              <p className="text-xs mt-0.5 opacity-90">{fetchError.message}</p>
            </div>
          </div>

          {!isAuthDenied && (
            <button
              type="button"
              onClick={() => fetchMonth(year, month)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Thử lại</span>
            </button>
          )}
        </div>
      )}

      {/* MONTHLY REAL ANALYTICS BAR (ONLY RENDERED WHEN REAL ANALYTICS EXISTS) */}
      {analytics && !isAuthDenied && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-2xl border border-[#A68256]/25 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#8C6D46] font-semibold">
                  Công suất &amp; Lấp đầy
                </p>
                <p className="font-serif text-2xl sm:text-3xl text-[#1C1917] mt-1">
                  {analytics.occupancyRate}%
                </p>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  {analytics.totalBookedSlots}/{analytics.totalCapacity} suất •{' '}
                  {analytics.openDays} ngày mở
                  {analytics.closedDays > 0 ? ` • ${analytics.closedDays} đóng` : ''}
                </p>
              </div>
              <span className="w-10 h-10 rounded-full bg-[#A68256]/12 text-[#A68256] flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4" />
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-emerald-600/20 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
                  Doanh thu đơn đã chốt
                </p>
                <p className="font-serif text-2xl sm:text-3xl text-[#1C1917] mt-1">
                  {formatCurrencyVnd(analytics.confirmedRevenue)}
                </p>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  {analytics.distribution.HIGH} Đỏ • {analytics.distribution.MEDIUM} Cam •{' '}
                  {analytics.distribution.FULL} Kín
                </p>
              </div>
              <span className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-amber-600/20 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-amber-800 font-semibold">
                  Đơn chờ cọc &amp; Leads
                </p>
                <p className="font-serif text-2xl sm:text-3xl text-[#1C1917] mt-1">
                  {analytics.totalPendingOrders}{' '}
                  <span className="text-xs font-sans font-normal text-[#57534E]">
                    đơn chờ
                  </span>{' '}
                  · {analytics.totalLeads}{' '}
                  <span className="text-xs font-sans font-normal text-[#57534E]">
                    lead
                  </span>
                </p>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  Đơn PENDING chưa tính vào suất đã chốt
                </p>
              </div>
              <span className="w-10 h-10 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </span>
            </div>

            <div className="bg-white rounded-2xl border border-[#2F6F5E]/25 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#2F6F5E] font-semibold">
                  Ngày trống cần kích cầu
                </p>
                <p className="font-serif text-2xl sm:text-3xl text-[#1C1917] mt-1">
                  {analytics.promoCandidateCount}{' '}
                  <span className="text-xs font-sans font-normal text-[#57534E]">
                    ngày Lịch Xanh
                  </span>
                </p>
                <p className="text-[11px] text-[#57534E] mt-0.5">
                  Tổng {analytics.distribution.LOW} ngày xanh trong tháng
                  {analytics.tetBreakDays > 0
                    ? ` (${analytics.tetBreakDays} nghỉ Tết)`
                    : ''}
                </p>
              </div>
              <span className="w-10 h-10 rounded-full bg-[#2F6F5E]/10 text-[#2F6F5E] flex items-center justify-center shrink-0">
                <Aperture className="w-4 h-4" />
              </span>
            </div>
          </div>

          {/* COMPACT QUICK-JUMP STRIPS: TOP PEAK & PROMO CANDIDATES */}
          {(analytics.topPeakDays.length > 0 || analytics.promoCandidateDays.length > 0) && (
            <div className="bg-white rounded-2xl border border-stone-200/80 px-4 py-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
              {analytics.topPeakDays.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#9B2C2C] mr-1">
                    Top cao điểm:
                  </span>
                  {analytics.topPeakDays.map((peak) => (
                    <button
                      key={peak.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(peak.dateKey)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border transition-colors cursor-pointer ${
                        selectedDay?.dateKey === peak.dateKey
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-[#FDF4F4] text-[#8B1E1E] border-[#9B2C2C]/25 hover:border-[#9B2C2C]'
                      }`}
                    >
                      <span className="font-mono font-semibold">
                        {formatShortDdMm(peak.dateKey)}
                      </span>
                      <span className="opacity-80">
                        ({peak.bookedCount}/{peak.maxSlots} · {peak.demandScore}đ)
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {analytics.promoCandidateDays.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#2F6F5E] mr-1">
                    Trống cần kích cầu:
                  </span>
                  {analytics.promoCandidateDays.map((cand) => (
                    <button
                      key={cand.dateKey}
                      type="button"
                      onClick={() => setSelectedDateKey(cand.dateKey)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] border transition-colors cursor-pointer ${
                        selectedDay?.dateKey === cand.dateKey
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-[#F2F7F5] text-[#1E4D40] border-[#2F6F5E]/25 hover:border-[#2F6F5E]'
                      }`}
                    >
                      <span className="font-mono font-semibold">
                        {formatShortDdMm(cand.dateKey)}
                      </span>
                      <span className="opacity-80">
                        ({cand.remainingSlots} suất{cand.isWeekend ? ' · CN/T7' : ''})
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ACTIONABLE INSIGHTS: GREEN CALENDAR PROMO -> VOUCHERS & SOCIAL AUTO-PILOT */}
          {analytics.promoCandidateCount > 0 && analytics.promoInsight ? (
            (() => {
              const insight = analytics.promoInsight;
              const album = insight.recommendedAlbum;
              const topPromoDays = analytics.promoCandidateDays.slice(0, 5);

              const voucherParams = new URLSearchParams({
                prefill: '1',
                code: insight.suggestedVoucherCode,
                startDate: insight.suggestedStartDate,
                endDate: insight.suggestedEndDate,
                description: `Ưu đãi kích cầu Lịch Xanh tháng ${pad2(month)}/${year} (${insight.seasonLabel}) — ${analytics.promoCandidateCount} ngày thoáng ekip`,
                monthLabel: analytics.monthLabel,
              });

              const socialParams = new URLSearchParams({
                prefill: '1',
                source: 'calendar-analytics',
                month: `${year}-${pad2(month)}`,
                season: insight.seasonLabel,
                promoDays: topPromoDays.map((d) => d.dateKey).join(','),
                voucherCode: insight.suggestedVoucherCode,
              });

              if (album) {
                socialParams.set('albumId', album.id);
                socialParams.set('albumTitle', album.title);
                socialParams.set('albumSlug', album.slug);
                if (album.concept) socialParams.set('concept', album.concept);
                if (album.location) socialParams.set('location', album.location);
              }

              return (
                <div className="rounded-2xl bg-[#FDFBF7] border border-[#2F6F5E]/28 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-semibold text-[#2F6F5E]">
                        <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Hành Động Kích Cầu Lịch Xanh (Actionable Insights)</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-full bg-[#F2F7F5] border border-[#2F6F5E]/25 text-[#1E4D40] font-medium">
                          {insight.seasonLabel}
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white border border-stone-200 text-[#1C1917] font-medium">
                          {analytics.promoCandidateCount} ngày Lịch Xanh trống chưa có đơn
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white border border-stone-200 text-[#57534E]">
                          {insight.activeVouchersCount} voucher đang hiệu lực trong tháng
                        </span>
                      </div>

                      {topPromoDays.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <span className="text-[11px] text-[#57534E] font-medium mr-0.5">
                            Ngày tiêu biểu:
                          </span>
                          {topPromoDays.map((cand) => (
                            <button
                              key={cand.dateKey}
                              type="button"
                              onClick={() => setSelectedDateKey(cand.dateKey)}
                              className="px-2.5 py-1 rounded-full bg-white hover:bg-[#F2F7F5] border border-[#2F6F5E]/30 text-[11px] font-mono font-semibold text-[#1E4D40] transition-colors cursor-pointer"
                            >
                              {formatShortDdMm(cand.dateKey)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <Link
                        href={`/admin/vouchers?${voucherParams.toString()}`}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#2F6F5E] hover:bg-[#235447] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Tạo Voucher kích cầu tháng này</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                      <Link
                        href={`/admin/social-autopilot?${socialParams.toString()}`}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Lên bài Social Auto-Pilot đúng mùa</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  {/* Representative Seasonal Album */}
                  <div className="pt-3 border-t border-[#2F6F5E]/18">
                    {album ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-xl border border-stone-200/90 p-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-16 h-20 rounded-lg overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20 shrink-0">
                            {album.coverImage ? (
                              <img
                                src={album.coverImage}
                                alt={album.title}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover object-[50%_18%]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-stone-400">
                                <ImageIcon className="w-5 h-5" aria-hidden="true" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <span className="block text-[10px] uppercase tracking-wider font-semibold text-[#8C6D46]">
                              Bộ ảnh đại diện đúng mùa đề xuất
                            </span>
                            <p className="font-serif text-sm sm:text-base font-medium text-[#1C1917] truncate">
                              {album.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#57534E]">
                              {[album.concept, album.location].filter(Boolean).join(' • ') && (
                                <span>
                                  {[album.concept, album.location].filter(Boolean).join(' • ')}
                                </span>
                              )}
                              <span>• {VND_FORMATTER.format(album.views)} lượt xem</span>
                              {album.linkedPackage?.name && (
                                <span className="text-[#8C6D46] font-medium">
                                  • Gói: {album.linkedPackage.name}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <Link
                          href={`/bo-suu-tap/${album.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[38px] px-3.5 py-2 rounded-lg border border-stone-200 hover:border-[#A68256] bg-[#FAF7F2] text-xs font-medium text-[#1C1917] inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
                        >
                          <span>Xem bộ ảnh</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
                        </Link>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-[#57534E] bg-white/80 rounded-xl border border-stone-200/80 px-3.5 py-2.5">
                        <ImageIcon className="w-4 h-4 text-stone-400 shrink-0" aria-hidden="true" />
                        <span>Chưa có album xuất bản khớp mùa này.</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="rounded-2xl bg-white border border-stone-200/80 px-4 py-3 flex items-center gap-2 text-xs text-[#57534E]">
              <CheckCircle2 className="w-4 h-4 text-[#2F6F5E] shrink-0" aria-hidden="true" />
              <span>Tháng này không còn ngày Lịch Xanh trống cần kích cầu.</span>
            </div>
          )}
        </div>
      )}

      {/* MAIN WORKSPACE: CALENDAR GRID + RIGHT INSPECTOR DRAWER */}
      {!isAuthDenied && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT: MONTHLY HEATMAP CALENDAR (8/12) */}
          <div className="xl:col-span-8 bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
            {/* Month Controls & Legend */}
            <div className="relative px-5 py-4 border-b border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF7F2]/80">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  disabled={!canGoPrev || loading}
                  aria-label="Tháng trước"
                  className="w-9 h-9 rounded-full border border-[#A68256]/30 bg-white hover:bg-[#F3EDE4] disabled:opacity-40 flex items-center justify-center text-[#1C1917] transition-colors cursor-pointer"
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
                  disabled={!canGoNext || loading}
                  aria-label="Tháng sau"
                  className="w-9 h-9 rounded-full border border-[#A68256]/30 bg-white hover:bg-[#F3EDE4] disabled:opacity-40 flex items-center justify-center text-[#1C1917] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                {loading && summary && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-stone-200 text-[11px] text-[#57534E]">
                    <Loader2 className="w-3 h-3 animate-spin text-[#A68256]" />
                    <span>Đang tải...</span>
                  </span>
                )}
              </div>

              {isMonthPickerOpen && (
                <div className="absolute left-5 top-[calc(100%+6px)] z-30 w-[336px] rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-xl p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#A68256]/18">
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                      Chọn Năm ({MIN_YEAR}–{MAX_YEAR})
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsMonthPickerOpen(false)}
                      aria-label="Đóng bảng chọn tháng"
                      className="p-1 rounded-lg hover:bg-stone-200/60 text-stone-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {YEAR_OPTIONS.map((yOpt) => (
                      <button
                        key={yOpt}
                        type="button"
                        onClick={() => setPickerYear(yOpt)}
                        className={`py-1 rounded-lg text-xs font-mono font-medium border cursor-pointer ${
                          pickerYear === yOpt
                            ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                            : 'bg-white text-[#57534E] border-stone-200 hover:border-[#A68256]'
                        }`}
                      >
                        {yOpt}
                      </button>
                    ))}
                  </div>

                  <div className="pt-1 border-t border-[#A68256]/18">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-stone-500 font-semibold mb-2">
                      Chọn Tháng — Năm {pickerYear}
                    </p>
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
            ) : !summary ? (
              <div className="py-20 px-6 text-center space-y-3">
                <p className="text-sm text-stone-600">
                  Chưa có dữ liệu lịch để hiển thị do lỗi kết nối máy chủ.
                </p>
                <button
                  type="button"
                  onClick={() => fetchMonth(year, month)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C1917] text-[#FAF7F2] text-xs font-medium hover:bg-[#A68256] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tải lại dữ liệu</span>
                </button>
              </div>
            ) : (
              <div
                className={`grid grid-cols-7 gap-1.5 p-2.5 sm:p-3 bg-[#FAF7F2]/40 transition-opacity ${
                  loading ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {Array.from({ length: leadingEmptyCount }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="min-h-[86px] sm:min-h-[104px] rounded-xl bg-stone-100/40"
                  />
                ))}

                {summary.days.map((day) => {
                  const meta = DEMAND_META[day.demandLevel];
                  const isSelected = selectedDay?.dateKey === day.dateKey;
                  const pendingCount = day.pendingCount ?? 0;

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
                              className={`w-3 h-3 shrink-0 ${
                                isSelected ? 'text-[#D4B996]' : 'text-[#A68256]'
                              }`}
                              aria-label="Admin đã ghi đè"
                            />
                          )}
                          <span
                            className={`text-[10px] font-mono ${
                              isSelected ? 'text-[#D4B996]' : 'text-[#78716C]'
                            }`}
                          >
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

                      {/* Bottom: Demand Pill + Booking/Pending/Lead Counts */}
                      <div className="mt-auto pt-1.5 flex flex-wrap items-center justify-between gap-1">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-semibold ${
                            isSelected
                              ? 'bg-white/15 text-[#FAF7F2] border border-white/20'
                              : `${meta.badgeBg} ${meta.badgeText}`
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? 'bg-[#D4B996]' : meta.dotBg
                            }`}
                          />
                          <span className="hidden sm:inline">{meta.shortLabel}</span>
                        </span>

                        {(day.bookedCount > 0 || pendingCount > 0 || day.leadCount > 0) && (
                          <span
                            className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded-md border ${
                              isSelected
                                ? 'bg-white/15 text-[#FAF7F2] border-white/20'
                                : 'text-[#1C1917] bg-white/85 border-stone-200/80'
                            }`}
                          >
                            {day.bookedCount}/{day.maxSlots}
                            {pendingCount > 0 ? ` · ${pendingCount}P` : ''}
                            {day.leadCount > 0 ? ` · ${day.leadCount}L` : ''}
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
                      Chi Tiết &amp; Ghi Đè Ngày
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
                    Âm lịch:{' '}
                    <strong className="font-medium text-[#1C1917]">
                      {selectedDay.lunar.fullLabel}
                    </strong>
                    {' • '}Ngày {selectedDay.lunar.canChiDay}, Tháng{' '}
                    {selectedDay.lunar.canChiMonth}
                  </p>

                  {/* Day Status & Auspicious Badges */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {selectedDay.isPast && (
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-200/80 text-stone-700 text-[10px] font-semibold">
                        Ngày đã qua
                      </span>
                    )}
                    {selectedDay.isTetBreak && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-semibold">
                        Nghỉ Tết
                      </span>
                    )}
                    {selectedDay.maxSlots === 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-800 text-white text-[10px] font-semibold">
                        Tạm đóng
                      </span>
                    )}
                    {selectedDay.lunar.isHoangDao && !selectedDay.isTetBreak && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium">
                        Ngày Hoàng Đạo
                      </span>
                    )}
                    {selectedDay.isTamNuong && (
                      <span className="px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-800 text-[10px] font-medium">
                        Ngày Tam Nương
                      </span>
                    )}
                    {selectedDay.isNguyetKy && (
                      <span className="px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-800 text-[10px] font-medium">
                        Ngày Nguyệt Kỵ
                      </span>
                    )}
                    {selectedDay.holidayLabel && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800 text-[10px] font-medium">
                        {selectedDay.holidayLabel}
                      </span>
                    )}
                    <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-mono">
                      Chốt: {selectedDay.bookedCount}/{selectedDay.maxSlots}
                      {(selectedDay.pendingCount ?? 0) > 0
                        ? ` · Chờ: ${selectedDay.pendingCount}`
                        : ''}
                      {' · '}Leads: {selectedDay.leadCount}
                    </span>
                  </div>

                  {/* ACTIVE 15-MIN VIETQR SOFT-HOLD STATUS */}
                  {(selectedDay.activeHoldCount ?? 0) > 0 && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                      <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                      <span>
                        Đang giữ chỗ VietQR (15 phút):{' '}
                        <strong>{selectedDay.activeHoldCount} suất</strong>
                        {selectedDay.holdExpiresAt
                          ? ` — hết hạn lúc ${formatVietnamTimeHhMm(selectedDay.holdExpiresAt)}`
                          : ''}
                        {(selectedDay.pendingCount ?? 0) > (selectedDay.activeHoldCount ?? 0)
                          ? ` • ${(selectedDay.pendingCount ?? 0) - (selectedDay.activeHoldCount ?? 0)} đơn PENDING đã quá hạn giữ chỗ`
                          : ''}
                      </span>
                    </div>
                  )}

                  {/* DEMAND SCORE BREAKDOWN */}
                  {typeof selectedDay.demandScore === 'number' && (
                    <div className="mt-3.5 rounded-xl bg-white border border-stone-200/90 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-stone-600">
                          Điểm Nhu Cầu Hệ Thống
                        </span>
                        <span className="font-mono text-xs font-bold text-[#1C1917]">
                          {selectedDay.demandScore} / 100
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            DEMAND_META[selectedDay.defaultDemandLevel].dotBg
                          }`}
                          style={{
                            width: `${Math.max(
                              4,
                              Math.min(100, selectedDay.demandScore)
                            )}%`,
                          }}
                        />
                      </div>
                      {selectedDay.scoreReasons &&
                        selectedDay.scoreReasons.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {selectedDay.scoreReasons.map((reason, idx) => (
                              <span
                                key={`${reason.label}-${idx}`}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                                  reason.delta > 0
                                    ? 'bg-rose-50/70 text-rose-800 border-rose-200/80'
                                    : reason.delta < 0
                                      ? 'bg-emerald-50/70 text-emerald-800 border-emerald-200/80'
                                      : 'bg-stone-50 text-stone-600 border-stone-200'
                                }`}
                              >
                                {reason.delta !== 0 && (
                                  <span className="font-mono font-semibold">
                                    {reason.delta > 0
                                      ? `+${reason.delta}`
                                      : reason.delta}
                                  </span>
                                )}
                                <span>{reason.label}</span>
                              </span>
                            ))}
                          </div>
                        )}
                    </div>
                  )}
                </div>

                {/* Override Form */}
                <form onSubmit={handleSaveOverride} className="p-5 space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700">
                        Trạng Thái Lịch Hiển Thị
                      </label>
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-stone-500">
                        <span>Mặc định hệ thống:</span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-semibold ${
                            DEMAND_META[selectedDay.defaultDemandLevel].badgeBg
                          } ${DEMAND_META[selectedDay.defaultDemandLevel].badgeText}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              DEMAND_META[selectedDay.defaultDemandLevel].dotBg
                            }`}
                          />
                          <span>
                            {DEMAND_META[selectedDay.defaultDemandLevel].shortLabel}
                          </span>
                        </span>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {DEMAND_OPTIONS.map((opt) => {
                        const active = (isZeroSlotsEdit ? 'FULL' : editLevel) === opt.level;
                        return (
                          <button
                            key={opt.level}
                            type="button"
                            disabled={isZeroSlotsEdit && opt.level !== 'FULL'}
                            onClick={() => setEditLevel(opt.level)}
                            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              active
                                ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                                : 'bg-[#FAF7F2]/60 text-stone-700 border-stone-200 hover:border-[#A68256]'
                            }`}
                          >
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dot}`}
                            />
                            <span className="truncate">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Overbooking / MaxSlots=0 Guards */}
                  {isZeroSlotsEdit && (
                    <div className="flex items-start gap-2 rounded-xl bg-stone-100 border border-stone-300/80 px-3 py-2.5 text-[11px] text-stone-700">
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-stone-600" />
                      <span>
                        Max Ekip = <strong>0</strong> sẽ tự động khóa ngày thành{' '}
                        <strong>Tạm đóng (FULL)</strong> để tránh nhận đặt lịch ngoài ý muốn.
                      </span>
                    </div>
                  )}

                  {(isSlotsBelowBooked || isOpeningFullDayRisk) && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2.5 text-[11px] text-amber-900">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                      <span>
                        {isSlotsBelowBooked
                          ? `Cảnh báo quá tải: Ngày này đã có ${selectedDay.bookedCount} đơn xác nhận, cao hơn mức Max Ekip (${editMaxSlots}) bạn đang nhập.`
                          : `Cảnh báo quá tải: Ngày này đã có ${selectedDay.bookedCount}/${editMaxSlots} đơn xác nhận. Chọn trạng thái khác Kín Lịch có thể gây nhận vượt công suất ekip.`}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1.5">
                        Nhãn Hiển Thị Cho Khách
                      </label>
                      <input
                        type="text"
                        maxLength={60}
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
                      maxLength={300}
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
                      {saving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Lưu Cấu Hình Ngày</span>
                    </button>

                    {selectedDay.isOverridden && (
                      <button
                        type="button"
                        onClick={handleResetOverride}
                        disabled={saving}
                        title={`Khôi phục về mặc định (${DEMAND_META[selectedDay.defaultDemandLevel].shortLabel})`}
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
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {selectedDay.bookings.map((ref) => {
                        const isOrder = ref.type === 'ORDER';
                        const orderStyle = isOrder
                          ? getOrderStatusPresentation(ref.status)
                          : null;
                        const leadBooked =
                          !isOrder && ref.status.trim().toUpperCase() === 'BOOKED';

                        return (
                          <div
                            key={`${ref.type}-${ref.id}`}
                            className="p-3 rounded-xl bg-white border border-stone-200/80 hover:border-[#A68256] transition-colors space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                href={isOrder ? '/admin/orders' : '/admin/leads'}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] hover:text-[#A68256] transition-colors"
                              >
                                {isOrder ? (
                                  <CreditCard
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      orderStyle?.iconClass || 'text-stone-500'
                                    }`}
                                  />
                                ) : (
                                  <Users className="w-3.5 h-3.5 shrink-0 text-[#A68256]" />
                                )}
                                <span>{ref.customerName}</span>
                                <ExternalLink className="w-3 h-3 opacity-50" />
                              </Link>

                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full text-right ${
                                  isOrder
                                    ? orderStyle!.pillClass
                                    : leadBooked
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-stone-100 text-stone-700 border border-stone-200'
                                }`}
                              >
                                {isOrder
                                  ? orderStyle!.label
                                  : `Lead • ${ref.status}`}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600">
                              <div className="flex flex-wrap items-center gap-1.5 font-mono">
                                {isOrder && ref.orderCode && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyText(ref.orderCode!, 'mã đơn')
                                    }
                                    title="Sao chép mã đơn để tìm nhanh trong Đơn hàng"
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-stone-800 text-[10px] font-semibold cursor-pointer"
                                  >
                                    <span>{ref.orderCode}</span>
                                    <Copy className="w-2.5 h-2.5" />
                                  </button>
                                )}
                                {ref.phone && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyText(ref.phone, 'số điện thoại')
                                    }
                                    title="Sao chép số điện thoại"
                                    className="inline-flex items-center gap-1 text-stone-600 hover:text-[#1C1917] cursor-pointer"
                                  >
                                    <span>{ref.phone}</span>
                                    <Copy className="w-2.5 h-2.5 opacity-60" />
                                  </button>
                                )}
                              </div>

                              {isOrder &&
                                typeof ref.amount === 'number' &&
                                ref.amount > 0 && (
                                  <span className="font-mono font-semibold text-[#1C1917]">
                                    {formatCurrencyVnd(ref.amount)}
                                  </span>
                                )}
                            </div>

                            {ref.packageName && (
                              <p className="text-[11px] text-stone-500 truncate">
                                {ref.packageName}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="p-8 text-center text-xs text-stone-500">
                Chọn một ngày trên lịch để xem chi tiết và điều chỉnh cấu hình.
              </div>
            )}
          </div>
        </div>
      )}

      {/* BULK OVERRIDE MODAL (PATCH /api/admin/calendar) */}
      {isBulkModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-calendar-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#FAF7F2] border-b border-stone-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                  Quản Trị Hàng Loạt
                </p>
                <h2
                  id="bulk-calendar-modal-title"
                  className="font-serif text-xl text-[#1C1917] mt-0.5"
                >
                  Điều Chỉnh Nhiều Ngày Cùng Lúc
                </h2>
              </div>
              <button
                type="button"
                onClick={() => !bulkSaving && setIsBulkModalOpen(false)}
                aria-label="Đóng hộp thoại"
                className="p-1.5 rounded-lg hover:bg-stone-200/70 text-stone-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBulkSubmit} className="p-5 space-y-4">
              {/* Date Range */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1">
                    Từ ngày
                  </label>
                  <input
                    type="date"
                    min={`${MIN_YEAR}-01-01`}
                    max={`${MAX_YEAR}-12-31`}
                    value={bulkStartDate}
                    onChange={(e) => {
                      setBulkStartDate(e.target.value);
                      setBulkError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono text-stone-900 focus:outline-none focus:border-[#A68256]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1">
                    Đến ngày
                  </label>
                  <input
                    type="date"
                    min={`${MIN_YEAR}-01-01`}
                    max={`${MAX_YEAR}-12-31`}
                    value={bulkEndDate}
                    onChange={(e) => {
                      setBulkEndDate(e.target.value);
                      setBulkError(null);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono text-stone-900 focus:outline-none focus:border-[#A68256]"
                    required
                  />
                </div>
              </div>

              {/* Impacted Day Counter */}
              <div className="rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-stone-600">Số ngày sẽ bị tác động:</span>
                <span
                  className={`font-mono font-bold ${
                    bulkSpanDays && bulkSpanDays > 0 && bulkSpanDays <= MAX_BULK_DAYS
                      ? 'text-[#1C1917]'
                      : 'text-red-700'
                  }`}
                >
                  {bulkSpanDays !== null && bulkSpanDays > 0
                    ? `${bulkSpanDays} ngày (tối đa ${MAX_BULK_DAYS})`
                    : 'Không hợp lệ'}
                </span>
              </div>

              {/* Mode Switch */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBulkMode('UPSERT');
                    setBulkError(null);
                  }}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    bulkMode === 'UPSERT'
                      ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-[#A68256]'
                  }`}
                >
                  Áp dụng cấu hình
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBulkMode('CLEAR');
                    setBulkError(null);
                  }}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    bulkMode === 'CLEAR'
                      ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-[#A68256]'
                  }`}
                >
                  Xóa ghi đè về Tự động
                </button>
              </div>

              {bulkMode === 'UPSERT' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1">
                        Mức Lịch (Tùy chọn)
                      </label>
                      <select
                        value={bulkDemandLevel}
                        onChange={(e) => {
                          setBulkDemandLevel(
                            e.target.value as DemandLevel | 'KEEP' | 'AUTO'
                          );
                          setBulkError(null);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-900 bg-white focus:outline-none focus:border-[#A68256]"
                      >
                        <option value="KEEP">Không đổi mức hiện tại</option>
                        <option value="AUTO">Trả về tự động theo điểm</option>
                        <option value="HIGH">Lịch Đỏ (HIGH)</option>
                        <option value="MEDIUM">Lịch Cam (MEDIUM)</option>
                        <option value="LOW">Lịch Xanh (LOW)</option>
                        <option value="FULL">Kín Lịch (FULL)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700 mb-1">
                        Max Ekip (0–20)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        value={bulkMaxSlots}
                        onChange={(e) => {
                          setBulkMaxSlots(e.target.value);
                          setBulkError(null);
                        }}
                        placeholder="Để trống = không đổi"
                        className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs font-mono text-stone-900 focus:outline-none focus:border-[#A68256]"
                      />
                    </div>
                  </div>

                  {bulkMaxSlots.trim() === '0' && (
                    <div className="flex items-start gap-2 rounded-xl bg-stone-100 border border-stone-200 px-3 py-2 text-[11px] text-stone-700">
                      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Max Ekip = 0 sẽ tự động khóa toàn bộ các ngày đã chọn thành{' '}
                        <strong>Tạm đóng (FULL)</strong>.
                      </span>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700">
                        Nhãn Hiển Thị (Tùy chọn)
                      </label>
                      <span className="text-[10px] font-mono text-stone-400">
                        {bulkCustomLabel.trim().length}/60
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={60}
                      value={bulkCustomLabel}
                      onChange={(e) => {
                        setBulkCustomLabel(e.target.value);
                        setBulkError(null);
                      }}
                      placeholder="VD: Nghỉ lễ Studio, Đợt chụp Đà Lạt..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-stone-700">
                        Ghi Chú Nội Bộ (Tùy chọn)
                      </label>
                      <span className="text-[10px] font-mono text-stone-400">
                        {bulkNote.trim().length}/300
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={bulkNote}
                      onChange={(e) => {
                        setBulkNote(e.target.value);
                        setBulkError(null);
                      }}
                      placeholder="Ghi chú điều phối ekip cho khoảng ngày này..."
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-none focus:border-[#A68256]"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-3 text-xs text-amber-900">
                  Toàn bộ cấu hình ghi đè thủ công trong khoảng ngày đã chọn sẽ bị xóa để lịch tự động tính lại theo điểm nhu cầu và đơn hàng thực tế.
                </div>
              )}

              {(bulkError || bulkClientValidationError) && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{bulkError || bulkClientValidationError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  disabled={bulkSaving}
                  onClick={() => setIsBulkModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={bulkSaving || Boolean(bulkClientValidationError)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {bulkSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {bulkMode === 'CLEAR'
                      ? 'Xác nhận xóa ghi đè'
                      : 'Áp dụng hàng loạt'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
