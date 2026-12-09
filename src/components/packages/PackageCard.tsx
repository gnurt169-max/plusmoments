'use client';

import React, { useState, useMemo, useRef } from 'react';
import { Sparkles, ArrowRight, Plus, Minus, Heart } from 'lucide-react';
import { useWishlist } from '@/context/WishlistContext';
import { AnimatePresence, motion } from 'framer-motion';
import { extractPackageHighlights, extractPackageInclusions } from '@/lib/package-features';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';

export interface PackageCardProps {
  pkg: PricingPackageData & { blurDataUrl?: string | null };
  priority?: boolean;
  isSummary?: boolean;
  tierIndex?: number;
  variant?: 'core' | 'haute';
  previousPkg?: PricingPackageData | null;
  onSelect?: (pkg: PricingPackageData) => void;
  onConsult?: (pkg: PricingPackageData) => void;
}

function normalizeBenefit(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/^[-•*✦✓✔▪▸►]+\s*/, '')
    .replace(/[.,;:\s]+$/g, '')
    .replace(/\s+/g, ' ');
}

function isItemUpgraded(item: string, prevItems: string[]): boolean {
  if (!prevItems || prevItems.length === 0) return false;
  const norm = normalizeBenefit(item);

  // Exact or near-exact match in previous package => inherited, not an upgrade
  const exactMatch = prevItems.some((p) => {
    const pNorm = normalizeBenefit(p);
    return (
      pNorm === norm ||
      (pNorm.length > 18 && norm.length > 18 && pNorm.includes(norm))
    );
  });
  if (exactMatch) return false;

  const upgradeKeywords = [
    'nâng cấp',
    'cao cấp',
    'độc bản',
    'thiết kế riêng',
    'phóng sự',
    '2 máy',
    '3 máy',
    'hai máy',
    'ba máy',
    'flycam',
    '4k',
    'cinema',
    'toàn bộ',
    'photobook',
    'pha lê',
    'khung gỗ',
    'váy luxury',
    'váy thiết kế',
    'trọn ngày',
    'không giới hạn',
    'highlight',
    'video',
    'thiệp cưới',
    'quay phim',
  ];
  const hasUpgradeKeyword = upgradeKeywords.some((kw) => norm.includes(kw));

  const baseMatch = prevItems.find((p) => {
    const pNorm = normalizeBenefit(p);
    const subjects = [
      'máy chụp',
      'chụp ảnh',
      'quay phim',
      'máy quay',
      'album',
      'photobook',
      'váy cưới',
      'trang phục',
      'makeup',
      'ảnh cổng',
      'file gốc',
      'flycam',
    ];
    return subjects.some((sub) => norm.includes(sub) && pNorm.includes(sub));
  });

  if (baseMatch) {
    return hasUpgradeKeyword || norm.length > normalizeBenefit(baseMatch).length + 3;
  }

  return true;
}

/**
 * Resolves badge accurately per bespoke-service-tiers-ui standard:
 * - SIGNATURE belongs strictly to the flagship LUXURY tier (NEVER BASIC / Tier 02).
 * - HAUTE COUTURE / CAO CẤP belongs to PREMIUM (Tier 05).
 */
function resolveTierBadge(
  pkg: PricingPackageData,
  tierIndex: number,
  variant: 'core' | 'haute'
): { type: 'signature' | 'premium' | null; label: string } {
  const upperName = (pkg.name || '').toUpperCase();

  if (upperName.includes('LUXURY')) {
    return { type: 'signature', label: '✦ SIGNATURE' };
  }
  if (upperName.includes('PREMIUM')) {
    return { type: 'premium', label: '★ HAUTE COUTURE' };
  }

  // Never misplace SIGNATURE onto Tier 01/02 (CLASSIC / BASIC)
  if (variant === 'haute' && tierIndex === 3) {
    return { type: 'signature', label: '✦ SIGNATURE' };
  }
  if (variant === 'haute' && tierIndex >= 4) {
    return { type: 'premium', label: '★ HAUTE COUTURE' };
  }
  if (pkg.isFeatured && tierIndex >= 2) {
    return { type: 'signature', label: '✦ SIGNATURE' };
  }

  return { type: null, label: '' };
}

export function PackageCard({
  pkg,
  priority = false,
  tierIndex = 0,
  variant = 'core',
  previousPkg = null,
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

  const allDeliverables = useMemo(() => {
    const h = extractPackageHighlights(pkg);
    const inc = extractPackageInclusions(pkg);
    const list: string[] = [];

    const addUnique = (str: string) => {
      if (!str || typeof str !== 'string') return;
      const clean = str.trim();
      if (!clean) return;
      const lower = normalizeBenefit(clean);
      const exists = list.some((item) => {
        const itemLower = normalizeBenefit(item);
        return (
          itemLower === lower ||
          (itemLower.length > 20 &&
            lower.length > 20 &&
            (itemLower.includes(lower) || lower.includes(itemLower)))
        );
      });
      if (!exists) list.push(clean);
    };

    h.forEach(addUnique);
    inc.forEach(addUnique);
    return list;
  }, [pkg]);

  const prevDeliverables = useMemo(() => {
    if (!previousPkg) return [];
    const h = extractPackageHighlights(previousPkg);
    const inc = extractPackageInclusions(previousPkg);
    const list: string[] = [];
    const addUnique = (str: string) => {
      if (!str || typeof str !== 'string') return;
      const clean = str.trim();
      if (!clean) return;
      const lower = normalizeBenefit(clean);
      if (!list.some((item) => normalizeBenefit(item) === lower)) {
        list.push(clean);
      }
    };
    h.forEach(addUnique);
    inc.forEach(addUnique);
    return list;
  }, [previousPkg]);

  // Progressive Value Inheritance:
  // For Tier 02+, isolate newly added / upgraded perks so cards stay scannable & equal-height
  const { highlightItems, hasMoreToExpand } = useMemo(() => {
    const maxCompactCount = variant === 'haute' ? 4 : 3;

    if (!previousPkg || prevDeliverables.length === 0) {
      return {
        highlightItems: allDeliverables.slice(0, 4),
        hasMoreToExpand: allDeliverables.length > 4,
      };
    }

    const upgraded = allDeliverables.filter((item) =>
      isItemUpgraded(item, prevDeliverables)
    );
    const primaryList =
      upgraded.length > 0
        ? upgraded.slice(0, maxCompactCount)
        : allDeliverables.slice(0, maxCompactCount);

    return {
      highlightItems: primaryList,
      hasMoreToExpand: allDeliverables.length > primaryList.length,
    };
  }, [allDeliverables, prevDeliverables, previousPkg, variant]);

  const tierLabel = `TIER 0${tierIndex + 1}`;
  const badge = resolveTierBadge(pkg, tierIndex, variant);
  const isSignature = badge.type === 'signature';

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

  const renderBenefitsBlock = () => (
    <div className="py-4 flex-1 flex flex-col">
      {/* Real Listed Price + Conditional Discount Badge */}
      {pkg.price > 0 && (
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#A68256]/15">
          <div className="flex flex-wrap items-baseline gap-2">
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
          <button
            type="button"
            onClick={(e) => {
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
            }}
            aria-label={wishlisted ? `Bỏ lưu gói ${pkg.name}` : `Lưu gói ${pkg.name} vào yêu thích`}
            className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
              wishlisted
                ? 'bg-rose-50 border-rose-200 text-rose-600'
                : 'bg-[#FAF7F2] border-[#A68256]/25 text-[#8C8275] hover:text-rose-600'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-current' : ''}`} />
          </button>
        </div>
      )}

      {/* Progressive Value Inheritance Banner (Tier 02+) */}
      {previousPkg && (
        <div className="mb-3.5 px-3 py-2 rounded-lg bg-[#F3EDE4]/85 border border-[#A68256]/25 text-[11px] leading-snug text-[#8C6D46] font-medium">
          ✦ Trọn vẹn quyền lợi gói{' '}
          <span className="font-semibold text-[#1C1917]">{previousPkg.name}</span>, bổ sung đặc quyền:
        </div>
      )}

      {!previousPkg && (
        <div className="mb-2.5 text-[10px] uppercase tracking-[0.2em] font-semibold text-[#A68256]">
          ✦ Quyền Lợi Cốt Lõi
        </div>
      )}

      {/* Deliverables List */}
      <ul className="space-y-2 text-[13px] text-[#3F3A36]">
        {displayedItems.map((item, idx) => {
          const isUpgraded =
            Boolean(previousPkg) && isItemUpgraded(item, prevDeliverables);
          return (
            <li key={`${item}-${idx}`} className="flex items-start gap-2 leading-relaxed">
              <span
                aria-hidden="true"
                className="text-[#A68256] shrink-0 mt-1 text-[10px] select-none"
              >
                ✦
              </span>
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

  const renderCtaFooter = () => (
    <div className="mt-auto pt-4 border-t border-[#A68256]/20 flex items-center gap-2">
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
        className={`luxury-cta-shimmer flex-1 py-3 px-4 rounded-full text-[11px] font-medium tracking-[0.16em] uppercase transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer select-none active:scale-[0.98] ${
          isSignature
            ? 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2]'
            : 'bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2]'
        }`}
      >
        <span>Tư Vấn Gói {pkg.name} ✦</span>
        <ArrowRight className="w-3.5 h-3.5 text-[#D4B996] shrink-0" />
      </button>
    </div>
  );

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
              <Sparkles className="w-8 h-8 text-amber-500/40" />
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/45 via-transparent to-transparent"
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
        </div>

        {/* Right Editorial Content Column (~58% width -> 7 of 12 cols) */}
        <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col h-full">
          <div className="pb-4 border-b border-[#A68256]/22">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] tracking-[0.24em] uppercase font-medium text-[#A68256]">
                ✦ {tierLabel} • HAUTE COUTURE
              </span>
              {isSignature && (
                <span className="hidden xl:inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#A68256]/15 border border-[#A68256]/35 text-[9px] uppercase tracking-[0.18em] font-semibold text-[#8C6D46]">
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
            sizes="(max-width: 768px) 95vw, (max-width: 1200px) 33vw, 400px"
            className="w-full h-full"
            imageClassName="w-full h-full object-cover object-[50%_18%] group-hover:scale-[1.03] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] select-none pointer-events-none"
            onError={() => setHasError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#1E1C1A] text-stone-400">
            <Sparkles className="w-8 h-8 text-amber-500/40" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/45 via-transparent to-transparent"
        />

        {badge.type && (
          <div className="absolute top-3 right-3 z-10 px-3 py-1 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] uppercase tracking-[0.18em] font-semibold border border-[#E5C99B]/60 shadow-md">
            {badge.label}
          </div>
        )}
      </div>

      {/* 2. EDITORIAL BODY (EQUAL HEIGHT flex-1 flex-col) */}
      <div className="p-6 md:p-7 flex-1 flex flex-col">
        <div className="pb-4 border-b border-[#A68256]/20">
          <span className="text-[10px] tracking-[0.24em] uppercase font-medium text-[#A68256] block">
            ✦ {tierLabel}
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
