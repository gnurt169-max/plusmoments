'use client';

import React, { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  MessageCircle,
  ChevronDown,
  Camera,
  BookOpen,
  Wand2,
  ShieldCheck,
  CalendarClock,
  SlidersHorizontal,
  Maximize2,
  Play,
  Search,
  ShoppingBag,
  Check,
  Star,
  X,
  Heart,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { ChampagneDivider } from '@/components/motion/LuxuryPrimitives';
import { LUXURY_EASE, LUXURY_VIEWPORT } from '@/lib/motion-tokens';
import {
  extractPackageHighlights,
  extractPackageInclusions,
} from '@/lib/package-features';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import { FullComparisonMatrix } from './FullComparisonMatrix';
import { ConsultationForm } from '@/components/home/ConsultationForm';

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

const CouturePackageLightbox = dynamic(
  () => import('@/components/pricing/CouturePackageLightbox'),
  { ssr: false }
);

const CinematicVideoModal = dynamic(
  () => import('@/components/pricing/CinematicVideoModal'),
  { ssr: false }
);

function extractPackageGalleryImages(pkg: PricingPackageData): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const push = (url?: string | null) => {
    if (!url || typeof url !== 'string') return;
    const clean = url.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  };

  if (pkg.demoImages) {
    try {
      const parsed = Array.isArray(pkg.demoImages)
        ? pkg.demoImages
        : JSON.parse(pkg.demoImages);
      if (Array.isArray(parsed)) {
        parsed.forEach((u) => {
          if (typeof u === 'string') push(u);
        });
      }
    } catch {
      // ignore malformed JSON
    }
  }

  // Ensure coverImage is included if demoImages didn't already contain it
  if (result.length === 0) {
    push(pkg.coverImage);
  } else if (pkg.coverImage && !seen.has(pkg.coverImage.trim())) {
    result.unshift(pkg.coverImage.trim());
  }

  return result;
}

export interface AtelierFaqItem {
  question: string;
  answer: string;
}

interface BespokePricingAtelierProps {
  packages: PricingPackageData[];
  faqs: AtelierFaqItem[];
  zaloUrl: string;
}

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Lắng Nghe & Định Hình Concept',
    desc: 'Chuyên viên trò chuyện riêng cùng hai bạn để thấu hiểu phong cách thẩm mỹ, quy mô khách mời và sắc thái cảm xúc mong muốn.',
  },
  {
    step: '02',
    title: 'Khảo Sát & Lên Kịch Bản Ngày Cưới',
    desc: 'Xây dựng timeline chi tiết cho Lễ Gia Tiên, Vu Quy – Thành Hôn, sảnh tiệc hoặc ngoại cảnh và bố trí nhân sự máy chụp/quay phù hợp.',
  },
  {
    step: '03',
    title: 'Ghi Hình Phóng Sự & Điện Ảnh',
    desc: 'Ekip tác nghiệp tinh tế, dẫn dắt tự nhiên không gượng gạo để lưu giữ trọn vẹn từng ánh mắt, cái ôm và giọt nước mắt hạnh phúc.',
  },
  {
    step: '04',
    title: 'Hậu Kỳ Thủ Công & Bàn Giao Trọn Vẹn',
    desc: 'Chỉnh màu thủ công từng khung hình, gửi cổng chọn ảnh trực tuyến riêng tư, hoàn thiện Photobook cao cấp và bàn giao đầy đủ file gốc.',
  },
];

function getIdealAudienceText(pkg: PricingPackageData, idx: number): string {
  if (pkg.subtitle && pkg.subtitle.trim().length > 12) {
    return pkg.subtitle.trim();
  }
  const upper = (pkg.name || '').toUpperCase();
  if (upper.includes('CLASSIC') || idx === 0) {
    return 'Dành cho lễ cưới ấm cúng tại tư gia hoặc buổi tiệc thân mật đề cao sự tinh gọn, chân thành.';
  }
  if (upper.includes('BASIC') || idx === 1) {
    return 'Dành cho cặp đôi mong muốn ghi lại trọn vẹn nghi thức Gia Tiên & Tiệc Cưới với nhịp cảm xúc tự nhiên.';
  }
  if (upper.includes('DELUXE') || idx === 2) {
    return 'Dành cho lễ cưới quy mô trung bình – lớn cần kết hợp hài hòa giữa ảnh truyền thống và góc nhìn phóng sự nghệ thuật.';
  }
  if (upper.includes('LUXURY') || idx === 3) {
    return 'Lựa chọn chủ lực chuẩn điện ảnh cho ngày trọng đại trọn vẹn: đa góc máy phóng sự song song, phim cưới giàu cảm xúc & ấn phẩm cao cấp.';
  }
  return 'Trải nghiệm Haute Couture độc bản dành cho tiệc cưới quy mô lớn, đa không gian hoặc Destination Wedding cần ekip cao cấp đồng hành trọn ngày.';
}

function getDossierBadge(pkg: PricingPackageData, idx: number) {
  const upper = (pkg.name || '').toUpperCase();
  if (upper.includes('LUXURY') || (idx === 3 && !upper.includes('PREMIUM'))) {
    return { type: 'signature' as const, label: '✦ SIGNATURE' };
  }
  if (upper.includes('PREMIUM') || idx >= 4) {
    return { type: 'premium' as const, label: '✦ HAUTE COUTURE' };
  }
  return { type: null, label: '' };
}

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/^[-•*✦✓✔▪▸►]+\s*/, '')
    .replace(/[.,;:\s]+$/g, '')
    .replace(/\s+/g, ' ');
}

function extractAllRealDeliverables(pkg: PricingPackageData): string[] {
  const h = extractPackageHighlights(pkg);
  const inc = extractPackageInclusions(pkg);
  const result: string[] = [];
  const seen = new Set<string>();

  const push = (raw: string) => {
    if (!raw || typeof raw !== 'string') return;
    const clean = raw.trim();
    const norm = normalizeText(clean);
    if (!clean || !norm || seen.has(norm)) return;
    seen.add(norm);
    result.push(clean);
  };

  h.forEach(push);
  inc.forEach(push);
  return result;
}

/**
 * Categorizes real package deliverables cleanly into 3 editorial pillars:
 * 1. Nhân sự Ekip & Thiết bị
 * 2. Sản phẩm bàn giao
 * 3. Đặc quyền hậu kỳ & Trải nghiệm
 */
function groupDeliverables(items: string[]) {
  const ekip: string[] = [];
  const deliverables: string[] = [];
  const perks: string[] = [];

  for (const item of items) {
    const low = item.toLowerCase();
    if (
      /máy chụp|máy quay|nhiếp ảnh|quay phim|ekip|flycam|trợ lý|stylist|makeup|make-up|chuyên viên|thợ chụp|phóng sự|truyền thống/.test(
        low
      )
    ) {
      ekip.push(item);
    } else if (
      /photobook|album|ảnh cổng|khung|in |bàn giao|file gốc|usb|video|highlight|phim|clip|thiệp/.test(
        low
      )
    ) {
      deliverables.push(item);
    } else {
      perks.push(item);
    }
  }

  return { ekip, deliverables, perks };
}

export function BespokePricingAtelier({
  packages,
  faqs,
  zaloUrl,
}: BespokePricingAtelierProps) {
  const { addItem, hasItem } = useCart();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const [consultPackageName, setConsultPackageName] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [budgetFilter, setBudgetFilter] = useState<
    'ALL' | 'UNDER_10' | '10_TO_20' | '20_TO_35' | 'OVER_35'
  >('ALL');
  const [durationFilter, setDurationFilter] = useState<
    'ALL' | 'HALF_DAY' | 'FULL_DAY' | 'MULTI_DAY'
  >('ALL');
  const [crewFilter, setCrewFilter] = useState<
    'ALL' | 'SINGLE' | 'DUO_CINEMA' | 'FULL_EKIP'
  >('ALL');
  const [locationFilter, setLocationFilter] = useState<
    'ALL' | 'STUDIO' | 'OUTDOOR_HCM' | 'FILM_SET' | 'DESTINATION'
  >('ALL');
  const [promoOrRawFilter, setPromoOrRawFilter] = useState<
    'ALL' | 'PROMO_ONLY' | 'RAW_FILES'
  >('ALL');
  const [sortBy, setSortBy] = useState<'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC'>('POPULAR');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const resetAllFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setBudgetFilter('ALL');
    setDurationFilter('ALL');
    setCrewFilter('ALL');
    setLocationFilter('ALL');
    setPromoOrRawFilter('ALL');
    setSortBy('POPULAR');
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
      categoryFilter !== 'ALL' ||
      budgetFilter !== 'ALL' ||
      durationFilter !== 'ALL' ||
      crewFilter !== 'ALL' ||
      locationFilter !== 'ALL' ||
      promoOrRawFilter !== 'ALL' ||
      sortBy !== 'POPULAR'
  );
  const [lightboxState, setLightboxState] = useState<{
    packageName: string;
    images: string[];
    initialIndex: number;
  } | null>(null);
  const [videoModalState, setVideoModalState] = useState<{
    packageName: string;
    video: GoogleDriveVideoItem;
    coverImage?: string;
  } | null>(null);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    packages.forEach((p) => {
      if (p.category && p.category.trim()) set.add(p.category.trim());
    });
    return Array.from(set);
  }, [packages]);

  const formatVnd = (amount: number) =>
    `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;

  const handleAddToCart = (pkg: PricingPackageData) => {
    addItem({
      id: pkg.id,
      type: 'PACKAGE',
      slug: pkg.slug,
      name: pkg.name,
      price: pkg.price,
      originalPrice: pkg.originalPrice ?? null,
      unit: pkg.unit || 'gói',
      coverImage: pkg.coverImage || undefined,
    });
    setJustAddedId(pkg.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === pkg.id ? null : curr));
    }, 1800);
  };

  const packageGalleryMap = useMemo(() => {
    const map = new Map<string, string[]>();
    packages.forEach((pkg) => {
      map.set(pkg.id, extractPackageGalleryImages(pkg));
    });
    return map;
  }, [packages]);

  const packageDeliverablesMap = useMemo(() => {
    const map = new Map<string, string[]>();
    packages.forEach((pkg) => {
      map.set(pkg.id, extractAllRealDeliverables(pkg));
    });
    return map;
  }, [packages]);

  const scrollToId = (id: string) => {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="bg-[#FAF7F2] min-h-screen text-[#1C1917] pt-28 md:pt-32 pb-24">
      {/* ================================================================= */}
      {/* 1. EDITORIAL HEADER & TRANSPARENCY COMMITMENTS                    */}
      {/* ================================================================= */}
      <header className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 pb-12 md:pb-16">
        <span className="inline-flex items-center gap-2.5 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
          <span>✦ BESPOKE WEDDING PACKAGES &amp; ATELIER</span>
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
        </span>

        <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-6xl leading-[1.12] tracking-tight text-[#1C1917] max-w-4xl mx-auto">
          Gói Dịch Vụ Cưới{' '}
          <em className="italic font-light text-[#A68256]">Thiết Kế Riêng</em>
        </h1>

        <p className="text-sm sm:text-base text-[#57534E] font-light leading-[1.85] max-w-2xl mx-auto">
          Mỗi ngày trọng đại đều mang một nhịp thở và quy mô khác biệt — từ Lễ Gia Tiên ấm cúng, Tiệc Cưới Nhà Hàng trang trọng đến Destination Wedding nhiều ngày. Khám phá hồ sơ chi tiết từng gói dịch vụ của PlusMoments và tùy biến linh hoạt theo lịch trình riêng của hai bạn.
        </p>

        {/* 3 Commitments Strip */}
        <div className="pt-4">
          <div className="border-y border-[#A68256]/22 py-4 px-2 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#57534E]">
            <div className="flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#A68256] shrink-0" />
              <span>Minh bạch ekip &amp; hạng mục bàn giao</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A68256] shrink-0" />
              <span>Cam kết không phát sinh chi phí ẩn</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#A68256] shrink-0" />
              <span>Tùy biến linh hoạt Vu Quy • Thành Hôn • Báo Hỷ</span>
            </div>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* 2. STICKY TIER JUMP BAR (SMOOTH SCROLL NAVIGATION)                */}
      {/* ================================================================= */}
      <nav
        aria-label="Điều hướng nhanh trang Gói Dịch Vụ"
        className="sticky top-16 lg:top-20 z-30 bg-[#FAF7F2]/92 backdrop-blur-md border-y border-[#A68256]/22"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar snap-x px-5 -mx-5 sm:px-6 sm:-mx-6 lg:mx-0 lg:px-0 py-3 text-xs whitespace-nowrap">
            {/* Section Jumps */}
            <button
              type="button"
              onClick={() => scrollToId('tat-ca-goi')}
              className="px-3.5 py-1.5 rounded-full bg-[#1C1917] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium cursor-pointer shrink-0"
            >
              Tất Cả Gói ({packages.length})
            </button>

            {/* Quick Tier Pills */}
            {packages.map((pkg, idx) => {
              const badge = getDossierBadge(pkg, idx);
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => scrollToId(pkg.slug)}
                  className={`px-3.5 py-1.5 rounded-full border text-[11px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer shrink-0 ${
                    badge.type === 'signature'
                      ? 'bg-[#F7F0E4] border-[#A68256]/60 text-[#8C6D46] hover:bg-[#A68256] hover:text-white'
                      : 'bg-[#FDFBF7] border-[#A68256]/22 text-[#57534E] hover:border-[#A68256] hover:text-[#1C1917]'
                  }`}
                >
                  {pkg.name}
                  {badge.type === 'signature' ? ' ✦' : ''}
                </button>
              );
            })}

            <span className="h-4 w-px bg-[#A68256]/25 mx-1 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={() => scrollToId('bang-so-sanh')}
              className="px-3.5 py-1.5 rounded-full border border-[#A68256]/30 bg-[#F3EDE4]/80 hover:bg-[#EFE7DB] text-[#1C1917] text-[11px] uppercase tracking-[0.12em] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-3 h-3 text-[#A68256]" />
              <span>Bảng So Sánh Chi Tiết</span>
            </button>

            <button
              type="button"
              onClick={() => scrollToId('quy-trinh')}
              className="px-3.5 py-1.5 rounded-full border border-[#A68256]/20 hover:border-[#A68256] text-[#57534E] hover:text-[#1C1917] text-[11px] uppercase tracking-[0.12em] font-medium cursor-pointer shrink-0"
            >
              Quy Trình Thực Hiện
            </button>

            <button
              type="button"
              onClick={() => scrollToId('faq-cuoi')}
              className="px-3.5 py-1.5 rounded-full border border-[#A68256]/20 hover:border-[#A68256] text-[#57534E] hover:text-[#1C1917] text-[11px] uppercase tracking-[0.12em] font-medium cursor-pointer shrink-0"
            >
              Câu Hỏi Thường Gặp
            </button>
          </div>
        </div>
      </nav>

      {/* ================================================================= */}
      {/* 3. EDITORIAL DOSSIER SHOWCASE (ALTERNATING LARGE CARDS)           */}
      {/* ================================================================= */}
      <section
        id="tat-ca-goi"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 scroll-mt-36 space-y-10 md:space-y-14"
      >
        {/* SEARCH, 6-ATTRIBUTE WEDDING FILTER & SORT TOOLBAR */}
        {packages.length > 0 && (
          <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-4 sm:p-5 shadow-[0_6px_24px_rgba(28,25,23,0.03)] space-y-4">
            {/* Row 1: Keyword Search + Sort */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-8 relative">
                <Search className="w-4 h-4 text-[#A68256] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm gói theo tên, quay phim phóng sự, photobook, flycam..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-full bg-[#FAF7F2] border border-[#A68256]/25 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:border-[#A68256]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="md:col-span-4">
                <select
                  aria-label="Sắp xếp gói dịch vụ"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as 'POPULAR' | 'PRICE_ASC' | 'PRICE_DESC'
                    )
                  }
                  className="w-full px-4 py-2.5 rounded-full bg-[#FAF7F2] border border-[#A68256]/25 text-xs sm:text-sm text-[#1C1917] focus:outline-none focus:border-[#A68256] cursor-pointer"
                >
                  <option value="POPULAR">Sắp xếp: Phổ biến &amp; Đánh giá cao</option>
                  <option value="PRICE_ASC">Giá: Thấp đến cao</option>
                  <option value="PRICE_DESC">Giá: Cao đến thấp</option>
                </select>
              </div>
            </div>

            {/* Row 2: 5 Specialized Wedding Filter Dropdowns (Budget, Duration, Crew, Location, Promo/Raw) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {/* Attr 2: Budget */}
              <select
                aria-label="Lọc theo khoảng ngân sách"
                value={budgetFilter}
                onChange={(e) => setBudgetFilter(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 text-xs text-[#1C1917] focus:outline-none focus:border-[#A68256] cursor-pointer"
              >
                <option value="ALL">Ngân sách: Tất cả</option>
                <option value="UNDER_10">Dưới 10 triệu</option>
                <option value="10_TO_20">10 – 20 triệu</option>
                <option value="20_TO_35">20 – 35 triệu</option>
                <option value="OVER_35">Trên 35 triệu</option>
              </select>

              {/* Attr 3: Duration */}
              <select
                aria-label="Lọc theo thời lượng chụp"
                value={durationFilter}
                onChange={(e) => setDurationFilter(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 text-xs text-[#1C1917] focus:outline-none focus:border-[#A68256] cursor-pointer"
              >
                <option value="ALL">Thời lượng: Tất cả</option>
                <option value="HALF_DAY">Nửa ngày / 1 buổi</option>
                <option value="FULL_DAY">1 ngày trọn vẹn</option>
                <option value="MULTI_DAY">2 ngày (Lễ + Tiệc)</option>
              </select>

              {/* Attr 4: Crew Size */}
              <select
                aria-label="Lọc theo quy mô Ekip"
                value={crewFilter}
                onChange={(e) => setCrewFilter(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 text-xs text-[#1C1917] focus:outline-none focus:border-[#A68256] cursor-pointer"
              >
                <option value="ALL">Quy mô Ekip: Tất cả</option>
                <option value="SINGLE">1 Máy chụp chính</option>
                <option value="DUO_CINEMA">2 Máy ảnh + Quay phim</option>
                <option value="FULL_EKIP">Full Ekip Cinema / Flycam</option>
              </select>

              {/* Attr 5: Location / Setting */}
              <select
                aria-label="Lọc theo địa điểm bối cảnh"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 text-xs text-[#1C1917] focus:outline-none focus:border-[#A68256] cursor-pointer"
              >
                <option value="ALL">Bối cảnh: Tất cả</option>
                <option value="STUDIO">Studio nội thành</option>
                <option value="OUTDOOR_HCM">Ngoại cảnh TP.HCM</option>
                <option value="FILM_SET">Phim trường / Tiệc cưới</option>
                <option value="DESTINATION">Ngoại tỉnh / Destination</option>
              </select>

              {/* Attr 6: Promo / Raw Files */}
              <select
                aria-label="Lọc theo ưu đãi và file gốc"
                value={promoOrRawFilter}
                onChange={(e) => setPromoOrRawFilter(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 text-xs text-[#1C1917] focus:outline-none focus:border-[#A68256] cursor-pointer"
              >
                <option value="ALL">Đặc quyền: Tất cả</option>
                <option value="PROMO_ONLY">Đang có giá ưu đãi</option>
                <option value="RAW_FILES">Kèm bàn giao file gốc</option>
              </select>
            </div>

            {/* Row 3 (Attr 1): Category filter pills + Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#A68256]/15">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer shrink-0 ${
                    categoryFilter === 'ALL'
                      ? 'bg-[#1C1917] text-[#FAF7F2]'
                      : 'bg-[#FAF7F2] border border-[#A68256]/25 text-[#57534E] hover:border-[#A68256]'
                  }`}
                >
                  Tất Cả ({packages.length})
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer shrink-0 ${
                      categoryFilter === cat
                        ? 'bg-[#1C1917] text-[#FAF7F2]'
                        : 'bg-[#FAF7F2] border border-[#A68256]/25 text-[#57534E] hover:border-[#A68256]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs text-[#8C6D46] hover:text-[#1C1917] underline underline-offset-4 cursor-pointer shrink-0"
                >
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          </div>
        )}

        {packages.length === 0 ? (
          <div className="p-16 rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/30 text-center space-y-3">
            <Sparkles className="w-7 h-7 text-[#A68256]/60 mx-auto" />
            <p className="font-serif text-xl text-[#1C1917]">
              Các gói dịch vụ đang được cập nhật.
            </p>
          </div>
        ) : (
          (() => {
            const q = searchQuery.trim().toLowerCase();
            const filtered = packages
              .filter((pkg) => {
                const deliverablesText = (packageDeliverablesMap.get(pkg.id) || [])
                  .join(' ')
                  .toLowerCase();
                const haystack = `${pkg.name} ${pkg.subtitle || ''} ${pkg.category || ''} ${deliverablesText}`.toLowerCase();

                // 1. Category
                if (categoryFilter !== 'ALL' && pkg.category !== categoryFilter) {
                  return false;
                }
                // 2. Budget
                if (budgetFilter === 'UNDER_10' && pkg.price >= 10000000) return false;
                if (budgetFilter === '10_TO_20' && (pkg.price < 10000000 || pkg.price > 20000000)) return false;
                if (budgetFilter === '20_TO_35' && (pkg.price < 20000000 || pkg.price > 35000000)) return false;
                if (budgetFilter === 'OVER_35' && pkg.price <= 35000000) return false;

                // 3. Duration
                if (durationFilter === 'HALF_DAY' && !/1 buổi|nửa ngày|4 tiếng|gia tiên|classic|basic/.test(haystack)) {
                  return false;
                }
                if (durationFilter === 'FULL_DAY' && !/trọn ngày|1 ngày|tiệc|deluxe|luxury|premium/.test(haystack)) {
                  return false;
                }
                if (durationFilter === 'MULTI_DAY' && !/2 ngày|lễ.*tiệc|destination|luxury|premium/.test(haystack)) {
                  return false;
                }

                // 4. Crew Size
                if (crewFilter === 'SINGLE' && !/1 máy|classic|basic/.test(haystack)) {
                  return false;
                }
                if (crewFilter === 'DUO_CINEMA' && !/2 máy|quay phim|phóng sự|deluxe|luxury/.test(haystack)) {
                  return false;
                }
                if (crewFilter === 'FULL_EKIP' && !/flycam|cinema|3 máy|full ekip|luxury|premium/.test(haystack)) {
                  return false;
                }

                // 5. Location
                if (locationFilter === 'STUDIO' && !/studio|nội thành|classic|basic/.test(haystack)) {
                  return false;
                }
                if (locationFilter === 'OUTDOOR_HCM' && !/ngoại cảnh|sài gòn|tp\.hcm|deluxe|luxury/.test(haystack)) {
                  return false;
                }
                if (locationFilter === 'FILM_SET' && !/phim trường|tiệc|sảnh|gia tiên|deluxe|luxury/.test(haystack)) {
                  return false;
                }
                if (locationFilter === 'DESTINATION' && !/đà lạt|phú quốc|ngoại tỉnh|destination|premium|luxury/.test(haystack)) {
                  return false;
                }

                // 6. Promo / Raw Files
                if (
                  promoOrRawFilter === 'PROMO_ONLY' &&
                  !(pkg.originalPrice && pkg.originalPrice > pkg.price)
                ) {
                  return false;
                }
                if (promoOrRawFilter === 'RAW_FILES' && !/file gốc|toàn bộ ảnh|raw/.test(haystack)) {
                  return false;
                }

                // Keyword Search
                if (q && !haystack.includes(q)) return false;
                return true;
              })
              .sort((a, b) => {
                if (sortBy === 'PRICE_ASC') return (a.price || 0) - (b.price || 0);
                if (sortBy === 'PRICE_DESC') return (b.price || 0) - (a.price || 0);
                return 0;
              });

            if (filtered.length === 0) {
              return (
                <div className="p-12 rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/35 text-center space-y-3">
                  <Search className="w-6 h-6 text-[#A68256] mx-auto" />
                  <p className="font-serif text-xl text-[#1C1917]">
                    Không tìm thấy gói dịch vụ phù hợp với tiêu chí lọc.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-5 py-2 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] cursor-pointer"
                  >
                    Hiển Thị Tất Cả Gói
                  </button>
                </div>
              );
            }

            return filtered.map((pkg, idx) => {
            const isReversed = idx % 2 === 1;
            const prevPkg = idx > 0 ? packages[idx - 1] : null;
            const prevNormSet = new Set(
              (prevPkg ? packageDeliverablesMap.get(prevPkg.id) || [] : []).map(normalizeText)
            );
            const allItems = packageDeliverablesMap.get(pkg.id) || [];
            const grouped = groupDeliverables(allItems);
            const nonEmptyGroupCount =
              (grouped.ekip.length > 0 ? 1 : 0) +
              (grouped.deliverables.length > 0 ? 1 : 0) +
              (grouped.perks.length > 0 ? 1 : 0);
            const useGroupedLayout = nonEmptyGroupCount >= 2 && allItems.length >= 4;

            const badge = getDossierBadge(pkg, idx);
            const isSignature = badge.type === 'signature';
            const tierCode = `TIER 0${idx + 1}`;
            const idealAudience = getIdealAudienceText(pkg, idx);

            const renderBulletItem = (item: string, key: string) => {
              const isNew = Boolean(prevPkg) && !prevNormSet.has(normalizeText(item));
              return (
                <li key={key} className="flex items-start gap-2.5 text-[13px] sm:text-sm leading-relaxed">
                  <span
                    aria-hidden="true"
                    className="text-[#A68256] text-[10px] mt-1.5 shrink-0 select-none"
                  >
                    ✦
                  </span>
                  <span
                    className={
                      isNew
                        ? 'text-[#1C1917] font-medium'
                        : 'text-[#57534E] font-light'
                    }
                  >
                    {item}
                    {isNew && (
                      <span className="ml-2 inline-flex items-center px-1.5 py-0.2 rounded-full bg-[#EFE7DB] border border-[#A68256]/40 text-[9px] uppercase tracking-wider font-semibold text-[#8C6D46] align-middle">
                        Nâng cấp
                      </span>
                    )}
                  </span>
                </li>
              );
            };

            return (
              <motion.article
                key={pkg.id}
                id={pkg.slug}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={LUXURY_VIEWPORT}
                transition={{ duration: 0.75, ease: LUXURY_EASE }}
                className={`scroll-mt-36 rounded-2xl overflow-hidden border transition-colors ${
                  isSignature
                    ? 'bg-[#F7F0E4] border-[#A68256] ring-1 ring-[#A68256]/30 shadow-[0_16px_44px_rgba(166,130,86,0.12)]'
                    : 'bg-[#FDFBF7] border-[#A68256]/25 shadow-[0_10px_32px_rgba(28,25,23,0.03)]'
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  {/* ARTISTIC PORTRAIT COLUMN (aspect-[4/5], object-[50%_18%]) */}
                  {(() => {
                    const galleryImages = packageGalleryMap.get(pkg.id) || [];
                    const canOpenLightbox = galleryImages.length > 0;
                    const openPkgLightbox = () => {
                      if (!canOpenLightbox) return;
                      setLightboxState({
                        packageName: pkg.name,
                        images: galleryImages,
                        initialIndex: 0,
                      });
                    };

                    return (
                      <div
                        className={`lg:col-span-5 relative aspect-[4/5] lg:aspect-auto lg:min-h-[480px] overflow-hidden bg-[#1E1C1A] group ${
                          isReversed ? 'lg:order-2' : 'lg:order-1'
                        }`}
                      >
                        {pkg.coverImage ? (
                          <ProgressiveImage
                            src={pkg.coverImage}
                            alt={`Gói dịch vụ cưới ${pkg.name} — PlusMoments`}
                            priority={idx === 0}
                            aspectRatio="4/5"
                            objectPosition="object-[50%_18%]"
                            sizes="(max-width: 1024px) 96vw, 480px"
                            onClick={canOpenLightbox ? openPkgLightbox : undefined}
                            className={`w-full h-full ${canOpenLightbox ? 'cursor-zoom-in' : ''}`}
                            imageClassName="w-full h-full object-cover object-[50%_18%] group-hover:scale-[1.03] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-serif italic text-[#A8A29E]">
                            PlusMoments Atelier
                          </div>
                        )}

                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/50 via-transparent to-transparent"
                        />

                        {/* Tier Stamp Top-Left */}
                        <span className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full bg-[#12100E]/75 backdrop-blur-md border border-[#D4B996]/35 text-[10px] font-mono uppercase tracking-[0.22em] text-[#FAF7F2] pointer-events-none">
                          {tierCode}
                        </span>

                        {/* Flagship Badge Top-Right */}
                        {badge.type && (
                          <span
                            className={`absolute top-4 right-4 z-10 px-3.5 py-1 rounded-full text-[10px] uppercase tracking-[0.2em] font-semibold backdrop-blur-md pointer-events-none ${
                              badge.type === 'signature'
                                ? 'bg-[#A68256] text-[#FAF7F2] border border-[#E5C99B]/60 shadow-md'
                                : 'bg-[#1C1917]/90 text-[#E5C99B] border border-[#A68256]/55'
                            }`}
                          >
                            {badge.label}
                          </span>
                        )}

                        {/* Fullscreen Gallery & Cinema Film Trigger Pills Bottom-Right */}
                        {(canOpenLightbox || (Array.isArray(pkg.videoLinks) && pkg.videoLinks.some((v) => v?.driveUrl?.trim()))) && (
                          <div className="absolute bottom-4 right-4 left-4 z-20 flex flex-wrap items-center justify-end gap-2 pointer-events-none">
                            {Array.isArray(pkg.videoLinks) &&
                              pkg.videoLinks.find((v) => v?.driveUrl?.trim()) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const firstVideo = pkg.videoLinks?.find((v) =>
                                      v?.driveUrl?.trim()
                                    );
                                    if (!firstVideo) return;
                                    setVideoModalState({
                                      packageName: pkg.name,
                                      video: firstVideo,
                                      coverImage: pkg.coverImage,
                                    });
                                  }}
                                  aria-label={`Xem thước phim kỷ niệm gói ${pkg.name}`}
                                  className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#A68256]/95 hover:bg-[#8E6D45] border border-[#E5C99B]/60 backdrop-blur-md text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-lg"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                                  <span>Xem Thước Phim</span>
                                </button>
                              )}

                            {canOpenLightbox && (
                              <button
                                type="button"
                                onClick={openPkgLightbox}
                                aria-label={`Xem toàn màn hình ${galleryImages.length} ảnh mẫu gói ${pkg.name}`}
                                className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#141210]/80 hover:bg-[#A68256] border border-[#D4B996]/45 hover:border-[#E5C99B] backdrop-blur-md text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-lg"
                              >
                                <Maximize2 className="w-3.5 h-3.5 text-[#D4B996] group-hover:text-[#FAF7F2]" />
                                <span>
                                  {galleryImages.length > 1
                                    ? `Xem ${galleryImages.length} Ảnh Mẫu`
                                    : 'Xem Toàn Màn Hình'}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* EDITORIAL DOSSIER CONTENT COLUMN */}
                  <div
                    className={`lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-between space-y-6 ${
                      isReversed ? 'lg:order-1' : 'lg:order-2'
                    }`}
                  >
                    <div className="space-y-5">
                      {/* Tier Label & Display Title */}
                      <div className="space-y-2 pb-5 border-b border-[#A68256]/22">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
                            ✦ {tierCode} • BESPOKE COLLECTION
                          </span>
                          {isSignature && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#A68256]/15 border border-[#A68256]/35 text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8C6D46]">
                              Được Dâu Rể Lựa Chọn Nhiều Nhất
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-baseline justify-between gap-3">
                          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917] leading-[1.15]">
                            <Link
                              href={`/bang-gia/${pkg.slug}`}
                              className="hover:text-[#8C6D46] transition-colors"
                            >
                              {pkg.name}
                            </Link>
                          </h2>

                          {pkg.price > 0 && (
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="font-serif text-xl sm:text-2xl text-[#1C1917]">
                                {formatVnd(pkg.price)}
                              </span>
                              {pkg.originalPrice && pkg.originalPrice > pkg.price && (
                                <>
                                  <span className="text-xs sm:text-sm text-[#78716C] line-through">
                                    {formatVnd(pkg.originalPrice)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#A68256]/15 border border-[#A68256]/35 text-[10px] font-semibold text-[#8C6D46]">
                                    -{Math.round(((pkg.originalPrice - pkg.price) / pkg.originalPrice) * 100)}%
                                  </span>
                                </>
                              )}
                            </div>
                          )}
                        </div>

                        <p className="font-serif italic text-sm sm:text-[15px] text-[#8C6D46] leading-relaxed">
                          {idealAudience}
                        </p>
                      </div>

                      {/* Progressive Value Inheritance Lead-In (Tier 02+) */}
                      {prevPkg && (
                        <div className="px-4 py-2.5 rounded-xl bg-[#EFE7DB]/85 border border-[#A68256]/28 text-xs sm:text-[13px] text-[#8C6D46] font-medium">
                          ✦ Kế thừa trọn vẹn gói{' '}
                          <strong className="font-semibold text-[#1C1917]">
                            {prevPkg.name}
                          </strong>{' '}
                          &amp; nâng cấp thêm:
                        </div>
                      )}

                      {/* Grouped or Structured Real Deliverables */}
                      {allItems.length > 0 && (
                        useGroupedLayout ? (
                          <div className="space-y-5">
                            {grouped.ekip.length > 0 && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] font-semibold text-[#1C1917]">
                                  <Camera className="w-3.5 h-3.5 text-[#A68256]" />
                                  <span>Nhân Sự &amp; Thiết Bị Ekip</span>
                                </div>
                                <ul className="space-y-1.5 pl-1">
                                  {grouped.ekip.map((item, i) =>
                                    renderBulletItem(item, `ekip-${i}`)
                                  )}
                                </ul>
                              </div>
                            )}

                            {grouped.deliverables.length > 0 && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] font-semibold text-[#1C1917]">
                                  <BookOpen className="w-3.5 h-3.5 text-[#A68256]" />
                                  <span>Sản Phẩm Bàn Giao</span>
                                </div>
                                <ul className="space-y-1.5 pl-1">
                                  {grouped.deliverables.map((item, i) =>
                                    renderBulletItem(item, `deliv-${i}`)
                                  )}
                                </ul>
                              </div>
                            )}

                            {grouped.perks.length > 0 && (
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] font-semibold text-[#1C1917]">
                                  <Wand2 className="w-3.5 h-3.5 text-[#A68256]" />
                                  <span>Đặc Quyền Hậu Kỳ &amp; Trải Nghiệm</span>
                                </div>
                                <ul className="space-y-1.5 pl-1">
                                  {grouped.perks.map((item, i) =>
                                    renderBulletItem(item, `perk-${i}`)
                                  )}
                                </ul>
                              </div>
                            )}
                          </div>
                        ) : (
                          <ul className="space-y-2.5">
                            {allItems.map((item, i) =>
                              renderBulletItem(item, `item-${i}`)
                            )}
                          </ul>
                        )
                      )}
                    </div>

                    {/* Bespoke CTAs + Cart Booking Bag + Detail & Reviews Link */}
                    <div className="pt-6 border-t border-[#A68256]/20 space-y-3">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleAddToCart(pkg)}
                          className={`luxury-cta-shimmer flex-1 py-3.5 px-6 rounded-full text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                            isSignature
                              ? 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2]'
                              : 'bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2]'
                          }`}
                        >
                          {justAddedId === pkg.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>Đã Thêm Vào Giỏ Dịch Vụ</span>
                            </>
                          ) : hasItem(pkg.id) ? (
                            <>
                              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                              <span>Thêm Lại Vào Giỏ ({pkg.name})</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                              <span>Chọn Gói {pkg.name} Vào Giỏ ✦</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setConsultPackageName(pkg.name)}
                          className="py-3.5 px-6 rounded-full bg-[#FAF7F2] hover:bg-[#EFE7DB] border border-[#A68256]/45 text-[#1C1917] text-xs uppercase tracking-[0.14em] font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#A68256]" />
                          <span>Tư Vấn Concept</span>
                        </button>
                      </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          <Link
                            href={`/bang-gia/${pkg.slug}`}
                            className="inline-flex items-center gap-1.5 text-[#8C6D46] hover:text-[#1C1917] font-medium transition-colors"
                          >
                            <Star className="w-3.5 h-3.5 text-[#A68256]" />
                            <span>Xem Chi Tiết Gói &amp; Đánh Giá Khách Hàng</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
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
                                })
                              }
                              className={`inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isWishlisted(pkg.id)
                                  ? 'text-rose-600 font-medium'
                                  : 'text-[#57534E] hover:text-rose-600'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  isWishlisted(pkg.id) ? 'fill-current' : ''
                                }`}
                              />
                              <span>{isWishlisted(pkg.id) ? 'Đã Lưu' : 'Lưu Yêu Thích'}</span>
                            </button>

                            <Link
                              href="/checkout"
                              className="text-[#57534E] hover:text-[#1C1917] underline underline-offset-4 transition-colors"
                            >
                              Đi tới Giỏ Dịch Vụ →
                            </Link>
                          </div>
                        </div>
                    </div>
                  </div>
                </div>
              </motion.article>
            );
          });
          })()
        )}
      </section>

      {/* ================================================================= */}
      {/* 4. FULL INTERACTIVE COMPARISON MATRIX WITH DIFF TOGGLE            */}
      {/* ================================================================= */}
      {packages.length >= 2 && (
        <section
          id="bang-so-sanh"
          className="bg-[#EFE7DB]/65 border-y border-[#A68256]/22 py-16 md:py-24 scroll-mt-36"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
                <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
                <span>✦ Ma Trận Đối Chiếu Minh Bạch</span>
                <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917]">
                So Sánh Chi Tiết Quyền Lợi Từng Gói
              </h2>
              <p className="text-sm text-[#57534E] font-light">
                Bật nút lọc điểm khác biệt để nhìn rõ ngay sự nâng cấp giữa các hạng gói từ TIER 01 đến TIER 05.
              </p>
            </div>

            <FullComparisonMatrix
              packages={packages}
              onConsult={(pkg) => setConsultPackageName(pkg.name)}
            />
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 5. 4-STEP BESPOKE WORKFLOW (WARM SAND #F3EDE4)                    */}
      {/* ================================================================= */}
      <section
        id="quy-trinh"
        className="bg-[#F3EDE4]/80 border-b border-[#A68256]/20 py-16 md:py-24 scroll-mt-36"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>✦ Quy Trình Đồng Hành Tận Tâm</span>
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917]">
              Hành Trình 4 Bước Cùng PlusMoments
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {WORKFLOW_STEPS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={LUXURY_VIEWPORT}
                transition={{
                  duration: 0.65,
                  delay: idx * 0.08,
                  ease: LUXURY_EASE,
                }}
                className="p-7 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/22 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <span className="font-serif text-3xl text-[#A68256]/80 font-light block">
                    {item.step}
                  </span>
                  <div className="w-8 h-px bg-[#D4B996]" aria-hidden="true" />
                  <h3 className="font-serif text-xl font-normal text-[#1C1917] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 6. EDITORIAL FAQ ACCORDION                                        */}
      {/* ================================================================= */}
      {faqs.length > 0 && (
        <section
          id="faq-cuoi"
          className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 scroll-mt-36 space-y-10"
        >
          <div className="text-center space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>✦ Giải Đáp Cho Dâu Rể</span>
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917]">
              Câu Hỏi Thường Gặp
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={idx}
                  className="rounded-xl bg-[#FDFBF7] border border-[#A68256]/22 overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#F3EDE4]/45 transition-colors"
                  >
                    <span className="font-serif text-base sm:text-lg font-normal text-[#1C1917] leading-snug">
                      {faq.question}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.32, ease: LUXURY_EASE }}
                      className="w-7 h-7 rounded-full border border-[#A68256]/30 flex items-center justify-center text-[#A68256] shrink-0"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.35, ease: LUXURY_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="px-6 pb-5 pt-1 text-xs sm:text-sm text-[#57534E] font-light leading-[1.85] border-t border-[#A68256]/12">
                          {faq.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 7. PERSONALIZED CONSULTATION BANNER AT BOTTOM                     */}
      {/* ================================================================= */}
      <section
        id="tu-van-goi"
        className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 scroll-mt-36"
      >
        <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 p-8 sm:p-12 shadow-[0_14px_45px_rgba(28,25,23,0.04)] space-y-6">
          <div className="text-center space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Private Atelier Consultation</span>
            </span>
            <h2 className="font-serif text-2xl sm:text-4xl font-normal text-[#1C1917] leading-tight">
              Nhận Đề Xuất Gói Phù Hợp Nhất Cho Ngày Cưới Của Hai Bạn
            </h2>
            <ChampagneDivider className="mx-auto max-w-[100px]" />
            <p className="text-xs sm:text-sm text-[#57534E] font-light max-w-lg mx-auto leading-relaxed">
              Chia sẻ ngày cưới dự kiến, địa điểm tổ chức và quy mô tiệc — chuyên viên PlusMoments sẽ gửi bản đề xuất gói chi tiết, lịch trình gợi ý và trọn bộ album thực tế tương ứng.
            </p>
          </div>

          <ConsultationForm />
        </div>
      </section>

      {/* PRE-FILLED CONSULTATION MODAL */}
      {consultPackageName && (
        <ConsultationModal
          isOpen={Boolean(consultPackageName)}
          onClose={() => setConsultPackageName(null)}
          title={`Nhận Báo Giá Gói ${consultPackageName}`}
          subtitle={`Để lại thông tin để chuyên viên PlusMoments gửi báo giá chi tiết và lịch trình đề xuất cho gói "${consultPackageName}".`}
          defaultPackage={consultPackageName}
        />
      )}

      {/* HAUTE COUTURE FULLSCREEN GALLERY LIGHTBOX */}
      {lightboxState && (
        <CouturePackageLightbox
          isOpen={Boolean(lightboxState)}
          onClose={() => setLightboxState(null)}
          images={lightboxState.images}
          initialIndex={lightboxState.initialIndex}
          packageName={lightboxState.packageName}
          onConsult={() => {
            const targetName = lightboxState.packageName;
            setLightboxState(null);
            setConsultPackageName(targetName);
          }}
        />
      )}

      {/* CINEMATIC MOBILE-FIRST VIDEO MODAL */}
      {videoModalState && (
        <CinematicVideoModal
          isOpen={Boolean(videoModalState)}
          onClose={() => setVideoModalState(null)}
          video={videoModalState.video}
          packageName={videoModalState.packageName}
          coverImage={videoModalState.coverImage}
          onConsult={() => {
            const targetName = videoModalState.packageName;
            setVideoModalState(null);
            setConsultPackageName(targetName);
          }}
        />
      )}
    </div>
  );
}

export default BespokePricingAtelier;
