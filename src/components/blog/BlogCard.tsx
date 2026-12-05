'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDate } from '@/lib/utils';
import { Calendar, ArrowRight } from 'lucide-react';

export interface BlogCardData {
  id: string;
  slug: string;
  title: string;
  summary?: string | null;
  coverImage?: string | null;
  category?: string | null;
  readingMinutes?: number | null;
  publishedAt?: Date | string | null;
  author?: string | null;
}

export interface BlogCardProps {
  post: BlogCardData;
  priority?: boolean;
}

export function BlogCard({ post, priority = false }: BlogCardProps) {
  const [fallbackToOriginal, setFallbackToOriginal] = useState(false);
  const coverImg = post.coverImage && post.coverImage.trim() ? post.coverImage : '';

  return (
    <article className="bg-white rounded-2xl overflow-hidden border border-[#C5A070]/25 shadow-luxury hover:shadow-[0_20px_50px_rgba(28,25,23,0.1)] hover:-translate-y-1.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col justify-between group">
      <div>
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-champagne-light">
          <Image
            key={fallbackToOriginal ? 'raw' : 'opt'}
            src={coverImg || '/placeholder.jpg'}
            alt={post.title}
            fill
            priority={priority}
            fetchPriority={priority ? 'high' : 'auto'}
            unoptimized={fallbackToOriginal}
            onError={() => setFallbackToOriginal(true)}
            quality={70}
            sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 420px"
            className="object-cover object-[50%_18%] opacity-100 group-hover:scale-105 transition-transform duration-700 ease-out select-none pointer-events-none"
          />
          {post.category && (
            <div className="absolute top-3 left-3 px-3 py-1 bg-charcoal-900/80 backdrop-blur-sm rounded-full text-[10px] tracking-widest uppercase text-champagne-light font-medium">
              {post.category}
            </div>
          )}
        </div>

        <div className="p-6 space-y-3">
          {post.publishedAt && (
            <div className="flex items-center gap-1.5 text-[11px] text-stone-600 font-mono">
              <Calendar className="w-3.5 h-3.5 text-[#7A6243]" />
              <span>{formatDate(post.publishedAt)}</span>
            </div>
          )}

          <h2 className="font-serif text-xl font-light text-[#1C1917] group-hover:text-[#A68256] transition-colors duration-300 line-clamp-2">
            <Link
              href={`/blog/${post.slug}`}
              className="bg-[length:0%_1px] bg-left-bottom bg-no-repeat bg-gradient-to-r from-[#A68256] to-[#C5A070] group-hover:bg-[length:100%_1px] transition-[background-size] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pb-0.5"
            >
              {post.title}
            </Link>
          </h2>

          {post.summary && (
            <p className="text-xs text-charcoal-600 line-clamp-3 font-light leading-relaxed">
              {post.summary}
            </p>
          )}
        </div>
      </div>

      <div className="p-6 pt-0 border-t border-champagne-light/50 flex items-center justify-between text-xs font-medium text-[#7A6243]">
        <span className="text-charcoal-500 font-light text-[11px]">{post.author}</span>
        <Link
          href={`/blog/${post.slug}`}
          aria-label={`Đọc bài viết: ${post.title}`}
          className="flex items-center gap-1 hover:text-luxury-800 transition-colors"
        >
          <span>Đọc bài viết</span>
          <span className="sr-only">: {post.title}</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export default BlogCard;
