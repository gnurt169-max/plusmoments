'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import { BlogCard, BlogCardData, formatMagazineDate } from '@/components/blog/BlogCard';

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;
const PAGE_SIZE = 9;
const ALL_CATEGORY = 'Tất Cả';

interface BlogMagazineHubProps {
  posts: BlogCardData[];
  initialCategory?: string;
}

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function BlogMagazineHub({ posts, initialCategory }: BlogMagazineHubProps) {
  // Build dynamic categories with counts from real database posts
  const categoryItems = useMemo(() => {
    const counts = new Map<string, number>();
    const order: string[] = [];

    for (const post of posts) {
      const cat = post.category?.trim();
      if (!cat) continue;
      if (!counts.has(cat)) {
        order.push(cat);
      }
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }

    return [
      { name: ALL_CATEGORY, count: posts.length },
      ...order.map((name) => ({ name, count: counts.get(name) ?? 0 })),
    ];
  }, [posts]);

  // Resolve initialCategory against real categories (case-insensitive)
  const resolvedInitialCategory = useMemo(() => {
    if (!initialCategory) return ALL_CATEGORY;
    const normalizedTarget = initialCategory.trim().toLowerCase();
    const matched = categoryItems.find(
      (item) => item.name.trim().toLowerCase() === normalizedTarget
    );
    return matched ? matched.name : ALL_CATEGORY;
  }, [initialCategory, categoryItems]);

  const [selectedCategory, setSelectedCategory] = useState<string>(resolvedInitialCategory);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [coverFallback, setCoverFallback] = useState<boolean>(false);

  const trimmedQuery = searchQuery.trim();
  const normalizedQuery = useMemo(() => normalizeSearchText(trimmedQuery), [trimmedQuery]);

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const matchesCategory =
        selectedCategory === ALL_CATEGORY ||
        (post.category?.trim() || '').toLowerCase() === selectedCategory.trim().toLowerCase();

      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;

      const haystack = normalizeSearchText(
        [post.title, post.summary || '', post.category || '', post.author || ''].join(' ')
      );
      return haystack.includes(normalizedQuery);
    });
  }, [posts, selectedCategory, normalizedQuery]);

  const isDefaultView = selectedCategory === ALL_CATEGORY && trimmedQuery.length === 0;
  const coverPost = isDefaultView && filteredPosts.length > 0 ? filteredPosts[0] : null;
  const gridPosts = coverPost ? filteredPosts.slice(1) : filteredPosts;
  const visibleGridPosts = gridPosts.slice(0, visibleCount);
  const remainingCount = Math.max(0, gridPosts.length - visibleCount);

  const handleSelectCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    setVisibleCount(PAGE_SIZE);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (categoryName === ALL_CATEGORY) {
        url.searchParams.delete('category');
      } else {
        url.searchParams.set('category', categoryName);
      }
      window.history.replaceState({}, '', `${url.pathname}${url.search}`);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    handleSelectCategory(ALL_CATEGORY);
  };

  const coverDateSource = coverPost ? coverPost.publishedAt || coverPost.createdAt : null;
  const coverFormattedDate = formatMagazineDate(coverDateSource);
  const coverImg =
    coverPost?.coverImage && coverPost.coverImage.trim()
      ? coverPost.coverImage.trim()
      : '/placeholder.jpg';

  return (
    <div className="bg-[#FAF7F2] text-[#1C1917] pt-32 md:pt-36 pb-24 md:pb-32">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* =====================================================================
            TIER 1 — EDITORIAL MASTHEAD HEADER
        ===================================================================== */}
        <header className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-3 text-[11px] sm:text-xs font-sans uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
            <span>✦ THE PLUSMOMENTS JOURNAL</span>
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
          </div>

          <h1 className="mt-5 font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-normal leading-[1.12] tracking-tight text-[#1C1917]">
            Cẩm Nang Cưới{' '}
            <em className="italic font-normal text-[#A68256]">PlusMoments</em>
          </h1>

          <p className="mt-5 text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.78] max-w-[62ch] mx-auto">
            Ấn phẩm biên tập chuyên sâu về ánh sáng điện ảnh, địa điểm chụp ảnh cưới tuyệt mỹ, định hình phong cách và kinh nghiệm chuẩn bị hôn lễ trọn vẹn cảm xúc.
          </p>

          <p className="mt-5 text-[11px] uppercase tracking-[0.2em] text-[#8C8275] font-medium">
            {posts.length} Bài Biên Tập Chuyên Sâu <span className="mx-1.5 text-[#A68256]">•</span> Cập Nhật Hằng Ngày
          </p>
        </header>

        {/* Double Editorial Rule (Classic Print Magazine Masthead Divider) */}
        <div className="mt-9 space-y-[3px]" aria-hidden="true">
          <div className="h-px w-full bg-[#A68256]/35" />
          <div className="h-px w-full bg-[#A68256]/15" />
        </div>

        {/* =====================================================================
            TIER 2 — CURATED CATEGORY FILTER & INSTANT SEARCH BAR
        ===================================================================== */}
        <div className="py-6 border-b border-[#A68256]/20 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Dynamic Category Pills with Smooth Framer Motion layoutId */}
          <nav
            aria-label="Lọc chuyên mục Cẩm Nang Cưới"
            className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar snap-x snap-mandatory px-5 -mx-5 sm:px-6 sm:-mx-6 lg:mx-0 lg:px-0 pb-1 lg:pb-0 lg:flex-wrap"
          >
            {categoryItems.map((item) => {
              const isActive = selectedCategory === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleSelectCategory(item.name)}
                  aria-pressed={isActive}
                  className={`relative shrink-0 snap-start whitespace-nowrap min-h-[44px] lg:min-h-0 px-4 py-2 rounded-full text-xs tracking-[0.12em] uppercase transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] ${
                    isActive
                      ? 'text-[#FAF7F2] font-medium'
                      : 'text-[#57534E] hover:text-[#1C1917] border border-[#A68256]/25 bg-[#FDFBF7]/75 hover:border-[#A68256]/55'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="blogHubActiveCategory"
                      transition={{ duration: 0.42, ease: LUXURY_EASE }}
                      className="absolute inset-0 rounded-full bg-[#1C1917] -z-0"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <span>{item.name}</span>
                    <span
                      className={`text-[10px] font-normal ${
                        isActive ? 'text-[#D4B996]' : 'text-[#8C8275]'
                      }`}
                    >
                      ({item.count})
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Instant Search Input */}
          <div className="relative w-full lg:w-80 xl:w-[350px] shrink-0">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#A68256]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder="Tìm kiếm bí quyết, địa điểm, concept cưới..."
              aria-label="Tìm kiếm bài viết cẩm nang cưới"
              className="w-full rounded-full bg-[#FDFBF7] border border-[#A68256]/28 pl-11 pr-10 py-2.5 text-sm text-[#1C1917] placeholder:text-[#8C8275] font-light focus:outline-none focus:border-[#A68256] transition-colors"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center text-[#8C8275] hover:text-[#1C1917] hover:bg-[#F3EDE4] transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Status Strip */}
        {!isDefaultView && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[#57534E]">
            <p className="font-light">
              Tìm thấy <strong className="font-medium text-[#1C1917]">{filteredPosts.length}</strong> bài viết
              {selectedCategory !== ALL_CATEGORY ? (
                <>
                  {' '}
                  trong chuyên mục <span className="text-[#A68256] font-medium">{selectedCategory}</span>
                </>
              ) : null}
              {trimmedQuery ? (
                <>
                  {' '}
                  cho từ khóa <span className="text-[#1C1917] font-medium">&ldquo;{trimmedQuery}&rdquo;</span>
                </>
              ) : null}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-[11px] uppercase tracking-[0.16em] text-[#A68256] hover:text-[#1C1917] underline underline-offset-4 transition-colors"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        )}

        {/* =====================================================================
            TIER 3 — COVER STORY FEATURE CARD (ONLY ON DEFAULT "TẤT CẢ" VIEW)
        ===================================================================== */}
        {coverPost && (
          <section aria-label="Bài viết tiêu điểm" className="mt-10 lg:mt-12">
            <article className="group grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden bg-[#F3EDE4] border border-[#A68256]/25">
              {/* Left 7 Columns: Wide Editorial Cover Photo (Portrait-Safe) */}
              <Link
                href={`/blog/${coverPost.slug}`}
                title={coverPost.title}
                aria-label={`Đọc trọn bài viết tiêu điểm: ${coverPost.title}`}
                className="lg:col-span-7 relative block aspect-[16/10] lg:aspect-auto lg:min-h-[440px] w-full overflow-hidden bg-[#EAE2D6]"
              >
                <Image
                  key={coverFallback ? 'cover-raw' : 'cover-opt'}
                  src={coverImg}
                  alt={coverPost.title}
                  fill
                  priority
                  fetchPriority="high"
                  unoptimized={coverFallback}
                  onError={() => {
                    if (!coverFallback) setCoverFallback(true);
                  }}
                  quality={80}
                  sizes="(max-width: 1024px) 94vw, 58vw"
                  className="object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035] select-none pointer-events-none"
                />
              </Link>

              {/* Right 5 Columns: Editorial Feature Story Copy */}
              <div className="lg:col-span-5 p-8 md:p-12 flex flex-col justify-between">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
                    ✦ BÀI VIẾT TIÊU ĐIỂM
                  </span>

                  {/* Category & Date Meta (Zero Reading Time) */}
                  <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
                    {coverPost.category && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full border border-[#A68256]/35 bg-[#FAF7F2]/80 text-[11px] uppercase tracking-[0.14em] text-[#8E6D46] font-medium">
                        {coverPost.category}
                      </span>
                    )}
                    {coverPost.category && coverFormattedDate && (
                      <span className="w-1 h-1 rounded-full bg-[#A68256]/55" aria-hidden="true" />
                    )}
                    {coverFormattedDate && coverDateSource && (
                      <time
                        dateTime={new Date(coverDateSource).toISOString()}
                        className="text-xs tracking-[0.06em] text-[#78716C]"
                      >
                        {coverFormattedDate}
                      </time>
                    )}
                  </div>

                  {/* Large Display Serif Headline */}
                  <h2 className="mt-5 font-serif text-2xl md:text-4xl font-normal leading-tight tracking-[-0.01em] text-[#1C1917]">
                    <Link
                      href={`/blog/${coverPost.slug}`}
                      className="group-hover:text-[#A68256] transition-colors duration-300"
                    >
                      {coverPost.title}
                    </Link>
                  </h2>

                  {/* 4-Line Sapo */}
                  {coverPost.summary && (
                    <p className="mt-4 text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.78] line-clamp-4">
                      {coverPost.summary}
                    </p>
                  )}
                </div>

                {/* Cover Story Luxury CTA */}
                <div className="mt-8 pt-6 border-t border-[#A68256]/22 flex flex-wrap items-center justify-between gap-4">
                  <span className="text-[11px] text-[#8C8275] font-light">
                    {coverPost.author?.trim() || 'PlusMoments Editorial Team'}
                  </span>
                  <Link
                    href={`/blog/${coverPost.slug}`}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#1C1917] text-[#FAF7F2] hover:bg-[#A68256] transition-colors duration-300 text-xs uppercase tracking-[0.18em] font-medium"
                  >
                    <span>Đọc Trọn Bài Viết</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            </article>
          </section>
        )}

        {/* =====================================================================
            TIER 4 — BORDERLESS EDITORIAL GRID & LOAD MORE
        ===================================================================== */}
        {filteredPosts.length === 0 ? (
          <div className="mt-14 rounded-2xl bg-[#F3EDE4]/70 border border-[#A68256]/25 py-16 px-6 text-center max-w-2xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
              ✦ KHÔNG TÌM THẤY BÀI VIẾT PHÙ HỢP
            </p>
            <p className="mt-3 font-serif text-2xl font-normal text-[#1C1917]">
              Chưa có bài biên tập nào khớp lựa chọn hiện tại
            </p>
            <p className="mt-2 text-sm text-[#57534E] font-light">
              Hãy thử đổi từ khóa ngắn hơn hoặc khám phá lại toàn bộ chuyên mục Cẩm Nang Cưới PlusMoments.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#A68256]/60 text-xs uppercase tracking-[0.18em] font-medium text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] transition-all duration-300"
            >
              <span>Xem Toàn Bộ Bài Viết</span>
            </button>
          </div>
        ) : (
          gridPosts.length > 0 && (
            <section aria-label="Danh sách bài viết cẩm nang cưới" className="mt-14">
              {isDefaultView && (
                <div className="flex items-center justify-between pb-4 mb-8 border-b border-[#A68256]/20">
                  <span className="text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
                    ✦ TUYỂN TẬP BÀI BIÊN TẬP
                  </span>
                  <span className="text-xs text-[#8C8275] font-light">
                    {gridPosts.length} bài viết tiếp theo
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                {visibleGridPosts.map((post, index) => (
                  <BlogCard
                    key={post.id}
                    post={post}
                    priority={!coverPost && index === 0}
                  />
                ))}
              </div>

              {/* Load More Pagination */}
              {remainingCount > 0 && (
                <div className="mt-14 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="group inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full border border-[#A68256]/60 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] transition-all duration-300 text-xs uppercase tracking-[0.2em] font-medium"
                  >
                    <span>Tải Thêm Bài Viết</span>
                    <span className="text-[11px] text-[#A68256] group-hover:text-[#D4B996] font-normal">
                      ({remainingCount} bài)
                    </span>
                  </button>
                </div>
              )}
            </section>
          )
        )}

        {/* =====================================================================
            TIER 5 — REFINED EDITORIAL CONVERSION BANNER
        ===================================================================== */}
        <section
          aria-label="Khám phá bộ sưu tập và đặt lịch tư vấn"
          className="mt-20 md:mt-24 rounded-2xl bg-[#F3EDE4] border border-[#A68256]/28 px-6 py-12 sm:px-12 sm:py-16 text-center"
        >
          <div className="max-w-3xl mx-auto">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-medium">
              ✦ PLUSMOMENTS BESPOKE ATELIER
            </p>
            <h2 className="mt-4 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal leading-[1.26] text-[#1C1917]">
              Từ trang viết cảm hứng đến những khung hình{' '}
              <em className="italic font-normal text-[#A68256]">vượt thời gian</em> của riêng hai bạn
            </h2>
            <p className="mt-4 text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.75] max-w-xl mx-auto">
              Đội ngũ nghệ sĩ hình ảnh và tư vấn viên PlusMoments luôn sẵn sàng lắng nghe câu chuyện tình yêu để thiết kế concept chụp &amp; quay độc bản dành riêng cho ngày trọng đại.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/bo-suu-tap"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full border border-[#A68256]/65 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] transition-all duration-300 text-xs uppercase tracking-[0.18em] font-medium"
              >
                <span>Xem Bộ Sưu Tập Thực Tế</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/lien-he"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1917] text-[#FAF7F2] hover:bg-[#A68256] transition-colors duration-300 text-xs uppercase tracking-[0.18em] font-medium"
              >
                <span>Đặt Lịch Tư Vấn Concept ✦</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default BlogMagazineHub;
