'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { SafeImage } from '@/components/common/SafeImage';
import {
  Sparkles,
  Camera,
  BookOpen,
  ArrowRight,
  Check,
  Eye,
  ShieldCheck,
  Clock,
  Maximize2,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { extractPackageHighlights } from '@/lib/package-features';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';

// Dynamic load modals strictly on user interaction
const PackageDetailModal = dynamic(
  () => import('@/components/common/PackageDetailModal'),
  { ssr: false }
);

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

export interface LinkedAlbum {
  id: string;
  title: string;
  slug: string;
  coverImage?: string | null;
  concept?: string | null;
  location?: string | null;
  coupleNames?: string | null;
}

export interface LinkedBlogPost {
  id: string;
  title: string;
  slug: string;
  coverImage?: string;
  summary?: string;
  readingMinutes?: number;
  publishedAt?: string;
  createdAt?: string;
}

export interface PricingPackageData {
  id: string;
  name: string;
  slug: string;
  category: string;
  subtitle?: string | null;
  price: number;
  originalPrice?: number | null;
  unit: string;
  coverImage?: string;
  demoImages?: string | null;
  galleryLayout?: string | null;
  highlightPoints?: string | null | string[];
  inclusions?: string | null | string[];
  deliverables?: string | null;
  isPopular: boolean;
  isFeatured: boolean;
  shortFeatures?: string[];
  fullFeatures?: string[];
  features?: string[];
  highlights?: string[];
  coreHighlights?: string[];
  inclusionsList?: string[];
  deliveryProcess?: string | null;
  blurDataUrl?: string | null;
  videoLinks?: GoogleDriveVideoItem[] | null;
  albums?: LinkedAlbum[];
  blogPosts?: LinkedBlogPost[];
}

interface LuxuryPricingSectionProps {
  packages: PricingPackageData[];
  title?: string;
  subtitle?: string;
  badge?: string;
  darkTheme?: boolean;
  isSummary?: boolean;
}

export function LuxuryPricingSection({
  packages,
  title = 'Dịch Vụ Cưới Thiết Kế Riêng',
  subtitle = 'Mỗi câu chuyện tình yêu là một tác phẩm độc bản. Toàn bộ gói dịch vụ được tùy biến linh hoạt theo phong cách và ngân sách của hai bạn.',
  badge = 'BESPOKE WEDDING COLLECTIONS',
  darkTheme = false,
  isSummary = true,
}: LuxuryPricingSectionProps) {
  // Modal Detail State
  const [selectedPackage, setSelectedPackage] = useState<PricingPackageData | null>(null);

  // Quick Consultation Modal State
  const [consultPackageName, setConsultPackageName] = useState<string | null>(null);

  const openDetailModal = (pkg: PricingPackageData) => {
    setSelectedPackage(pkg);
  };

  const openConsultModal = (pkgName: string) => {
    setConsultPackageName(pkgName);
  };

  return (
    <div className="w-full">
      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto space-y-3 mb-16 px-4">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-luxury-600">
          {badge}
        </p>
        <h2
          className={`font-serif text-3xl sm:text-4xl md:text-5xl font-light ${
            darkTheme ? 'text-white' : 'text-charcoal-900'
          }`}
        >
          {title}
        </h2>
        <p
          className={`text-sm font-light leading-relaxed ${
            darkTheme ? 'text-stone-300' : 'text-charcoal-600'
          }`}
        >
          {subtitle}
        </p>
      </div>

      {/* Mobile Swipe Hint */}
      <div className="md:hidden flex items-center justify-center gap-1.5 text-xs text-stone-500 font-light mb-3">
        <span>👈 Vuốt ngang để so sánh các gói dịch vụ 👉</span>
      </div>

      {/* Luxury Cards Grid (Max 3 per row) / Centered Flex Wrap */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap justify-center items-stretch gap-6 lg:gap-8 max-w-7xl mx-auto">
          {packages.map((pkg, index) => {
            // Parse 3-4 core highlights
            const highlights = extractPackageHighlights(pkg);

            const coverImg =
              pkg.coverImage && pkg.coverImage.trim()
                ? pkg.coverImage.trim()
                : '';

            return (
              <div
                key={pkg.id}
                className="w-full md:w-[calc(50%-0.75rem)] lg:w-[calc(33.333%-1.34rem)] flex"
              >
                <article
                  className={`group relative rounded-3xl overflow-hidden flex flex-col w-full h-full transition-all duration-500 border cursor-pointer select-none ${
                    pkg.isPopular
                      ? 'bg-white shadow-2xl border-luxury-500 ring-2 ring-luxury-400/30 md:-translate-y-2 hover:-translate-y-3 hover:shadow-[0_25px_50px_-12px_rgba(180,130,60,0.25)]'
                      : 'bg-white shadow-luxury hover:shadow-2xl border-champagne-dark/30 hover:-translate-y-2 hover:border-luxury-400'
                  }`}
                >
                {/* Popular Ribbon Tag */}
                {pkg.isPopular && (
                  <div className="absolute top-4 right-4 z-20 px-3.5 py-1 rounded-full bg-gradient-to-r from-luxury-600 to-amber-700 text-white text-[10px] uppercase tracking-widest font-semibold shadow-lg flex items-center gap-1.5 border border-champagne-gold/40">
                    <Sparkles className="w-3 h-3 text-amber-200" />
                    <span>Lựa Chọn Nhiều Nhất</span>
                  </div>
                )}

                {/* 1. Card Header Image (Aspect 4:5 with Smooth Zoom) */}
                <div className="relative aspect-[4/5] w-full shrink-0 overflow-hidden bg-[#1E1C1A]">
                  {coverImg ? (
                    <SafeImage
                      src={coverImg}
                      alt={pkg.name}
                      fill
                      priority={index < 2}
                      fetchPriority={index < 2 ? 'high' : 'auto'}
                      quality={65}
                      sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 420px"
                      className="object-cover opacity-100 group-hover:scale-105 transition-transform duration-700 ease-out select-none pointer-events-none"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-stone-900 text-stone-400">
                      <Sparkles className="w-8 h-8 text-amber-500/40" />
                    </div>
                  )}

                  {/* Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal-950 via-charcoal-950/20 to-transparent" />

                  {/* Name & Pricing Placed over Image Base */}
                  <div className="absolute bottom-5 left-5 right-5 z-10 text-white space-y-1">
                    <h3 className="font-serif text-2xl font-light text-white group-hover:text-amber-200 transition-colors duration-300 drop-shadow">
                      {pkg.name}
                    </h3>
                    <div className="pt-0.5 space-y-0.5">
                      <span className="text-[10px] tracking-[0.2em] uppercase text-amber-300 font-medium block">
                        GÓI DỊCH VỤ THIẾT KẾ RIÊNG
                      </span>
                      <span className="font-serif text-xl sm:text-2xl font-light text-white block">
                        Liên hệ tư vấn chi tiết
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Core Highlights (Tóm tắt rút gọn 3-4 quyền lợi cốt lõi) */}
                <div className="p-6 space-y-4 flex-1 flex flex-col">
                  {pkg.subtitle && (
                    <p className="text-sm text-[#575049] italic leading-relaxed font-light pb-2 border-b border-[#EFEAE2]">
                      &ldquo;{pkg.subtitle}&rdquo;
                    </p>
                  )}
                  {highlights.length > 0 && (
                    <div className="space-y-3">
                      <p className="text-[11px] uppercase tracking-wider text-charcoal-600 font-semibold">
                        Đặc quyền trọn gói:
                      </p>
                      <ul className="space-y-2.5">
                        {highlights.map((item, idx) => {
                          const Icon =
                            idx % 3 === 0
                              ? BookOpen
                              : idx % 3 === 1
                              ? Camera
                              : Sparkles;
                          return (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 text-xs text-charcoal-700 font-light leading-relaxed"
                            >
                              <span className="w-5 h-5 rounded-full bg-champagne/60 text-luxury-700 flex items-center justify-center shrink-0 mt-0.5">
                                <Icon className="w-3 h-3" />
                              </span>
                              <span className={isSummary ? 'line-clamp-2' : ''}>{item}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* 3. Dual CTA Actions */}
                  <div className="mt-auto pt-4 border-t border-stone-100 space-y-2.5">
                    {/* Visual Indicator: View Album & Detail Modal (Interactive State on Card Hover) */}
                    <button
                      type="button"
                      onClick={() => openDetailModal(pkg)}
                      aria-label={`Xem album và chi tiết gói ${pkg.name}`}
                      className="w-full py-2.5 px-4 rounded-xl text-xs uppercase tracking-wider font-medium text-charcoal-800 border border-charcoal-300 group-hover:border-luxury-600 group-hover:bg-luxury-600 group-hover:text-white transition-all duration-300 flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A880] focus-visible:ring-offset-2 after:absolute after:inset-0 after:content-['']"
                    >
                      <Eye className="w-3.5 h-3.5 text-luxury-600 group-hover:text-white transition-colors duration-300" />
                      <span>Xem Album & Chi Tiết Gói</span>
                      <ArrowRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300" />
                    </button>

                    {/* Solid Button: Instant Consultation Booking (Opens Form without triggering detail modal) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        openConsultModal(pkg.name);
                      }}
                      aria-label={`Liên hệ tư vấn gói ${pkg.name}`}
                      className={`relative z-20 w-full py-3 px-4 rounded-xl text-xs uppercase tracking-wider font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A880] focus-visible:ring-offset-2 ${
                        pkg.isPopular
                          ? 'bg-luxury-600 hover:bg-luxury-700 text-white shadow-luxury hover:scale-[1.02] active:scale-[0.98]'
                          : 'bg-charcoal-900 hover:bg-luxury-800 text-white hover:scale-[1.02] active:scale-[0.98]'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Liên Hệ Tư Vấn Gói Này</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            </div>
          );
        })}
        </div>
      </div>

      {/* =========================================================================
          DETAILED PACKAGE POPUP MODAL (100% Inclusions & VietQR Checkout Redirect)
      ========================================================================= */}
      {selectedPackage && (
        <PackageDetailModal
          packageData={selectedPackage}
          isOpen={!!selectedPackage}
          onClose={() => setSelectedPackage(null)}
        />
      )}

      {/* QUICK CONSULTATION MODAL */}
      {consultPackageName && (
        <ConsultationModal
          isOpen={!!consultPackageName}
          onClose={() => setConsultPackageName(null)}
          title="Nhận Ưu Đãi Gói Cưới"
          subtitle={`Để lại thông tin để chuyên viên PlusMoments gửi trọn bộ catalog và đề xuất lịch trình cho "${consultPackageName}".`}
          defaultPackage={consultPackageName}
        />
      )}
    </div>
  );
}

