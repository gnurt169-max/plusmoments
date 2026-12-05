'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Sparkles, ArrowRight, ChevronDown, SlidersHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import { PackageCard } from '@/components/packages/PackageCard';
import { PackageComparisonMatrix } from '@/components/home/PackageComparisonMatrix';
import { LUXURY_EASE, LUXURY_VIEWPORT } from '@/lib/motion-tokens';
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
  badge = '✦ BESPOKE WEDDING COLLECTIONS',
  darkTheme = false,
  isSummary = true,
}: PricingSectionProps) {
  const [selectedPackage, setSelectedPackage] = useState<PricingPackageData | null>(null);
  const [consultPackageName, setConsultPackageName] = useState<string | null>(null);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);

  const visiblePackages = packages.slice(0, 5);
  const corePackages = visiblePackages.slice(0, 3);
  const hautePackages = visiblePackages.slice(3, 5);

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
          <Sparkles className="w-8 h-8 text-[#A68256]/60 mx-auto" />
          <p className="font-serif text-lg text-[#1C1917]">
            Chưa có gói dịch vụ nào được cập nhật
          </p>
          <p className="text-xs text-[#57534E]">
            Vui lòng liên hệ PlusMoments để được tư vấn thiết kế gói riêng biệt.
          </p>
        </div>
      ) : (
        <div className="max-w-7xl mx-auto space-y-10">
          {/* TẦNG 1 — BỘ SƯU TẬP TIÊU CHUẨN (3 CỘT CÂN ĐỐI: CLASSIC, BASIC, DELUXE) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#A68256]/20 pb-3">
              <span className="text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
                ✦ Tầng 01 • Bộ Sưu Tập Tiêu Chuẩn
              </span>
              <span className="hidden sm:inline text-xs font-serif italic text-[#78716C]">
                Tinh tế &amp; Trọn vẹn những khoảnh khắc nền tảng
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-7 items-stretch">
              {corePackages.map((pkg, index) => (
                <motion.div
                  key={pkg.id}
                  initial={{ opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={LUXURY_VIEWPORT}
                  transition={{
                    duration: 0.7,
                    delay: index * 0.08,
                    ease: LUXURY_EASE,
                  }}
                  className="w-full flex"
                >
                  <PackageCard
                    pkg={pkg}
                    priority={index < 3}
                    isSummary={isSummary}
                    tierIndex={index}
                    variant="core"
                    previousPkg={index > 0 ? visiblePackages[index - 1] : null}
                    onSelect={(selected) => setSelectedPackage(selected)}
                    onConsult={(selected) => setConsultPackageName(selected.name)}
                  />
                </motion.div>
              ))}
            </div>
          </div>

          {/* TẦNG 2 — BỘ SƯU TẬP HAUTE COUTURE (2 THẺ NGANG TRIỂN LÃM: LUXURY & PREMIUM) */}
          {hautePackages.length > 0 && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between border-b border-[#A68256]/25 pb-3">
                <span className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#A68256]">
                  ✦ Tầng 02 • Bộ Sưu Tập Haute Couture &amp; Signature
                </span>
                <span className="hidden sm:inline text-xs font-serif italic text-[#78716C]">
                  Trải nghiệm điện ảnh thượng hạng thiết kế độc bản
                </span>
              </div>

              <div
                className={`grid grid-cols-1 ${
                  hautePackages.length === 1 ? 'max-w-4xl mx-auto' : 'lg:grid-cols-2'
                } gap-8 items-stretch`}
              >
                {hautePackages.map((pkg, offsetIdx) => {
                  const actualTierIndex = 3 + offsetIdx;
                  return (
                    <motion.div
                      key={pkg.id}
                      initial={{ opacity: 0, y: 24 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={LUXURY_VIEWPORT}
                      transition={{
                        duration: 0.75,
                        delay: offsetIdx * 0.1,
                        ease: LUXURY_EASE,
                      }}
                      className="w-full flex"
                    >
                      <PackageCard
                        pkg={pkg}
                        priority={false}
                        isSummary={isSummary}
                        tierIndex={actualTierIndex}
                        variant="haute"
                        previousPkg={visiblePackages[actualTierIndex - 1] || null}
                        onSelect={(selected) => setSelectedPackage(selected)}
                        onConsult={(selected) => setConsultPackageName(selected.name)}
                      />
                    </motion.div>
                  );
                })}
              </div>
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
