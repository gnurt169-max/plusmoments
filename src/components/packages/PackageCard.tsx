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
    return `TIER 0${tierIndex + 1}`;
  }, [tierIndex]);

  const isSignature = pkg.isFeatured || pkg.isPopular || tierIndex === 1;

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
      className={`group relative rounded-2xl xl:rounded-3xl overflow-hidden flex flex-col w-full h-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] border cursor-pointer select-none ${
        isSignature
          ? 'luxury-signature-border bg-gradient-to-b from-[#FDFBF7] to-[#FAF7F2] border-[#C5A070] ring-2 ring-[#C5A070]/45 md:-translate-y-1.5 md:hover:-translate-y-2.5'
          : 'bg-[#FAF8F5] border-[#E8E2D9] md:hover:border-[#C5A070]/65 shadow-sm md:hover:shadow-xl md:hover:-translate-y-1'
      }`}
    >
      {/* 1. COVER IMAGE (ASPECT 4:3 COMPACT, PHONG CÁCH TẠP CHÍ CAO CẤP) */}
      <div className="relative w-full aspect-[4/3] shrink-0 overflow-hidden bg-[#1E1C1A]">
        {coverImg ? (
          <ProgressiveImage
            src={coverImg}
            alt={pkg.name}
            priority={priority}
            aspectRatio="4/3"
            objectPosition="object-[50%_20%]"
            sizes="(max-width: 640px) 96vw, (max-width: 1024px) 33vw, 320px"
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
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />

        {/* Signature Badge */}
        {isSignature ? (
          <div className="absolute top-2.5 right-2.5 z-10 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#B38A4E] to-[#8C6430] text-white text-[9px] uppercase tracking-widest font-bold shadow-md flex items-center gap-1 border border-[#E5C99B]/60">
            <Sparkles className="w-2.5 h-2.5 text-amber-200" />
            <span>SIGNATURE</span>
          </div>
        ) : (
          pkg.isPopular && (
            <div className="absolute top-2.5 right-2.5 z-10 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-[9px] uppercase tracking-widest font-semibold shadow-md flex items-center gap-1 border border-stone-600">
              <span>PHỔ BIẾN</span>
            </div>
          )
        )}
      </div>

      {/* 2. BODY CONTENT (COMPACT EDITORIAL — TẬP TRUNG QUYỀN LỢI & TIẾT KIỆM KHÔNG GIAN) */}
      <div className="p-4 xl:p-5 flex-1 flex flex-col justify-between">
        {/* Header: Nhãn phân cấp & Tên gói lớn (Không có Subtitle thừa) */}
        <div className="pb-3 border-b border-[#EFEAE2]">
          <span className="text-[10px] tracking-[0.16em] uppercase font-bold text-[#8C6D46] block">
            {tierLabel}
          </span>
          <h3 className="font-serif text-xl xl:text-2xl text-[#1C1917] font-semibold mt-0.5 tracking-tight leading-tight">
            {pkg.name}
          </h3>
        </div>

        {/* Danh sách quyền lợi & Hạng mục bàn giao (có Smart Tier Diff) */}
        {allDeliverables.length > 0 && (
          <div className="py-3 flex-1">
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[10px] font-semibold tracking-wider uppercase text-[#8C6D46] flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5 text-[#A68256] shrink-0" />
                <span>QUYỀN LỢI NỔI BẬT:</span>
              </span>
              <span className="text-[9px] font-mono text-stone-600 bg-stone-200/80 px-1.5 py-0.2 rounded-full">
                {allDeliverables.length} mục
              </span>
            </div>

            <ul className="space-y-1.5 text-xs text-[#3F3A36]">
              {allDeliverables.map((item, idx) => {
                const isUpgraded = checkIsUpgraded(item);
                return (
                  <li
                    key={idx}
                    className="flex items-start gap-1.5 leading-snug"
                  >
                    <span
                      aria-hidden="true"
                      className="text-[#A68256] font-bold shrink-0 mt-0.5 text-[10px] select-none"
                    >
                      ✦
                    </span>
                    <div className="flex-1 flex flex-wrap items-center gap-1">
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
                        <span className="inline-flex items-center px-1 py-0.2 rounded text-[8px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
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

        {/* 3. COMPACT CTA NÚT DUY NHẤT (BỎ LINK DEMO GALLERY RỦI RO) */}
        <div className="mt-auto pt-3 border-t border-[#EFEAE2]">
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
            className={`w-full py-2.5 px-3 rounded-lg text-[11px] font-medium tracking-wider uppercase transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer select-none active:scale-[0.98] ${
              isSignature
                ? 'bg-[#B38A4E] hover:bg-[#8C6430] text-white shadow-sm'
                : 'bg-[#231F1D] hover:bg-[#8C6D46] text-white'
            }`}
          >
            <span>TƯ VẤN GÓI {pkg.name.toUpperCase()}</span>
            <ArrowRight className="w-3 h-3 text-amber-300 group-hover:translate-x-0.5 transition-transform" />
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
