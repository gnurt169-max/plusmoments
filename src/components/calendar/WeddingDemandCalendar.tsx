'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Loader2,
  MessageCircle,
  RefreshCw,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { useContact } from '@/context/ContactContext';
import { useCart } from '@/context/CartContext';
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
import type {
  AlternativeWeddingDateSuggestion,
  CalendarLinkedPackageSummary,
  WeddingDateAvailabilityResult,
} from '@/lib/wedding-calendar-server';

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const PEAK_SOLAR_MONTHS = new Set([1, 2, 3, 10, 11, 12]);
const MIN_YEAR = 2024;
const MAX_YEAR = 2035;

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

const VND_FORMATTER = new Intl.NumberFormat('vi-VN');

function formatPackagePrice(price: number): string {
  if (!price || price <= 0) return 'Tư vấn Bespoke';
  return `${VND_FORMATTER.format(Math.round(price))}đ`;
}

function formatVietnamDateShort(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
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

function formatCountdownMmSs(remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${pad2(mins)}:${pad2(secs)}`;
}

function formatDisplayFromKey(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatShortDdMm(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

function isDayHeld(day: WeddingCalendarDay): boolean {
  const activeHolds = day.activeHoldCount ?? 0;
  const available = day.availableSlots ?? Math.max(0, day.remainingSlots - activeHolds);
  return (
    !day.isPast &&
    day.maxSlots > 0 &&
    day.demandLevel !== 'FULL' &&
    day.remainingSlots > 0 &&
    available === 0 &&
    activeHolds > 0
  );
}

function getCapacityStatus(
  day: WeddingCalendarDay,
  liveAvailability?: WeddingDateAvailabilityResult | null
): {
  label: string;
  ratioPercent: number;
  barColor: string;
  textColor: string;
} {
  const maxSlots = Math.max(0, day.maxSlots ?? 3);
  const activeHoldCount =
    liveAvailability?.dateKey === day.dateKey
      ? liveAvailability.activeHoldCount
      : day.activeHoldCount ?? 0;
  const availableSlots =
    liveAvailability?.dateKey === day.dateKey
      ? liveAvailability.availableSlots
      : day.availableSlots ?? Math.max(0, day.remainingSlots - activeHoldCount);

  if (day.isPast) {
    return {
      label: 'Ngày đã qua',
      ratioPercent: 100,
      barColor: 'bg-stone-300',
      textColor: 'text-stone-500',
    };
  }
  if (maxSlots === 0) {
    return {
      label: 'Studio tạm đóng nhận lịch',
      ratioPercent: 100,
      barColor: 'bg-[#44403C]',
      textColor: 'text-[#57534E]',
    };
  }
  if (day.isTetBreak) {
    return {
      label: 'Nghỉ Tết Nguyên Đán (Mùng 1–3)',
      ratioPercent: 100,
      barColor: 'bg-rose-400',
      textColor: 'text-[#8B1E1E]',
    };
  }
  if (day.demandLevel === 'FULL' || day.remainingSlots <= 0) {
    return {
      label: `Đã kín lịch — Đủ ${day.bookedCount}/${maxSlots} ekip`,
      ratioPercent: 100,
      barColor: 'bg-[#44403C]',
      textColor: 'text-[#57534E]',
    };
  }
  if (availableSlots <= 0 && activeHoldCount > 0) {
    return {
      label: 'Suất cuối đang được tạm giữ 15 phút chờ VietQR',
      ratioPercent: 100,
      barColor: 'bg-amber-600',
      textColor: 'text-amber-800',
    };
  }
  if (day.demandLevel === 'HIGH' || availableSlots === 1) {
    const used = Math.max(0, maxSlots - availableSlots);
    return {
      label:
        availableSlots === 1
          ? `Cao điểm — Chỉ còn 1/${maxSlots} suất ekip cuối`
          : `Cao điểm — Còn ${availableSlots}/${maxSlots} suất ekip`,
      ratioPercent: Math.min(92, Math.max(45, Math.round((used / maxSlots) * 100))),
      barColor: 'bg-[#9B2C2C]',
      textColor: 'text-[#8B1E1E]',
    };
  }
  if (day.demandLevel === 'MEDIUM') {
    const used = Math.max(0, maxSlots - availableSlots);
    return {
      label: `Nhu cầu khá — Còn ${availableSlots}/${maxSlots} ekip chủ lực`,
      ratioPercent: Math.max(25, Math.round((used / maxSlots) * 100)),
      barColor: 'bg-[#A68256]',
      textColor: 'text-[#7C4D12]',
    };
  }
  const used = Math.max(0, maxSlots - availableSlots);
  return {
    label: `Thoáng lịch — Sẵn sàng ${availableSlots}/${maxSlots} ekip chủ lực`,
    ratioPercent: Math.max(12, Math.round((used / maxSlots) * 100)),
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
  const router = useRouter();
  const { contact } = useContact();
  const { items: cartItems, addItem, hasItem } = useCart();
  const today = useMemo(() => getTodayVietnamParts(), []);

  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>({
    year: initialData?.year ?? today.year,
    month: initialData?.month ?? today.month,
  });
  const { year, month } = viewMonth;

  const [summary, setSummary] = useState<WeddingCalendarMonthSummary | null>(initialData ?? null);
  const [loading, setLoading] = useState<boolean>(!initialData);
  const [monthError, setMonthError] = useState<string | null>(null);
  const requestSeqRef = useRef<number>(0);
  const loadedKeyRef = useRef<string | null>(
    initialData ? `${initialData.year}-${initialData.month}` : null
  );
  const pendingSelectDateRef = useRef<string | null>(null);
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
  const [copiedPromoCode, setCopiedPromoCode] = useState<boolean>(false);
  const [selectedPreWeddingDate, setSelectedPreWeddingDate] = useState<string>('');

  // Live single-date availability + seasonal albums + green promo + 2-date combo
  const availabilityCacheRef = useRef<Map<string, WeddingDateAvailabilityResult>>(new Map());
  const forceRefreshDateRef = useRef<string | null>(null);
  const [liveAvailability, setLiveAvailability] =
    useState<WeddingDateAvailabilityResult | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState<boolean>(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [availabilityNonce, setAvailabilityNonce] = useState<number>(0);

  // Real-time countdown state for 15-minute soft holds
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const expiredRefreshHandledRef = useRef<string | null>(null);

  const cleanPhone = (contact.zaloPhone || contact.hotline || '0901577993').replace(/[^0-9]/g, '');
  const hotlineDisplay = contact.hotlineDisplay || '0901 577 993';
  const zaloBaseUrl = contact.zaloUrl || `https://zalo.me/${cleanPhone}`;
  const selectableYears = useMemo(() => {
    const start = Math.max(MIN_YEAR, today.year);
    const end = Math.min(MAX_YEAR, today.year + 2);
    const arr: number[] = [];
    for (let y = start; y <= end; y++) arr.push(y);
    return arr;
  }, [today.year]);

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
    setMonthError(null);
    try {
      const res = await fetch(`/api/calendar?year=${targetYear}&month=${targetMonth}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (seq !== requestSeqRef.current) return;
      if (!res.ok || !json.success || !json.data) {
        setMonthError(json.error || 'Không thể tải dữ liệu lịch cưới từ máy chủ.');
        return;
      }
      loadedKeyRef.current = `${json.data.year}-${json.data.month}`;
      setSummary(json.data);
      const queuedKey = pendingSelectDateRef.current;
      setSelectedDateKey((prev) => {
        if (
          queuedKey &&
          json.data.days.some((d: WeddingCalendarDay) => d.dateKey === queuedKey)
        ) {
          pendingSelectDateRef.current = null;
          return queuedKey;
        }
        const exists = json.data.days.some((d: WeddingCalendarDay) => d.dateKey === prev);
        if (exists) return prev;
        const todayInMonth = json.data.days.find((d: WeddingCalendarDay) => d.isToday);
        return todayInMonth ? todayInMonth.dateKey : json.data.days[0]?.dateKey || prev;
      });
    } catch (err) {
      if (seq === requestSeqRef.current) {
        console.error('[WeddingDemandCalendar] Fetch error:', err);
        setMonthError('Lỗi kết nối máy chủ khi tải lịch cưới. Vui lòng thử lại.');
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

  // Fetch real-time date availability, seasonal albums, green promo & 2-date combo for ALL future days
  useEffect(() => {
    if (!selectedDay || selectedDay.isPast) {
      setLiveAvailability(null);
      setAvailabilityError(null);
      setAvailabilityLoading(false);
      return;
    }

    const targetKey = selectedDay.dateKey;
    const isForced = forceRefreshDateRef.current === targetKey;
    if (isForced) {
      forceRefreshDateRef.current = null;
      availabilityCacheRef.current.delete(targetKey);
    }

    const cached = availabilityCacheRef.current.get(targetKey);
    const hasActiveHoldOnDay =
      (selectedDay.activeHoldCount ?? 0) > 0 || (cached?.activeHoldCount ?? 0) > 0;

    if (cached && !hasActiveHoldOnDay && !isForced) {
      setLiveAvailability(cached);
      setAvailabilityError(null);
      setAvailabilityLoading(false);
      return;
    }

    const controller = new AbortController();
    setAvailabilityLoading(true);
    setAvailabilityError(null);

    fetch(
      `/api/calendar?date=${encodeURIComponent(targetKey)}&suggestLimit=3&windowDays=14`,
      {
        cache: 'no-store',
        signal: controller.signal,
      }
    )
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error || 'Không thể tải thông tin chi tiết và gợi ý cho ngày này.');
        }
        return json.data as WeddingDateAvailabilityResult;
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          availabilityCacheRef.current.set(targetKey, data);
          setLiveAvailability(data);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể tải gợi ý theo ngày từ máy chủ lúc này.';
        setLiveAvailability(null);
        setAvailabilityError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAvailabilityLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedDay?.dateKey, selectedDay?.isPast, selectedDay?.activeHoldCount, availabilityNonce]);

  const currentAvailability =
    liveAvailability && selectedDay && liveAvailability.dateKey === selectedDay.dateKey
      ? liveAvailability
      : null;

  // Keep selected Pre-Wedding combo date synced with current day's real recommendations
  useEffect(() => {
    const firstComboDate =
      currentAvailability?.preWeddingCombo?.recommendedPreWeddingDates?.[0]?.dateKey || '';
    setSelectedPreWeddingDate(firstComboDate);
  }, [currentAvailability?.dateKey, currentAvailability?.preWeddingCombo?.weddingDateKey]);

  const effectiveActiveHoldCount = useMemo(() => {
    if (!selectedDay) return 0;
    if (currentAvailability) return currentAvailability.activeHoldCount;
    return selectedDay.activeHoldCount ?? 0;
  }, [selectedDay, currentAvailability]);

  const effectiveAvailableSlots = useMemo(() => {
    if (!selectedDay) return 0;
    if (currentAvailability) return currentAvailability.availableSlots;
    return (
      selectedDay.availableSlots ??
      Math.max(0, selectedDay.remainingSlots - (selectedDay.activeHoldCount ?? 0))
    );
  }, [selectedDay, currentAvailability]);

  const effectiveHoldExpiresAt = useMemo(() => {
    if (!selectedDay) return null;
    if (currentAvailability) return currentAvailability.holdExpiresAt;
    return selectedDay.holdExpiresAt ?? null;
  }, [selectedDay, currentAvailability]);

  const holdRemainingSeconds = useMemo(() => {
    if (effectiveActiveHoldCount <= 0 || !effectiveHoldExpiresAt) return null;
    const expMs = Date.parse(effectiveHoldExpiresAt);
    if (!Number.isFinite(expMs)) return null;
    return Math.max(0, Math.ceil((expMs - nowTick) / 1000));
  }, [effectiveActiveHoldCount, effectiveHoldExpiresAt, nowTick]);

  // 1-second live countdown ticker while an active hold exists on the selected day
  useEffect(() => {
    if (effectiveActiveHoldCount <= 0 || !effectiveHoldExpiresAt) return;
    setNowTick(Date.now());
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [effectiveActiveHoldCount, effectiveHoldExpiresAt]);

  // Auto-refresh calendar & availability when countdown hits 00:00 so released slots appear without F5
  useEffect(() => {
    if (
      holdRemainingSeconds === 0 &&
      effectiveHoldExpiresAt &&
      selectedDay &&
      expiredRefreshHandledRef.current !== effectiveHoldExpiresAt
    ) {
      expiredRefreshHandledRef.current = effectiveHoldExpiresAt;
      loadedKeyRef.current = null;
      forceRefreshDateRef.current = selectedDay.dateKey;
      availabilityCacheRef.current.delete(selectedDay.dateKey);
      fetchMonth(year, month);
      setAvailabilityNonce((n) => n + 1);
    }
  }, [holdRemainingSeconds, effectiveHoldExpiresAt, selectedDay, fetchMonth, year, month]);

  const leadingEmptyCount = useMemo(() => {
    if (!summary || summary.days.length === 0) return 0;
    const firstDow = summary.days[0].dayOfWeek;
    return firstDow === 0 ? 6 : firstDow - 1;
  }, [summary]);

  const trailingEmptyCount = useMemo(() => {
    if (!summary) return 0;
    const total = leadingEmptyCount + summary.days.length;
    const rem = total % 7;
    return rem === 0 ? 0 : 7 - rem;
  }, [leadingEmptyCount, summary]);

  const quickPickAuspiciousDays = useMemo(() => {
    if (!summary) return [];
    const candidates = summary.days.filter(
      (d) =>
        !d.isPast &&
        !d.isTetBreak &&
        d.maxSlots > 0 &&
        (d.demandLevel === 'HIGH' || (d.demandLevel === 'MEDIUM' && d.lunar.isHoangDao))
    );
    const scored = [...candidates].sort((a, b) => {
      const score = (d: WeddingCalendarDay) =>
        (d.demandScore ?? 0) +
        (d.demandLevel === 'HIGH' ? 20 : 0) +
        (d.shortCellTag === 'Đại Cát' ? 12 : 0) +
        (d.isWeekend ? 8 : 0);
      const diff = score(b) - score(a);
      return diff !== 0 ? diff : a.day - b.day;
    });
    return scored.slice(0, 5).sort((a, b) => a.day - b.day);
  }, [summary]);

  const canGoPrev = year > MIN_YEAR || month > 1;
  const canGoNext = year < MAX_YEAR || month < 12;

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    setIsMonthPickerOpen(false);
    setViewMonth((prev) =>
      prev.month === 1
        ? { year: Math.max(MIN_YEAR, prev.year - 1), month: 12 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    if (!canGoNext) return;
    setIsMonthPickerOpen(false);
    setViewMonth((prev) =>
      prev.month === 12
        ? { year: Math.min(MAX_YEAR, prev.year + 1), month: 1 }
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

  const handleJumpToAlternativeDate = (alt: AlternativeWeddingDateSuggestion) => {
    const [altY, altM] = alt.dateKey.split('-').map(Number);
    if (altY === year && altM === month) {
      setSelectedDateKey(alt.dateKey);
      return;
    }
    pendingSelectDateRef.current = alt.dateKey;
    setViewMonth({ year: altY, month: altM });
  };

  const ensurePackageInCart = useCallback(
    (pkg: CalendarLinkedPackageSummary | null | undefined) => {
      if (!pkg) return;
      if (hasItem(pkg.id)) return;
      addItem({
        id: pkg.id,
        type: 'PACKAGE',
        name: pkg.name,
        slug: pkg.slug,
        price: pkg.price,
        originalPrice: pkg.originalPrice,
        unit: pkg.unit,
        coverImage: pkg.coverImage,
      });
    },
    [addItem, hasItem]
  );

  const handleSelectPackageAndHoldDate = (
    pkg: CalendarLinkedPackageSummary,
    dateKey: string,
    voucherCode?: string | null
  ) => {
    ensurePackageInCart(pkg);
    const params = new URLSearchParams({ weddingDate: dateKey });
    if (voucherCode) {
      params.set('voucher', voucherCode);
    }
    router.push(`/checkout?${params.toString()}`);
  };

  const handleBookGreenDayWithPromo = (
    dateKey: string,
    promoCode: string,
    recommendedPkg: CalendarLinkedPackageSummary | null | undefined
  ) => {
    if (recommendedPkg) {
      ensurePackageInCart(recommendedPkg);
      const params = new URLSearchParams({
        weddingDate: dateKey,
        voucher: promoCode,
      });
      router.push(`/checkout?${params.toString()}`);
      return;
    }
    if (cartItems.length > 0) {
      const params = new URLSearchParams({
        weddingDate: dateKey,
        voucher: promoCode,
      });
      router.push(`/checkout?${params.toString()}`);
      return;
    }
    router.push('/bang-gia');
  };

  const handleAddTwoDateComboToCart = () => {
    if (!selectedDay || !currentAvailability?.preWeddingCombo) return;
    const combo = currentAvailability.preWeddingCombo;
    const chosenPreDate =
      selectedPreWeddingDate || combo.recommendedPreWeddingDates[0]?.dateKey || '';

    const mainPkg = currentAvailability.recommendedPackage;
    const prePkg = combo.suggestedPackage;

    if (mainPkg) {
      ensurePackageInCart(mainPkg);
    }
    if (prePkg && prePkg.id !== mainPkg?.id) {
      ensurePackageInCart(prePkg);
    }

    const params = new URLSearchParams({ weddingDate: selectedDay.dateKey });
    if (chosenPreDate) {
      params.set('preWeddingDate', chosenPreDate);
    }
    if (combo.promoOffer?.code) {
      params.set('voucher', combo.promoOffer.code);
    }
    router.push(`/checkout?${params.toString()}`);
  };

  const handleCopyPromoCode = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setCopiedPromoCode(true);
      setTimeout(() => setCopiedPromoCode(false), 2400);
    }
  };

  const handleHoldClick = (day: WeddingCalendarDay) => {
    if (onSelectHoldDate) {
      onSelectHoldDate(day);
      setHoldToast(
        `Đã chọn ngày ${day.displayDate} (${day.lunar.shortLabel} ÂL) vào biểu mẫu giữ lịch.`
      );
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

  const spotlightOptions: { id: SpotlightFilter; label: string; dot?: string }[] = [
    { id: 'ALL', label: 'Tất Cả' },
    { id: 'HIGH', label: 'Lịch Đỏ — Cao Điểm', dot: 'bg-[#9B2C2C]' },
    { id: 'MEDIUM', label: 'Lịch Cam — Ngày Tốt', dot: 'bg-[#A68256]' },
    { id: 'LOW', label: 'Lịch Xanh — Thoáng Ekip', dot: 'bg-[#2F6F5E]' },
    { id: 'AVAILABLE', label: 'Chỉ Ngày Còn Trống' },
  ];

  const isDayHighlighted = (day: WeddingCalendarDay): boolean => {
    if (spotlightFilter === 'ALL') return true;
    if (spotlightFilter === 'AVAILABLE') {
      const avail = day.availableSlots ?? day.remainingSlots;
      return !day.isPast && day.maxSlots > 0 && day.demandLevel !== 'FULL' && !day.isTetBreak && avail > 0;
    }
    return day.demandLevel === spotlightFilter;
  };

  const capacity = selectedDay ? getCapacityStatus(selectedDay, currentAvailability) : null;

  const isSelectedHeld = Boolean(
    selectedDay &&
      !selectedDay.isPast &&
      selectedDay.maxSlots > 0 &&
      selectedDay.demandLevel !== 'FULL' &&
      selectedDay.remainingSlots > 0 &&
      effectiveAvailableSlots === 0 &&
      effectiveActiveHoldCount > 0
  );

  const isSelectedBookable = Boolean(
    selectedDay &&
      !selectedDay.isPast &&
      selectedDay.maxSlots > 0 &&
      !selectedDay.isTetBreak &&
      selectedDay.demandLevel !== 'FULL' &&
      selectedDay.remainingSlots > 0 &&
      effectiveAvailableSlots > 0
  );

  const disabledCtaLabel = useMemo(() => {
    if (!selectedDay) return '';
    if (selectedDay.isPast) return 'Ngày Đã Qua — Chọn Ngày Sắp Tới';
    if (selectedDay.maxSlots === 0) return 'Studio Tạm Đóng Nhận Lịch';
    if (selectedDay.isTetBreak) return 'Dịp Nghỉ Tết Nguyên Đán';
    if (isSelectedHeld) {
      return holdRemainingSeconds !== null
        ? `Suất Cuối Đang Giữ Chỗ (${formatCountdownMmSs(holdRemainingSeconds)})`
        : 'Suất Cuối Đang Được Giữ Chỗ';
    }
    if (selectedDay.demandLevel === 'FULL' || selectedDay.remainingSlots <= 0) {
      return `Ngày ${selectedDay.displayDate} Đã Kín Lịch`;
    }
    return `Giữ Lịch Ngày ${selectedDay.displayDate}`;
  }, [selectedDay, isSelectedHeld, holdRemainingSeconds]);

  const realAlternatives = currentAvailability?.alternatives ?? [];
  const contextualAlbums = currentAvailability?.contextualAlbums ?? [];
  const recommendedPackage = currentAvailability?.recommendedPackage ?? null;
  const greenPromo = currentAvailability?.greenPromo ?? null;
  const preWeddingCombo = currentAvailability?.preWeddingCombo ?? null;

  const shouldShowAlternativesBlock = Boolean(
    selectedDay &&
      !selectedDay.isPast &&
      (selectedDay.demandLevel === 'FULL' ||
        selectedDay.demandLevel === 'HIGH' ||
        isSelectedHeld ||
        selectedDay.isTetBreak ||
        selectedDay.maxSlots === 0)
  );

  const shouldShowGreenPromoCard = Boolean(
    selectedDay &&
      !selectedDay.isPast &&
      !selectedDay.isTetBreak &&
      selectedDay.demandLevel === 'LOW' &&
      selectedDay.maxSlots > 0 &&
      effectiveAvailableSlots > 0 &&
      greenPromo
  );

  const shouldShowTwoDateCombo = Boolean(
    isSelectedBookable &&
      selectedDay &&
      (selectedDay.demandLevel === 'HIGH' || selectedDay.demandLevel === 'MEDIUM') &&
      preWeddingCombo &&
      preWeddingCombo.recommendedPreWeddingDates.length > 0
  );

  return (
    <section className="w-full space-y-6 overflow-x-clip">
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

      {/* Interactive Spotlight Filter Bar */}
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

      {monthError && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{monthError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchMonth(year, month)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-700 text-white font-medium hover:bg-red-800 transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {/* Main Split: 7-Col Seamless Hairline Almanac Grid + 5-Col Visual Concept Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* LEFT COLUMN (7/12): SEAMLESS FINE-ART HAIRLINE PAPER GRID */}
        <div className="lg:col-span-7 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/28 overflow-visible shadow-[0_14px_40px_rgba(28,25,23,0.04)]">
          {/* Month Header with Popover Picker */}
          <div
            ref={pickerRef}
            className="relative px-4 sm:px-6 py-5 border-b border-[#A68256]/20 bg-[#FAF7F2] rounded-t-2xl flex items-center justify-between gap-3"
          >
            <button
              type="button"
              onClick={handlePrevMonth}
              disabled={!canGoPrev}
              aria-label="Xem tháng trước"
              className="w-10 h-10 rounded-full border border-[#A68256]/35 bg-[#FDFBF7] hover:bg-[#1C1917] hover:text-[#FAF7F2] disabled:opacity-40 text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer shrink-0"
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
              disabled={!canGoNext}
              aria-label="Xem tháng sau"
              className="w-10 h-10 rounded-full border border-[#A68256]/35 bg-[#FDFBF7] hover:bg-[#1C1917] hover:text-[#FAF7F2] disabled:opacity-40 text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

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
                const held = isDayHeld(day);
                const cellTag = held ? 'Giữ chỗ' : day.isToday ? 'Hôm nay' : day.shortCellTag;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => handleSelectDay(day, true)}
                    aria-label={`Ngày ${day.displayDate}, ${day.lunar.fullLabel}, ${
                      held ? 'Đang giữ chỗ' : DEMAND_META[day.demandLevel].shortLabel
                    }`}
                    aria-pressed={isSelected}
                    className={`group relative min-h-[58px] sm:min-h-[78px] px-1 py-2 sm:p-2.5 border-b border-[#A68256]/15 ${
                      isLastCol ? '' : 'border-r border-[#A68256]/15'
                    } transition-all duration-300 flex flex-col items-center justify-between cursor-pointer focus-visible:outline-none ${
                      !isSelected && held
                        ? 'bg-amber-50/70 hover:bg-amber-100/60'
                        : !isSelected && day.demandLevel === 'HIGH'
                          ? 'bg-[#8B1E1E]/[0.04] hover:bg-[#8B1E1E]/[0.08]'
                          : !isSelected
                            ? 'bg-transparent hover:bg-[#F3EDE4]/55'
                            : ''
                    } ${!isSpotlightMatch && !isSelected ? 'opacity-30' : 'opacity-100'}`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="selectedCalendarDay"
                        transition={{ duration: 0.34, ease: LUXURY_EASE }}
                        className="absolute inset-1 rounded-xl bg-[#1C1917] border border-[#A68256] shadow-[0_8px_22px_rgba(28,25,23,0.2)] z-0"
                      />
                    )}

                    {/* Top Row: Solar Day (Serif) + Indicator Dot */}
                    <div className="relative z-10 w-full flex items-start justify-between px-0.5">
                      <span
                        className={`font-serif text-[16px] sm:text-xl leading-none transition-colors ${
                          isSelected
                            ? 'text-[#FAF7F2] font-normal'
                            : held
                              ? 'text-amber-800 font-medium'
                              : day.demandLevel === 'HIGH'
                                ? 'text-[#8B1E1E] font-medium'
                                : day.demandLevel === 'FULL'
                                  ? 'text-[#8C8275]/60 line-through font-normal'
                                  : 'text-[#1C1917] font-normal'
                        }`}
                      >
                        {day.day}
                      </span>

                      {held ? (
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full mt-1 ${
                            isSelected ? 'bg-amber-300' : 'bg-amber-600'
                          }`}
                        />
                      ) : day.demandLevel === 'HIGH' ? (
                        <span
                          aria-hidden="true"
                          className={`w-2 h-2 rounded-full mt-1 ${
                            isSelected ? 'bg-[#D4B996]' : 'bg-[#9B2C2C]'
                          }`}
                        />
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

                    {/* Lunar Date */}
                    <span
                      className={`relative z-10 text-[9px] sm:text-[10px] leading-none tracking-tight transition-colors ${
                        isSelected ? 'text-[#D4B996]' : 'text-[#8C8275]'
                      }`}
                    >
                      {day.lunar.shortLabel}
                    </span>

                    {/* Micro-Tag ("Giữ chỗ", "Hôm nay", or auspicious tag) */}
                    {cellTag ? (
                      <span
                        className={`relative z-10 ${
                          held || day.isToday ? 'inline-block' : 'hidden sm:inline-block'
                        } text-[8px] sm:text-[9px] leading-none font-medium ${
                          isSelected
                            ? held
                              ? 'text-amber-300'
                              : 'text-[#E6C896]'
                            : held
                              ? 'text-amber-800 font-semibold'
                              : day.isToday
                                ? 'text-[#A68256] uppercase tracking-[0.1em]'
                                : day.demandLevel === 'HIGH'
                                  ? 'text-[#8B1E1E]/90'
                                  : 'text-[#8C8275]'
                        }`}
                      >
                        {cellTag}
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

          {/* Quick-Pick Auspicious Pills */}
          {quickPickAuspiciousDays.length > 0 && (
            <div className="px-4 sm:px-5 py-4 bg-[#FAF7F2]/85 rounded-b-2xl space-y-2.5">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                Ngày Đẹp Nổi Bật Trong Tháng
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
                      <span
                        className={`ml-1 text-[10px] ${
                          active ? 'text-[#D4B996]' : 'text-[#78716C]'
                        }`}
                      >
                        ({day.lunar.shortLabel} ÂL)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (5/12): BESPOKE ALMANAC CARD WITH LIVE HOLD, ALBUMS, PROMO & COMBO */}
        <div
          ref={dossierRef}
          className="lg:col-span-5 scroll-mt-24 rounded-2xl overflow-hidden bg-[#FDFBF7] border border-[#A68256]/30 shadow-[0_18px_48px_rgba(28,25,23,0.06)]"
        >
          {/* Real-Photo Concept Banner */}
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
          <div className="p-5 sm:p-7">
            <AnimatePresence mode="wait">
              {selectedDay && capacity ? (
                <motion.div
                  key={selectedDay.dateKey}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: LUXURY_EASE }}
                  className="space-y-5"
                >
                  {/* Top Almanac Masthead */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-semibold">
                      {WEEKDAY_FULL_VI[selectedDay.dayOfWeek]}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium ${
                        isSelectedHeld
                          ? 'bg-amber-50 border border-amber-300 text-amber-900'
                          : `${DEMAND_META[selectedDay.demandLevel].badgeBg} ${
                              DEMAND_META[selectedDay.demandLevel].badgeText
                            }`
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isSelectedHeld
                            ? 'bg-amber-600'
                            : DEMAND_META[selectedDay.demandLevel].dotBg
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {isSelectedHeld
                          ? 'Đang Giữ Chỗ (15 Phút)'
                          : DEMAND_META[selectedDay.demandLevel].label}
                      </span>
                    </span>
                  </div>

                  {/* Hero Solar Date + Full Lunar & Can Chi */}
                  <div className="flex items-start gap-5 pb-5 border-b border-[#A68256]/20">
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

                  {/* LIVE 15-MINUTE SOFT-HOLD BANNER & COUNTDOWN */}
                  {effectiveActiveHoldCount > 0 && effectiveHoldExpiresAt && !selectedDay.isPast && (
                    <div className="rounded-xl bg-amber-50 border border-amber-300/80 p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                          <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>
                            {effectiveAvailableSlots === 0
                              ? 'Suất cuối đang có người giữ chỗ'
                              : `Đang có ${effectiveActiveHoldCount} suất được giữ tạm chờ thanh toán VietQR`}
                          </span>
                        </span>
                        {holdRemainingSeconds !== null && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-900 text-amber-50 font-mono text-xs font-bold shrink-0">
                            {formatCountdownMmSs(holdRemainingSeconds)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-amber-900/85 leading-relaxed">
                        {effectiveAvailableSlots === 0
                          ? 'Suất ekip cuối cùng đang chờ hoàn tất chuyển khoản VietQR trong 15 phút. Hệ thống sẽ tự động cập nhật khi hết giờ giữ chỗ hoặc bạn có thể chọn ngày gợi ý bên dưới.'
                          : 'Một phần suất ekip đang được giữ tạm trong 15 phút cho giao dịch VietQR đang mở.'}
                      </p>
                    </div>
                  )}

                  {/* Studio Capacity Indicator Bar */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                        Tình Trạng Lịch Ekip
                      </span>
                      <span className={`font-medium text-right ${capacity.textColor}`}>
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

                  {/* LIVE RECOMMENDATIONS LOADING SKELETON OR ERROR */}
                  {!selectedDay.isPast && availabilityLoading && !currentAvailability && (
                    <div className="pt-4 border-t border-[#A68256]/18 space-y-2.5 animate-pulse">
                      <div className="h-3 w-44 rounded bg-[#EFE7DB]" />
                      <div className="h-16 w-full rounded-xl bg-[#F3EDE4]" />
                      <div className="h-16 w-full rounded-xl bg-[#F3EDE4]" />
                    </div>
                  )}

                  {!selectedDay.isPast && availabilityError && (
                    <div className="rounded-xl bg-red-50 border border-red-200 p-3 flex items-center justify-between gap-2 text-xs text-red-800">
                      <span className="flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{availabilityError}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          forceRefreshDateRef.current = selectedDay.dateKey;
                          setAvailabilityNonce((n) => n + 1);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-700 text-white text-[11px] font-medium hover:bg-red-800 shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Thử lại</span>
                      </button>
                    </div>
                  )}

                  {/* IDEA 2: GREEN CALENDAR REAL VOUCHER PROMO CARD */}
                  {shouldShowGreenPromoCard && greenPromo && (
                    <div className="rounded-2xl bg-[#F2F7F5] border border-[#2F6F5E]/30 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#2F6F5E] font-semibold">
                            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ưu Đãi Đặc Quyền Lịch Xanh</span>
                          </span>
                          <p className="font-serif text-base text-[#1C1917] font-medium">
                            {greenPromo.badgeText}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyPromoCode(greenPromo.code)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#2F6F5E]/30 text-[11px] font-mono font-semibold text-[#1E4D40] hover:bg-[#E7F1ED] transition-colors shrink-0 cursor-pointer"
                        >
                          <span>{greenPromo.code}</span>
                          {copiedPromoCode ? (
                            <Check className="w-3 h-3 text-[#2F6F5E]" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-75" />
                          )}
                        </button>
                      </div>

                      <div className="text-[11px] text-[#3F6258] space-y-0.5">
                        {greenPromo.description && <p>{greenPromo.description}</p>}
                        <p className="text-[#57534E]">
                          {greenPromo.minOrderAmount > 0
                            ? `Áp dụng đơn từ ${formatPackagePrice(greenPromo.minOrderAmount)} • `
                            : ''}
                          Hạn dùng đến {formatVietnamDateShort(greenPromo.endDate)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleBookGreenDayWithPromo(
                            selectedDay.dateKey,
                            greenPromo.code,
                            recommendedPackage
                          )
                        }
                        className="w-full min-h-[42px] px-4 py-2.5 rounded-full bg-[#2F6F5E] hover:bg-[#235648] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Đặt Ngày Lịch Xanh &amp; Áp Mã</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {/* IDEA 1: SEASONAL ALBUM SHOWCASE -> 1-TAP PACKAGE & HOLD DATE */}
                  {!selectedDay.isPast &&
                    !selectedDay.isTetBreak &&
                    selectedDay.maxSlots > 0 &&
                    contextualAlbums.length > 0 && (
                      <div className="pt-4 border-t border-[#A68256]/18 space-y-3">
                        <p className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Bộ Sưu Tập Gợi Ý Đúng Mùa</span>
                        </p>

                        <div className="space-y-2.5">
                          {contextualAlbums.slice(0, 3).map((album) => {
                            const pkg = album.linkedPackage;
                            return (
                              <div
                                key={album.id}
                                className="rounded-xl bg-white border border-[#A68256]/22 p-2.5 flex flex-col gap-2.5"
                              >
                                <div className="flex items-start gap-3">
                                  <Link
                                    href={`/bo-suu-tap/${album.slug}`}
                                    className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-[#F3EDE4] border border-[#A68256]/15"
                                  >
                                    <img
                                      src={album.coverImage}
                                      alt={album.title}
                                      className="w-full h-full object-cover object-[50%_18%]"
                                    />
                                  </Link>
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <Link
                                      href={`/bo-suu-tap/${album.slug}`}
                                      className="block font-serif text-sm font-medium text-[#1C1917] hover:text-[#A68256] transition-colors truncate"
                                    >
                                      {album.title}
                                    </Link>
                                    <p className="text-[11px] text-[#78716C] truncate">
                                      {album.concept}
                                      {album.location ? ` • ${album.location}` : ''}
                                    </p>
                                    {pkg && (
                                      <div className="pt-0.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                                        <span className="font-medium text-[#1C1917] truncate max-w-[160px]">
                                          {pkg.name}
                                        </span>
                                        <span className="font-mono font-semibold text-[#8C6D46]">
                                          {formatPackagePrice(pkg.price)}
                                        </span>
                                        {pkg.discountPercent > 0 && pkg.originalPrice && (
                                          <>
                                            <span className="font-mono text-[10px] text-stone-400 line-through">
                                              {formatPackagePrice(pkg.originalPrice)}
                                            </span>
                                            <span className="px-1.5 py-0.5 rounded bg-[#FDF4F4] text-[#9B2C2C] text-[9px] font-semibold">
                                              -{pkg.discountPercent}%
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {isSelectedBookable && pkg && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleSelectPackageAndHoldDate(
                                        pkg,
                                        selectedDay.dateKey,
                                        shouldShowGreenPromoCard ? greenPromo?.code : null
                                      )
                                    }
                                    className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#FAF7F2] hover:bg-[#1C1917] hover:text-[#FAF7F2] border border-[#A68256]/35 text-[#1C1917] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>
                                      Chọn gói &amp; Giữ ngày {selectedDay.displayDate}
                                    </span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* IDEA 4: 2-DATE COMBO (RED WEDDING + GREEN PRE-WEDDING 30-60 DAYS PRIOR) */}
                  {shouldShowTwoDateCombo && preWeddingCombo && (
                    <div className="pt-4 border-t border-[#A68256]/18">
                      <div className="rounded-2xl bg-[#FAF7F2] border border-[#A68256]/30 p-4 space-y-3">
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#8C6D46] font-semibold">
                            <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Combo 2 Mốc Ngày: Cưới Chính + Chụp Pre-Wedding</span>
                          </span>
                          <p className="text-[11px] text-[#57534E] leading-relaxed">
                            Nên chụp Pre-Wedding vào ngày Lịch Xanh trước lễ cưới 30–60 ngày để kịp hậu kỳ màu điện ảnh, in Photobook &amp; ảnh cổng.
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[10px] uppercase tracking-wider text-[#2F6F5E] font-semibold">
                            Chọn ngày Pre-Wedding Lịch Xanh gợi ý:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                            {preWeddingCombo.recommendedPreWeddingDates
                              .slice(0, 3)
                              .map((preDay) => {
                                const isChosen =
                                  (selectedPreWeddingDate ||
                                    preWeddingCombo.recommendedPreWeddingDates[0]?.dateKey) ===
                                  preDay.dateKey;
                                return (
                                  <button
                                    key={preDay.dateKey}
                                    type="button"
                                    onClick={() => setSelectedPreWeddingDate(preDay.dateKey)}
                                    className={`px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                                      isChosen
                                        ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                                        : 'bg-white text-[#1C1917] border-[#2F6F5E]/25 hover:border-[#A68256]'
                                    }`}
                                  >
                                    <span className="block font-mono text-xs font-semibold">
                                      {formatShortDdMm(preDay.dateKey)}
                                    </span>
                                    <span
                                      className={`block text-[10px] truncate ${
                                        isChosen ? 'text-[#D4B996]' : 'text-[#78716C]'
                                      }`}
                                    >
                                      {preDay.lunarLabel}
                                    </span>
                                  </button>
                                );
                              })}
                          </div>
                        </div>

                        {(preWeddingCombo.suggestedAlbum || preWeddingCombo.suggestedPackage) && (
                          <div className="rounded-xl bg-white border border-stone-200/80 p-2.5 flex items-center gap-2.5">
                            {preWeddingCombo.suggestedAlbum?.coverImage && (
                              <img
                                src={preWeddingCombo.suggestedAlbum.coverImage}
                                alt={preWeddingCombo.suggestedAlbum.title}
                                className="w-11 h-11 rounded-lg object-cover object-[50%_18%] shrink-0"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-[#1C1917] truncate">
                                {preWeddingCombo.suggestedPackage?.name ||
                                  preWeddingCombo.suggestedAlbum?.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#57534E]">
                                {preWeddingCombo.suggestedPackage && (
                                  <span className="font-mono font-semibold text-[#8C6D46]">
                                    {formatPackagePrice(preWeddingCombo.suggestedPackage.price)}
                                  </span>
                                )}
                                {preWeddingCombo.promoOffer && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#F2F7F5] text-[#1E4D40] border border-[#2F6F5E]/25 text-[10px] font-medium">
                                    Mã {preWeddingCombo.promoOffer.code}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={handleAddTwoDateComboToCart}
                          className="w-full min-h-[42px] px-4 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Thêm Combo 2 Mốc Ngày vào Giỏ</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* REAL ALTERNATIVE DATE SUGGESTIONS (WHEN FULL / HELD / HIGH / TET / CLOSED) */}
                  {shouldShowAlternativesBlock && (
                    <div className="pt-4 border-t border-[#A68256]/18 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#2F6F5E] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Gợi Ý Ngày Thoáng Lịch Gần Nhất</span>
                        </p>
                        {availabilityLoading && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A68256]" />
                        )}
                      </div>

                      {availabilityLoading && realAlternatives.length === 0 ? (
                        <p className="text-xs text-[#78716C] italic">
                          Đang tìm các ngày còn trống ekip gần nhất...
                        </p>
                      ) : realAlternatives.length > 0 ? (
                        <div className="space-y-2">
                          {realAlternatives.map((alt) => (
                            <button
                              key={alt.dateKey}
                              type="button"
                              onClick={() => handleJumpToAlternativeDate(alt)}
                              className="w-full text-left p-3 rounded-xl bg-white border border-[#2F6F5E]/25 hover:border-[#A68256] hover:bg-[#FAF7F2] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-serif text-sm font-medium text-[#1C1917]">
                                    {formatDisplayFromKey(alt.dateKey)}
                                  </span>
                                  <span className="text-[10px] text-[#78716C]">
                                    ({alt.lunarLabel})
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${
                                      alt.demandLevel === 'LOW'
                                        ? 'bg-[#F2F7F5] text-[#1E4D40] border border-[#2F6F5E]/30'
                                        : 'bg-[#FAF3E8] text-[#7C4D12] border border-[#B7791F]/35'
                                    }`}
                                  >
                                    {alt.demandLevel === 'LOW' ? 'Lịch Xanh' : 'Lịch Cam'}
                                  </span>
                                  {alt.demandLevel === 'LOW' && greenPromo && (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-[#2F6F5E]/10 text-[#1E4D40] border border-[#2F6F5E]/25">
                                      Áp ưu đãi {greenPromo.code}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-[#57534E] truncate">
                                  {alt.reason}
                                </p>
                              </div>
                              <ArrowRight
                                className="w-4 h-4 text-[#A68256] shrink-0"
                                aria-hidden="true"
                              />
                            </button>
                          ))}
                        </div>
                      ) : !availabilityLoading && !availabilityError ? (
                        <p className="text-xs text-[#78716C] font-light">
                          Chưa có ngày thoáng lịch trong vòng 14 ngày gần nhất — vui lòng liên hệ Zalo để kiểm tra lịch dự phòng.
                        </p>
                      ) : null}
                    </div>
                  )}

                  {/* Concept Suggestion */}
                  <div className="pt-4 border-t border-[#A68256]/18 space-y-1.5">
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

                  {/* Action Cluster (Backward Compatible with /lien-he ConsultationForm) */}
                  <div className="pt-1 space-y-3">
                    <button
                      type="button"
                      disabled={!isSelectedBookable}
                      onClick={() => handleHoldClick(selectedDay)}
                      className="w-full min-h-[48px] px-6 py-3.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] disabled:bg-stone-300 disabled:text-stone-600 disabled:shadow-none disabled:cursor-not-allowed text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center transition-all duration-300 shadow-[0_10px_28px_rgba(166,130,86,0.28)] cursor-pointer"
                    >
                      <span>
                        {isSelectedBookable
                          ? `Giữ Lịch Ngày ${selectedDay.displayDate}`
                          : disabledCtaLabel}
                      </span>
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
