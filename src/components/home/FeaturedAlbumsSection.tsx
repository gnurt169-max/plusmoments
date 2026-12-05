'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { CinematicCurtainReveal, MagneticWrap } from '@/components/motion/LuxuryPrimitives';
import { LUXURY_EASE } from '@/lib/motion-tokens';

export interface FeaturedAlbumItem {
  id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  coupleNames?: string | null;
  concept?: string | null;
  location?: string | null;
  coverImage?: string | null;
  photoCount?: number;
  photos?: { url: string }[];
  media?: { url: string }[];
  blurDataUrl?: string | null;
}

interface FeaturedAlbumsSectionProps {
  albums: FeaturedAlbumItem[];
  totalAlbumsCount?: number;
}

interface ConceptCategory {
  id: string;
  label: string;
  matcher: (album: FeaturedAlbumItem) => boolean;
}

// Bảng tiêu chuẩn phân loại concept ảnh cưới
const CATEGORIES: ConceptCategory[] = [
  {
    id: 'all',
    label: 'Tất Cả',
    matcher: () => true,
  },
  {
    id: 'pre-wedding',
    label: 'Pre-Wedding',
    matcher: (album) => {
      const c = (album.concept || '').toLowerCase();
      const t = (album.title || '').toLowerCase();
      return (
        c.includes('pre') ||
        c.includes('ngoại cảnh') ||
        c.includes('outdoor') ||
        c.includes('cinematic') ||
        t.includes('pre-wedding') ||
        t.includes('pre wedding')
      );
    },
  },
  {
    id: 'le-gia-tien',
    label: 'Lễ Gia Tiên',
    matcher: (album) => {
      const c = (album.concept || '').toLowerCase();
      const t = (album.title || '').toLowerCase();
      return (
        c.includes('gia tiên') ||
        c.includes('gia tien') ||
        c.includes('lễ') ||
        c.includes('truyền thống') ||
        t.includes('gia tiên') ||
        t.includes('gia tien')
      );
    },
  },
  {
    id: 'tiec-cuoi',
    label: 'Tiệc Cưới',
    matcher: (album) => {
      const c = (album.concept || '').toLowerCase();
      const t = (album.title || '').toLowerCase();
      return (
        c.includes('tiệc') ||
        c.includes('tiec') ||
        c.includes('phóng sự') ||
        c.includes('phong su') ||
        c.includes('reception') ||
        t.includes('tiệc') ||
        t.includes('phóng sự')
      );
    },
  },
  {
    id: 'studio',
    label: 'Studio',
    matcher: (album) => {
      const c = (album.concept || '').toLowerCase();
      const t = (album.title || '').toLowerCase();
      return (
        c.includes('studio') ||
        c.includes('editorial') ||
        t.includes('studio')
      );
    },
  },
];

function getMediumImageUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '/placeholder.jpg';
  const clean = url.trim();
  if (!clean) return '/placeholder.jpg';
  if (clean.includes('-md.webp')) return clean;
  if (clean.endsWith('.webp')) {
    return clean.replace(/\.webp$/, '-md.webp');
  }
  return clean;
}

function getCoverImageSrc(album?: FeaturedAlbumItem | null): string {
  if (!album) return '/placeholder.jpg';
  const raw =
    (typeof album.coverImage === 'string' && album.coverImage.trim() ? album.coverImage.trim() : null) ||
    album.photos?.[0]?.url ||
    album.media?.[0]?.url ||
    '/placeholder.jpg';
  return getMediumImageUrl(raw);
}

function getMetaRight(album: FeaturedAlbumItem): string {
  if (typeof album.photoCount === 'number' && album.photoCount > 0) {
    if (album.location?.trim()) {
      return `${album.photoCount} ẢNH • ${album.location.trim()}`;
    }
    return `${album.photoCount} ẢNH`;
  }
  return (album.location || 'VIỆT NAM').trim();
}

export function FeaturedAlbumsSection({
  albums = [],
  totalAlbumsCount = 0,
}: FeaturedAlbumsSectionProps) {
  const [activeTab, setActiveTab] = useState<string>('all');

  // Lọc chỉ giữ lại các Tab có ít nhất 1 bộ sưu tập (tự động ẩn tab rỗng)
  const availableCategories = useMemo(() => {
    return CATEGORIES.filter((cat) => {
      if (cat.id === 'all') return true;
      return albums.some(cat.matcher);
    });
  }, [albums]);

  // Giới hạn tinh tuyển ĐÚNG 3 bộ sưu tập nổi bật nhất trên Trang Chủ
  const displayedAlbums = useMemo(() => {
    const currentCat =
      availableCategories.find((c) => c.id === activeTab) || availableCategories[0];
    const filtered =
      !currentCat || currentCat.id === 'all'
        ? albums
        : albums.filter(currentCat.matcher);
    return filtered.slice(0, 3);
  }, [albums, activeTab, availableCategories]);

  if (!albums || albums.length === 0) {
    return (
      <div className="text-center py-12 text-xs text-charcoal-600">
        Đang cập nhật các bộ sưu tập mới...
      </div>
    );
  }

  return (
    <div className="space-y-8 sm:space-y-12">
      {/* =========================================================================
          1. BỘ LỌC CONCEPT NHẸ NHÀNG (TỰ ĐỘNG ẨN CÁC TAB KHÔNG CÓ DỮ LIỆU)
      ========================================================================= */}
      {availableCategories.length > 2 && (
        <div className="flex flex-nowrap items-center overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2 px-5 -mx-5 md:mx-0 md:px-0 md:flex-wrap md:justify-center md:overflow-visible sm:gap-2.5">
          {availableCategories.map((cat) => {
            const isActive = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveTab(cat.id)}
                className={`relative shrink-0 snap-start whitespace-nowrap min-h-[44px] md:min-h-0 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-[13px] font-sans tracking-[0.14em] uppercase transition-colors duration-300 cursor-pointer ${
                  isActive
                    ? 'text-[#E5C585] font-medium'
                    : 'bg-[#F5F2EB] text-stone-600 hover:text-stone-900 hover:bg-[#EAE4DC]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="homeFeaturedConceptTab"
                    transition={{ duration: 0.45, ease: LUXURY_EASE }}
                    className="absolute inset-0 rounded-full bg-[#1C1917] shadow-sm -z-0"
                  />
                )}
                <span className="relative z-10">{cat.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* =========================================================================
          2. CURATED EXHIBITION GRID — BẤT ĐỐI XỨNG PHÒNG TRANH & PORTRAIT-SAFE
          - Card #0 (Cột trái / thẻ đứng): aspect-[4/5] + object-[50%_18%]
          - Card #1 (Cột phải / thẻ ngang cân đối): aspect-[4/3] + object-[50%_18%] (không dùng 16:9/16:10 dẹt gây cắt đầu)
          - Card #2 (Thẻ ngang lớn phía dưới): aspect-[4/3] md:aspect-[16/10] + object-[50%_20%]
          - Chú thích phòng tranh tối giản: Eyebrow Concept + Tên cặp đôi/Tiêu đề Serif + gạch mảnh vàng đồng mở rộng khi hover
      ========================================================================= */}
      <div className="group/gallery grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12 items-start">
        {displayedAlbums.map((album, idx) => {
          const coverSrc = getCoverImageSrc(album);
          const isSignature = idx === 0;
          const isBottomHero = idx === 2 && displayedAlbums.length === 3;
          const isRightCard = idx === 1;

          const colSpanClass =
            idx === 0
              ? 'md:col-span-5'
              : idx === 1
              ? 'md:col-span-7 md:mt-10'
              : 'md:col-span-10 md:col-start-2';

          const aspectClass = isBottomHero
            ? 'aspect-[4/3] md:aspect-[16/10]'
            : isRightCard
            ? 'aspect-[4/3]'
            : 'aspect-[4/5]';

          const aspectRatioProp = isBottomHero
            ? '16/10'
            : isRightCard
            ? '4/3'
            : '4/5';

          const focalPosition = isBottomHero ? 'object-[50%_20%]' : 'object-[50%_18%]';

          return (
            <div
              key={album.id || idx}
              className={`${colSpanClass} w-full block transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:group-hover/gallery:opacity-85 md:hover:!opacity-100`}
            >
              <Link
                href={`/bo-suu-tap/${album.slug}`}
                className="block group/card"
              >
                {/* Khung ảnh triển lãm nghệ thuật rounded-sm + Cinematic Curtain Reveal */}
                <CinematicCurtainReveal
                  delay={idx * 0.12}
                  className={`relative w-full ${aspectClass} rounded-sm bg-[#F3EDE4] border border-[#A68256]/22 transition-colors duration-500 group-hover/card:border-[#A68256]/55`}
                >
                  <div className="relative w-full h-full">
                    <ProgressiveImage
                      src={coverSrc}
                      alt={album.title}
                      aspectRatio={aspectRatioProp}
                      aspectClassName={aspectClass}
                      orientation={idx === 0 ? 'portrait' : 'landscape'}
                      objectPosition={focalPosition}
                      priority={idx < 3}
                      sizes={
                        isBottomHero
                          ? '(max-width: 768px) 100vw, 80vw'
                          : isRightCard
                          ? '(max-width: 768px) 100vw, 58vw'
                          : '(max-width: 768px) 100vw, 42vw'
                      }
                      className="w-full h-full"
                      imageClassName={`object-cover w-full h-full ${focalPosition} group-hover/card:scale-105 transition-transform duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)] select-none`}
                    />

                    {/* Lớp phủ gradient ấm tinh tế + nhãn Khám phá câu chuyện → khi hover */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#181512]/70 via-[#181512]/15 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none z-10 flex items-end p-5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] font-medium text-[#FAF7F2] translate-y-2 group-hover/card:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
                        <span>Khám phá câu chuyện</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#D4B996]" />
                      </span>
                    </div>

                    {/* Huy hiệu tinh tế cho tác phẩm tiêu điểm */}
                    {isSignature && (
                      <div className="absolute top-3.5 left-3.5 bg-[#181512]/70 backdrop-blur-md text-[#D4B996] text-[10px] font-sans font-medium tracking-[0.22em] uppercase px-3 py-1 rounded-sm border border-[#D4B996]/40 flex items-center gap-1.5 z-10 pointer-events-none">
                        <span>✦</span>
                        <span>Signature Story</span>
                      </div>
                    )}
                  </div>
                </CinematicCurtainReveal>

                {/* Museum Placard Caption tối giản bên dưới tác phẩm */}
                <div className="mt-4 text-left space-y-1.5">
                  <p className="text-[11px] font-sans uppercase tracking-[0.22em] text-[#8C8275] font-medium">
                    ✦ {album.concept || 'Editorial Wedding'}
                    {album.coupleNames ? ` • ${album.coupleNames}` : ''}
                  </p>

                  <h3 className="font-serif text-xl lg:text-2xl font-normal text-[#1C1917] leading-[1.2] group-hover/card:text-[#A68256] transition-colors duration-300 line-clamp-2">
                    {album.title}
                  </h3>

                  {/* Đường gạch mảnh vàng đồng mở rộng khi rê chuột */}
                  <div className="pt-1">
                    <span className="block h-px w-full bg-[#A68256]/20 relative overflow-hidden">
                      <span className="absolute inset-y-0 left-0 w-full bg-[#A68256] origin-left scale-x-0 group-hover/card:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" />
                    </span>
                  </div>
                </div>
              </Link>
            </div>
          );
        })}
      </div>

      {/* =========================================================================
          3. NÚT CTA CUỐI KHU VỰC — MAGNETIC CHAMPAGNE DẪN SANG /BO-SUU-TAP
      ========================================================================= */}
      <div className="mt-12 sm:mt-16 text-center">
        <MagneticWrap maxOffset={4}>
          <Link
            href="/bo-suu-tap"
            className="luxury-cta-shimmer inline-flex items-center gap-3 px-8 sm:px-10 py-3.5 sm:py-4 rounded-full text-xs sm:text-[13px] font-medium tracking-[0.2em] uppercase border border-[#C5A070] text-[#8C6D46] bg-transparent hover:bg-[#1C1917] hover:text-[#E5C585] hover:border-[#1C1917] active:scale-95 transition-all duration-300 shadow-sm hover:shadow-lg cursor-pointer group"
          >
            <span>
              Khám Phá Toàn Bộ Bộ Sưu Tập {totalAlbumsCount ? `(${totalAlbumsCount})` : ''}
            </span>
            <ArrowRight className="w-4 h-4 text-[#C5A070] group-hover:text-[#E5C585] transform group-hover:translate-x-1 transition-transform" />
          </Link>
        </MagneticWrap>
      </div>
    </div>
  );
}

export default FeaturedAlbumsSection;
