'use client';

import React, { useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Aperture, ArrowRight, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import { PackageCard } from '@/components/packages/PackageCard';
import { PackageComparisonMatrix } from '@/components/home/PackageComparisonMatrix';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';

const PackageDetailModal = dynamic(
  () => import('@/components/common/PackageDetailModal'),
  { ssr: false }
);

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

export interface PricingSectionProps {
  packages: PricingPackageData[];
  totalPackagesCount?: number;
  title?: string;
  subtitle?: string;
  badge?: string;
  darkTheme?: boolean;
  isSummary?: boolean;
}

export function PricingSection({
  packages,
  title = 'Dịch Vụ Cưới Thiết Kế Riêng',
  subtitle = 'Mỗi câu chuyện tình yêu là một tác phẩm độc bản. Toàn bộ gói dịch vụ được tùy biến linh hoạt theo phong cách và lịch trình riêng của hai bạn.',
  badge = 'BESPOKE WEDDING COLLECTIONS',
  darkTheme = false,
  isSummary = true,
}: PricingSectionProps) {
  const [selectedPackage, setSelectedPackage] = useState<PricingPackageData | null>(null);
  const [consultPackageName, setConsultPackageName] = useState<string | null>(null);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);
  const [activeCoreIdx, setActiveCoreIdx] = useState<number>(0);
  const [activeHauteIdx, setActiveHauteIdx] = useState<number>(0);

  const coreCarouselRef = useRef<HTMLDivElement | null>(null);
  const coreCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const hauteCarouselRef = useRef<HTMLDivElement | null>(null);
  const hauteCardRefs = useRef<Array<HTMLDivElement | null>>([]);

  const visiblePackages = packages.slice(0, 5);
  const corePackages = visiblePackages.slice(0, 3);
  const hautePackages = visiblePackages.slice(3, 5);

  const computeNearestSlide = useCallback(
    (container: HTMLDivElement | null, items: Array<HTMLDivElement | null>) => {
      if (!container) return 0;
      const centerX = container.scrollLeft + container.clientWidth / 2;
      let nearestIdx = 0;
      let minDist = Number.POSITIVE_INFINITY;
      items.forEach((el, idx) => {
        if (!el) return;
        const elCenter = el.offsetLeft + el.clientWidth / 2;
        const dist = Math.abs(elCenter - centerX);
        if (dist < minDist) {
          minDist = dist;
          nearestIdx = idx;
        }
      });
      return nearestIdx;
    },
    []
  );

  const handleCoreScroll = useCallback(() => {
    const idx = computeNearestSlide(coreCarouselRef.current, coreCardRefs.current);
    setActiveCoreIdx((prev) => (prev === idx ? prev : idx));
  }, [computeNearestSlide]);

  const handleHauteScroll = useCallback(() => {
    const idx = computeNearestSlide(hauteCarouselRef.current, hauteCardRefs.current);
    setActiveHauteIdx((prev) => (prev === idx ? prev : idx));
  }, [computeNearestSlide]);

  const scrollToCoreSlide = (idx: number) => {
    setActiveCoreIdx(idx);
    coreCardRefs.current[idx]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  const scrollToHauteSlide = (idx: number) => {
    setActiveHauteIdx(idx);
    hauteCardRefs.current[idx]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  return (
    <>
      {/* SECTION HEADER */}
      <div className="text-center max-w-3xl mx-auto space-y-3.5 mb-12 sm:mb-16 px-4">
        {badge && (
          <div className="inline-flex items-center gap-2.5 text-[11px] font-sans uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
            <span>{badge}</span>
            <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
          </div>
        )}
        <h2
          className={`font-serif text-3xl sm:text-4xl md:text-5xl font-normal leading-[1.12] ${
            darkTheme ? 'text-white' : 'text-[#1C1917]'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p
            className={`text-xs sm:text-sm font-light leading-[1.8] max-w-2xl mx-auto ${
              darkTheme ? 'text-stone-300' : 'text-[#57534E]'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>

      {/* 3 + 2 ARCHITECTURAL SERVICE TIERS LAYOUT (ANTI-CRAMPED) */}
      {visiblePackages.length === 0 ? (
        <div className="text-center py-16 bg-[#FDFBF7] rounded-2xl border border-dashed border-[#A68256]/30 max-w-xl mx-auto space-y-3">
          <Aperture className="w-8 h-8 text-[#A68256]/60 mx-auto" />
          <p className="font-serif text-lg text-[#1C1917]">
            Chưa có gói dịch vụ nào được cập nhật
          </p>
          <p className="text-xs text-[#57534E]">
            Vui lòng liên hệ PlusMoments để được tư vấn thiết kế gói riêng biệt.
          </p>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto space-y-10">
          {/* TẦNG 1 — BỘ SƯU TẬP TIÊU CHUẨN (3 CỘT DESKTOP / HORIZONTAL PEEK CAROUSEL MOBILE) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#A68256]/20 pb-3">
              <span className="text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
                Tầng 01 • Bộ Sưu Tập Tiêu Chuẩn
              </span>
              <span className="hidden sm:inline text-xs font-serif italic text-[#78716C]">
                Tinh tế &amp; Trọn vẹn những khoảnh khắc nền tảng
              </span>
            </div>

            {/* Mobile Quick-Switch Tier Pills (< md) */}
            {corePackages.length > 1 && (
              <div
                role="tablist"
                aria-label="Chọn nhanh gói Tầng 01"
                className="flex md:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
              >
                {corePackages.map((pkg, idx) => {
                  const isActive = activeCoreIdx === idx;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => scrollToCoreSlide(idx)}
                      className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-[11px] uppercase tracking-[0.14em] transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#1C1917] text-[#FAF7F2] font-semibold shadow-sm'
                          : 'bg-[#FDFBF7] border border-[#A68256]/30 text-[#57534E] font-medium'
                      }`}
                    >
                      0{idx + 1} · {pkg.name}
                    </button>
                  );
                })}
              </div>
            )}

            <div
              ref={coreCarouselRef}
              onScroll={handleCoreScroll}
              className="flex md:grid md:grid-cols-3 gap-4 md:gap-7 overflow-x-auto md:overflow-visible no-scrollbar snap-x snap-mandatory scroll-smooth scroll-pl-4 sm:scroll-pl-6 -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 pb-2 md:pb-0 items-stretch"
            >
              {corePackages.map((pkg, index) => (
                <motion.div
                  key={pkg.id}
                  ref={(el) => {
                    coreCardRefs.current[index] = el;
                  }}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.02 }}
                  transition={{
                    duration: 0.65,
                    delay: index * 0.07,
                    ease: LUXURY_EASE,
                  }}
                  className="w-[82vw] max-w-[332px] shrink-0 snap-start md:w-full md:max-w-none md:shrink flex"
                >
                  <PackageCard
                    pkg={pkg}
                    priority={index < 3}
                    isSummary={isSummary}
                    tierIndex={index}
                    variant="core"
                    previousPkg={index > 0 ? visiblePackages[index - 1] : null}
                    previousPackages={visiblePackages.slice(0, index)}
                    onSelect={(selected) => setSelectedPackage(selected)}
                    onConsult={(selected) => setConsultPackageName(selected.name)}
                  />
                </motion.div>
              ))}
            </div>

            {/* Mobile Peek Carousel Dots & Counter (< md) */}
            {corePackages.length > 1 && (
              <div className="flex md:hidden items-center justify-between pt-1 px-0.5">
                <div className="flex items-center gap-1.5">
                  {corePackages.map((pkg, idx) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => scrollToCoreSlide(idx)}
                      aria-label={`Xem gói ${pkg.name}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        activeCoreIdx === idx
                          ? 'w-6 bg-[#A68256]'
                          : 'w-1.5 bg-[#A68256]/30'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#8C8275] font-medium">
                  Vuốt ngang so sánh · 0{activeCoreIdx + 1} / 0{corePackages.length}
                </span>
              </div>
            )}
          </div>

          {/* TẦNG 2 — BỘ SƯU TẬP HAUTE COUTURE (2 THẺ NGANG TRIỂN LÃM: LUXURY & PREMIUM) */}
          {hautePackages.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between border-b border-[#A68256]/25 pb-3">
                <span className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#A68256]">
                  Tầng 02 • Bộ Sưu Tập Haute Couture &amp; Signature
                </span>
                <span className="hidden sm:inline text-xs font-serif italic text-[#78716C]">
                  Trải nghiệm điện ảnh thượng hạng thiết kế độc bản
                </span>
              </div>

              {/* Mobile/Tablet Quick-Switch Pills (< lg) */}
              {hautePackages.length > 1 && (
                <div
                  role="tablist"
                  aria-label="Chọn nhanh gói Tầng 02"
                  className="flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
                >
                  {hautePackages.map((pkg, offsetIdx) => {
                    const isActive = activeHauteIdx === offsetIdx;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => scrollToHauteSlide(offsetIdx)}
                        className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-[11px] uppercase tracking-[0.14em] transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[#A68256] text-[#FAF7F2] font-semibold shadow-sm'
                            : 'bg-[#FDFBF7] border border-[#A68256]/35 text-[#57534E] font-medium'
                        }`}
                      >
                        0{4 + offsetIdx} · {pkg.name}
                      </button>
                    );
                  })}
                </div>
              )}

              <div
                ref={hauteCarouselRef}
                onScroll={handleHauteScroll}
                className={
                  hautePackages.length === 1
                    ? 'grid grid-cols-1 max-w-4xl mx-auto gap-8 items-stretch'
                    : 'flex lg:grid lg:grid-cols-2 gap-4 lg:gap-8 overflow-x-auto lg:overflow-visible no-scrollbar snap-x snap-mandatory scroll-smooth scroll-pl-4 sm:scroll-pl-6 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 pb-2 lg:pb-0 items-stretch'
                }
              >
                {hautePackages.map((pkg, offsetIdx) => {
                  const actualTierIndex = 3 + offsetIdx;
                  return (
                    <motion.div
                      key={pkg.id}
                      ref={(el) => {
                        hauteCardRefs.current[offsetIdx] = el;
                      }}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.02 }}
                      transition={{
                        duration: 0.65,
                        delay: offsetIdx * 0.08,
                        ease: LUXURY_EASE,
                      }}
                      className={
                        hautePackages.length === 1
                          ? 'w-full flex'
                          : 'w-[84vw] max-w-[440px] shrink-0 snap-start lg:w-full lg:max-w-none lg:shrink flex'
                      }
                    >
                      <PackageCard
                        pkg={pkg}
                        priority={false}
                        isSummary={isSummary}
                        tierIndex={actualTierIndex}
                        variant="haute"
                        previousPkg={visiblePackages[actualTierIndex - 1] || null}
                        previousPackages={visiblePackages.slice(0, actualTierIndex)}
                        onSelect={(selected) => setSelectedPackage(selected)}
                        onConsult={(selected) => setConsultPackageName(selected.name)}
                      />
                    </motion.div>
                  );
                })}
              </div>

              {/* Mobile/Tablet Peek Dots (< lg) */}
              {hautePackages.length > 1 && (
                <div className="flex lg:hidden items-center justify-between pt-1 px-0.5">
                  <div className="flex items-center gap-1.5">
                    {hautePackages.map((pkg, offsetIdx) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => scrollToHauteSlide(offsetIdx)}
                        aria-label={`Xem gói ${pkg.name}`}
                        className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                          activeHauteIdx === offsetIdx
                            ? 'w-6 bg-[#A68256]'
                            : 'w-1.5 bg-[#A68256]/30'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#8C8275] font-medium">
                    Vuốt ngang so sánh · 0{activeHauteIdx + 1} / 0{hautePackages.length}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* THANH CÔNG CỤ SO SÁNH & TƯ VẤN NHANH (UX CONVERSION BAR) */}
      {visiblePackages.length >= 2 && (
        <div className="mt-10 sm:mt-14 max-w-7xl mx-auto space-y-6">
          <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-5 sm:p-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setIsComparisonOpen((prev) => !prev)}
              aria-expanded={isComparisonOpen}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-[#F3EDE4] hover:bg-[#EFE7DB] border border-[#A68256]/35 text-[#1C1917] text-xs uppercase tracking-[0.16em] font-medium transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#A68256]" />
              <span>
                So Sánh Chi Tiết Quyền Lợi {visiblePackages.length} Gói
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[#A68256] transition-transform duration-300 ${
                  isComparisonOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() =>
                setConsultPackageName('Tư vấn lịch trình cưới thiết kế riêng')
              }
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium transition-colors cursor-pointer"
            >
              <span>Chưa Chắc Chọn Gói Nào? Nhận Tư Vấn Lịch Trình Riêng</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#D4B996] shrink-0" />
            </button>
          </div>

          {/* COLLAPSIBLE COMPARISON MATRIX DRAWER (SMOOTH ANIMATEPRESENCE EXPAND/COLLAPSE) */}
          <PackageComparisonMatrix
            packages={visiblePackages}
            onConsult={(pkg) => setConsultPackageName(pkg.name)}
            darkTheme={darkTheme}
            controlledIsOpen={isComparisonOpen}
            onToggleOpen={() => setIsComparisonOpen((prev) => !prev)}
            hideAccordionHeader
          />
        </div>
      )}

      {/* VIEW ALL PACKAGES & FAQ ROUTE LINK */}
      <div className="mt-10 sm:mt-14 text-center px-4">
        <Link
          href="/bang-gia"
          className={`inline-flex items-center gap-2.5 px-8 py-3.5 border rounded-full text-xs sm:text-sm tracking-[0.16em] uppercase font-medium cursor-pointer transition-all duration-300 ${
            darkTheme
              ? 'border-[#E5C99B]/60 text-[#E5C99B] hover:border-white hover:text-white hover:bg-white/10'
              : 'border-[#A68256]/55 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2]'
          }`}
        >
          <span>Khám Phá Toàn Bộ Gói Dịch Vụ &amp; FAQ</span>
          <ArrowRight className="w-4 h-4 text-[#A68256]" />
        </Link>
      </div>

      {/* PACKAGE DETAIL MODAL */}
      {selectedPackage && (
        <PackageDetailModal
          packageData={selectedPackage}
          isOpen={!!selectedPackage}
          onClose={() => setSelectedPackage(null)}
        />
      )}

      {/* QUICK CONSULTATION MODAL PREFILLED WITH SELECTED PACKAGE NAME */}
      {consultPackageName && (
        <ConsultationModal
          isOpen={!!consultPackageName}
          onClose={() => setConsultPackageName(null)}
          title="Nhận Tư Vấn Gói Dịch Vụ"
          subtitle={`Để lại thông tin để chuyên viên PlusMoments liên hệ tư vấn chi tiết cho "${consultPackageName}".`}
          defaultPackage={consultPackageName}
        />
      )}
    </>
  );
}

export const PricingPackagesSection = PricingSection;
export default PricingSection;
