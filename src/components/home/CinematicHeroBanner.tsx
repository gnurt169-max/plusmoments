'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { ScrollCue } from '@/components/ui/ScrollCue';
import { EditorialLineReveal, MagneticWrap } from '@/components/motion/LuxuryPrimitives';
import { LUXURY_EASE } from '@/lib/motion-tokens';

export interface HeroStatItem {
  label: string;
  value: string;
}

export interface CinematicHeroBannerProps {
  heroBanner?: string;
  heroBadge?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  slides?: string[];
  stats?: HeroStatItem[];
  heroFloatingImages?: string[];
}

interface FloatingSlotConfig {
  desktop: string;
  baseRotation: number;
  swayDuration: string;
  swayDelay: string;
  aspectRatio: string;
  zIndex: string;
  opacityClass?: string;
}

// =============================================================================
// BẢNG TỌA ĐỘ ĐỐI XỨNG DESKTOP THEO TỪNG QUY MÔ SỐ LƯỢNG ẢNH ADMIN CHỌN
// =============================================================================

// MẪU 1: Áp dụng khi Admin chọn 1 đến 4 ảnh (4 khung lớn đối xứng 2 trái - 2 phải ôm sát trung tâm)
const SLOTS_4: FloatingSlotConfig[] = [
  // 0. Cánh trái: Góc trên trái (Khung chính lớn)
  {
    desktop: 'top-[10%] lg:top-[12%] left-[3%] lg:left-[5%] w-44 sm:w-52 xl:w-64',
    baseRotation: -5.0,
    swayDuration: '5.2s',
    swayDelay: '0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-12',
  },
  // 1. Cánh trái: Góc dưới trái (Khung chính lớn)
  {
    desktop: 'bottom-[10%] lg:bottom-[12%] left-[4%] lg:left-[7%] w-44 sm:w-52 xl:w-64',
    baseRotation: 4.5,
    swayDuration: '5.8s',
    swayDelay: '0.4s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-12',
  },
  // 2. Cánh phải: Góc trên phải (Khung chính lớn)
  {
    desktop: 'top-[10%] lg:top-[12%] right-[3%] lg:right-[5%] w-44 sm:w-52 xl:w-64',
    baseRotation: 5.0,
    swayDuration: '5.5s',
    swayDelay: '0.2s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-12',
  },
  // 3. Cánh phải: Góc dưới phải (Khung chính lớn)
  {
    desktop: 'bottom-[10%] lg:bottom-[12%] right-[4%] lg:right-[7%] w-44 sm:w-52 xl:w-64',
    baseRotation: -4.5,
    swayDuration: '6.1s',
    swayDelay: '0.8s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-12',
  },
];

// MẪU 2: Áp dụng khi Admin chọn 5 hoặc 6 ảnh (3 cánh trái + 3 cánh phải xếp tầng so le hài hòa)
const SLOTS_6: FloatingSlotConfig[] = [
  // 0. Cánh trái: Góc trên ngoài
  {
    desktop: 'top-[7%] left-[1.5%] lg:left-[2.5%] w-36 sm:w-44 xl:w-56',
    baseRotation: -5.5,
    swayDuration: '5.2s',
    swayDelay: '0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-12',
  },
  // 1. Cánh trái: Giữa trong (so le lấp khoảng trống)
  {
    desktop: 'top-[42%] -translate-y-1/2 left-[9%] sm:left-[11%] lg:left-[13%] w-30 sm:w-38 xl:w-48',
    baseRotation: 3.2,
    swayDuration: '5.7s',
    swayDelay: '0.4s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-11',
    opacityClass: 'opacity-95',
  },
  // 2. Cánh trái: Góc dưới ngoài
  {
    desktop: 'bottom-[6%] left-[1.5%] lg:left-[2.5%] w-38 sm:w-46 xl:w-58',
    baseRotation: 4.8,
    swayDuration: '6.1s',
    swayDelay: '0.8s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-12',
  },
  // 3. Cánh phải: Góc trên ngoài
  {
    desktop: 'top-[7%] right-[1.5%] lg:right-[2.5%] w-36 sm:w-44 xl:w-56',
    baseRotation: 5.5,
    swayDuration: '5.6s',
    swayDelay: '0.3s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-12',
  },
  // 4. Cánh phải: Giữa trong (so le lấp khoảng trống)
  {
    desktop: 'top-[42%] -translate-y-1/2 right-[9%] sm:right-[11%] lg:right-[13%] w-30 sm:w-38 xl:w-48',
    baseRotation: -3.2,
    swayDuration: '6.3s',
    swayDelay: '0.7s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-11',
    opacityClass: 'opacity-95',
  },
  // 5. Cánh phải: Góc dưới ngoài
  {
    desktop: 'bottom-[6%] right-[1.5%] lg:right-[2.5%] w-38 sm:w-46 xl:w-58',
    baseRotation: -4.8,
    swayDuration: '5.8s',
    swayDelay: '1.1s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-12',
  },
];

// MẪU 3: Áp dụng khi Admin chọn 7, 8 (hoặc tới 10) ảnh (4 cánh trái + 4 cánh phải xếp tầng có chiều sâu)
const SLOTS_8_PLUS: FloatingSlotConfig[] = [
  // 0. Cánh trái: Góc trên ngoài
  {
    desktop: 'top-[6%] left-[1.5%] lg:left-[2.5%] w-34 sm:w-42 xl:w-52',
    baseRotation: -5.5,
    swayDuration: '5.2s',
    swayDelay: '0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-12',
  },
  // 1. Cánh trái: Trên trong (so le)
  {
    desktop: 'top-[16%] left-[13%] sm:left-[14%] lg:left-[16%] w-28 sm:w-34 xl:w-44',
    baseRotation: 3.2,
    swayDuration: '5.7s',
    swayDelay: '0.4s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-11',
    opacityClass: 'opacity-95',
  },
  // 2. Cánh trái: Dưới trong (so le)
  {
    desktop: 'bottom-[18%] left-[12%] sm:left-[13%] lg:left-[15%] w-28 sm:w-34 xl:w-44',
    baseRotation: -2.8,
    swayDuration: '6.1s',
    swayDelay: '0.8s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-11',
    opacityClass: 'opacity-95',
  },
  // 3. Cánh trái: Góc dưới ngoài
  {
    desktop: 'bottom-[5%] left-[1.5%] lg:left-[2.5%] w-36 sm:w-44 xl:w-56',
    baseRotation: 5.0,
    swayDuration: '5.4s',
    swayDelay: '1.2s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-12',
  },
  // 4. Cánh phải: Góc trên ngoài
  {
    desktop: 'top-[6%] right-[1.5%] lg:right-[2.5%] w-34 sm:w-42 xl:w-52',
    baseRotation: 5.5,
    swayDuration: '5.9s',
    swayDelay: '0.3s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-12',
  },
  // 5. Cánh phải: Trên trong (so le)
  {
    desktop: 'top-[16%] right-[13%] sm:right-[14%] lg:right-[16%] w-28 sm:w-34 xl:w-44',
    baseRotation: -3.2,
    swayDuration: '6.3s',
    swayDelay: '0.7s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-11',
    opacityClass: 'opacity-95',
  },
  // 6. Cánh phải: Dưới trong (so le)
  {
    desktop: 'bottom-[18%] right-[12%] sm:right-[13%] lg:right-[15%] w-28 sm:w-34 xl:w-44',
    baseRotation: 2.8,
    swayDuration: '5.1s',
    swayDelay: '1.0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-11',
    opacityClass: 'opacity-95',
  },
  // 7. Cánh phải: Góc dưới ngoài
  {
    desktop: 'bottom-[5%] right-[1.5%] lg:right-[2.5%] w-36 sm:w-44 xl:w-56',
    baseRotation: -5.0,
    swayDuration: '5.6s',
    swayDelay: '0.2s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-12',
  },
  // 8. Điểm nhấn trên lệch trái (nếu có 9-10 ảnh)
  {
    desktop: 'top-[3%] left-[28%] lg:left-[31%] w-26 sm:w-32 xl:w-40 hidden xl:block',
    baseRotation: 2.0,
    swayDuration: '6.5s',
    swayDelay: '1.4s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[9]',
    opacityClass: 'opacity-80 hover:opacity-100',
  },
  // 9. Điểm nhấn trên lệch phải (nếu có 10 ảnh)
  {
    desktop: 'top-[3%] right-[28%] lg:right-[31%] w-26 sm:w-32 xl:w-40 hidden xl:block',
    baseRotation: -2.0,
    swayDuration: '6.0s',
    swayDelay: '0.5s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[9]',
    opacityClass: 'opacity-80 hover:opacity-100',
  },
];

// Hàm lấy tọa độ Desktop tương ứng theo quy mô tổng số ảnh Admin đã chọn
function getFloatingSlot(index: number, total: number): FloatingSlotConfig {
  if (total <= 4) {
    return SLOTS_4[index] || SLOTS_4[0];
  }
  if (total === 5) {
    // 3 ảnh cánh trái (0, 1, 2) + 2 ảnh cánh phải (3: trên, 5: dưới)
    const mapping5 = [0, 1, 2, 3, 5];
    const slotIdx = mapping5[index] ?? index;
    return SLOTS_6[slotIdx] || SLOTS_6[0];
  }
  if (total === 6) {
    return SLOTS_6[index] || SLOTS_6[0];
  }
  return SLOTS_8_PLUS[index] || SLOTS_8_PLUS[index % SLOTS_8_PLUS.length];
}

// Cấu hình số cột trên Mobile tùy theo số lượng ảnh Admin chọn
function getMobileGridCols(count: number): string {
  if (count <= 2) return 'grid-cols-2 max-w-[260px]';
  if (count === 3) return 'grid-cols-3 max-w-[340px]';
  if (count === 4) return 'grid-cols-2 max-w-[260px]';
  if (count <= 6) return 'grid-cols-3 max-w-[340px]';
  return 'grid-cols-4 max-w-sm';
}

export function CinematicHeroBanner({
  heroBanner,
  heroBadge = 'LUXURY WEDDING PHOTOGRAPHY & FILMS',
  heroTitle = 'Nơi Tình Yêu Trở Thành Tác Phẩm Nghệ Thuật',
  heroSubtitle = 'PlusMoments không đơn thuần chụp lại những tư thế, chúng tôi lưu giữ ánh nhìn say đắm, những cái ôm siết chặt và rung cảm thuần khiết nhất của hai bạn trong từng khung hình điện ảnh.',
  slides = [],
  stats,
  heroFloatingImages = [],
}: CinematicHeroBannerProps) {
  // 1. SINGLE SOURCE OF TRUTH: Chỉ lấy đúng mảng heroFloatingImages được Admin lưu từ /admin/home
  // Lọc trùng tuyệt đối, loại bỏ chuỗi rỗng - KHÔNG tự ý nối thêm ảnh từ albums hay fallback nào khác
  const uniqueFloatingImages = Array.from(
    new Set(
      (heroFloatingImages || [])
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter(Boolean)
    )
  );

  // 2. ẢNH NỀN HERO BANNER SẮC NÉT (Z-0)
  // Ưu tiên heroBanner do Admin cấu hình hoặc slide đầu tiên
  const backgroundBanner = heroBanner?.trim() || (slides && slides.length > 0 ? slides[0]?.trim() : '');

  const [currentSlide, setCurrentSlide] = useState(0);

  // Cinematic auto-rotation chỉ kích hoạt khi Admin cấu hình nhiều slide
  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6500);

    return () => clearInterval(timer);
  }, [slides.length]);

  // Fallback stats list
  const statList: HeroStatItem[] =
    stats && stats.length >= 3
      ? stats
      : [
          { value: '500+', label: 'Cặp Đôi Hạnh Phúc' },
          { value: '100%', label: 'Concept Độc Bản' },
          { value: '4.9 ★', label: 'Hài Lòng Tuyệt Đối' },
        ];

  // Helper to split luxury title into editorial reveal lines with italicized champagne gold highlight
  const renderTitle = () => {
    const raw = heroTitle?.trim() || 'Nơi Tình Yêu Trở Thành Tác Phẩm Nghệ Thuật';
    const highlightPhrase = 'Tác Phẩm Nghệ Thuật';

    if (raw.includes(highlightPhrase)) {
      const parts = raw.split(highlightPhrase);
      const line1 = (parts[0] || '').trim();
      const line2 = (
        <>
          <span className="italic font-light text-[#E5C585] drop-shadow-[0_2px_12px_rgba(229,197,133,0.35)]">
            {highlightPhrase}
          </span>
          {parts[1] ? ` ${parts[1].trim()}` : ''}
        </>
      );
      return (
        <EditorialLineReveal
          immediate
          delay={0.12}
          lines={line1 ? [line1, line2] : [line2]}
        />
      );
    }

    const words = raw.split(/\s+/);
    if (words.length >= 6) {
      const mid = Math.ceil(words.length / 2);
      return (
        <EditorialLineReveal
          immediate
          delay={0.12}
          lines={[words.slice(0, mid).join(' '), words.slice(mid).join(' ')]}
        />
      );
    }

    return <EditorialLineReveal immediate delay={0.12} lines={[raw]} />;
  };

  return (
    <section className="relative w-full min-h-screen md:h-screen md:min-h-[740px] md:max-h-[1050px] flex flex-col md:justify-center justify-between items-center overflow-x-hidden md:overflow-hidden bg-[#14110F] pt-20 md:pt-20 pb-8 md:pb-8 select-none">
      {/* =========================================================================
          1. CRISP CINEMATIC BACKGROUND LAYER (Z-0) - 100% SẮC NÉT, KHÔNG BLUR
      ========================================================================= */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#14110F] pointer-events-none">
        {backgroundBanner ? (
          <div className="relative w-full h-full will-change-transform animate-luxury-ken-burns">
            <Image
              src={backgroundBanner}
              alt="PlusMoments Luxury Wedding Photography"
              fill
              priority
              unoptimized
              sizes="100vw"
              className="object-cover object-center select-none pointer-events-none"
            />
          </div>
        ) : null}
      </div>

      {/* =========================================================================
          2. REFINED CINEMATIC VIGNETTE & AMBIENT GOLD GLOW (Z-10)
          Thay vì làm mờ ảnh nền, chỉ phủ một lớp Vignette & Gradient tối tinh tế
      ========================================================================= */}
      {/* Radial Vignette: giữa sáng vừa đủ để thấy rõ ảnh, rìa ngoài tối dần để tập trung thị giác */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(20,17,15,0.52)_0%,rgba(20,17,15,0.72)_100%)] z-10 pointer-events-none" />

      {/* Gradient chuyển tiếp êm dịu ở đỉnh và đáy */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#14110F]/65 via-transparent to-[#14110F]/85 z-10 pointer-events-none" />

      {/* Ambient Champagne Gold Glow in Center: tôn trọn màu sắc thật của các bức ảnh Admin chọn */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(197,160,89,0.12)_0%,_transparent_65%)] z-10 pointer-events-none" />

      {/* =========================================================================
          3A. DESKTOP FLOATING & SWAYING COLLAGE (HIDDEN ON MOBILE, MD+ ONLY)
          - Phân tầng đối xứng hai bên cánh trái & cánh phải bao quanh cụm chữ trung tâm
          - Hiển thị đúng N ảnh Admin đã chọn, mỗi ảnh xuất hiện đúng 1 lần
      ========================================================================= */}
      {uniqueFloatingImages.length > 0 && (
        <div className="hidden md:block absolute inset-0 z-10 pointer-events-none overflow-hidden">
          {uniqueFloatingImages.map((photoUrl, idx) => {
            const slot = getFloatingSlot(idx, uniqueFloatingImages.length);
            const entranceDelay = `${(0.1 + idx * 0.12).toFixed(2)}s`;

            return (
              <div
                key={`float-photo-desk-${idx}-${photoUrl}`}
                className={`absolute pointer-events-auto ${slot.desktop} ${slot.aspectRatio} ${slot.zIndex} ${slot.opacityClass || ''}`}
                style={{
                  animation: `heroEntrance 0.85s cubic-bezier(0.16, 1, 0.3, 1) ${entranceDelay} forwards`,
                  opacity: 0,
                }}
              >
                {/* Inner Swaying Container with Organic Oscillation */}
                <div
                  className="w-full h-full group transition-transform duration-500 hover:scale-108 hover:z-30 cursor-pointer"
                  style={{
                    animation: `heroGentleSway${idx % 10} ${slot.swayDuration} ease-in-out ${slot.swayDelay} infinite`,
                    transformOrigin: 'center center',
                  }}
                >
                  {/* Luxury Glassmorphic Champagne Bordered Photo Card */}
                  <div className="relative w-full h-full rounded-2xl p-1 sm:p-1.5 bg-white/10 backdrop-blur-md border border-[#C5A059]/40 hover:border-[#E5C585] shadow-2xl hover:shadow-[0_15px_35px_rgba(197,160,89,0.45)] transition-all duration-500 overflow-hidden">
                    <div className="relative w-full h-full rounded-xl overflow-hidden bg-stone-900">
                      <Image
                        src={photoUrl}
                        alt={`Khoảnh khắc cưới PlusMoments #${idx + 1}`}
                        fill
                        unoptimized
                        sizes="(max-width: 1280px) 240px, 320px"
                        className="object-cover object-[50%_20%] select-none transition-transform duration-700 group-hover:scale-108"
                      />

                      {/* Subtle warm shimmer gradient overlay */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-white/10 opacity-60 group-hover:opacity-20 transition-opacity" />

                      {/* Deluxe corner indicator tag showing sequence order #1 -> #N */}
                      <div className="absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-[#E5C585] text-[8px] font-mono font-semibold tracking-wider opacity-0 group-hover:opacity-100 transition-opacity">
                        #{idx + 1}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =========================================================================
          4. CENTER SOFT RADIAL BACKDROP (Z-15) - BẢO VỆ ĐỘ TƯƠNG PHẢN CỦA CHỮ TRÊN DESKTOP
      ========================================================================= */}
      <div className="hidden md:block absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(18,16,14,0.78)_0%,rgba(18,16,14,0.35)_55%,transparent_100%)] z-15 pointer-events-none" />

      {/* =========================================================================
          5. CENTER CONTENT AREA: BADGE, GRAND TITLE, DESCRIPTIONS, CTAS & MOBILE SHOWCASE (Z-20)
      ========================================================================= */}
      <div className="relative z-20 max-w-4xl mx-auto px-4 sm:px-5 text-center flex flex-col items-center my-auto w-full">
        {/* 1. Tagline Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#C5A059]/40 bg-black/60 backdrop-blur-md mb-4 sm:mb-6 shadow-md">
          <span className="text-[#E5C585] text-xs">✦</span>
          <span className="text-[10px] sm:text-[11px] font-sans tracking-[0.22em] text-[#E5C585] uppercase font-semibold">
            {heroBadge}
          </span>
        </div>

        {/* 2. Grand Serif Title with Reserved Space */}
        <div className="min-h-[70px] sm:min-h-[140px] flex items-center justify-center mb-3 sm:mb-5">
          <h1 className="font-serif text-2xl sm:text-5xl lg:text-6xl font-normal text-white tracking-wide leading-[1.25] sm:leading-[1.2] drop-shadow-[0_4px_22px_rgba(0,0,0,0.85)]">
            {renderTitle()}
          </h1>
        </div>

        {/* 3. Emotional Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.32, ease: LUXURY_EASE }}
          className="max-w-2xl text-stone-200 font-sans text-xs sm:text-[15px] font-light leading-relaxed mb-6 sm:mb-10 drop-shadow-md px-2"
        >
          {heroSubtitle}
        </motion.p>

        {/* 4. Dual Call To Action (Magnetic Champagne Primary + Glass Secondary) */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.44, ease: LUXURY_EASE }}
          className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 mb-7 sm:mb-10 w-full sm:w-auto"
        >
          {/* Primary CTA with Magnetic Pull (±4px) & Metallic Champagne Shimmer */}
          <MagneticWrap maxOffset={4} className="w-full sm:w-auto">
            <Link
              href="/bo-suu-tap"
              className="luxury-cta-shimmer group relative w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#A68256] hover:bg-[#8E6D43] text-white text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-400 border border-[#E5C585]/55 shadow-[0_12px_32px_rgba(166,130,86,0.38)] hover:shadow-[0_16px_40px_rgba(197,160,112,0.5)] cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Khám Phá Bộ Sưu Tập</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#FAF7F2] group-hover:translate-x-1 transition-transform duration-300" />
            </Link>
          </MagneticWrap>

          {/* Secondary CTA with Glassmorphic polish */}
          <MagneticWrap maxOffset={3} className="w-full sm:w-auto">
            <Link
              href="/bang-gia"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-[#C5A070]/45 hover:border-[#E5C585] text-white text-xs uppercase tracking-[0.18em] font-medium transition-all duration-300 cursor-pointer shadow-md text-center"
            >
              Liên Hệ Tư Vấn
            </Link>
          </MagneticWrap>
        </motion.div>

        {/* 5. Balanced 3-Column Glassmorphic Social Proof Bar */}
        <div className="w-full max-w-xl mx-auto bg-black/50 backdrop-blur-md border border-white/15 rounded-2xl py-3 sm:py-3.5 px-2 shadow-2xl">
          <div className="grid grid-cols-3 divide-x divide-white/15 text-center">
            <div className="px-2">
              <div className="font-serif text-lg sm:text-2xl text-white font-light tracking-wide">
                {statList[0]?.value}
              </div>
              <div className="text-[9px] sm:text-[11px] tracking-wider uppercase text-stone-300/90 font-medium mt-0.5 truncate">
                {statList[0]?.label}
              </div>
            </div>
            <div className="px-2">
              <div className="font-serif text-lg sm:text-2xl text-white font-light tracking-wide">
                {statList[1]?.value}
              </div>
              <div className="text-[9px] sm:text-[11px] tracking-wider uppercase text-stone-300/90 font-medium mt-0.5 truncate">
                {statList[1]?.label}
              </div>
            </div>
            <div className="px-2">
              <div className="font-serif text-lg sm:text-2xl text-[#E5C585] font-light tracking-wide">
                {statList[2]?.value}
              </div>
              <div className="text-[9px] sm:text-[11px] tracking-wider uppercase text-stone-300/90 font-medium mt-0.5 truncate">
                {statList[2]?.label}
              </div>
            </div>
          </div>
        </div>

        {/* =========================================================================
            6. MOBILE ARTFUL PHOTO SHOWCASE (BLOCK MD:HIDDEN)
            - Render đầy đủ 100% ảnh Admin đã chọn dưới dạng lưới nghệ thuật so le
            - Khung viền kính mảnh, bo góc mềm, độ cao gọn gàng, rung rinh bồng bềnh 60fps
        ========================================================================= */}
        {uniqueFloatingImages.length > 0 && (
          <div className="block md:hidden w-full max-w-sm sm:max-w-md mx-auto mt-6 mb-2 z-20">
            <div className="flex items-center justify-center gap-2 mb-3">
              <div className="h-px w-6 bg-[#C5A059]/40" />
              <span className="text-[10px] font-sans uppercase tracking-[0.2em] text-[#E5C585] font-semibold">
                Khoảnh Khắc Cưới Độc Bản ({uniqueFloatingImages.length})
              </span>
              <div className="h-px w-6 bg-[#C5A059]/40" />
            </div>

            <div className={`grid gap-2 sm:gap-2.5 mx-auto ${getMobileGridCols(uniqueFloatingImages.length)}`}>
              {uniqueFloatingImages.map((photoUrl, idx) => {
                const entranceDelay = `${(0.1 + idx * 0.08).toFixed(2)}s`;
                const swayDuration = `${(5.0 + (idx % 4) * 0.4).toFixed(1)}s`;
                const swayDelay = `${((idx % 5) * 0.25).toFixed(2)}s`;

                return (
                  <div
                    key={`mobile-photo-${idx}-${photoUrl}`}
                    className="relative aspect-[3/4] rounded-xl p-1 bg-white/10 backdrop-blur-sm border border-[#C5A059]/35 shadow-lg overflow-hidden"
                    style={{
                      animation: `heroEntrance 0.7s cubic-bezier(0.16, 1, 0.3, 1) ${entranceDelay} forwards`,
                      opacity: 0,
                    }}
                  >
                    <div
                      className="w-full h-full relative rounded-lg overflow-hidden bg-stone-900"
                      style={{
                        animation: `heroGentleSway${idx % 10} ${swayDuration} ease-in-out ${swayDelay} infinite`,
                        transformOrigin: 'center center',
                      }}
                    >
                      <Image
                        src={photoUrl}
                        alt={`Khoảnh khắc cưới #${idx + 1}`}
                        fill
                        unoptimized
                        sizes="140px"
                        className="object-cover object-[50%_20%] select-none"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-white/10 opacity-50" />
                      <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-[#E5C585] text-[7.5px] font-mono font-semibold">
                        #{idx + 1}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          7. SLIDE INDICATOR BARS (CHỈ HIỂN THỊ KHI CÓ > 1 SLIDE ĐƯỢC CẤU HÌNH) & SCROLL CUE
      ========================================================================= */}
      <div className="relative md:absolute bottom-0 md:bottom-6 inset-x-0 z-20 flex flex-col items-center gap-3 pointer-events-auto mt-6 md:mt-0">
        {slides && slides.length > 1 && (
          <div className="flex items-center justify-center gap-2">
            {slides.map((_, idx) => {
              const isActive = idx === currentSlide;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Xem ảnh slide ${idx + 1}`}
                  className="relative h-1 w-9 sm:w-12 rounded-full overflow-hidden bg-white/25 cursor-pointer touch-manipulation group py-1 -my-1"
                >
                  <span
                    className={`block h-1 rounded-full ${
                      isActive
                        ? 'bg-[#C5A059] w-full animate-[slideProgress_6.5s_linear_forwards]'
                        : 'bg-transparent group-hover:bg-white/40'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Animated Scroll Cue */}
        <ScrollCue label="Scroll to explore" variant="dark" targetId="explore-content" />
      </div>

      {/* Global Embedded Keyframes for Ken Burns, Staggered Reveal and 10 Gentle Floating Sway Motions */}
      <style jsx global>{`
        @keyframes kenBurnsSlow {
          0% {
            transform: scale(1);
          }
          100% {
            transform: scale(1.06);
          }
        }
        @keyframes slideProgress {
          0% {
            width: 0%;
          }
          100% {
            width: 100%;
          }
        }
        @keyframes heroEntrance {
          0% {
            opacity: 0;
            transform: translate3d(0, 26px, 0) scale(0.88);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        @keyframes heroGentleSway0 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-5.0deg);
          }
          50% {
            transform: translate3d(0, -11px, 0) rotate(-2.5deg);
          }
        }
        @keyframes heroGentleSway1 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(4.5deg);
          }
          50% {
            transform: translate3d(0, 10px, 0) rotate(2deg);
          }
        }
        @keyframes heroGentleSway2 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-2.8deg);
          }
          50% {
            transform: translate3d(0, -9px, 0) rotate(-0.5deg);
          }
        }
        @keyframes heroGentleSway3 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(5.0deg);
          }
          50% {
            transform: translate3d(0, 11px, 0) rotate(2.5deg);
          }
        }
        @keyframes heroGentleSway4 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(5.5deg);
          }
          50% {
            transform: translate3d(0, -10px, 0) rotate(3deg);
          }
        }
        @keyframes heroGentleSway5 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-3.2deg);
          }
          50% {
            transform: translate3d(0, 9px, 0) rotate(-1deg);
          }
        }
        @keyframes heroGentleSway6 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(2.8deg);
          }
          50% {
            transform: translate3d(0, -9px, 0) rotate(0.8deg);
          }
        }
        @keyframes heroGentleSway7 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-5.0deg);
          }
          50% {
            transform: translate3d(0, 10px, 0) rotate(-2.5deg);
          }
        }
        @keyframes heroGentleSway8 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(2.0deg);
          }
          50% {
            transform: translate3d(0, -8px, 0) rotate(0deg);
          }
        }
        @keyframes heroGentleSway9 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-2.0deg);
          }
          50% {
            transform: translate3d(0, 8px, 0) rotate(0deg);
          }
        }
      `}</style>
    </section>
  );
}

export default CinematicHeroBanner;
