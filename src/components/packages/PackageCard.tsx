'use client';

import React, { useState, useMemo, useRef } from 'react';
import { Aperture, ArrowRight, Eye, Plus, Minus, Heart } from 'lucide-react';
import { useWishlist } from '@/context/WishlistContext';
import { AnimatePresence, motion } from 'framer-motion';
import {
  collectUniqueDeliverables,
  isBenefitUpgraded,
  normalizeBenefitText,
  selectTierCardHighlights,
} from '@/lib/package-features';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';

export interface PackageCardProps {
  pkg: PricingPackageData & { blurDataUrl?: string | null };
  priority?: boolean;
  isSummary?: boolean;
  tierIndex?: number;
  variant?: 'core' | 'haute';
  previousPkg?: PricingPackageData | null;
  /** All preceding packages (Tier 01 .. tierIndex-1) so cumulative diff never repeats earlier-tier perks */
  previousPackages?: PricingPackageData[];
  onSelect?: (pkg: PricingPackageData) => void;
  onConsult?: (pkg: PricingPackageData) => void;
}

/**
 * Resolves a concise editorial positioning descriptor beside TIER 01..05
 * so visitors instantly understand who each package is crafted for.
 */
function resolveTierDescriptor(
  pkg: PricingPackageData,
  tierIndex: number,
  variant: 'core' | 'haute'
): string {
  const upperName = (pkg.name || '').toUpperCase();
  if (upperName.includes('CLASSIC')) return 'TRUYỀN THỐNG';
  if (upperName.includes('BASIC')) return 'PHÓNG SỰ TIÊU CHUẨN';
  if (upperName.includes('DELUXE')) return 'ĐIỆN ẢNH TOÀN DIỆN';
  if (upperName.includes('LUXURY')) return 'SIGNATURE';
  if (upperName.includes('PREMIUM')) return 'HAUTE COUTURE';
  if (variant === 'haute') return 'HAUTE COUTURE';
  if (tierIndex === 0) return 'NỀN TẢNG';
  return (pkg.category || 'BESPOKE').toUpperCase();
}

/**
 * Resolves badge accurately per bespoke-service-tiers-ui standard:
 * - SIGNATURE belongs strictly to the flagship LUXURY tier (NEVER BASIC / Tier 02).
 * - HAUTE COUTURE belongs to PREMIUM (Tier 05).
 */
function resolveTierBadge(
  pkg: PricingPackageData,
  tierIndex: number,
  variant: 'core' | 'haute'
): { type: 'signature' | 'premium' | null; label: string } {
  const upperName = (pkg.name || '').toUpperCase();

  if (upperName.includes('LUXURY')) {
    return { type: 'signature', label: 'SIGNATURE' };
  }
  if (upperName.includes('PREMIUM')) {
    return { type: 'premium', label: 'HAUTE COUTURE' };
  }

  // Never misplace SIGNATURE onto Tier 01/02 (CLASSIC / BASIC)
  if (variant === 'haute' && tierIndex === 3) {
    return { type: 'signature', label: 'SIGNATURE' };
  }
  if (variant === 'haute' && tierIndex >= 4) {
    return { type: 'premium', label: 'HAUTE COUTURE' };
  }
  if (pkg.isFeatured && tierIndex >= 2) {
    return { type: 'signature', label: 'SIGNATURE' };
  }

  return { type: null, label: '' };
}

export function PackageCard({
  pkg,
  priority = false,
  tierIndex = 0,
  variant = 'core',
  previousPkg = null,
  previousPackages,
  onSelect,
  onConsult,
}: PackageCardProps) {
  const [hasError, setHasError] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const { toggleWishlist, isWishlisted } = useWishlist();
  const wishlisted = isWishlisted(pkg.id);

  const hasPromo = Boolean(pkg.originalPrice && pkg.price > 0 && pkg.originalPrice > pkg.price);
  const discountPct = hasPromo
    ? Math.round((((pkg.originalPrice as number) - pkg.price) / (pkg.originalPrice as number)) * 100)
    : 0;
  const formatVnd = (n: number) => `${new Intl.NumberFormat('vi-VN').format(Math.round(n))}đ`;

  const allDeliverables = useMemo(() => collectUniqueDeliverables(pkg), [pkg]);

  // Cumulative deliverables across ALL preceding tiers (fixes Deluxe repeating Classic perks)
  const cumulativePrevDeliverables = useMemo(() => {
    const sources =
      Array.isArray(previousPackages) && previousPackages.length > 0
        ? previousPackages
        : previousPkg
        ? [previousPkg]
        : [];
    if (sources.length === 0) return [];

    const merged: string[] = [];
    for (const prev of sources) {
      for (const item of collectUniqueDeliverables(prev)) {
        const lower = normalizeBenefitText(item);
        if (!merged.some((existing) => normalizeBenefitText(existing) === lower)) {
          merged.push(item);
        }
      }
    }
    return merged;
  }, [previousPackages, previousPkg]);

  const effectivePreviousPkg =
    previousPkg ||
    (Array.isArray(previousPackages) && previousPackages.length > 0
      ? previousPackages[previousPackages.length - 1]
      : null);

  // Progressive Value Inheritance:
  // For Tier 02+, isolate genuinely new/upgraded perks compared to all lower tiers
  const { highlightItems, hasMoreToExpand } = useMemo(() => {
    const maxCompactCount = variant === 'haute' ? 4 : 3;
    return selectTierCardHighlights(
      allDeliverables,
      cumulativePrevDeliverables,
      maxCompactCount
    );
  }, [allDeliverables, cumulativePrevDeliverables, variant]);

  const tierLabel = `TIER 0${tierIndex + 1}`;
  const tierDescriptor = resolveTierDescriptor(pkg, tierIndex, variant);
  const badge = resolveTierBadge(pkg, tierIndex, variant);
  const isSignature = badge.type === 'signature';
  const isCoreLead = variant === 'core' && !isSignature && tierIndex >= 2;

  const rawCover = pkg.coverImage && pkg.coverImage.trim() ? pkg.coverImage.trim() : '';
  const coverImg = hasError ? '/placeholder.jpg' : rawCover;

  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    pointerStartRef.current = null;
    if (dx < 8 && dy < 8) {
      onSelect?.(pkg);
    }
  };

  const displayedItems = isExpanded ? allDeliverables : highlightItems;

  const handleToggleWishlist = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleWishlist({
      id: pkg.id,
      type: 'PACKAGE',
      slug: pkg.slug,
      name: pkg.name,
      category: pkg.category,
      price: pkg.price,
      originalPrice: pkg.originalPrice,
      coverImage: pkg.coverImage,
      href: `/bang-gia/${pkg.slug}`,
    });
  };

  const renderWishlistButton = (positionClass: string) => (
    <button
      type="button"
      onClick={handleToggleWishlist}
      aria-label={wishlisted ? `Bỏ lưu gói ${pkg.name}` : `Lưu gói ${pkg.name} vào yêu thích`}
      className={`absolute ${positionClass} z-10 w-9 h-9 rounded-full backdrop-blur-md border flex items-center justify-center transition-all duration-300 cursor-pointer active:scale-95 ${
        wishlisted
          ? 'bg-rose-50/95 border-rose-200 text-rose-600 shadow-sm'
          : 'bg-[#1C1917]/40 hover:bg-[#1C1917]/75 border-white/25 text-[#FAF7F2]'
      }`}
    >
      <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-current' : ''}`} />
    </button>
  );

  const renderImageDetailHint = () => (
    <div className="pointer-events-none absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1C1917]/65 backdrop-blur-md border border-white/15 text-[#FAF7F2]/95 text-[10px] tracking-[0.14em] uppercase transition-all duration-300 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0">
      <Eye className="w-3 h-3 text-[#D4B996]" aria-hidden="true" />
      <span>Ảnh mẫu</span>
    </div>
  );

  const renderBenefitsBlock = () => (
    <div className="py-4 flex-1 flex flex-col">
      {/* Real Listed Price + Conditional Discount Badge */}
      {pkg.price > 0 && (
        <div className="mb-3 flex flex-wrap items-baseline gap-2 pb-2.5 border-b border-[#A68256]/15">
          <span className="font-serif text-lg sm:text-xl text-[#1C1917] font-medium">
            {formatVnd(pkg.price)}
          </span>
          {hasPromo && pkg.originalPrice && (
            <>
              <span className="text-xs text-[#78716C] line-through font-mono">
                {formatVnd(pkg.originalPrice)}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] font-mono font-semibold">
                -{discountPct}%
              </span>
            </>
          )}
        </div>
      )}

      {/* Progressive Value Inheritance Banner (Tier 02+) */}
      {effectivePreviousPkg && (
        <div className="mb-3.5 px-3 py-2 rounded-lg bg-[#F3EDE4]/85 border border-[#A68256]/25 text-[11px] leading-snug text-[#8C6D46] font-medium">
          Trọn vẹn quyền lợi gói{' '}
          <span className="font-semibold text-[#1C1917]">{effectivePreviousPkg.name}</span>, bổ sung đặc quyền:
        </div>
      )}

      {!effectivePreviousPkg && (
        <div className="mb-2.5 text-[10px] uppercase tracking-[0.2em] font-semibold text-[#A68256]">
          Quyền Lợi Cốt Lõi
        </div>
      )}

      {/* Deliverables List with Refined Champagne Editorial Markers */}
      <ul className="space-y-2.5 text-[13px] text-[#3F3A36]">
        {displayedItems.map((item, idx) => {
          const isUpgraded =
            Boolean(effectivePreviousPkg) &&
            isBenefitUpgraded(item, cumulativePrevDeliverables);
          return (
            <li key={`${item}-${idx}`} className="flex items-start gap-2.5 leading-relaxed">
              {isUpgraded ? (
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rotate-45 bg-[#A68256] shrink-0 mt-[8px] select-none"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="w-2.5 h-px bg-[#A68256]/80 shrink-0 mt-[11px] select-none"
                />
              )}
              <span
                className={
                  isUpgraded
                    ? 'text-[#1C1917] font-medium'
                    : 'text-[#57534E] font-light'
                }
              >
                {item}
              </span>
            </li>
          );
        })}
      </ul>

      {/* Inline Toggle for Full Benefits */}
      {hasMoreToExpand && (
        <div className="pt-3 mt-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#A68256] hover:text-[#1C1917] transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <>
                <Minus className="w-3 h-3" />
                <span>Thu gọn danh sách</span>
              </>
            ) : (
              <>
                <Plus className="w-3 h-3" />
                <span>Xem đầy đủ toàn bộ {allDeliverables.length} quyền lợi</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  const renderCtaFooter = () => {
    // Visual hierarchy:
    // - Signature (LUXURY): Solid Champagne Gold
    // - Core Lead (DELUXE) & Haute (PREMIUM): Solid Deep Charcoal
    // - Entry Core Tiers (CLASSIC, BASIC): Refined Editorial Outline that fills on hover
    const ctaClasses = isSignature
      ? 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] border border-[#A68256]'
      : variant === 'haute' || isCoreLead
      ? 'bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] border border-[#1C1917] hover:border-[#A68256]'
      : 'bg-transparent hover:bg-[#1C1917] text-[#1C1917] hover:text-[#FAF7F2] border border-[#1C1917]/75 hover:border-[#1C1917]';

    const arrowClasses =
      isSignature || variant === 'haute' || isCoreLead
        ? 'text-[#D4B996]'
        : 'text-[#A68256] group-hover/cta:text-[#D4B996]';

    return (
      <div className="mt-auto pt-4 border-t border-[#A68256]/20 space-y-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onConsult) {
              onConsult(pkg);
            } else {
              onSelect?.(pkg);
            }
          }}
          aria-label={`Tư vấn gói ${pkg.name}`}
          className={`group/cta luxury-cta-shimmer w-full min-h-[44px] py-3 px-4 rounded-full text-[11px] font-medium tracking-[0.16em] uppercase transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer select-none active:scale-[0.98] ${ctaClasses}`}
        >
          <span>Tư Vấn Gói {pkg.name}</span>
          <ArrowRight className={`w-3.5 h-3.5 shrink-0 transition-colors ${arrowClasses}`} />
        </button>

        {onSelect && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(pkg);
            }}
            className="w-full py-1 text-center text-[11px] text-[#8C8275] hover:text-[#1C1917] tracking-wide transition-colors cursor-pointer"
          >
            Xem chi tiết quyền lợi &amp; bộ ảnh mẫu
          </button>
        )}
      </div>
    );
  };

  /* =====================================================================
     VARIANT 2: HAUTE COUTURE HORIZONTAL EDITORIAL CARD (TIER 04 & TIER 05)
     Left 42% Portrait (aspect 4:5, object-[50%_18%]) | Right 58% Editorial
  ===================================================================== */
  if (variant === 'haute') {
    return (
      <article
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        className={`group relative rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 w-full h-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] border cursor-pointer select-none ${
          isSignature
            ? 'luxury-signature-border bg-[#F7F0E4] border-[#A68256] ring-1 ring-[#A68256]/35 shadow-[0_14px_38px_rgba(166,130,86,0.14)]'
            : 'bg-[#FDFBF7] border-[#A68256]/35 hover:border-[#A68256]/70 shadow-[0_10px_30px_rgba(28,25,23,0.04)]'
        }`}
      >
        {/* Left Portrait Column (~42% width -> 5 of 12 cols) */}
        <div className="sm:col-span-5 relative aspect-[4/5] sm:aspect-auto sm:h-full sm:min-h-[380px] overflow-hidden bg-[#1E1C1A]">
          {coverImg ? (
            <ProgressiveImage
              src={coverImg}
              alt={pkg.name}
              priority={priority}
              aspectRatio="4/5"
              objectPosition="object-[50%_18%]"
              sizes="(max-width: 640px) 95vw, (max-width: 1024px) 42vw, 340px"
              className="w-full h-full"
              imageClassName="w-full h-full object-cover object-[50%_18%] group-hover:scale-[1.03] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] select-none pointer-events-none"
              onError={() => setHasError(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[#1E1C1A] text-stone-400">
              <Aperture className="w-8 h-8 text-amber-500/40" />
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/55 via-transparent to-transparent"
          />

          {/* Flagship Badge */}
          {badge.type && (
            <div
              className={`absolute top-3.5 left-3.5 z-10 px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.2em] font-semibold flex items-center gap-1 backdrop-blur-md ${
                badge.type === 'signature'
                  ? 'bg-[#A68256] text-[#FAF7F2] border border-[#E5C99B]/60 shadow-md'
                  : 'bg-[#1C1917]/85 text-[#E5C99B] border border-[#A68256]/50'
              }`}
            >
              <span>{badge.label}</span>
            </div>
          )}

          {renderWishlistButton('top-3.5 right-3.5')}
          {renderImageDetailHint()}
        </div>

        {/* Right Editorial Content Column (~58% width -> 7 of 12 cols) */}
        <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col h-full">
          <div className="pb-4 border-b border-[#A68256]/22">
            <div className="flex items-center justify-between gap-2 flex-nowrap">
              <span className="text-[11px] tracking-[0.18em] uppercase font-medium text-[#A68256] whitespace-nowrap">
                {tierLabel} · {tierDescriptor}
              </span>
              {isSignature && (
                <span className="hidden xl:inline-flex items-center shrink-0 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-[#A68256]/15 border border-[#A68256]/35 text-[9px] uppercase tracking-[0.14em] font-semibold text-[#8C6D46]">
                  Được Chọn Nhiều Nhất
                </span>
              )}
            </div>
            <h3 className="font-serif text-2xl sm:text-3xl text-[#1C1917] font-normal mt-1.5 tracking-tight leading-[1.15]">
              {pkg.name}
            </h3>
            {pkg.subtitle && (
              <p className="text-xs text-[#57534E] font-light mt-1.5 leading-relaxed line-clamp-2">
                {pkg.subtitle}
              </p>
            )}
          </div>

          <AnimatePresence initial={false}>{renderBenefitsBlock()}</AnimatePresence>

          {renderCtaFooter()}
        </div>
      </article>
    );
  }

  /* =====================================================================
     VARIANT 1: CORE VERTICAL EDITORIAL CARD (TIER 01, TIER 02, TIER 03)
  ===================================================================== */
  return (
    <article
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`group relative rounded-2xl overflow-hidden flex flex-col w-full h-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] border cursor-pointer select-none ${
        isSignature
          ? 'luxury-signature-border bg-[#F7F0E4] border-[#A68256] ring-1 ring-[#A68256]/35'
          : isCoreLead
          ? 'bg-[#FDFBF7] border-[#A68256]/45 hover:border-[#A68256]/75 shadow-[0_12px_30px_rgba(166,130,86,0.08)] hover:shadow-[0_16px_38px_rgba(28,25,23,0.09)]'
          : 'bg-[#FDFBF7] border-[#A68256]/22 hover:border-[#A68256]/55 shadow-[0_8px_24px_rgba(28,25,23,0.03)] hover:shadow-[0_14px_34px_rgba(28,25,23,0.06)]'
      }`}
    >
      {/* 1. COVER IMAGE (ASPECT 4:3, PORTRAIT-SAFE object-[50%_18%]) */}
      <div className="relative w-full aspect-[4/3] shrink-0 overflow-hidden bg-[#1E1C1A]">
        {coverImg ? (
          <ProgressiveImage
            src={coverImg}
            alt={pkg.name}
            priority={priority}
            aspectRatio="4/3"
            objectPosition="object-[50%_18%]"
            sizes="(max-width: 768px) 86vw, (max-width: 1200px) 33vw, 400px"
            className="w-full h-full"
            imageClassName="w-full h-full object-cover object-[50%_18%] group-hover:scale-[1.03] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] select-none pointer-events-none"
            onError={() => setHasError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#1E1C1A] text-stone-400">
            <Aperture className="w-8 h-8 text-amber-500/40" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/55 via-transparent to-transparent"
        />

        {renderWishlistButton('top-3 left-3')}

        {badge.type ? (
          <div className="absolute top-3 right-3 z-10 px-3 py-1 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] uppercase tracking-[0.18em] font-semibold border border-[#E5C99B]/60 shadow-md">
            {badge.label}
          </div>
        ) : isCoreLead ? (
          <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-[#1C1917]/80 backdrop-blur-md text-[#E5C99B] text-[9px] uppercase tracking-[0.18em] font-semibold border border-[#A68256]/45">
            Đề Xuất Tầng 01
          </div>
        ) : null}

        {renderImageDetailHint()}
      </div>

      {/* 2. EDITORIAL BODY (EQUAL HEIGHT flex-1 flex-col) */}
      <div className="p-6 md:p-7 flex-1 flex flex-col">
        <div className="pb-4 border-b border-[#A68256]/20">
          <span className="text-[10px] tracking-[0.22em] uppercase font-medium text-[#A68256] block">
            {tierLabel} · {tierDescriptor}
          </span>
          <h3 className="font-serif text-2xl text-[#1C1917] font-normal mt-1 tracking-tight leading-[1.15]">
            {pkg.name}
          </h3>
          {pkg.subtitle && (
            <p className="text-xs text-[#57534E] font-light mt-1.5 line-clamp-2 leading-relaxed">
              {pkg.subtitle}
            </p>
          )}
        </div>

        {renderBenefitsBlock()}

        {renderCtaFooter()}
      </div>
    </article>
  );
}

export default PackageCard;
