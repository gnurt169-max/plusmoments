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
  totalPostsCount?: number;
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

export function FeaturedBlogSection({
  posts,
  totalPostsCount,
}: FeaturedBlogSectionProps) {
  if (!posts || posts.length === 0) return null;

  // 1 Lead Editorial Story + up to 3 Curated Side Stories so Left & Right columns align naturally
  const curatedPosts = posts.slice(0, 4);
  const leadPost = curatedPosts[0];
  const sidePosts = curatedPosts.slice(1);

  const leadDate = formatEditorialDate(leadPost.createdAt);
  const leadExcerpt = leadPost.excerpt || leadPost.summary || '';
  const hasRealCount = typeof totalPostsCount === 'number' && totalPostsCount > curatedPosts.length;

  return (
    <section className="bg-[#FAF7F2]">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        {/* Editorial Magazine Masthead Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-7 mb-9 md:mb-11 border-b border-[#A68256]/25">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2.5 text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-medium">
              <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>Cảm Hứng &amp; Kinh Nghiệm</span>
            </div>
            <h2 className="font-serif text-[28px] sm:text-4xl lg:text-[2.65rem] font-normal text-[#1C1917] tracking-tight leading-[1.15]">
              Cẩm Nang Cưới{' '}
              <em className="italic font-normal text-[#A68256]">PlusMoments</em>
            </h2>
            <p className="text-xs sm:text-[15px] text-[#57534E] leading-[1.75] font-light max-w-[58ch]">
              Những chia sẻ chân thành, cảm hứng nghệ thuật và kinh nghiệm chuẩn bị tinh tế để hai bạn tận hưởng ngày trọng đại trọn vẹn nhất.
            </p>
          </div>

          {/* Single Desktop Archive Link (eliminates triple redundant CTAs) */}
          <div className="hidden md:flex flex-col items-end gap-1 shrink-0 pb-1">
            {hasRealCount && (
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#8C8275]">
                {totalPostsCount} bài viết tuyển chọn
              </span>
            )}
            <Link
              href="/blog"
              className="group inline-flex items-center gap-2.5 text-xs uppercase tracking-[0.18em] font-medium text-[#1C1917] hover:text-[#A68256] transition-colors duration-300 pb-1.5 border-b border-[#A68256]/50 hover:border-[#A68256]"
            >
              <span>Khám Phá Toàn Bộ Cẩm Nang</span>
              <ArrowRight
                className="w-3.5 h-3.5 text-[#A68256] transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>

        {/* Asymmetric Editorial Spread: 7/12 Lead Feature + 5/12 Curated Vertical Index */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* LEFT COLUMN (7/12): Lead Editorial Story */}
          <EditorialReveal delay={0} className="lg:col-span-7 flex flex-col">
            <article className="group flex flex-col h-full">
              <Link
                href={`/blog/${leadPost.slug}`}
                title={leadPost.title}
                aria-label={`Đọc trọn bài viết: ${leadPost.title}`}
                className="relative block aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#F3EDE4] border border-[#A68256]/22"
              >
                <ProgressiveImage
                  src={leadPost.coverImage || '/placeholder.jpg'}
                  alt={leadPost.title}
                  aspectRatio="16/10"
                  objectPosition="object-[50%_18%]"
                  sizes="(max-width: 1024px) 94vw, 58vw"
                  className="w-full h-full"
                  imageClassName="object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03] select-none pointer-events-none"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/30 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity duration-500"
                />
                <span className="pointer-events-none absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-[#1C1917]/75 backdrop-blur-md border border-[#D4B996]/35 text-[10px] uppercase tracking-[0.2em] text-[#FAF7F2] font-medium">
                  01 · Tiêu Điểm
                </span>
              </Link>

              {/* Unified Inline Editorial Eyebrow (No Heavy Pill, Zero Reading Time) */}
              <div className="mt-5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
                <span className="w-4 h-px bg-[#A68256]" aria-hidden="true" />
                {leadPost.category && (
                  <span className="uppercase tracking-[0.2em] text-[#A68256] font-semibold">
                    {leadPost.category}
                  </span>
                )}
                {leadPost.category && leadDate && (
                  <span className="w-1 h-1 rounded-full bg-[#A68256]/45" aria-hidden="true" />
                )}
                {leadDate && (
                  <time
                    dateTime={new Date(leadPost.createdAt).toISOString()}
                    className="tracking-[0.08em] text-[#8C8275]"
                  >
                    {leadDate}
                  </time>
                )}
              </div>

              {/* Lead Display Serif Headline */}
              <h3 className="mt-3 font-serif text-[24px] sm:text-3xl lg:text-[2rem] font-normal text-[#1C1917] leading-[1.22] tracking-[-0.01em]">
                <Link
                  href={`/blog/${leadPost.slug}`}
                  className="group-hover:text-[#A68256] transition-colors duration-300"
                >
                  {leadPost.title}
                </Link>
              </h3>

              {/* Lead Excerpt */}
              {leadExcerpt && (
                <p className="mt-3.5 text-sm sm:text-[15px] text-[#57534E] leading-[1.78] font-light line-clamp-3 max-w-[62ch]">
                  {leadExcerpt}
                </p>
              )}

              {/* Animated Gold-Underline Read More */}
              <div className="mt-5 pt-1">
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

          {/* RIGHT COLUMN (5/12): 3 Curated Numbered Side Stories (Zero Dead Space) */}
          <div className="lg:col-span-5 flex flex-col lg:border-l lg:border-[#A68256]/22 lg:pl-10">
            {/* Subtle mobile-only subheader separating Lead from Side Index */}
            <div className="flex lg:hidden items-center gap-2.5 pb-4 mb-5 border-b border-[#A68256]/25">
              <span className="w-4 h-px bg-[#A68256]" aria-hidden="true" />
              <span className="text-[10px] uppercase tracking-[0.22em] text-[#A68256] font-semibold">
                Bài Viết Nổi Bật Khác
              </span>
            </div>

            <div className="flex-1 flex flex-col justify-between divide-y divide-[#A68256]/22">
              {sidePosts.map((post, index) => {
                const postDate = formatEditorialDate(post.createdAt);
                const excerptText = post.excerpt || post.summary || '';
                const storyNumber = `0${index + 2}`;

                return (
                  <EditorialReveal
                    key={post.id}
                    delay={(index + 1) * 75}
                    className="py-6 first:pt-0 last:pb-0"
                  >
                    <article className="group flex items-start gap-4 sm:gap-5">
                      {/* Portrait-Safe Thumbnail (4:3, proportional without squeezing text) */}
                      <Link
                        href={`/blog/${post.slug}`}
                        title={post.title}
                        aria-label={`Đọc bài viết: ${post.title}`}
                        className="relative w-28 sm:w-36 xl:w-40 shrink-0 aspect-[4/3] rounded-lg overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20 block"
                      >
                        <ProgressiveImage
                          src={post.coverImage || '/placeholder.jpg'}
                          alt={post.title}
                          aspectRatio="4/3"
                          objectPosition="object-[50%_18%]"
                          sizes="(max-width: 640px) 112px, 168px"
                          className="w-full h-full"
                          imageClassName="object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] select-none pointer-events-none"
                        />
                        <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#1C1917]/70 backdrop-blur-sm text-[9px] font-mono tracking-[0.12em] text-[#FAF7F2]">
                          {storyNumber}
                        </span>
                      </Link>

                      {/* Side Story Editorial Typography (Full Un-truncated Category) */}
                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px]">
                          {post.category && (
                            <span className="uppercase tracking-[0.15em] text-[#A68256] font-semibold">
                              {post.category}
                            </span>
                          )}
                          {post.category && postDate && (
                            <span className="w-1 h-1 rounded-full bg-[#A68256]/45 shrink-0" aria-hidden="true" />
                          )}
                          {postDate && (
                            <time
                              dateTime={new Date(post.createdAt).toISOString()}
                              className="text-[#8C8275] tracking-[0.06em]"
                            >
                              {postDate}
                            </time>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-serif text-[16px] sm:text-[18px] font-normal text-[#1C1917] leading-[1.32] line-clamp-2 sm:line-clamp-2">
                          <Link
                            href={`/blog/${post.slug}`}
                            className="group-hover:text-[#A68256] transition-colors duration-300"
                          >
                            {post.title}
                          </Link>
                        </h3>

                        {/* Show clean 2-line excerpt on >= sm; keep narrow mobile phone rows airy */}
                        {excerptText && (
                          <p className="hidden sm:line-clamp-2 mt-2 text-[13px] text-[#57534E] font-light leading-[1.6]">
                            {excerptText}
                          </p>
                        )}

                        <div className="mt-2.5 sm:mt-3">
                          <Link
                            href={`/blog/${post.slug}`}
                            aria-label={`Đọc tiếp: ${post.title}`}
                            className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-[0.16em] font-medium text-[#8E6D46] group-hover:text-[#A68256] transition-colors duration-300"
                          >
                            <span className="pb-0.5 bg-[length:0%_1px] bg-left-bottom bg-no-repeat bg-gradient-to-r from-[#A68256] to-[#C5A070] group-hover:bg-[length:100%_1px] transition-[background-size] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]">
                              Đọc tiếp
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

            {/* Subtle archive cue ONLY if DB has <= 2 side posts (keeps column balanced) */}
            {sidePosts.length <= 2 && (
              <div className="mt-8 pt-6 border-t border-[#A68256]/22 flex items-center justify-between gap-4">
                <p className="text-xs text-[#78716C] font-light leading-relaxed">
                  Cập nhật kinh nghiệm &amp; cảm hứng cưới mới mỗi ngày từ đội ngũ PlusMoments.
                </p>
                <Link
                  href="/blog"
                  className="shrink-0 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] font-medium text-[#A68256] hover:text-[#1C1917] transition-colors"
                >
                  <span>Xem tất cả</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Single Mobile Full-Width Archive CTA (Hidden on Desktop where top-right CTA is shown) */}
        <div className="mt-9 pt-7 border-t border-[#A68256]/20 md:hidden">
          <Link
            href="/blog"
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full border border-[#1C1917]/80 text-[#1C1917] active:bg-[#1C1917] active:text-[#FAF7F2] transition-colors text-xs uppercase tracking-[0.18em] font-medium"
          >
            <span>
              {hasRealCount
                ? `Khám Phá Toàn Bộ ${totalPostsCount} Bài Viết`
                : 'Khám Phá Toàn Bộ Cẩm Nang'}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export const BlogPreviewSection = FeaturedBlogSection;
export default FeaturedBlogSection;
