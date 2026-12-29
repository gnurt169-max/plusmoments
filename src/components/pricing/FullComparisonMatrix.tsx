'use client';

import React, { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  Aperture,
  Check,
  Columns3,
  Eye,
  Play,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import {
  MAX_FOCUSED_PACKAGES,
  MIN_FOCUSED_PACKAGES,
  type PackagePreviewMedia,
  buildPackageComparisonModel,
  extractPackagePreviewMedia,
  formatComparisonPrice,
  getPackageStyleMeta,
  getVisibleComparisonRows,
  resolveVisiblePackages,
  toggleFocusedPackageId,
} from '@/lib/package-comparison';

// Lazy-load Quick Preview Modal: chỉ tải JS, ảnh & clip mẫu khi khách bấm "Xem mẫu"
const ComparisonQuickPreviewModal = dynamic(
  () => import('@/components/pricing/ComparisonQuickPreviewModal'),
  { ssr: false }
);

interface FullComparisonMatrixProps {
  packages: PricingPackageData[];
  onConsult: (pkg: PricingPackageData) => void;
}

export function FullComparisonMatrix({
  packages,
  onConsult,
}: FullComparisonMatrixProps) {
  const [diffOnly, setDiffOnly] = useState<boolean>(false);
  const [focusedIds, setFocusedIds] = useState<string[]>([]);
  const [previewState, setPreviewState] = useState<{
    pkgId: string;
    scope: 'desktop' | 'mobile';
    initialTab: 'photos' | 'video';
  } | null>(null);

  const { indexedPackages, allRows } = useMemo(
    () => buildPackageComparisonModel(packages),
    [packages]
  );

  // Chỉ trích xuất metadata URL (không tải ảnh/video trước khi người dùng bấm mở)
  const previewMediaMap = useMemo(() => {
    const map = new Map<string, PackagePreviewMedia>();
    indexedPackages.forEach((entry) => {
      map.set(entry.pkg.id, extractPackagePreviewMedia(entry.pkg));
    });
    return map;
  }, [indexedPackages]);

  const defaultPair = useMemo(() => {
    const first = indexedPackages[0]?.pkg.id || '';
    if (indexedPackages.length < 2) return { a: first, b: first };
    const luxury = indexedPackages.find(
      (entry, i) => i > 0 && entry.pkg.name.toUpperCase().includes('LUXURY')
    );
    const second =
      luxury ||
      indexedPackages[Math.min(3, indexedPackages.length - 1)] ||
      indexedPackages[1];
    return { a: first, b: second.pkg.id };
  }, [indexedPackages]);

  const [mobilePkgAId, setMobilePkgAId] = useState<string>(defaultPair.a);
  const [mobilePkgBId, setMobilePkgBId] = useState<string>(defaultPair.b);

  const canUseFocusMode = indexedPackages.length > MAX_FOCUSED_PACKAGES;

  const { validSelectedIds, isFocusMode, visiblePackages } = useMemo(
    () => resolveVisiblePackages(indexedPackages, focusedIds),
    [indexedPackages, focusedIds]
  );

  const selectedIdSet = useMemo(
    () => new Set(validSelectedIds),
    [validSelectedIds]
  );

  const { rows: desktopRows, totalRelevantCount: desktopTotalRelevant } = useMemo(
    () => getVisibleComparisonRows(allRows, visiblePackages, diffOnly),
    [allRows, visiblePackages, diffOnly]
  );

  const mobileEntryA =
    indexedPackages.find((entry) => entry.pkg.id === mobilePkgAId) ||
    indexedPackages[0];
  const mobileEntryB =
    indexedPackages.find((entry) => entry.pkg.id === mobilePkgBId) ||
    indexedPackages.find((entry) => entry.pkg.id === defaultPair.b) ||
    indexedPackages[1];

  const mobilePairEntries = useMemo(() => {
    if (!mobileEntryA || !mobileEntryB) return [];
    if (mobileEntryA.pkg.id === mobileEntryB.pkg.id) return [mobileEntryA];
    return [mobileEntryA, mobileEntryB];
  }, [mobileEntryA, mobileEntryB]);

  const { rows: mobileRows, totalRelevantCount: mobileTotalRelevant } = useMemo(
    () => getVisibleComparisonRows(allRows, mobilePairEntries, diffOnly),
    [allRows, mobilePairEntries, diffOnly]
  );

  const handleTogglePackage = (pkgId: string) => {
    setFocusedIds((prev) => toggleFocusedPackageId(prev, pkgId));
  };

  const handleRemoveFromFocus = (pkgId: string) => {
    setFocusedIds((prev) => {
      const next = prev.filter((id) => id !== pkgId);
      // Nếu chỉ còn < 2 gói sau khi gỡ, tự khôi phục toàn bộ 5 gói để tránh trạng thái lửng
      return next.length < MIN_FOCUSED_PACKAGES ? [] : next;
    });
  };

  const handleRestoreAll = () => {
    setFocusedIds([]);
  };

  const openQuickPreview = (
    pkgId: string,
    scope: 'desktop' | 'mobile',
    initialTab: 'photos' | 'video' = 'photos'
  ) => {
    setPreviewState({ pkgId, scope, initialTab });
  };

  const previewModalEntries = useMemo(() => {
    if (!previewState) return [];
    return previewState.scope === 'mobile' ? mobilePairEntries : visiblePackages;
  }, [previewState, mobilePairEntries, visiblePackages]);

  if (indexedPackages.length < 2 || allRows.length === 0) return null;

  const isMaxSelected = validSelectedIds.length >= MAX_FOCUSED_PACKAGES;

  const desktopColWidthClass = isFocusMode
    ? visiblePackages.length === 2
      ? 'min-w-[260px] w-[32%]'
      : 'min-w-[210px] w-[21.33%]'
    : 'min-w-[145px]';

  const featureColWidthClass = isFocusMode
    ? 'w-[36%] min-w-[290px]'
    : 'w-[30%] min-w-[260px]';

  return (
    <div className="space-y-5">
      {/* Control Header: Summary + Diff Switch + Focused 2-3 Package Bar */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
              <Aperture className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">
                {isFocusMode
                  ? `So Sánh Tập Trung ${visiblePackages.length} / ${indexedPackages.length} Gói`
                  : `Đối Chiếu Toàn Diện ${indexedPackages.length} Gói`}
              </span>
              <span className="md:hidden">
                Đối Chiếu Trực Diện 2 Gói
              </span>
            </div>

            {/* Desktop counter */}
            <p className="hidden md:block text-xs sm:text-sm text-[#57534E] font-light">
              Đang hiển thị{' '}
              <strong className="font-medium text-[#1C1917]">
                {desktopRows.length} / {desktopTotalRelevant}
              </strong>{' '}
              tiêu chí quyền lợi &amp; bàn giao thực tế
              {isFocusMode
                ? ` của ${visiblePackages.length} gói đang chọn.`
                : '.'}
            </p>

            {/* Mobile counter */}
            <p className="md:hidden text-xs text-[#57534E] font-light">
              Đang hiển thị{' '}
              <strong className="font-medium text-[#1C1917]">
                {mobileRows.length} / {mobileTotalRelevant}
              </strong>{' '}
              tiêu chí giữa {mobileEntryA?.pkg.name} &amp; {mobileEntryB?.pkg.name}.
            </p>
          </div>

          {/* Toggle Switch: Chỉ hiển thị điểm nâng cấp khác biệt */}
          <button
            type="button"
            role="switch"
            aria-checked={diffOnly}
            onClick={() => setDiffOnly((prev) => !prev)}
            className="inline-flex items-center justify-between sm:justify-start gap-3 px-4 py-2.5 rounded-full bg-[#F3EDE4] border border-[#A68256]/30 hover:border-[#A68256] transition-colors cursor-pointer shrink-0"
          >
            <span className="text-xs font-medium text-[#1C1917]">
              Chỉ hiển thị điểm nâng cấp khác biệt
            </span>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                diffOnly ? 'bg-[#A68256]' : 'bg-[#D6CFC7]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                  diffOnly ? 'translate-x-[18px]' : 'translate-x-[3px]'
                }`}
              />
            </span>
          </button>
        </div>

        {/* DESKTOP FOCUSED 2–3 PACKAGE SELECTOR BAR */}
        {canUseFocusMode && (
          <div className="hidden md:block pt-4 border-t border-[#A68256]/18 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#57534E]">
                <Columns3 className="w-3.5 h-3.5 text-[#A68256] shrink-0" />
                <span className="font-medium text-[#1C1917]">
                  Chế độ so sánh tập trung ({MIN_FOCUSED_PACKAGES}–{MAX_FOCUSED_PACKAGES} gói):
                </span>
                <span className="font-light">
                  {validSelectedIds.length === 0
                    ? `Chọn ${MIN_FOCUSED_PACKAGES}–${MAX_FOCUSED_PACKAGES} gói đang cân nhắc để đặt cạnh nhau với không gian rộng hơn.`
                    : validSelectedIds.length === 1
                      ? 'Đã chọn 1 gói — chọn thêm 1–2 gói nữa để thu gọn bảng đối chiếu.'
                      : `Đang đặt cạnh nhau ${visiblePackages.length} gói (tối đa ${MAX_FOCUSED_PACKAGES} gói).`}
                </span>
              </div>

              {validSelectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EFE7DB] hover:bg-[#A68256] border border-[#A68256]/45 text-[#1C1917] hover:text-[#FAF7F2] text-[11px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" />
                  <span>
                    {isFocusMode
                      ? `Khôi phục toàn bộ ${indexedPackages.length} gói`
                      : 'Bỏ chọn'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {indexedPackages.map((entry) => {
                const isSelected = selectedIdSet.has(entry.pkg.id);
                const isDisabled = !isSelected && isMaxSelected;

                return (
                  <button
                    key={entry.pkg.id}
                    type="button"
                    onClick={() => handleTogglePackage(entry.pkg.id)}
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    title={
                      isDisabled
                        ? `Đã chọn tối đa ${MAX_FOCUSED_PACKAGES} gói — bỏ chọn 1 gói để thay đổi`
                        : isSelected
                          ? `Bỏ chọn gói ${entry.pkg.name}`
                          : `Chọn gói ${entry.pkg.name} để so sánh tập trung`
                    }
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs transition-all ${
                      isSelected
                        ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF7F2] shadow-xs cursor-pointer'
                        : isDisabled
                          ? 'bg-[#FAF7F2]/60 border-[#A68256]/15 text-[#A8A29E] opacity-55 cursor-not-allowed'
                          : 'bg-[#FAF7F2] border-[#A68256]/30 text-[#1C1917] hover:border-[#A68256] hover:bg-[#F3EDE4] cursor-pointer'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#A68256] border-[#A68256] text-[#FAF7F2]'
                          : 'border-[#A68256]/45 text-[#A68256]'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-2.5 h-2.5" />
                      ) : (
                        <Plus className="w-2.5 h-2.5" />
                      )}
                    </span>
                    <span className="font-mono text-[10px] opacity-75">
                      0{entry.originalIndex + 1}
                    </span>
                    <span className="font-serif text-[13px]">{entry.pkg.name}</span>
                    {entry.badge.label && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[8px] uppercase tracking-[0.12em] font-semibold ${
                          isSelected
                            ? 'bg-[#A68256]/25 text-[#E5C99B]'
                            : entry.badge.isLuxury
                              ? 'bg-[#F7F0E4] text-[#8C6D46]'
                              : 'bg-[#F3EDE4] text-[#57534E]'
                        }`}
                      >
                        {entry.badge.label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* DESKTOP VIEW: STICKY FIRST COLUMN + 5 PACKAGES OR FOCUSED 2–3     */}
      {/* ================================================================= */}
      <div className="hidden md:block rounded-2xl border border-[#A68256]/25 bg-[#FDFBF7] overflow-hidden shadow-[0_10px_30px_rgba(28,25,23,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs lg:text-sm">
            <thead>
              <tr className="border-b border-[#A68256]/25 bg-[#F3EDE4]/75">
                <th
                  className={`sticky left-0 z-20 bg-[#F3EDE4] p-5 font-serif text-base font-normal text-[#1C1917] border-r border-[#A68256]/20 align-bottom ${featureColWidthClass}`}
                >
                  <div className="space-y-1">
                    <span className="block">Hạng Mục Quyền Lợi &amp; Bàn Giao</span>
                    <span className="block font-sans text-[11px] font-light text-[#78716C]">
                      {isFocusMode
                        ? `Đối chiếu trực diện ${visiblePackages.length} gói đã chọn`
                        : `Tổng hợp minh bạch ${indexedPackages.length} hạng gói`}
                    </span>
                  </div>
                </th>
                {visiblePackages.map((entry) => {
                  const { pkg, badge, tierLabel, featureCount } = entry;
                  const formattedPrice = formatComparisonPrice(pkg.price);
                  const isSelected = selectedIdSet.has(pkg.id);
                  const isDisabled = !isSelected && isMaxSelected;
                  const previewMedia = previewMediaMap.get(pkg.id);
                  const hasPreview = Boolean(previewMedia?.hasMedia);
                  const hasClip = Boolean(previewMedia?.video);
                  const styleMeta = getPackageStyleMeta(pkg, entry.originalIndex);

                  return (
                    <th
                      key={pkg.id}
                      className={`p-5 text-center align-top transition-colors ${desktopColWidthClass} ${
                        badge.isLuxury
                          ? 'bg-[#F7F0E4] border-x border-[#A68256]/40'
                          : badge.isPremium
                            ? 'bg-[#FAF5EB]/70'
                            : ''
                      }`}
                    >
                      <div className="flex flex-col items-center gap-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C8275]">
                          {tierLabel}
                        </span>
                        <span
                          className={`font-serif font-normal text-[#1C1917] ${
                            isFocusMode ? 'text-xl' : 'text-lg'
                          }`}
                        >
                          {pkg.name}
                        </span>

                        {badge.label ? (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[9px] uppercase tracking-[0.16em] font-semibold ${
                              badge.isLuxury
                                ? 'bg-[#A68256] text-[#FAF7F2]'
                                : 'bg-[#1C1917] text-[#E5C99B]'
                            }`}
                          >
                            {badge.label}
                          </span>
                        ) : (
                          <span className="h-[18px]" aria-hidden="true" />
                        )}

                        {isFocusMode && (
                          <span className="text-[10px] font-sans font-medium text-[#8C6D46] tracking-wide">
                            {styleMeta.styleTag}
                          </span>
                        )}

                        <div className="pt-1 space-y-0.5">
                          <span className="block text-xs font-medium text-[#1C1917]">
                            {formattedPrice || 'Thiết kế riêng'}
                          </span>
                          <span className="block text-[11px] font-normal text-[#78716C]">
                            {featureCount} quyền lợi
                          </span>
                        </div>

                        {(hasPreview || canUseFocusMode) && (
                          <div className="pt-2 flex flex-wrap items-center justify-center gap-1.5">
                            {hasPreview && (
                              <button
                                type="button"
                                onClick={() =>
                                  openQuickPreview(
                                    pkg.id,
                                    'desktop',
                                    previewMedia && previewMedia.images.length === 0 && hasClip
                                      ? 'video'
                                      : 'photos'
                                  )
                                }
                                aria-label={`Xem nhanh ${
                                  hasClip ? 'ảnh và clip mẫu' : 'ảnh mẫu'
                                } gói ${pkg.name} (${styleMeta.styleTag})`}
                                title={`Xem mẫu ${pkg.name} — ${styleMeta.styleTag}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF7F2] hover:bg-[#A68256] border border-[#A68256]/45 text-[#8C6D46] hover:text-[#FAF7F2] text-[10px] font-sans font-medium transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {hasClip ? (
                                  <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                                ) : (
                                  <Eye className="w-3 h-3 shrink-0" />
                                )}
                                <span>Xem mẫu</span>
                              </button>
                            )}

                            {canUseFocusMode &&
                              (isFocusMode ? (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveFromFocus(pkg.id)}
                                  aria-label={`Bỏ gói ${pkg.name} khỏi so sánh tập trung`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FDFBF7] hover:bg-[#1C1917] border border-[#A68256]/30 text-[#78716C] hover:text-[#FAF7F2] text-[10px] font-sans font-medium transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <X className="w-3 h-3" />
                                  <span>Bỏ cột</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePackage(pkg.id)}
                                  disabled={isDisabled}
                                  aria-pressed={isSelected}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-sans font-medium transition-colors whitespace-nowrap ${
                                    isSelected
                                      ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF7F2] cursor-pointer'
                                      : isDisabled
                                        ? 'bg-transparent border-[#A68256]/15 text-[#A8A29E] opacity-50 cursor-not-allowed'
                                        : 'bg-[#FDFBF7] border-[#A68256]/30 text-[#8C6D46] hover:border-[#A68256] hover:bg-[#EFE7DB] cursor-pointer'
                                  }`}
                                >
                                  {isSelected ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#E5C99B]" />
                                      <span>Đã chọn</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3 h-3" />
                                      <span>So sánh</span>
                                    </>
                                  )}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#A68256]/15">
              {desktopRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={visiblePackages.length + 1}
                    className="p-10 text-center text-xs text-[#78716C] italic font-serif"
                  >
                    Các gói đang hiển thị có chung danh mục quyền lợi này. Hãy tắt bộ lọc điểm khác biệt để xem toàn bộ danh sách.
                  </td>
                </tr>
              ) : (
                desktopRows.map((row) => (
                  <tr
                    key={row.normalizedKey}
                    className="hover:bg-[#FAF7F2]/80 transition-colors"
                  >
                    {/* Sticky First Column */}
                    <td className="sticky left-0 z-10 bg-[#FDFBF7] p-4 lg:px-5 text-[#1C1917] font-normal text-xs lg:text-[13px] leading-snug border-r border-[#A68256]/18">
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="text-[#A68256] text-[10px] font-semibold mt-1 shrink-0 select-none"
                        >
                          PM
                        </span>
                        <span>{row.title}</span>
                      </div>
                    </td>

                    {visiblePackages.map((entry, visibleColIdx) => {
                      const included = entry.normalizedKeySet.has(row.normalizedKey);
                      const isUpgradeHere =
                        included &&
                        visibleColIdx > 0 &&
                        row.firstIncludedVisibleIdx === visibleColIdx;
                      const { badge } = entry;

                      return (
                        <td
                          key={entry.pkg.id}
                          className={`p-3.5 text-center align-middle ${
                            badge.isLuxury
                              ? 'bg-[#F7F0E4]/70 border-x border-[#A68256]/30'
                              : badge.isPremium
                                ? 'bg-[#FAF5EB]/45'
                                : ''
                          }`}
                        >
                          {included ? (
                            isUpgradeHere ? (
                              <span
                                aria-label="Điểm nâng cấp mới so với gói thấp hơn đang đối chiếu"
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFE7DB] border border-[#A68256]/45 text-[#8C6D46] text-[10px] font-semibold whitespace-nowrap"
                              >
                                <span>Nâng cấp</span>
                              </span>
                            ) : (
                              <span
                                aria-label="Có bao gồm"
                                className={`inline-flex items-center justify-center gap-1 text-[#A68256] font-semibold leading-none ${
                                  isFocusMode ? 'text-xs' : 'text-base'
                                }`}
                              >
                                <span>✓</span>
                                {isFocusMode && (
                                  <span className="text-[11px] font-medium text-[#57534E]">
                                    Bao gồm
                                  </span>
                                )}
                              </span>
                            )
                          ) : (
                            <span
                              aria-label="Không bao gồm"
                              className="inline-block text-[#C8C0B6] font-light text-base leading-none"
                            >
                              —
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}

              {/* Bottom Action Row */}
              <tr className="bg-[#F3EDE4]/70 border-t border-[#A68256]/25">
                <td className="sticky left-0 z-10 bg-[#F3EDE4] p-5 border-r border-[#A68256]/20">
                  <div className="space-y-2">
                    <span className="block text-[11px] uppercase tracking-[0.18em] font-medium text-[#78716C]">
                      Nhận Báo Giá &amp; Lịch Trình
                    </span>
                    {isFocusMode && (
                      <button
                        type="button"
                        onClick={handleRestoreAll}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A68256] hover:text-[#1C1917] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Khôi phục toàn bộ {indexedPackages.length} gói</span>
                      </button>
                    )}
                  </div>
                </td>
                {visiblePackages.map((entry) => {
                  const { pkg, badge } = entry;
                  return (
                    <td
                      key={pkg.id}
                      className={`p-4 text-center ${
                        badge.isLuxury
                          ? 'bg-[#F7F0E4] border-x border-[#A68256]/40'
                          : badge.isPremium
                            ? 'bg-[#FAF5EB]/60'
                            : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onConsult(pkg)}
                        className={`w-full py-2.5 px-3 rounded-full text-[10px] uppercase tracking-[0.15em] font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
                          badge.isLuxury
                            ? 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2]'
                            : 'bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2]'
                        }`}
                      >
                        <span>
                          {isFocusMode ? `Tư Vấn ${pkg.name}` : 'Tư Vấn Gói'}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[#D4B996] shrink-0" />
                      </button>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>

        {/* Consistency Legend Bar */}
        <div className="px-5 py-3 bg-[#FAF7F2] border-t border-[#A68256]/18 flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#78716C]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-[#EFE7DB] border border-[#A68256]/45 text-[#8C6D46] text-[10px] font-semibold">
                Nâng cấp
              </span>
              <span>Bổ sung so với gói bậc thấp hơn đang đối chiếu</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[#A68256] font-semibold text-sm leading-none">✓</span>
              <span>Có bao gồm trong gói</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[#C8C0B6] font-light text-sm leading-none">—</span>
              <span>Chưa bao gồm trong gói</span>
            </span>
          </div>
          <span className="text-[11px] italic font-serif text-[#8C8275]">
            Quyền lợi đồng bộ trực tiếp từ hồ sơ gói thực tế
          </span>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MOBILE VIEW: HEAD-TO-HEAD 2-PACKAGE SELECTOR (NO HORIZONTAL SCROLL)*/}
      {/* ================================================================= */}
      <div className="md:hidden space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#FDFBF7] border border-[#A68256]/25 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C8275]">
                {mobileEntryA?.tierLabel || 'TIER 01'}
              </span>
              <span className="text-[10px] text-[#78716C]">
                {mobileEntryA?.featureCount ?? 0} quyền lợi
              </span>
            </div>
            <select
              aria-label="Chọn gói thứ nhất"
              value={mobileEntryA?.pkg.id || ''}
              onChange={(e) => setMobilePkgAId(e.target.value)}
              className="w-full bg-[#FAF7F2] border border-[#A68256]/30 rounded-lg px-2.5 py-2 text-xs font-serif text-[#1C1917] focus:outline-none"
            >
              {indexedPackages.map((entry) => (
                <option key={entry.pkg.id} value={entry.pkg.id}>
                  0{entry.originalIndex + 1}. {entry.pkg.name}
                </option>
              ))}
            </select>
            {mobileEntryA && previewMediaMap.get(mobileEntryA.pkg.id)?.hasMedia && (
              <button
                type="button"
                onClick={() => {
                  const m = previewMediaMap.get(mobileEntryA.pkg.id);
                  openQuickPreview(
                    mobileEntryA.pkg.id,
                    'mobile',
                    m && m.images.length === 0 && m.video ? 'video' : 'photos'
                  );
                }}
                aria-label={`Xem nhanh sản phẩm mẫu gói ${mobileEntryA.pkg.name}`}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-full bg-[#FAF7F2] hover:bg-[#EFE7DB] border border-[#A68256]/35 text-[10px] font-medium text-[#8C6D46] transition-colors cursor-pointer"
              >
                {previewMediaMap.get(mobileEntryA.pkg.id)?.video ? (
                  <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                ) : (
                  <Eye className="w-3 h-3 shrink-0" />
                )}
                <span>Xem mẫu</span>
              </button>
            )}
          </div>

          <div className="p-3 rounded-xl bg-[#F7F0E4] border border-[#A68256]/45 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D46]">
                {mobileEntryB?.tierLabel || 'TIER 02'}
              </span>
              <span className="text-[10px] text-[#8C6D46] font-medium">
                {mobileEntryB?.featureCount ?? 0} quyền lợi
              </span>
            </div>
            <select
              aria-label="Chọn gói thứ hai"
              value={mobileEntryB?.pkg.id || ''}
              onChange={(e) => setMobilePkgBId(e.target.value)}
              className="w-full bg-[#FDFBF7] border border-[#A68256]/45 rounded-lg px-2.5 py-2 text-xs font-serif text-[#1C1917] focus:outline-none"
            >
              {indexedPackages.map((entry) => (
                <option key={entry.pkg.id} value={entry.pkg.id}>
                  0{entry.originalIndex + 1}. {entry.pkg.name}
                </option>
              ))}
            </select>
            {mobileEntryB && previewMediaMap.get(mobileEntryB.pkg.id)?.hasMedia && (
              <button
                type="button"
                onClick={() => {
                  const m = previewMediaMap.get(mobileEntryB.pkg.id);
                  openQuickPreview(
                    mobileEntryB.pkg.id,
                    'mobile',
                    m && m.images.length === 0 && m.video ? 'video' : 'photos'
                  );
                }}
                aria-label={`Xem nhanh sản phẩm mẫu gói ${mobileEntryB.pkg.name}`}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-full bg-[#FDFBF7] hover:bg-[#A68256] border border-[#A68256]/45 text-[10px] font-medium text-[#8C6D46] hover:text-[#FAF7F2] transition-colors cursor-pointer"
              >
                {previewMediaMap.get(mobileEntryB.pkg.id)?.video ? (
                  <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                ) : (
                  <Eye className="w-3 h-3 shrink-0" />
                )}
                <span>Xem mẫu</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          {mobileRows.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#FDFBF7] border border-[#A68256]/20 text-center text-xs text-[#78716C] italic font-serif">
              Hai gói đang chọn không có điểm khác biệt ở danh sách này. Hãy chọn 2 gói khác nhau hoặc tắt bộ lọc.
            </div>
          ) : (
            mobileRows.map((row) => {
              const hasA = mobileEntryA
                ? mobileEntryA.normalizedKeySet.has(row.normalizedKey)
                : false;
              const hasB = mobileEntryB
                ? mobileEntryB.normalizedKeySet.has(row.normalizedKey)
                : false;
              const isUpgradeB =
                hasB &&
                !hasA &&
                mobileEntryA &&
                mobileEntryB &&
                mobileEntryB.originalIndex > mobileEntryA.originalIndex;

              return (
                <div
                  key={row.normalizedKey}
                  className="rounded-xl overflow-hidden border border-[#A68256]/22 bg-[#FDFBF7]"
                >
                  <div className="px-3.5 py-2.5 bg-[#F3EDE4]/75 text-xs text-[#1C1917] font-medium flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="text-[#A68256] text-[10px] font-semibold mt-0.5 shrink-0 select-none"
                    >
                      PM
                    </span>
                    <span>{row.title}</span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-[#A68256]/15 text-[11px]">
                    <div className="py-2.5 px-2 text-center">
                      {hasA ? (
                        <span className="text-[#A68256] font-semibold">✓ Bao gồm</span>
                      ) : (
                        <span className="text-[#A8A29E]">— Chưa gồm</span>
                      )}
                    </div>
                    <div className="py-2.5 px-2 text-center bg-[#F7F0E4]/55">
                      {hasB ? (
                        isUpgradeB ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EFE7DB] border border-[#A68256]/45 text-[#8C6D46] text-[10px] font-semibold">
                            Nâng cấp
                          </span>
                        ) : (
                          <span className="text-[#8C6D46] font-semibold">✓ Bao gồm</span>
                        )
                      ) : (
                        <span className="text-[#A8A29E]">— Chưa gồm</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {mobileEntryA && mobileEntryB && (
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onConsult(mobileEntryA.pkg)}
              className="py-2.5 px-3 rounded-full bg-[#1C1917] text-[#FAF7F2] text-[10px] uppercase tracking-[0.14em] font-medium cursor-pointer truncate"
            >
              Tư vấn {mobileEntryA.pkg.name}
            </button>
            <button
              type="button"
              onClick={() => onConsult(mobileEntryB.pkg)}
              className="py-2.5 px-3 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] uppercase tracking-[0.14em] font-medium cursor-pointer truncate"
            >
              Tư vấn {mobileEntryB.pkg.name}
            </button>
          </div>
        )}
      </div>

      {/* LAZY-LOADED QUICK PREVIEW MODAL (CHỈ MOUNT & TẢI MEDIA KHI KHÁCH BẤM XEM MẪU) */}
      {previewState && (
        <ComparisonQuickPreviewModal
          isOpen={Boolean(previewState)}
          onClose={() => setPreviewState(null)}
          activePackageId={previewState.pkgId}
          comparisonEntries={previewModalEntries}
          onSelectPackage={(pkgId) =>
            setPreviewState((prev) => (prev ? { ...prev, pkgId } : null))
          }
          onConsult={onConsult}
          initialTab={previewState.initialTab}
        />
      )}
    </div>
  );
}

export default FullComparisonMatrix;
