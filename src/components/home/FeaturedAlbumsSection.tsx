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
  const parts: string[] = [];
  if (typeof album.photoCount === 'number' && album.photoCount > 0) {
    parts.push(`${album.photoCount} ẢNH`);
  }
  const loc = (album.location || '').trim();
  if (loc) {
    parts.push(loc);
  } else {
    parts.push('VIỆT NAM');
  }
  return parts.join(' • ');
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

  // Bộ sưu tập sau khi áp dụng lọc theo tab hiện tại
  const filteredAlbums = useMemo(() => {
    const currentCat =
      availableCategories.find((c) => c.id === activeTab) || availableCategories[0];
    if (!currentCat || currentCat.id === 'all') {
      return albums;
    }
    return albums.filter(currentCat.matcher);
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
          1. BỘ LỌC CONCEPT NHẸ NHÀNG (CHỈ HIỂN THỊ CÁC TAB CÓ DỮ LIỆU)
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
          2. BỐ CỤC BẤT ĐỐI XỨNG LOOKBOOK TRÊN DESKTOP (MD / LG TRỞ LÊN)
          - Album #1: col-span-7, khung ngang aspect-[16/10], nhãn ✦ SIGNATURE STORY
          - Album #2: col-span-5, khung dọc aspect-[4/5]
          - Albums #3+: col-span-4, khung dọc aspect-[3/4]
          - Tách chữ ra ngoài ảnh, không đè gradient đen làm tối hình
      ========================================================================= */}
      <div className="hidden md:grid md:grid-cols-12 gap-x-8 gap-y-12">
        {filteredAlbums.map((album, idx) => {
          let colSpanClass = 'col-span-6 lg:col-span-4';
          let aspectClass = 'aspect-[3/4]';
          let isHero = false;

          if (idx === 0) {
            colSpanClass =
              filteredAlbums.length === 1
                ? 'col-span-12 lg:col-span-8 lg:col-start-3'
                : 'col-span-12 lg:col-span-7';
            aspectClass = 'aspect-[16/10]';
            isHero = true;
          } else if (idx === 1) {
            colSpanClass = 'col-span-12 lg:col-span-5';
            aspectClass = 'aspect-[4/5]';
          }

          const coverSrc = getCoverImageSrc(album);
          const metaRight = getMetaRight(album);

          return (
            <EditorialReveal
              key={album.id || idx}
              delay={(idx % 3) * 70}
              className={`${colSpanClass} group block`}
            >
              <Link
                href={`/bo-suu-tap/${album.slug}`}
                className="block group/card"
              >
                {/* Khung ảnh nguyên bản, không phủ đen đè chữ */}
                <div
                  className={`relative w-full ${aspectClass} rounded-xl overflow-hidden bg-[#EAE4DC] shadow-sm hover:shadow-xl transition-all duration-500`}
                >
                  <ProgressiveImage
                    src={coverSrc}
                    alt={album.title}
                    aspectClassName={aspectClass}
                    priority={idx < 2}
                    sizes={
                      idx === 0
                        ? '(max-width: 1280px) 60vw, 750px'
                        : '(max-width: 1280px) 40vw, 500px'
                    }
                    className="w-full h-full"
                    imageClassName="object-cover w-full h-full group-hover/card:scale-[1.04] transition-transform duration-700 ease-out select-none"
                  />

                  {/* Nhãn Signature Story cho Album #1 */}
                  {isHero && (
                    <div className="absolute top-3.5 left-3.5 bg-black/60 backdrop-blur-md text-[#E5C585] text-[10px] font-sans font-semibold tracking-[0.2em] uppercase px-3 py-1.5 rounded-full border border-[#C5A059]/40 shadow-sm flex items-center gap-1.5 z-10 pointer-events-none">
                      <span>✦</span>
                      <span>SIGNATURE STORY</span>
                    </div>
                  )}

                  {/* Nút thủy tinh mờ tinh tế xuất hiện khi hover ở góc trên phải */}
                  <div className="opacity-0 group-hover/card:opacity-100 transition-opacity duration-300 absolute top-3.5 right-3.5 bg-white/85 backdrop-blur-md text-[#1C1917] text-xs px-3.5 py-1.5 rounded-full shadow-sm flex items-center gap-1 font-medium pointer-events-none z-10">
                    <span>Khám Phá Album</span>
                    <span className="text-sm leading-none">↗</span>
                  </div>
                </div>

                {/* Thông tin đặt thanh lịch bên dưới tấm ảnh */}
                <div className="mt-3.5 text-left space-y-1">
                  {/* Dòng 1: Tên cặp đôi (trái) và số lượng ảnh / địa điểm (phải) */}
                  <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.18em] uppercase text-[#8C6D46]">
                    <span className="font-semibold truncate max-w-[65%]">
                      {album.coupleNames || 'CÔ DÂU & CHÚ RỂ'}
                    </span>
                    <span className="text-[10px] text-stone-500 font-mono tracking-wider shrink-0">
                      {metaRight}
                    </span>
                  </div>

                  {/* Dòng 2: Tiêu đề bộ sưu tập hiển thị đầy đủ tự nhiên (line-clamp-2) */}
                  <h3 className="font-serif text-xl lg:text-2xl text-[#1C1917] leading-snug group-hover/card:text-[#8C6D46] transition-colors line-clamp-2">
                    {album.title}
                  </h3>
                </div>
              </Link>
            </EditorialReveal>
          );
        })}
      </div>

      {/* =========================================================================
          3. BỐ CỤC TỐI ƯU CHO MOBILE (< 768PX — SPOTLIGHT + SWIPE FILMSTRIP)
          - Album #1: Spotlight 1 cột tràn khung (aspect-[4/5])
          - Các Album còn lại: Băng chuyền lướt ngang mượt mà (aspect-[3/4], w-[76vw])
      ========================================================================= */}
      <div className="block md:hidden space-y-7">
        {/* Album #1: Spotlight đầu tiên */}
        {filteredAlbums[0] && (
          <div className="w-full">
            <Link
              href={`/bo-suu-tap/${filteredAlbums[0].slug}`}
              className="group block"
            >
              <div className="relative w-full aspect-[4/5] rounded-xl overflow-hidden bg-[#EAE4DC] shadow-md">
                <ProgressiveImage
                  src={getCoverImageSrc(filteredAlbums[0])}
                  alt={filteredAlbums[0].title}
                  aspectRatio="4/5"
                  orientation="portrait"
                  objectPosition="object-[50%_18%]"
                  priority={true}
                  sizes="(max-width: 768px) 100vw, 480px"
                  className="w-full h-full"
                  imageClassName="object-cover w-full h-full group-hover:scale-[1.04] transition-transform duration-700 ease-out select-none"
                />

                {/* Nhãn Signature Story */}
                <div className="absolute top-3.5 left-3.5 bg-black/60 backdrop-blur-md text-[#E5C585] text-[10px] font-sans font-semibold tracking-[0.2em] uppercase px-3 py-1.5 rounded-full border border-[#C5A059]/40 shadow-sm flex items-center gap-1.5 z-10">
                  <span>✦</span>
                  <span>SIGNATURE STORY</span>
                </div>
              </div>

              {/* Thông tin bên dưới ảnh */}
              <div className="mt-3.5 text-left space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.18em] uppercase text-[#8C6D46]">
                  <span className="font-semibold truncate max-w-[60%]">
                    {filteredAlbums[0].coupleNames || 'CÔ DÂU & CHÚ RỂ'}
                  </span>
                  <span className="text-[10px] text-stone-500 font-mono tracking-wider shrink-0">
                    {getMetaRight(filteredAlbums[0])}
                  </span>
                </div>
                <h3 className="font-serif text-xl text-[#1C1917] leading-snug line-clamp-2">
                  {filteredAlbums[0].title}
                </h3>
              </div>
            </Link>
          </div>
        )}

        {/* Các Album còn lại (#2 trở đi): Dải băng chuyền lướt ngang */}
        {filteredAlbums.length > 1 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#8C6D46] font-semibold">
                Bộ Sưu Tập Khác ({filteredAlbums.length - 1})
              </span>
              <span className="text-[10px] text-stone-400 font-sans tracking-wide">
                Vuốt ngang để xem ➔
              </span>
            </div>

            <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4 scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {filteredAlbums.slice(1).map((album, idx) => (
                <div
                  key={album.id || idx}
                  className="w-[76vw] max-w-[300px] shrink-0 snap-start group"
                >
                  <Link
                    href={`/bo-suu-tap/${album.slug}`}
                    className="block"
                  >
                    <div className="relative w-full aspect-[3/4] rounded-xl overflow-hidden bg-[#EAE4DC] shadow-sm active:scale-[0.98] transition-transform">
                      <ProgressiveImage
                        src={getCoverImageSrc(album)}
                        alt={album.title}
                        aspectRatio="3/4"
                        orientation="portrait"
                        objectPosition="object-[50%_18%]"
                        priority={idx < 2}
                        sizes="(max-width: 768px) 76vw, 300px"
                        className="w-full h-full"
                        imageClassName="object-cover w-full h-full select-none"
                      />
                    </div>

                    <div className="mt-3 text-left space-y-1">
                      <div className="flex items-center justify-between gap-1.5 text-[10.5px] tracking-[0.16em] uppercase text-[#8C6D46]">
                        <span className="font-semibold truncate max-w-[60%]">
                          {album.coupleNames || 'CÔ DÂU & CHÚ RỂ'}
                        </span>
                        <span className="text-[9.5px] text-stone-500 font-mono tracking-wider shrink-0">
                          {getMetaRight(album)}
                        </span>
                      </div>
                      <h3 className="font-serif text-base text-[#1C1917] leading-snug line-clamp-2">
                        {album.title}
                      </h3>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          4. NÚT CTA CUỐI KHU VỰC — VIỀN VÀNG ĐỒNG THANH LỊCH
      ========================================================================= */}
      <div className="mt-12 sm:mt-16 text-center">
        <Link
          href="/bo-suu-tap"
          className="inline-flex items-center gap-3 px-8 sm:px-10 py-3.5 sm:py-4 rounded-full text-xs sm:text-[13px] font-medium tracking-[0.2em] uppercase border border-[#C5A059] text-[#8C6D46] bg-transparent hover:bg-[#1C1917] hover:text-[#E5C585] hover:border-[#1C1917] active:scale-95 transition-all duration-300 shadow-sm hover:shadow-lg cursor-pointer group"
        >
          <span>
            Xem Toàn Bộ Bộ Sưu Tập {totalAlbumsCount ? `(${totalAlbumsCount})` : ''}
          </span>
          <ArrowRight className="w-4 h-4 text-[#C5A059] group-hover:text-[#E5C585] transform group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}

export default FeaturedAlbumsSection;
