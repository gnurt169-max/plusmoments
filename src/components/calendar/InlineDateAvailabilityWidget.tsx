'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShoppingBag,
  Tag,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import {
  formatDisplayDate,
  getTodayVietnamParts,
  parseFlexibleDateKey,
} from '@/lib/wedding-calendar';
import type {
  AlternativeWeddingDateSuggestion,
  WeddingDateAvailabilityResult,
} from '@/lib/wedding-calendar-server';

export interface InlinePackageItem {
  id: string;
  name: string;
  slug: string;
  category?: string | null;
  price: number;
  originalPrice?: number | null;
  unit?: string | null;
  coverImage?: string | null;
}

export interface InlineDateAvailabilityWidgetProps {
  packageItem?: InlinePackageItem | null;
  variant?: 'package' | 'album';
  title?: string;
  compact?: boolean;
}

function formatDateKeyToDisplay(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isInteger(n))) {
    return formatDisplayDate(parts[0], parts[1], parts[2]);
  }
  return dateKey;
}

function formatCountdownMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getDemandShortLabel(level: AlternativeWeddingDateSuggestion['demandLevel']): string {
  if (level === 'LOW') return 'Lịch Xanh';
  if (level === 'MEDIUM') return 'Lịch Cam';
  if (level === 'HIGH') return 'Lịch Đỏ';
  return 'Kín lịch';
}

export function InlineDateAvailabilityWidget({
  packageItem = null,
  variant = 'package',
  title,
  compact = false,
}: InlineDateAvailabilityWidgetProps) {
  const router = useRouter();
  const { addItem, hasItem } = useCart();

  const minDateKey = useMemo(() => getTodayVietnamParts().dateKey, []);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [availability, setAvailability] = useState<WeddingDateAvailabilityResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchNonce, setFetchNonce] = useState<number>(0);
  const [holdRemainingSeconds, setHoldRemainingSeconds] = useState<number | null>(null);

  const autoRefreshedHoldKeyRef = useRef<string | null>(null);

  // Live API lookup on selected date change or retry/auto-refresh
  useEffect(() => {
    if (!selectedDate) {
      setAvailability(null);
      setError(null);
      setLoading(false);
      return;
    }

    const normalizedDate = parseFlexibleDateKey(selectedDate);
    if (!normalizedDate) {
      setAvailability(null);
      setLoading(false);
      setError('Ngày không hợp lệ. Vui lòng chọn lại ngày dự kiến hợp lệ.');
      return;
    }

    const controller = new AbortController();
    let active = true;

    const loadAvailability = async () => {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/calendar?date=${encodeURIComponent(normalizedDate)}&suggestLimit=3&windowDays=14`,
          {
            method: 'GET',
            cache: 'no-store',
            signal: controller.signal,
          }
        );

        const payload = await res.json().catch(() => null);
        if (!active) return;

        if (!res.ok || !payload?.success || !payload?.data) {
          setAvailability(null);
          setError(
            payload?.error ||
              'Không thể kiểm tra lịch ekip lúc này. Vui lòng thử lại sau.'
          );
          return;
        }

        setAvailability(payload.data as WeddingDateAvailabilityResult);
      } catch (err: unknown) {
        if (!active) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        setAvailability(null);
        setError('Kết nối kiểm tra lịch bị gián đoạn. Vui lòng thử lại.');
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadAvailability();

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedDate, fetchNonce]);

  // Countdown timer for HELD status; auto-refreshes once hitting 00:00
  useEffect(() => {
    if (availability?.status !== 'HELD' || !availability.holdExpiresAt) {
      setHoldRemainingSeconds(null);
      return;
    }

    const expiresMs = Date.parse(availability.holdExpiresAt);
    if (!Number.isFinite(expiresMs)) {
      setHoldRemainingSeconds(null);
      return;
    }

    const holdSignature = `${availability.dateKey}:${availability.holdExpiresAt}`;

    const updateTick = () => {
      const diffSec = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
      setHoldRemainingSeconds(diffSec);
      if (diffSec === 0 && autoRefreshedHoldKeyRef.current !== holdSignature) {
        autoRefreshedHoldKeyRef.current = holdSignature;
        setFetchNonce((n) => n + 1);
      }
    };

    updateTick();
    const timer = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(timer);
  }, [availability?.status, availability?.holdExpiresAt, availability?.dateKey]);

  const handleBookAndHoldDate = () => {
    if (!availability || !availability.isAvailable || !packageItem) return;

    if (!hasItem(packageItem.id)) {
      addItem({
        id: packageItem.id,
        type: 'PACKAGE',
        name: packageItem.name,
        slug: packageItem.slug,
        price: packageItem.price,
        originalPrice: packageItem.originalPrice ?? null,
        unit: packageItem.unit || 'trọn gói',
        coverImage: packageItem.coverImage || '',
      });
    }

    const params = new URLSearchParams({ weddingDate: availability.dateKey });
    if (availability.day.demandLevel === 'LOW' && availability.greenPromo?.code) {
      params.set('voucher', availability.greenPromo.code);
    }

    router.push(`/checkout?${params.toString()}`);
  };

  const resolvedTitle =
    title ||
    (variant === 'album'
      ? 'Kiểm Tra Lịch Ekip Cho Concept Này'
      : 'Kiểm Tra Lịch Ekip Theo Thời Gian Thực');

  const displayDateLabel = availability
    ? formatDateKeyToDisplay(availability.dateKey)
    : selectedDate
      ? formatDateKeyToDisplay(selectedDate)
      : '';

  const showGreenPromo = Boolean(
    availability &&
      availability.isAvailable &&
      availability.day.demandLevel === 'LOW' &&
      availability.greenPromo
  );

  const showAlternatives = Boolean(
    availability && availability.alternatives && availability.alternatives.length > 0
  );

  const renderStatusBadge = (data: WeddingDateAvailabilityResult) => {
    const { status, day, availableSlots } = data;
    const maxSlots = day.maxSlots;

    if (status === 'AVAILABLE') {
      const isGreen = day.demandLevel === 'LOW';
      return (
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium ${
            isGreen
              ? 'bg-[#F2F7F5] border-[#2F6F5E]/30 text-[#1E4D40]'
              : 'bg-[#FBF5EC] border-[#A68256]/35 text-[#8C6D46]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {isGreen ? 'Lịch Xanh' : 'Lịch Cam'} • Còn {availableSlots}/{maxSlots} ekip khả dụng
          </span>
        </div>
      );
    }

    if (status === 'LIMITED') {
      return (
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border bg-[#FDF2F2] border-[#9B2C2C]/30 text-[#9B2C2C] text-xs font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {availableSlots === 1
              ? 'Lịch Đỏ — Chỉ còn 1 suất ekip cuối'
              : `Lịch Đỏ — Còn ${availableSlots}/${maxSlots} ekip (Cao điểm nên giữ sớm)`}
          </span>
        </div>
      );
    }

    if (status === 'HELD') {
      return (
        <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950 flex items-start gap-2">
          <Clock className="w-4 h-4 text-[#B7791F] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              Suất cuối đang được tạm giữ chờ thanh toán VietQR
              {holdRemainingSeconds !== null && (
                <span className="ml-1.5 font-mono text-[#9B2C2C]">
                  ({formatCountdownMmSs(holdRemainingSeconds)})
                </span>
              )}
            </p>
            <p className="text-[11px] text-amber-900/80 leading-relaxed">
              Hệ thống sẽ tự kiểm tra lại ngay khi hết giờ giữ chỗ, hoặc hai bạn có thể chọn ngày Lịch Xanh liền kề bên dưới.
            </p>
          </div>
        </div>
      );
    }

    const unavailableMeta: Record<
      'FULL' | 'CLOSED' | 'TET_BREAK' | 'PAST',
      { label: string; tone: string }
    > = {
      FULL: {
        label: `Đã kín lịch (${day.bookedCount}/${maxSlots} ekip)`,
        tone: 'bg-[#FDF2F2] border-[#9B2C2C]/25 text-[#9B2C2C]',
      },
      CLOSED: {
        label: 'Studio tạm đóng nhận lịch',
        tone: 'bg-[#F3EDE4] border-[#A68256]/30 text-[#57534E]',
      },
      TET_BREAK: {
        label: 'Nghỉ Tết Nguyên Đán (Mùng 1–3)',
        tone: 'bg-[#FBF5EC] border-[#B7791F]/35 text-[#8C6D46]',
      },
      PAST: {
        label: 'Ngày đã qua — vui lòng chọn từ hôm nay trở đi',
        tone: 'bg-[#F3EDE4] border-[#D6CFC7] text-[#57534E]',
      },
    };

    const meta = unavailableMeta[status];
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium ${meta.tone}`}
      >
        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{meta.label}</span>
      </div>
    );
  };

  return (
    <div
      className={`w-full overflow-x-clip rounded-2xl bg-[#FDFBF7] border border-[#A68256]/28 ${
        compact ? 'p-4 sm:p-5 space-y-3.5' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays className="w-4 h-4 text-[#A68256] shrink-0" aria-hidden="true" />
          <h3 className="font-serif text-base sm:text-lg font-normal text-[#1C1917] leading-snug">
            {resolvedTitle}
          </h3>
        </div>
        <Link
          href="/lich-cuoi"
          className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[#8C6D46] hover:text-[#1C1917] font-medium transition-colors shrink-0"
        >
          <span>Xem lịch tháng</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </Link>
      </div>

      {/* Date Input Row */}
      <div className="space-y-1.5">
        <label
          htmlFor={`inline-date-check-${variant}-${packageItem?.id || 'general'}`}
          className="block text-[11px] uppercase tracking-[0.16em] text-[#57534E] font-medium"
        >
          Chọn ngày cưới / ngày chụp dự kiến
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            id={`inline-date-check-${variant}-${packageItem?.id || 'general'}`}
            type="date"
            min={minDateKey}
            max="2035-12-31"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#A68256]/35 text-sm text-[#1C1917] focus:outline-none focus:border-[#A68256] focus:ring-1 focus:ring-[#A68256]/40"
          />
          {selectedDate && (
            <button
              type="button"
              onClick={() => setFetchNonce((n) => n + 1)}
              disabled={loading}
              aria-label="Kiểm tra lại suất trống"
              className="min-h-[44px] px-3.5 rounded-xl border border-[#A68256]/30 bg-[#FAF7F2] hover:bg-[#F3EDE4] text-xs font-medium text-[#1C1917] inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#8C6D46] ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Cập nhật</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty state hint */}
      {!selectedDate && !loading && !error && (
        <p className="text-xs text-[#57534E] font-light leading-relaxed">
          Chọn một ngày cụ thể để kiểm tra ngay số suất ekip thực tế, lịch Âm – Hoàng Đạo và ưu đãi Lịch Xanh đang mở.
        </p>
      )}

      {/* Loading state */}
      {loading && (
        <div className="flex items-center gap-2 py-2 text-xs text-[#8C6D46]">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          <span>Đang kiểm tra số ekip thực tế cho ngày {displayDateLabel}...</span>
        </div>
      )}

      {/* Real API Error state (never fake availability) */}
      {!loading && error && (
        <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FDF2F2] p-3.5 text-xs text-[#9B2C2C] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setFetchNonce((n) => n + 1)}
            className="min-h-[40px] px-3.5 rounded-full bg-[#9B2C2C] hover:bg-[#7F1D1D] text-white text-[11px] uppercase tracking-wider font-medium shrink-0 cursor-pointer transition-colors"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Real Availability Result */}
      {!loading && !error && availability && (
        <div className="space-y-3.5 pt-1 border-t border-[#A68256]/18">
          {/* Status Pill / Held Banner */}
          <div className="space-y-2">
            {renderStatusBadge(availability)}

            {/* Lunar & Auspicious Metadata */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#57534E]">
              <span className="font-mono font-medium text-[#1C1917]">
                {displayDateLabel}
              </span>
              <span className="text-[#A68256]/50" aria-hidden="true">•</span>
              <span>Âm lịch: {availability.day.lunar.shortLabel}</span>
              {availability.day.lunar.isHoangDao &&
                !availability.day.isTamNuong &&
                !availability.day.isNguyetKy && (
                  <>
                    <span className="text-[#A68256]/50" aria-hidden="true">•</span>
                    <span className="text-[#8C6D46] font-medium">Ngày Hoàng Đạo</span>
                  </>
                )}
            </div>

            {availability.day.advice && (
              <p className="text-xs text-[#57534E] font-light leading-relaxed">
                {availability.day.advice}
              </p>
            )}
          </div>

          {/* Green Calendar Real Voucher Offer */}
          {showGreenPromo && availability.greenPromo && (
            <div className="rounded-xl bg-[#F2F7F5] border border-[#2F6F5E]/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2 min-w-0">
                <Tag className="w-3.5 h-3.5 text-[#2F6F5E] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-0.5 min-w-0">
                  <p className="font-medium text-[#1E4D40]">
                    Ưu đãi Lịch Xanh: <span className="font-mono font-semibold">{availability.greenPromo.code}</span>
                  </p>
                  <p className="text-[11px] text-[#2F6F5E]">
                    {availability.greenPromo.badgeText} — tự động áp khi giữ ngày
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Alternative Dates Strip */}
          {showAlternatives && (
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#8C6D46] font-semibold">
                Ngày đẹp còn trống liền kề gợi ý
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {availability.alternatives.slice(0, 3).map((alt) => {
                  const isGreenAlt = alt.demandLevel === 'LOW';
                  return (
                    <button
                      key={alt.dateKey}
                      type="button"
                      onClick={() => setSelectedDate(alt.dateKey)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        isGreenAlt
                          ? 'bg-[#F2F7F5]/70 hover:bg-[#E7F1ED] border-[#2F6F5E]/30'
                          : 'bg-[#FAF7F2] hover:bg-[#F3EDE4] border-[#A68256]/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-semibold text-[#1C1917]">
                          {formatDateKeyToDisplay(alt.dateKey)}
                        </span>
                        <span
                          className={`text-[10px] font-medium ${
                            isGreenAlt ? 'text-[#2F6F5E]' : 'text-[#8C6D46]'
                          }`}
                        >
                          {getDemandShortLabel(alt.demandLevel)}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#57534E] mt-0.5">
                        Còn {alt.remainingSlots}/{alt.maxSlots} ekip
                        {alt.isHoangDao ? ' • Hoàng Đạo' : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Conversion CTA */}
          {packageItem ? (
            availability.isAvailable ? (
              <button
                type="button"
                onClick={handleBookAndHoldDate}
                className="w-full min-h-[44px] px-5 py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.15em] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4 text-[#D4B996] shrink-0" aria-hidden="true" />
                <span>Đặt gói &amp; Giữ ngày {displayDateLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[44px] px-5 py-3 rounded-full bg-[#E7E2D9] text-[#78716C] text-xs uppercase tracking-[0.14em] font-medium cursor-not-allowed"
                >
                  Ngày {displayDateLabel} hiện chưa thể giữ suất
                </button>
                <p className="text-[11px] text-[#57534E] text-center">
                  Chọn một ngày gợi ý phía trên hoặc{' '}
                  <Link
                    href="/lich-cuoi"
                    className="underline font-medium text-[#8C6D46] hover:text-[#1C1917]"
                  >
                    mở Lịch Cưới xem trọn tháng
                  </Link>
                  .
                </p>
              </div>
            )
          ) : (
            <div className="flex flex-col sm:flex-row gap-2.5 pt-0.5">
              <Link
                href="/lich-cuoi"
                className="flex-1 min-h-[42px] px-4 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Xem trọn lịch tháng</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/bang-gia"
                className="flex-1 min-h-[42px] px-4 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/40 text-[#1C1917] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Chọn gói phù hợp</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#8C6D46]" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
