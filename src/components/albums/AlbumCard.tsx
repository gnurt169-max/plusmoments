'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Film } from 'lucide-react';
import { FloatingCard } from '@/components/motion/FloatingCard';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';

export interface AlbumCardData {
  id: string;
  slug: string;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  coupleNames?: string | null;
  concept?: string | null;
  location?: string | null;
  coverImage?: string | null;
  videoUrl?: string | null;
  blurDataUrl?: string | null;
  photos?: { url: string; blurDataUrl?: string | null }[];
  media?: { url: string; blurDataUrl?: string | null }[];
}

export interface AlbumCardProps {
  album: AlbumCardData;
  priority?: boolean;
  idx?: number;
}

export function AlbumCard({ album, priority = false, idx = 0 }: AlbumCardProps) {
  const rawSrc =
    (typeof album?.coverImage === 'string' && album.coverImage.trim() ? album.coverImage.trim() : null) ||
    album?.photos?.[0]?.url ||
    album?.media?.[0]?.url ||
    '/placeholder.jpg';

  return (
    <FloatingCard
      delay={idx * 0.15}
      reverse={idx % 2 === 1}
      className="group h-full"
    >
      <Link
        href={`/bo-suu-tap/${album.slug}`}
        aria-label={`Xem album ảnh cưới: ${album.title || album.coupleNames}`}
        className="flex flex-col h-full bg-[#FDFBF7] p-2.5 sm:p-3.5 rounded-xl border border-[#A68256]/22 hover:border-[#A68256]/55 shadow-[0_6px_22px_rgba(28,25,23,0.03)] hover:shadow-[0_14px_34px_rgba(28,25,23,0.07)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2"
      >
        <div className="relative aspect-[4/5] w-full rounded-sm overflow-hidden mb-3 sm:mb-4 bg-[#F3EDE4]">
          <ProgressiveImage
            src={rawSrc}
            alt={album.title || 'PlusMoments Album'}
            aspectRatio="4/5"
            orientation="portrait"
            objectPosition="object-[50%_18%]"
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 420px"
            className="w-full h-full"
            imageClassName="object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)] select-none pointer-events-none"
          />
          {album.videoUrl && (
            <div className="absolute top-2.5 right-2.5 px-2 py-0.5 bg-[#181512]/75 backdrop-blur-md rounded-sm text-[9px] tracking-[0.16em] uppercase font-medium text-[#D4B996] flex items-center gap-1 border border-[#D4B996]/35">
              <Film className="w-2.5 h-2.5 text-[#D4B996] shrink-0" />
              <span className="hidden sm:inline">Film 4K</span>
            </div>
          )}
          {/* Warm gradient + Subtle Hover Reveal Story Label */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#181512]/65 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none flex items-end p-3.5">
            <span className="text-[10px] tracking-[0.18em] uppercase font-medium text-[#FAF7F2] translate-y-1.5 group-hover:translate-y-0 transition-transform duration-500">
              Khám phá câu chuyện &rarr;
            </span>
          </div>
        </div>

        <div className="space-y-1 px-0.5 sm:px-1 pb-1 mt-auto">
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#8C8275] font-medium truncate">
            ✦ {album.concept || 'Editorial'}
            {album.coupleNames ? ` • ${album.coupleNames}` : ''}
          </p>
          <h2 className="font-serif text-sm sm:text-lg text-[#1C1917] font-normal leading-snug group-hover:text-[#A68256] transition-colors line-clamp-2">
            {album.title}
          </h2>
          <div className="pt-1.5">
            <span className="block h-px w-full bg-[#A68256]/18 relative overflow-hidden">
              <span className="absolute inset-y-0 left-0 w-full bg-[#A68256] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]" />
            </span>
          </div>
        </div>
      </Link>
    </FloatingCard>
  );
}

export default AlbumCard;
