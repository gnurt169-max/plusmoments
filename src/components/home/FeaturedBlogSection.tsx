import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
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

function formatEditorialDate(dateValue: Date | string): string {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function FeaturedBlogSection({ posts }: FeaturedBlogSectionProps) {
  if (!posts || posts.length === 0) return null;

  const curatedPosts = posts.slice(0, 3);
  const leadPost = curatedPosts[0];
  const sidePosts = curatedPosts.slice(1);

  const leadDate = formatEditorialDate(leadPost.createdAt);
  const leadExcerpt = leadPost.excerpt || leadPost.summary || '';

  return (
    <section className="bg-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 mb-12 md:mb-14 border-b border-[#A68256]/25">
          <div className="max-w-2xl">
            <p className="text-xs uppercase tracking-[0.22em] text-[#A68256] font-medium mb-3">
              ✦ CẢM HỨNG &amp; KINH NGHIỆM
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-normal text-[#1C1917] tracking-tight leading-[1.15]">
              Cẩm Nang Cưới PlusMoments
            </h2>
            <p className="mt-4 text-sm sm:text-[15px] text-[#57534E] leading-relaxed font-light">
              Những chia sẻ chân thành, cảm hứng nghệ thuật và kinh nghiệm chuẩn bị tinh tế để bạn tận hưởng ngày trọng đại trọn vẹn và nhẹ nhàng nhất.
            </p>
          </div>

          <div className="hidden md:block shrink-0 pb-1">
            <Link
              href="/blog"
              className="group inline-flex items-center gap-2.5 text-xs uppercase tracking-[0.18em] font-medium text-[#1C1917] hover:text-[#A68256] transition-colors duration-300 pb-1.5 border-b border-[#A68256]/45 hover:border-[#A68256]"
            >
              <span>Khám Phá Toàn Bộ Cẩm Nang</span>
              <ArrowRight
                className="w-3.5 h-3.5 text-[#A68256] transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        {/* Asymmetric Magazine Grid: 1 Lead Story (7/12) + 2 Curated Side Stories (5/12) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* LEFT COLUMN: Lead Editorial Story */}
          <EditorialReveal delay={0} className="lg:col-span-7 flex flex-col">
            <article className="group flex flex-col h-full">
              <Link
                href={`/blog/${leadPost.slug}`}
                title={leadPost.title}
                aria-label={`Đọc trọn bài viết: ${leadPost.title}`}
                className="relative block aspect-[16/11] w-full rounded-xl overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20"
              >
                <ProgressiveImage
                  src={leadPost.coverImage || '/placeholder.jpg'}
                  alt={leadPost.title}
                  aspectRatio="16/11"
                  objectPosition="object-[50%_18%]"
                  sizes="(max-width: 1024px) 94vw, 58vw"
                  className="w-full h-full"
                  imageClassName="object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] select-none pointer-events-none"
                />
              </Link>

              {/* Compact Meta Strip (No Reading Time) */}
              <div className="mt-6 flex flex-wrap items-center gap-3 text-xs">
                {leadPost.category && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full border border-[#A68256]/35 bg-[#F3EDE4]/80 text-[11px] uppercase tracking-[0.16em] text-[#8E6D46] font-medium">
                    {leadPost.category}
                  </span>
                )}
                {leadPost.category && leadDate && (
                  <span className="w-1 h-1 rounded-full bg-[#A68256]/55" aria-hidden="true" />
                )}
                {leadDate && (
                  <time
                    dateTime={new Date(leadPost.createdAt).toISOString()}
                    className="text-xs tracking-[0.08em] text-[#78716C]"
                  >
                    {leadDate}
                  </time>
                )}
              </div>

              {/* Lead Headline */}
              <h3 className="mt-4 font-serif text-2xl sm:text-3xl lg:text-[2rem] font-normal text-[#1C1917] leading-[1.24] tracking-[-0.01em]">
                <Link
                  href={`/blog/${leadPost.slug}`}
                  className="group-hover:text-[#A68256] transition-colors duration-300"
                >
                  {leadPost.title}
                </Link>
              </h3>

              {/* Lead Excerpt */}
              {leadExcerpt && (
                <p className="mt-4 text-sm sm:text-[15px] text-[#57534E] leading-relaxed font-light line-clamp-3">
                  {leadExcerpt}
                </p>
              )}

              {/* Editorial Read More Link */}
              <div className="mt-6 pt-1">
                <Link
                  href={`/blog/${leadPost.slug}`}
                  aria-label={`Đọc trọn bài viết: ${leadPost.title}`}
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-medium text-[#8E6D46] group-hover:text-[#A68256] transition-colors duration-300"
                >
                  <span className="pb-1 bg-[length:0%_1px] bg-left-bottom bg-no-repeat bg-gradient-to-r from-[#A68256] to-[#C5A070] group-hover:bg-[length:100%_1px] transition-[background-size] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
                    Đọc trọn bài viết
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </article>
          </EditorialReveal>

          {/* RIGHT COLUMN: 2 Curated Side Stories + Editorial Invitation */}
          <div className="lg:col-span-5 flex flex-col justify-between lg:border-l lg:border-[#A68256]/22 lg:pl-10">
            <div className="flex flex-col">
              {sidePosts.map((post, index) => {
                const postDate = formatEditorialDate(post.createdAt);
                const excerptText = post.excerpt || post.summary || '';

                return (
                  <EditorialReveal
                    key={post.id}
                    delay={(index + 1) * 90}
                    className="border-b border-[#A68256]/25 pb-7 mb-7"
                  >
                    <article className="group flex items-start gap-4 sm:gap-5">
                      {/* Horizontal Thumbnail (4:3, Portrait-Safe) */}
                      <Link
                        href={`/blog/${post.slug}`}
                        title={post.title}
                        aria-label={`Khám phá bài viết: ${post.title}`}
                        className="relative w-32 sm:w-44 shrink-0 aspect-[4/3] rounded-lg overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20 block"
                      >
                        <ProgressiveImage
                          src={post.coverImage || '/placeholder.jpg'}
                          alt={post.title}
                          aspectRatio="4/3"
                          objectPosition="object-[50%_18%]"
                          sizes="(max-width: 640px) 136px, 184px"
                          className="w-full h-full"
                          imageClassName="object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] select-none pointer-events-none"
                        />
                      </Link>

                      {/* Side Story Editorial Text */}
                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          {post.category && (
                            <span className="uppercase tracking-[0.15em] text-[#A68256] font-medium truncate max-w-[160px]">
                              {post.category}
                            </span>
                          )}
                          {post.category && postDate && (
                            <span className="w-1 h-1 rounded-full bg-[#A68256]/45 shrink-0" aria-hidden="true" />
                          )}
                          {postDate && (
                            <time
                              dateTime={new Date(post.createdAt).toISOString()}
                              className="text-[#78716C] tracking-[0.06em]"
                            >
                              {postDate}
                            </time>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-serif text-base sm:text-lg font-normal text-[#1C1917] leading-snug line-clamp-2">
                          <Link
                            href={`/blog/${post.slug}`}
                            className="group-hover:text-[#A68256] transition-colors duration-300"
                          >
                            {post.title}
                          </Link>
                        </h3>

                        {excerptText && (
                          <p className="mt-2 text-xs sm:text-[13px] text-[#57534E] font-light leading-relaxed line-clamp-2">
                            {excerptText}
                          </p>
                        )}

                        <div className="mt-3">
                          <Link
                            href={`/blog/${post.slug}`}
                            aria-label={`Khám phá bài viết: ${post.title}`}
                            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] font-medium text-[#8E6D46] group-hover:text-[#A68256] transition-colors duration-300"
                          >
                            <span className="pb-0.5 bg-[length:0%_1px] bg-left-bottom bg-no-repeat bg-gradient-to-r from-[#A68256] to-[#C5A070] group-hover:bg-[length:100%_1px] transition-[background-size] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
                              Khám phá
                            </span>
                            <ArrowRight
                              className="w-3 h-3 transition-transform duration-300 group-hover:translate-x-1"
                              aria-hidden="true"
                            />
                          </Link>
                        </div>
                      </div>
                    </article>
                  </EditorialReveal>
                );
              })}
            </div>

            {/* Editorial Archive Invitation Block */}
            <EditorialReveal delay={240} className="mt-auto">
              <div className="rounded-xl bg-[#F3EDE4]/80 border border-[#A68256]/25 p-5 sm:p-6 flex flex-col gap-4">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
                  ✦ PLUSMOMENTS EDITORIAL JOURNAL
                </p>
                <p className="text-sm text-[#57534E] font-light leading-relaxed">
                  Cập nhật bài viết chuyên sâu mới mỗi ngày từ đội ngũ biên tập viên &amp; nhiếp ảnh gia PlusMoments.
                </p>
                <div className="pt-1">
                  <Link
                    href="/blog"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#A68256]/55 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] transition-all duration-300 text-[11px] uppercase tracking-[0.18em] font-medium"
                  >
                    <span>Xem Tất Cả Bài Viết ✦</span>
                  </Link>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </div>

        {/* Bottom Section CTA (All Devices) */}
        <div className="mt-12 md:mt-16 pt-8 border-t border-[#A68256]/20 flex justify-center">
          <Link
            href="/blog"
            className="group inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full border border-[#A68256]/60 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] transition-all duration-300 text-xs uppercase tracking-[0.2em] font-medium"
          >
            <span>Khám Phá Toàn Bộ Cẩm Nang</span>
            <ArrowRight
              className="w-3.5 h-3.5 text-[#A68256] group-hover:text-[#FAF7F2] transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}

export const BlogPreviewSection = FeaturedBlogSection;
export default FeaturedBlogSection;
