'use client';

import React, { useState, useMemo, useRef } from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';
import { extractPackageHighlights, extractPackageInclusions } from '@/lib/package-features';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';

export interface PackageCardProps {
  pkg: PricingPackageData & { blurDataUrl?: string | null };
  priority?: boolean;
  isSummary?: boolean;
  tierIndex?: number;
  previousPkg?: PricingPackageData | null;
  onSelect?: (pkg: PricingPackageData) => void;
  onConsult?: (pkg: PricingPackageData) => void;
}

// Hàm kiểm tra hạng mục có phải là nâng cấp vượt trội so với gói trước
function isItemUpgraded(item: string, prevItems: string[]): boolean {
  if (!prevItems || prevItems.length === 0) return false;

  const norm = item.toLowerCase().trim();

  // Nếu gói trước đã có đúng chính xác hạng mục này thì không phải nâng cấp
  const exactMatch = prevItems.some((p) => p.toLowerCase().trim() === norm);
  if (exactMatch) return false;

  // Từ khóa nhận diện nâng cấp đắt giá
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
  ];
  const hasUpgradeKeyword = upgradeKeywords.some((kw) => norm.includes(kw));

  // Kiểm tra nếu gói trước đã có hạng mục nền tảng (ví dụ: cùng là máy chụp, album, trang phục)
  const baseMatch = prevItems.find((p) => {
    const pNorm = p.toLowerCase();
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
    return hasUpgradeKeyword || norm.length > baseMatch.length + 4;
  }

  // Nếu gói trước hoàn toàn chưa có hạng mục này -> Hạng mục mới xuất hiện trong gói này
  return true;
}

export function PackageCard({
  pkg,
  priority = false,
  isSummary = false,
  tierIndex = 0,
  previousPkg = null,
  onSelect,
  onConsult,
}: PackageCardProps) {
  const [hasError, setHasError] = useState(false);

  // Gộp thông minh toàn bộ quyền lợi và điểm nhấn của gói
  const allDeliverables = useMemo(() => {
    const h = extractPackageHighlights(pkg);
    const inc = extractPackageInclusions(pkg);
    const list: string[] = [];

    const addUnique = (str: string) => {
      if (!str || typeof str !== 'string') return;
      const clean = str.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      const exists = list.some((item) => {
        const itemLower = item.toLowerCase();
        return (
          itemLower === lower ||
          (itemLower.length > 20 &&
            lower.length > 20 &&
            (itemLower.includes(lower) || lower.includes(itemLower)))
        );
      });
      if (!exists) {
        list.push(clean);
      }
    };

    h.forEach(addUnique);
    inc.forEach(addUnique);

    return list;
  }, [pkg]);

  // Toàn bộ quyền lợi của gói liền trước để so sánh Diff
  const prevDeliverables = useMemo(() => {
    if (!previousPkg) return [];
    const h = extractPackageHighlights(previousPkg);
    const inc = extractPackageInclusions(previousPkg);
    const list: string[] = [];

    const addUnique = (str: string) => {
      if (!str || typeof str !== 'string') return;
      const clean = str.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      const exists = list.some((item) => {
        const itemLower = item.toLowerCase();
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
  }, [previousPkg]);

  // Nhãn phân cấp gói (Tier)
  const tierLabel = useMemo(() => {
    if (tierIndex === 0) return 'TIER 01 • TIÊU CHUẨN';
    if (tierIndex === 1) return 'TIER 02 • ĐƯỢC YÊU THÍCH NHẤT';
    if (tierIndex === 2) return 'TIER 03 • CAO CẤP TRỌN VẸN';
    return `TIER 0${tierIndex + 1} • ĐẶC QUYỀN`;
  }, [tierIndex]);

  const isSignature = pkg.isFeatured || pkg.isPopular || tierIndex === 1;

  // Số lượng ảnh demo thực tế
  const demoImagesCount = useMemo(() => {
    if (!pkg.demoImages) return 8;
    try {
      if (typeof pkg.demoImages === 'string') {
        if (pkg.demoImages.startsWith('[')) {
          const parsed = JSON.parse(pkg.demoImages);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed.length;
        }
        const lines = pkg.demoImages.split('\n').filter((l) => l.trim().length > 0);
        if (lines.length > 0) return lines.length;
      } else if (Array.isArray(pkg.demoImages)) {
        return (pkg.demoImages as any[]).length;
      }
    } catch {}
    return 8;
  }, [pkg.demoImages]);

  // Phân loại danh mục hiển thị
  const categoryLabel = useMemo(() => {
    const cat = (pkg.category || '').trim().toUpperCase();
    if (cat.includes('PRE_WEDDING') || cat.includes('PRE-WEDDING')) return 'PRE-WEDDING';
    if (
      cat.includes('WEDDING_DAY') ||
      cat.includes('WEDDING-DAY') ||
      cat.includes('NGAY_CUOI') ||
      cat.includes('NGÀY CƯỚI')
    ) {
      return 'NGÀY CƯỚI';
    }
    if (cat.includes('STUDIO')) return 'STUDIO CONCEPT';
    return cat || 'DỊCH VỤ CƯỚI';
  }, [pkg.category]);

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

  return (
    <article
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`group relative rounded-3xl overflow-hidden flex flex-col w-full h-full transition-all duration-300 border cursor-pointer select-none ${
        isSignature
          ? 'bg-gradient-to-b from-[#FDFBF7] to-[#FAF7F2] border-[#C5A059] ring-2 ring-[#C5A059]/40 shadow-[0_20px_50px_rgba(197,160,89,0.15)] md:-translate-y-2 md:hover:-translate-y-3'
          : 'bg-[#FAF8F5] border-[#E8E2D9] md:hover:border-[#C5A059]/60 shadow-sm md:hover:shadow-2xl md:hover:-translate-y-1.5'
      }`}
    >
      {/* 1. COVER IMAGE (ASPECT 4:5 SÁNG RÕ, PHONG CÁCH TẠP CHÍ CAO CẤP) */}
      <div className="relative w-full aspect-[4/5] shrink-0 overflow-hidden bg-[#1E1C1A]">
        {coverImg ? (
          <ProgressiveImage
            src={coverImg}
            alt={pkg.name}
            priority={priority}
            aspectRatio="4/5"
            objectPosition="object-[50%_20%]"
            sizes="(max-width: 640px) 96vw, (max-width: 1024px) 50vw, 420px"
            className="w-full h-full"
            imageClassName="object-cover group-hover:scale-105 transition-all duration-700 ease-out select-none pointer-events-none"
            onError={() => setHasError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#1E1C1A] text-stone-400">
            <Sparkles className="w-8 h-8 text-amber-500/40" />
          </div>
        )}

        {/* Gradient Overlay mỏng nhẹ */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

        {/* Signature Badge */}
        {isSignature ? (
          <div className="absolute top-3.5 right-3.5 z-10 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#B38A4E] to-[#8C6430] text-white text-[10px] uppercase tracking-widest font-bold shadow-md flex items-center gap-1.5 border border-[#E5C99B]/60">
            <Sparkles className="w-3 h-3 text-amber-200" />
            <span>✦ SIGNATURE CHOICE</span>
          </div>
        ) : (
          pkg.isPopular && (
            <div className="absolute top-3.5 right-3.5 z-10 px-3 py-1 rounded-full bg-black/60 text-white text-[10px] uppercase tracking-widest font-semibold shadow-md flex items-center gap-1 border border-stone-600">
              <span>ĐƯỢC CHỌN NHIỀU</span>
            </div>
          )
        )}

        {/* Nhãn danh mục ở góc dưới ảnh */}
        <div className="absolute bottom-4 left-4 right-4 z-10 text-white">
          <span className="inline-block text-[10px] tracking-[0.2em] uppercase font-semibold text-amber-300 bg-black/40 backdrop-blur-xs px-2.5 py-0.5 rounded-full border border-amber-400/30">
            {categoryLabel}
          </span>
        </div>
      </div>

      {/* 2. BODY CONTENT (TIERED LUXURY EDITORIAL — HIỂN THỊ ĐỦ QUYỀN LỢI) */}
      <div className="p-5 sm:p-6 lg:p-7 flex-1 flex flex-col justify-between space-y-5">
        {/* Header: Nhãn phân cấp & Tên gói lớn (loại bỏ dòng "Liên hệ tư vấn chi tiết" thừa thãi) */}
        <div className="space-y-1.5 pb-4 border-b border-[#EFEAE2]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase font-bold text-[#8C6D46]">
              {tierLabel}
            </span>
          </div>
          <h3 className="font-serif text-3xl sm:text-[34px] text-[#1C1917] tracking-wide font-light leading-tight">
            {pkg.name}
          </h3>
          {pkg.subtitle && (
            <p className="text-xs sm:text-sm text-[#575049] italic leading-relaxed pt-1 font-light">
              &ldquo;{pkg.subtitle}&rdquo;
            </p>
          )}
        </div>

        {/* Danh sách 100% quyền lợi & Hạng mục bàn giao (có Smart Tier Diff) */}
        {allDeliverables.length > 0 && (
          <div className="space-y-2 pt-1 flex-1">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8C6D46] flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-[#A68256] shrink-0" />
                <span>QUYỀN LỢI & BÀN GIAO:</span>
              </span>
              <span className="text-[10px] font-mono text-stone-600 bg-stone-200/80 px-2 py-0.5 rounded-full">
                {allDeliverables.length} hạng mục
              </span>
            </div>

            <ul className="space-y-0 text-xs sm:text-sm text-[#2E2824]">
              {allDeliverables.map((item, idx) => {
                const isUpgraded = checkIsUpgraded(item);
                return (
                  <li
                    key={idx}
                    className="py-2.5 flex items-start gap-2.5 border-b border-[#EFEAE2] last:border-b-0"
                  >
                    <span
                      aria-hidden="true"
                      className="text-[#A68256] font-bold shrink-0 mt-0.5 text-xs select-none"
                    >
                      ✦
                    </span>
                    <div className="flex-1 flex flex-wrap items-center gap-1.5 leading-relaxed">
                      <span
                        className={
                          isUpgraded
                            ? 'text-[#1C1917] font-semibold'
                            : 'text-[#4A4036] font-normal'
                        }
                      >
                        {item}
                      </span>
                      {isUpgraded && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                          NÂNG CẤP
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* 3. DUAL CTA CUỐI THẺ */}
        <div className="mt-auto pt-5 border-t border-[#EFEAE2] space-y-2.5">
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
            aria-label={`Tư vấn báo giá gói ${pkg.name}`}
            className={`w-full py-3.5 px-4 rounded-xl text-xs uppercase tracking-wider font-semibold transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer select-none active:scale-[0.98] ${
              isSignature
                ? 'bg-[#B38A4E] hover:bg-[#8C6430] text-white shadow-md hover:shadow-lg'
                : 'bg-[#231F1D] hover:bg-[#8C6D46] text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>TƯ VẤN BÁO GIÁ GÓI {pkg.name.toUpperCase()}</span>
            <ArrowRight className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-1 transition-transform" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(pkg);
            }}
            className="w-full text-center text-xs text-[#78716C] hover:text-[#1C1917] font-medium py-1.5 flex items-center justify-center gap-1 transition-colors cursor-pointer group/demo"
          >
            <span>Xem bộ ảnh demo thực tế ({demoImagesCount} ảnh)</span>
            <span className="text-sm group-hover/demo:translate-x-0.5 group-hover/demo:-translate-y-0.5 transition-transform">
              ↗
            </span>
          </button>
        </div>
      </div>
    </article>
  );

  function checkIsUpgraded(item: string): boolean {
    if (!previousPkg || prevDeliverables.length === 0) return false;
    return isItemUpgraded(item, prevDeliverables);
  }
}

export default PackageCard;
