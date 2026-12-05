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
        <div className="flex items-center justify-center flex-wrap gap-2 sm:gap-2.5">
          {availableCategories.map((cat) => {
            const isActive = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveTab(cat.id)}
                className={`relative px-4 sm:px-5 py-2 rounded-full text-xs sm:text-[13px] font-sans tracking-[0.14em] uppercase transition-colors duration-300 cursor-pointer ${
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
          2. BỐ CỤC ĐỒNG BỘ: 3 CỘT TRIPTYCH TRÊN DESKTOP & XẾP DỌC 1 CỘT TRÊN MOBILE
          - Cinematic Curtain Image Reveal (clip-path + scale 1.08 -> 1 trong 1.1s)
          - Hover: phóng mượt scale(1.05) 0.8s, lớp phủ gradient ấm + "Khám phá câu chuyện →"
          - Soft Focus Hover: giảm nhẹ tương phản các thẻ xung quanh (opacity-85)
      ========================================================================= */}
      <div className="group/gallery grid grid-cols-1 md:grid-cols-3 gap-9 md:gap-8 lg:gap-10">
        {displayedAlbums.map((album, idx) => {
          const coverSrc = getCoverImageSrc(album);
          const metaRight = getMetaRight(album);
          const isSignature = idx === 0;

          return (
            <div
              key={album.id || idx}
              className="w-full block transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:group-hover/gallery:opacity-85 md:hover:!opacity-100"
            >
              <Link
                href={`/bo-suu-tap/${album.slug}`}
                className="block group/card"
              >
                {/* Khung ảnh chân dung với Cinematic Curtain Reveal */}
                <CinematicCurtainReveal
                  delay={idx * 0.12}
                  className="relative w-full aspect-[4/5] md:aspect-[3/4] rounded-xl bg-[#EAE4DC] shadow-sm group-hover/card:shadow-2xl transition-shadow duration-500"
                >
                  <div className="relative w-full h-full">
                    <ProgressiveImage
                      src={coverSrc}
                      alt={album.title}
                      aspectRatio="3/4"
                      aspectClassName="aspect-[4/5] md:aspect-[3/4]"
                      orientation="portrait"
                      objectPosition="object-[50%_20%]"
                      priority={idx < 3}
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 420px"
                      className="w-full h-full"
                      imageClassName="object-cover w-full h-full object-[50%_20%] group-hover/card:scale-105 transition-transform duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)] select-none"
                    />

                    {/* Lớp phủ gradient ấm tinh tế + nhãn Khám phá câu chuyện → khi hover */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/75 via-[#1C1917]/15 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none z-10 flex items-end p-5">
                      <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] font-medium text-[#FAF7F2] translate-y-2 group-hover/card:translate-y-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
                        <span>Khám phá câu chuyện</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#E5C585]" />
                      </span>
                    </div>

                    {/* Huy hiệu Signature Story cho album đầu tiên */}
                    {isSignature && (
                      <div className="absolute top-3.5 left-3.5 bg-black/60 backdrop-blur-md text-[#E5C585] text-[10px] font-sans font-semibold tracking-[0.2em] uppercase px-3 py-1.5 rounded-full border border-[#C5A059]/40 shadow-sm flex items-center gap-1.5 z-10 pointer-events-none">
                        <span>✦</span>
                        <span>SIGNATURE STORY</span>
                      </div>
                    )}
                  </div>
                </CinematicCurtainReveal>

                {/* Thông tin đặt thanh lịch bên dưới tấm ảnh */}
                <div className="mt-3.5 sm:mt-4 text-left space-y-1">
                  {/* Dòng 1: Tên cặp đôi (trái) và số lượng ảnh / địa điểm (phải) */}
                  <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.18em] uppercase text-[#8C6D46]">
                    <span className="font-semibold truncate max-w-[65%]">
                      {album.coupleNames || 'CÔ DÂU & CHÚ RỂ'}
                    </span>
                    <span className="text-[10px] text-stone-500 font-mono tracking-wider shrink-0">
                      {metaRight}
                    </span>
                  </div>

                  {/* Dòng 2: Tiêu đề bộ sưu tập hiển thị tối đa 2 dòng cân đối */}
                  <h3 className="font-serif text-xl lg:text-2xl text-[#1C1917] leading-snug mt-1.5 group-hover/card:text-[#A68256] transition-colors line-clamp-2">
                    {album.title}
                  </h3>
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
