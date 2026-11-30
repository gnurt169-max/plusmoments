'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { EditorialReveal } from '@/components/ui/EditorialReveal';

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
                className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-[13px] font-sans tracking-[0.14em] uppercase transition-all duration-300 cursor-pointer ${
                  isActive
                    ? 'bg-[#1C1917] text-[#E5C585] shadow-sm font-medium'
                    : 'bg-[#F5F2EB] text-stone-600 hover:text-stone-900 hover:bg-[#EAE4DC]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      )}

      {/* =========================================================================
          2. BỐ CỤC ĐỒNG BỘ: 3 CỘT TRIPTYCH TRÊN DESKTOP & XẾP DỌC 1 CỘT TRÊN MOBILE
          - Mobile (< 768px): grid-cols-1 gap-9, không vuốt ngang, ảnh aspect-[4/5]
          - Desktop (>= 768px): md:grid-cols-3 gap-8 lg:gap-10, ảnh aspect-[3/4]
          - Thẻ #1 (index === 0): Huy hiệu vàng đồng ✦ SIGNATURE STORY
          - Toàn bộ ảnh sáng rõ 100%, thông tin đặt thanh lịch bên dưới khung ảnh
      ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-9 md:gap-8 lg:gap-10">
        {displayedAlbums.map((album, idx) => {
          const coverSrc = getCoverImageSrc(album);
          const metaRight = getMetaRight(album);
          const isSignature = idx === 0;

          return (
            <EditorialReveal
              key={album.id || idx}
              delay={idx * 90}
              className="w-full group block"
            >
              <Link
                href={`/bo-suu-tap/${album.slug}`}
                className="block group/card"
              >
                {/* Khung ảnh chân dung chuẩn tạp chí cưới, không phủ đen đè chữ */}
                <div className="relative w-full aspect-[4/5] md:aspect-[3/4] rounded-xl overflow-hidden bg-[#EAE4DC] shadow-sm hover:shadow-xl transition-all duration-500">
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
                    imageClassName="object-cover w-full h-full object-[50%_20%] group-hover/card:scale-[1.04] transition-transform duration-700 ease-out select-none"
                  />

                  {/* Huy hiệu Signature Story cho album đầu tiên */}
                  {isSignature && (
                    <div className="absolute top-3.5 left-3.5 bg-black/60 backdrop-blur-md text-[#E5C585] text-[10px] font-sans font-semibold tracking-[0.2em] uppercase px-3 py-1.5 rounded-full border border-[#C5A059]/40 shadow-sm flex items-center gap-1.5 z-10 pointer-events-none">
                      <span>✦</span>
                      <span>SIGNATURE STORY</span>
                    </div>
                  )}

                  {/* Nút thủy tinh mờ tinh tế xuất hiện khi hover trên Desktop */}
                  <div className="hidden md:flex opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 absolute top-3.5 right-3.5 bg-white/85 backdrop-blur-md text-[#1C1917] text-xs px-3.5 py-1.5 rounded-full shadow-sm items-center gap-1 font-medium pointer-events-none z-10">
                    <span>Khám Phá Album</span>
                    <span className="text-sm leading-none">↗</span>
                  </div>
                </div>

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
                  <h3 className="font-serif text-xl lg:text-2xl text-[#1C1917] leading-snug mt-1.5 group-hover/card:text-[#8C6D46] transition-colors line-clamp-2">
                    {album.title}
                  </h3>
                </div>
              </Link>
            </EditorialReveal>
          );
        })}
      </div>

      {/* =========================================================================
          3. NÚT CTA CUỐI KHU VỰC — VIỀN VÀNG ĐỒNG THANH LỊCH DẪN SANG /BO-SUU-TAP
      ========================================================================= */}
      <div className="mt-12 sm:mt-16 text-center">
        <Link
          href="/bo-suu-tap"
          className="inline-flex items-center gap-3 px-8 sm:px-10 py-3.5 sm:py-4 rounded-full text-xs sm:text-[13px] font-medium tracking-[0.2em] uppercase border border-[#C5A059] text-[#8C6D46] bg-transparent hover:bg-[#1C1917] hover:text-[#E5C585] hover:border-[#1C1917] active:scale-95 transition-all duration-300 shadow-sm hover:shadow-lg cursor-pointer group"
        >
          <span>
            Khám Phá Toàn Bộ Bộ Sưu Tập {totalAlbumsCount ? `(${totalAlbumsCount})` : ''}
          </span>
          <ArrowRight className="w-4 h-4 text-[#C5A059] group-hover:text-[#E5C585] transform group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}

export default FeaturedAlbumsSection;
