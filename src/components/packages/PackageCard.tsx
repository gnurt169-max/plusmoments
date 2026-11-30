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
  onSelect?: (pkg: PricingPackageData) => void;
  onConsult?: (pkg: PricingPackageData) => void;
}

export function PackageCard({
  pkg,
  priority = false,
  isSummary = false,
  onSelect,
  onConsult,
}: PackageCardProps) {
  const [hasError, setHasError] = useState(false);

  // 3 Điểm nhấn trải nghiệm cốt lõi từ DB (highlightPoints) hoặc fallback inclusions
  const highlights = useMemo(() => {
    return extractPackageHighlights(pkg);
  }, [pkg]);

  // Toàn bộ quyền lợi chi tiết để tính tổng hạng mục
  const allInclusions = useMemo(() => {
    return extractPackageInclusions(pkg);
  }, [pkg]);

  const totalItemsCount = useMemo(() => {
    return allInclusions.length > 0 ? allInclusions.length : Math.max(highlights.length, 5);
  }, [allInclusions.length, highlights.length]);

  // Phân loại danh mục hiển thị trên ảnh bìa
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
    // Nếu tương tác trực tiếp lên nút con bên trong thì để nút con xử lý
    if ((e.target as HTMLElement).closest('button')) return;
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    pointerStartRef.current = null;
    // Chỉ kích hoạt mở Modal khi độ dịch chuyển ngón tay < 8px (tap chuẩn, không phải vuốt)
    if (dx < 8 && dy < 8) {
      onSelect?.(pkg);
    }
  };

  return (
    <article
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`group relative rounded-3xl overflow-hidden flex flex-col w-full h-full transition-all duration-300 border cursor-pointer select-none bg-[#FAF8F5] shadow-sm md:hover:shadow-2xl md:hover:-translate-y-1.5 ${
        pkg.isPopular || pkg.isFeatured
          ? 'ring-2 ring-[#C5A059] border-[#C5A059] shadow-md'
          : 'border-[#E8E2D9] md:hover:border-[#C5A059]/60'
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

        {/* Gradient Overlay mỏng nhẹ: giữ ảnh sáng rõ ở trên, tạo độ tương phản chữ ở chân ảnh */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

        {/* Popular / Featured Badge */}
        {(pkg.isPopular || pkg.isFeatured) && (
          <div className="absolute top-3.5 right-3.5 z-10 px-3 py-1 rounded-full bg-gradient-to-r from-amber-600 to-amber-800 text-white text-[10px] uppercase tracking-widest font-semibold shadow-md flex items-center gap-1.5 border border-amber-300/40">
            <Sparkles className="w-3 h-3 text-amber-200" />
            <span>{pkg.isPopular ? 'Được Chọn Nhiều Nhất' : 'Gói Tiêu Biểu'}</span>
          </div>
        )}

        {/* Tên gói & Nhãn phân loại đặt tinh tế ở góc dưới ảnh bìa */}
        <div className="absolute bottom-4 left-4 right-4 z-10 text-white space-y-1">
          <span className="inline-block text-[10px] tracking-[0.2em] uppercase font-semibold text-amber-300 bg-black/40 backdrop-blur-xs px-2.5 py-0.5 rounded-full border border-amber-400/30">
            {categoryLabel}
          </span>
          <h3 className="font-serif text-2xl sm:text-3xl font-light text-white drop-shadow-sm group-hover:text-amber-200 transition-colors">
            {pkg.name}
          </h3>
        </div>
      </div>

      {/* 2. BODY CONTENT (LUXURY EDITORIAL EXPERIENCE) */}
      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between space-y-4">
        {/* Định vị gói & Câu chuyện gói */}
        <div className="space-y-1.5 pb-3.5 border-b border-[#EFEAE2]">
          <span className="text-[10px] tracking-[0.2em] uppercase text-[#8C6D46] font-semibold block">
            GÓI DỊCH VỤ THIẾT KẾ RIÊNG
          </span>
          <div className="font-serif text-2xl text-[#1C1917] font-medium leading-snug">
            Liên hệ tư vấn chi tiết
          </div>
          {pkg.subtitle && (
            <p className="text-sm text-[#575049] italic leading-relaxed pt-0.5 font-light">
              &ldquo;{pkg.subtitle}&rdquo;
            </p>
          )}
        </div>

        {/* 3 Điểm nhấn trải nghiệm nổi bật (dạng dòng phân tách thanh lịch, bullet ✦ màu vàng đồng #A68256) */}
        {highlights.length > 0 && (
          <div className="space-y-1 pt-0.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-[#8C6D46] mb-1">
              <Sparkles className="w-3 h-3 text-[#A68256] shrink-0" />
              <span>ĐIỂM NHẤN TRẢI NGHIỆM:</span>
            </div>
            <ul className="space-y-0 text-xs sm:text-sm text-[#2E2824]">
              {highlights.slice(0, 3).map((feat: string, idx: number) => (
                <li
                  key={idx}
                  className={`py-2 flex items-start gap-2.5 ${
                    idx < Math.min(highlights.length, 3) - 1 ? 'border-b border-[#EFEAE2]' : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="text-[#A68256] font-bold shrink-0 mt-0.5 text-xs select-none"
                  >
                    ✦
                  </span>
                  <span className="leading-relaxed line-clamp-2">{feat}</span>
                </li>
              ))}
            </ul>

            {/* Link xem trọn bộ quyền lợi & ảnh demo */}
            {totalItemsCount > 3 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect?.(pkg);
                }}
                className="text-xs text-[#8C6D46] hover:text-[#5C4528] font-medium pt-2.5 flex items-center gap-1 transition-colors cursor-pointer group/link"
              >
                <span>+ Xem trọn bộ quyền lợi & ảnh demo ({totalItemsCount} hạng mục)</span>
                <ArrowRight className="w-3 h-3 group-hover/link:translate-x-0.5 transition-transform" />
              </button>
            )}
          </div>
        )}

        {/* 3. CARD FOOTER BUTTON */}
        <div className="mt-auto pt-3 sm:pt-4 border-t border-[#EFEAE2]">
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
            aria-label={`Liên hệ tư vấn gói ${pkg.name}`}
            className="w-full py-3 px-4 rounded-xl text-xs uppercase tracking-wider font-semibold text-white bg-[#2E2824] hover:bg-[#1A1614] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm group-hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A880] focus-visible:ring-offset-2 select-none"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Liên Hệ Tư Vấn Gói Này</span>
            <ArrowRight className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default PackageCard;
