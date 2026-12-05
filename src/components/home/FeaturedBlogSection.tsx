import React from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar } from 'lucide-react';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { EditorialReveal } from '@/components/ui/EditorialReveal';

export interface PostItem {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  summary?: string | null;
  coverImage?: string | null;
  category?: string | null;
  readingMinutes?: number | null;
  createdAt: Date | string;
}

export interface FeaturedBlogSectionProps {
  posts: PostItem[];
}

export function FeaturedBlogSection({ posts }: FeaturedBlogSectionProps) {
  if (!posts || posts.length === 0) return null;

  return (
    <section className="py-20 lg:py-28 bg-[#FAF8F5] border-t border-[#E8E2D9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Section */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-xs uppercase tracking-[0.25em] text-[#6E5A49] font-medium mb-3">
            Cảm Hứng & Kinh Nghiệm
          </p>
          <h2 className="text-3xl sm:text-4xl font-serif text-[#1C1917] tracking-tight">
            Cẩm Nang Cưới PlusMoments
          </h2>
          <div className="w-12 h-px bg-[#6E5A49] mx-auto mt-4 mb-4" />
          <p className="text-sm text-[#78716C] leading-relaxed font-light">
            Những chia sẻ chân thành, xu hướng nghệ thuật và kinh nghiệm chuẩn bị để bạn có một ngày trọng đại trọn vẹn và nhẹ nhàng nhất.
          </p>
        </div>

        {/* 3-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {posts.slice(0, 3).map((post, index) => {
            const formattedDate = new Date(post.createdAt).toLocaleDateString('vi-VN', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            });
            const excerptText = post.excerpt || post.summary || '';

            return (
              <EditorialReveal
                key={post.id}
                delay={(index % 3) * 80}
                className="flex"
              >
                <article
                  className="group flex flex-col w-full bg-white rounded-2xl overflow-hidden border border-[#C5A070]/25 shadow-sm hover:shadow-[0_20px_50px_rgba(28,25,23,0.09)] hover:-translate-y-1.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                >
                  {/* Thumbnail Container */}
                  <Link
                    href={`/blog/${post.slug}`}
                    className="relative aspect-[16/10] w-full overflow-hidden bg-[#1E1C1A] block"
                    title={post.title}
                    aria-label={`Xem bài viết: ${post.title}`}
                  >
                    <ProgressiveImage
                      src={post.coverImage || '/placeholder.jpg'}
                      alt={post.title}
                      aspectRatio="16/10"
                      objectPosition="object-[50%_18%]"
                      sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 420px"
                      className="w-full h-full"
                      imageClassName="object-cover object-[50%_18%] transition-transform duration-700 group-hover:scale-105 select-none pointer-events-none"
                    />
                    {post.category && (
                      <span className="absolute top-3 left-3 z-20 px-3 py-1 bg-white/90 backdrop-blur-md text-[11px] font-medium tracking-wider uppercase text-[#2E2824] rounded-full shadow-sm pointer-events-none">
                        {post.category}
                      </span>
                    )}
                  </Link>

                {/* Content */}
                <div className="p-6 flex flex-col flex-1">
                  <div className="text-xs text-stone-600 mb-2.5 font-medium flex items-center gap-1.5 font-mono">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#6E5A49]" />
                      {formattedDate}
                    </span>
                  </div>

                  <h3 className="text-lg font-serif font-medium text-[#1C1917] group-hover:text-[#A68256] transition-colors duration-300 line-clamp-2 leading-snug mb-3">
                    <Link
                      href={`/blog/${post.slug}`}
                      aria-label={`Đọc bài viết: ${post.title}`}
                      className="bg-[length:0%_1px] bg-left-bottom bg-no-repeat bg-gradient-to-r from-[#A68256] to-[#C5A070] group-hover:bg-[length:100%_1px] transition-[background-size] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pb-0.5"
                    >
                      {post.title}
                    </Link>
                  </h3>

                  {excerptText && (
                    <p className="text-xs sm:text-sm text-[#78716C] line-clamp-2 leading-relaxed mb-6 flex-1 font-light">
                      {excerptText}
                    </p>
                  )}

                  <div className="pt-4 border-t border-[#F5F2EB] mt-auto">
                    <Link
                      href={`/blog/${post.slug}`}
                      aria-label={`Khám phá bài viết: ${post.title}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#7A6243] hover:text-[#5C4930] group-hover:text-[#5C4930] transition-colors"
                    >
                      <span>Khám phá bài viết</span>
                      <span className="sr-only">: {post.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            </EditorialReveal>
          );
          })}
        </div>

        {/* Nút Xem Tất Cả */}
        <div className="mt-14 text-center">
          <Link
            href="/blog"
            className="inline-flex items-center gap-2 px-8 py-3.5 border border-[#7A6243] text-[#7A6243] hover:bg-[#7A6243] hover:text-white transition-all duration-300 rounded-full text-xs sm:text-sm tracking-wider uppercase font-medium shadow-sm"
          >
            <span>Xem Tất Cả Cẩm Nang & Kinh Nghiệm</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export const BlogPreviewSection = FeaturedBlogSection;
export default FeaturedBlogSection;

