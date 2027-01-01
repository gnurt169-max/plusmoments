'use client';

import React, { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { Aperture } from 'lucide-react';
import { PackageCard } from '@/components/packages/PackageCard';
import { EditorialReveal } from '@/components/ui/EditorialReveal';
import type { PricingPackageData } from './LuxuryPricingSection';

// Dynamic load PackageDetailModal on demand
const PackageDetailModal = dynamic(
  () => import('@/components/common/PackageDetailModal'),
  { ssr: false }
);

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

export interface AllPackagesCatalogProps {
  packages: PricingPackageData[];
  isSummary?: boolean;
}

function formatCategoryLabel(cat: string): string {
  const norm = cat.trim().toUpperCase();
  if (norm === 'PRE_WEDDING' || norm === 'PRE-WEDDING') return 'Pre-Wedding';
  if (norm === 'STUDIO_CONCEPT' || norm === 'STUDIO-CONCEPT') return 'Studio Concept';
  if (norm === 'WEDDING_DAY' || norm === 'WEDDING-DAY') return 'Phóng Sự Ngày Cưới';
  return cat.trim();
}

export function AllPackagesCatalog({
  packages,
  isSummary = false,
}: AllPackagesCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedPackage, setSelectedPackage] = useState<PricingPackageData | null>(null);
  const [consultPackageName, setConsultPackageName] = useState<string | null>(null);

  // Tự động trích xuất danh mục từ chính mảng packages thực tế truy vấn từ Database
  const dynamicCategories = useMemo(() => {
    return Array.from(
      new Set(
        packages
          .map((pkg) => pkg.category?.trim())
          .filter((cat): cat is string => Boolean(cat))
      )
    );
  }, [packages]);

  const categories = useMemo(() => {
    return [
      { key: 'ALL', label: 'TẤT CẢ GÓI CƯỚI' },
      ...dynamicCategories.map((cat) => ({
        key: cat,
        label: formatCategoryLabel(cat),
      })),
    ];
  }, [dynamicCategories]);

  const filteredPackages = useMemo(() => {
    if (selectedCategory === 'ALL') return packages;
    const target = selectedCategory.trim().toLowerCase();
    return packages.filter(
      (pkg) => pkg.category?.trim().toLowerCase() === target
    );
  }, [packages, selectedCategory]);

  return (
    <div className="w-full space-y-10">
      {/* CATEGORY FILTER TABS (Tự bọc dòng mềm mại, không bao giờ tràn mép phải màn hình 100vw) */}
      {dynamicCategories.length > 1 && (
        <div className="flex items-center md:justify-center">
          <div className="flex flex-nowrap items-center overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2 px-5 -mx-5 w-[calc(100%+2.5rem)] md:w-auto md:mx-0 md:inline-flex md:flex-wrap md:justify-center md:gap-1.5 md:p-1.5 md:bg-[#F5F2EB] md:rounded-full md:border md:border-stone-200/90 md:shadow-2xs md:max-w-full">
            {categories.map((cat) => {
              const isActive =
                cat.key === 'ALL'
                  ? selectedCategory === 'ALL'
                  : selectedCategory.trim().toLowerCase() === cat.key.trim().toLowerCase();
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setSelectedCategory(cat.key)}
                  aria-label={`Lọc gói dịch vụ: ${cat.label}`}
                  aria-pressed={isActive}
                  className={`shrink-0 snap-start min-h-[44px] md:min-h-0 px-4 sm:px-6 py-2 rounded-full text-xs uppercase tracking-wider font-medium transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#2E2824] text-white shadow-sm font-semibold'
                      : 'bg-[#FDFBF7] md:bg-transparent border border-[#A68256]/25 md:border-transparent text-stone-600 hover:text-stone-900 hover:bg-stone-200/50'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* PACKAGES GRID: VERTICAL STACK ON MOBILE (< md), 2-COL TABLET, 3-COL DESKTOP */}
      {filteredPackages.length === 0 ? (
        <div className="text-center py-16 bg-stone-50 rounded-3xl border border-dashed border-stone-300 max-w-2xl mx-auto space-y-3">
          <Aperture className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="font-serif text-lg text-charcoal-800">
            Chưa có gói dịch vụ nào trong danh mục này
          </p>
          <p className="text-xs text-stone-500">
            Vui lòng chọn danh mục khác hoặc liên hệ Hotline để được thiết kế gói riêng biệt.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6 lg:gap-8 max-w-7xl mx-auto items-stretch">
          {filteredPackages.map((pkg, index) => (
            <EditorialReveal
              key={pkg.id}
              delay={(index % 3) * 80}
              className="w-full flex"
            >
              <PackageCard
                pkg={pkg}
                priority={index < 3}
                isSummary={isSummary}
                tierIndex={index}
                previousPkg={index > 0 ? filteredPackages[index - 1] : null}
                previousPackages={filteredPackages.slice(0, index)}
                onSelect={(selected) => setSelectedPackage(selected)}
                onConsult={(selected) => setConsultPackageName(selected.name)}
              />
            </EditorialReveal>
          ))}
        </div>
      )}

      {/* PACKAGE DETAIL & VIETQR CHECKOUT MODAL (Strictly conditional) */}
      {selectedPackage && (
        <PackageDetailModal
          packageData={selectedPackage}
          isOpen={!!selectedPackage}
          onClose={() => setSelectedPackage(null)}
        />
      )}

      {/* QUICK CONSULTATION MODAL PREFILLED WITH PACKAGE NAME */}
      {consultPackageName && (
        <ConsultationModal
          isOpen={!!consultPackageName}
          onClose={() => setConsultPackageName(null)}
          title="Nhận Tư Vấn Gói Dịch Vụ"
          subtitle={`Để lại thông tin để chuyên viên PlusMoments liên hệ tư vấn chi tiết cho "${consultPackageName}".`}
          defaultPackage={consultPackageName}
        />
      )}
    </div>
  );
}

export default AllPackagesCatalog;
