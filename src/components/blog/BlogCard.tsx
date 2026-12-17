'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';

export interface BlogCardData {
  id: string;
  slug: string;
  title: string;
  summary?: string | null;
  coverImage?: string | null;
  category?: string | null;
  readingMinutes?: number | null;
  publishedAt?: Date | string | null;
  createdAt?: Date | string | null;
  author?: string | null;
}

export interface BlogCardProps {
  post: BlogCardData;
  priority?: boolean;
  basePath?: string;
}

export function formatMagazineDate(dateValue?: Date | string | null): string {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function BlogCard({ post, priority = false, basePath = '/blog' }: BlogCardProps) {
  const [fallbackToOriginal, setFallbackToOriginal] = useState(false);
  const coverImg = post.coverImage && post.coverImage.trim() ? post.coverImage.trim() : '/placeholder.jpg';
  const dateSource = post.publishedAt || post.createdAt;
  const formattedDate = formatMagazineDate(dateSource);
  const authorLabel = post.author?.trim() || 'PlusMoments Editorial Team';
  const postHref = `${basePath}/${post.slug}`;

  return (
    <article className="group flex flex-col h-full">
      {/* Borderless Editorial Cover Image (Portrait-Safe object-[50%_18%]) */}
      <Link
        href={postHref}
        title={post.title}
        aria-label={`Đọc bài viết: ${post.title}`}
        className="relative block aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20"
      >
        <Image
          key={fallbackToOriginal ? 'raw' : 'opt'}
          src={coverImg}
          alt={post.title}
          fill
          priority={priority}
          fetchPriority={priority ? 'high' : 'auto'}
          unoptimized={fallbackToOriginal}
          onError={() => {
            if (!fallbackToOriginal) setFallbackToOriginal(true);
          }}
          quality={75}
          sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 400px"
          className="object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] select-none pointer-events-none"
        />
      </Link>

      {/* Editorial Copy Directly on Warm Silk Canvas (#FAF7F2) */}
      <div className="mt-5 flex flex-col flex-1">
        {/* Category & Date Meta Strip (Zero Reading Time) */}
        <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
          {post.category && (
            <span className="uppercase tracking-[0.18em] text-[#A68256] font-medium">
              {post.category}
            </span>
          )}
          {post.category && formattedDate && (
            <span className="w-1 h-1 rounded-full bg-[#A68256]/50 shrink-0" aria-hidden="true" />
          )}
          {formattedDate && dateSource && (
            <time
              dateTime={new Date(dateSource).toISOString()}
              className="text-[#8C8275] tracking-[0.06em]"
            >
              {formattedDate}
            </time>
          )}
        </div>

        {/* Display Serif Headline */}
        <h2 className="mt-2.5 font-serif text-xl sm:text-[1.32rem] font-normal text-[#1C1917] leading-[1.32] line-clamp-2">
          <Link
            href={postHref}
            className="group-hover:text-[#A68256] transition-colors duration-300"
          >
            {post.title}
          </Link>
        </h2>

        {/* Concise 2-Line Excerpt */}
        {post.summary && (
          <p className="mt-2.5 text-sm text-[#57534E] font-light leading-relaxed line-clamp-2">
            {post.summary}
          </p>
        )}

        {/* Expanding Champagne Hairline Footer */}
        <div className="relative mt-auto pt-5">
          <div className="relative border-t border-[#A68256]/22 pt-3.5 flex items-center justify-between gap-3">
            <span
              className="pointer-events-none absolute top-0 left-0 h-px w-0 bg-[#A68256] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:w-full"
              aria-hidden="true"
            />
            <span className="text-[11px] text-[#8C8275] font-light truncate">
              {authorLabel}
            </span>
            <Link
              href={postHref}
              aria-label={`Đọc bài viết: ${post.title}`}
              className="inline-flex items-center gap-1.5 shrink-0 text-[11px] uppercase tracking-[0.16em] font-medium text-[#8E6D46] group-hover:text-[#A68256] transition-colors duration-300"
            >
              <span>Đọc bài viết</span>
              <span className="sr-only">: {post.title}</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export default BlogCard;
