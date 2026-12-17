'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookOpen, Search, X } from 'lucide-react';
import { BlogCard, BlogCardData, formatMagazineDate } from '@/components/blog/BlogCard';
import {
  BLOG_EDITORIAL_CATEGORIES,
  normalizeBlogCategory,
  resolveBlogCategoryFilter,
} from '@/lib/blog-categories';

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;
const PAGE_SIZE = 9;
const ALL_CATEGORY = 'Tất cả';

interface BlogMagazineHubProps {
  posts: BlogCardData[];
  initialCategory?: string;
  basePath?: string;
  isTestData?: boolean;
}

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function BlogMagazineHub({
  posts,
  initialCategory,
  basePath = '/blog',
  isTestData = false,
}: BlogMagazineHubProps) {
  // Build strictly the 5 canonical SEO Editorial Pillars with live post counts
  const categoryItems = useMemo(() => {
    const counts = new Map<string, number>();

    for (const post of posts) {
      const pillar = normalizeBlogCategory(post.category, post.title);
      counts.set(pillar, (counts.get(pillar) ?? 0) + 1);
    }

    return [
      { name: ALL_CATEGORY, slug: 'all', count: posts.length },
      ...BLOG_EDITORIAL_CATEGORIES.map((pillar) => ({
        name: pillar.name,
        slug: pillar.slug,
        count: counts.get(pillar.name) ?? 0,
      })),
    ];
  }, [posts]);

  // Resolve initialCategory against the 5 canonical pillars (accepts both slug and name)
  const resolvedInitialCategory = useMemo(() => {
    if (!initialCategory) return ALL_CATEGORY;
    const matchedPillar = resolveBlogCategoryFilter(initialCategory);
    return matchedPillar || ALL_CATEGORY;
  }, [initialCategory]);

  const [selectedCategory, setSelectedCategory] = useState<string>(resolvedInitialCategory);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [coverFallback, setCoverFallback] = useState<boolean>(false);
  const [isCompactSearch, setIsCompactSearch] = useState<boolean>(false);
  const [categoryScrollHints, setCategoryScrollHints] = useState({
    left: false,
    right: false,
  });
  const categoryNavRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const nav = categoryNavRef.current;
    const updateScrollHints = () => {
      if (!nav) return;

      const left = nav.scrollLeft > 1;
      const right = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 1;
      setCategoryScrollHints((current) =>
        current.left === left && current.right === right ? current : { left, right }
      );
    };

    const resizeObserver = nav ? new ResizeObserver(updateScrollHints) : null;
    if (nav) {
      resizeObserver?.observe(nav);
      nav.addEventListener('scroll', updateScrollHints, { passive: true });
      updateScrollHints();
    }

    const compactSearchQuery = window.matchMedia('(max-width: 639px)');
    const updateSearchPlaceholder = () => setIsCompactSearch(compactSearchQuery.matches);
    updateSearchPlaceholder();
    compactSearchQuery.addEventListener('change', updateSearchPlaceholder);

    return () => {
      resizeObserver?.disconnect();
      nav?.removeEventListener('scroll', updateScrollHints);
      compactSearchQuery.removeEventListener('change', updateSearchPlaceholder);
    };
  }, [categoryItems]);

  const trimmedQuery = searchQuery.trim();
  const displayQuery = trimmedQuery.replace(/\s+/g, ' ');
  const normalizedQueryTerms = useMemo(
    () => normalizeSearchText(trimmedQuery).split(/\s+/).filter(Boolean),
    [trimmedQuery]
  );

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const postPillar = normalizeBlogCategory(post.category, post.title);
      const matchesCategory =
        selectedCategory === ALL_CATEGORY || postPillar === selectedCategory;

      if (!matchesCategory) return false;
      if (normalizedQueryTerms.length === 0) return true;

      const haystack = normalizeSearchText(
        [post.title, post.summary || '', postPillar, post.author || ''].join(' ')
      );
      return normalizedQueryTerms.every((term) => haystack.includes(term));
    });
  }, [posts, selectedCategory, normalizedQueryTerms]);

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
    <div className="bg-[#FAF7F2] text-[#1C1917] pt-28 md:pt-32 pb-24 md:pb-32">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {isTestData && (
          <div className="mb-5 text-center">
            <span className="inline-flex items-center rounded-full border border-amber-700/30 bg-amber-100 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-amber-900">
              DỮ LIỆU THỬ NGHIỆM
            </span>
          </div>
        )}
        {/* =====================================================================
            TIER 1 — COMPACT EDITORIAL MASTHEAD HEADER (ABOVE-THE-FOLD OPTIMIZED)
        ===================================================================== */}
        <header className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-3 text-[11px] sm:text-xs font-sans uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
            <span>✦ THE PLUSMOMENTS JOURNAL</span>
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
          </div>

          <h1 className="mt-3.5 font-serif text-3xl sm:text-5xl lg:text-[3.1rem] font-normal leading-[1.12] tracking-tight text-[#1C1917]">
            Cẩm Nang Cưới{' '}
            <em className="italic font-normal text-[#A68256]">PlusMoments</em>
          </h1>

          <p className="mt-3 text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.72] max-w-[60ch] mx-auto">
            Ấn phẩm biên tập chuyên sâu về ánh sáng điện ảnh, địa điểm chụp ảnh cưới tuyệt mỹ, định hình phong cách và kinh nghiệm chuẩn bị hôn lễ trọn vẹn cảm xúc.
          </p>
        </header>

        {/* Double Editorial Rule (Classic Print Magazine Masthead Divider) */}
        <div className="mt-6 space-y-[3px]" aria-hidden="true">
          <div className="h-px w-full bg-[#A68256]/35" />
          <div className="h-px w-full bg-[#A68256]/15" />
        </div>

        {/* =====================================================================
            TIER 2 — SINGLE-ROW 5-PILLAR EDITORIAL FILTER & INSTANT SEARCH BAR
        ===================================================================== */}
        <div className="py-4 border-b border-[#A68256]/20 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          {/* 5 Editorial Pillars Single-Row Tabs with Smooth Framer Motion layoutId */}
          <div className="relative min-w-0 px-4 -mx-4 sm:px-6 sm:-mx-6 xl:mx-0 xl:px-0">
            <nav
              ref={categoryNavRef}
              aria-label="Lọc chuyên mục Cẩm Nang Cưới"
              className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-0.5 xl:pb-0"
            >
              {categoryItems.map((item) => {
                const isActive = selectedCategory === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleSelectCategory(item.name)}
                    onFocus={(event) => {
                      const nav = categoryNavRef.current;
                      if (!nav) return;

                      const buttonBounds = event.currentTarget.getBoundingClientRect();
                      const navBounds = nav.getBoundingClientRect();
                      if (
                        buttonBounds.left < navBounds.left ||
                        buttonBounds.right > navBounds.right
                      ) {
                        nav.scrollTo({
                          left: nav.scrollLeft + buttonBounds.left - navBounds.left,
                          behavior: 'auto',
                        });
                      }
                    }}
                    aria-pressed={isActive}
                    className={`relative shrink-0 snap-start whitespace-nowrap min-h-[44px] xl:min-h-0 px-3.5 py-2 rounded-full text-[13px] tracking-wide transition-colors duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] ${
                      isActive
                        ? 'text-[#FAF7F2] font-medium'
                        : 'text-[#57534E] hover:text-[#1C1917] border border-[#A68256]/22 bg-[#FDFBF7]/80 hover:border-[#A68256]/55'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="blogHubActiveCategory"
                        transition={{ duration: 0.38, ease: LUXURY_EASE }}
                        className="absolute inset-0 rounded-full bg-[#1C1917] -z-0"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <span>{item.name}</span>
                      <span
                        className={`text-[11px] font-normal ${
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
            {categoryScrollHints.left && (
              <span
                className="pointer-events-none absolute inset-y-0 left-4 z-20 flex w-9 items-center justify-start bg-gradient-to-r from-[#FAF7F2] via-[#FAF7F2]/95 to-transparent pl-1 text-[#A68256] sm:left-6"
                aria-hidden="true"
              >
                <ArrowLeft className="h-4 w-4" />
              </span>
            )}
            {categoryScrollHints.right && (
              <span
                className="pointer-events-none absolute inset-y-0 right-4 z-20 flex w-9 items-center justify-end bg-gradient-to-l from-[#FAF7F2] via-[#FAF7F2]/95 to-transparent pr-1 text-[#A68256] sm:right-6"
                aria-hidden="true"
              >
                <ArrowRight className="h-4 w-4" />
              </span>
            )}
          </div>

          {/* Compact Instant Search Input on the same single row */}
          <div className="relative w-full xl:w-64 shrink-0">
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
              placeholder={
                isCompactSearch
                  ? 'Tìm kiếm bài viết...'
                  : 'Tìm kiếm bí quyết, địa điểm, concept cưới...'
              }
              aria-label="Tìm kiếm bài viết cẩm nang cưới"
              className="w-full rounded-full bg-[#FDFBF7] border border-[#A68256]/28 pl-11 pr-12 py-3 text-sm text-[#1C1917] placeholder:text-[#8C8275] font-light focus:outline-none focus:border-[#A68256] focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] transition-colors xl:pr-10 xl:py-2.5"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-0 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full inline-flex items-center justify-center text-[#8C8275] hover:text-[#1C1917] hover:bg-[#F3EDE4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] transition-colors xl:right-3 xl:h-6 xl:w-6"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Active Filter Status Strip */}
        {!isDefaultView && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[#57534E]">
            <p className="font-light" role="status" aria-live="polite" aria-atomic="true">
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
              className="inline-flex min-h-11 items-center justify-center px-3 text-[11px] uppercase tracking-[0.16em] text-[#A68256] hover:text-[#1C1917] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] transition-colors xl:min-h-0 xl:px-0"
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
                href={`${basePath}/${coverPost.slug}`}
                title={coverPost.title}
                aria-label={`Đọc trọn bài viết tiêu điểm: ${coverPost.title}`}
                className="lg:col-span-7 relative block aspect-[16/10] lg:aspect-auto lg:min-h-[440px] w-full overflow-hidden bg-[#EAE2D6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A68256]"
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
                      href={`${basePath}/${coverPost.slug}`}
                      className="group-hover:text-[#A68256] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3EDE4]"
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
                    href={`${basePath}/${coverPost.slug}`}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#1C1917] text-[#FAF7F2] hover:bg-[#A68256] transition-colors duration-300 text-xs uppercase tracking-[0.18em] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3EDE4]"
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
              posts.length === 0 ? (
                <div className="mx-auto mt-10 max-w-2xl rounded-xl border border-[#A68256]/25 bg-[#F3EDE4]/70 px-5 py-10 text-center sm:mt-14 sm:rounded-2xl sm:px-8 sm:py-14 md:py-16">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#A68256]/30 bg-[#FAF7F2] text-[#A68256] sm:h-16 sm:w-16">
                    <BookOpen className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                  </div>
                  <h2 className="mt-5 font-serif text-2xl font-normal leading-snug text-[#1C1917] sm:mt-6 sm:text-3xl">
                    Hiện chưa có bài viết để hiển thị
                  </h2>
                  <p className="mx-auto mt-3 max-w-lg text-sm font-light leading-relaxed text-[#57534E] sm:text-[15px]">
                    Cẩm nang cưới đang được chuẩn bị. Mời bạn quay lại khám phá trong thời gian tới.
                  </p>
                  <Link
                    href="/"
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1C1917] px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#FAF7F2] transition-colors duration-300 hover:bg-[#A68256] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3EDE4] sm:mt-7 sm:w-auto sm:tracking-[0.18em]"
                  >
                    <span>Quay về trang chủ</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="mx-auto mt-10 max-w-2xl rounded-xl border border-[#A68256]/25 bg-[#F3EDE4]/70 px-5 py-10 text-center sm:mt-14 sm:rounded-2xl sm:px-8 sm:py-14 md:py-16">
                  <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#A68256]">
                    ✦ KHÔNG TÌM THẤY BÀI VIẾT PHÙ HỢP
                  </p>
                  <h2 className="mt-3 font-serif text-2xl font-normal leading-snug text-[#1C1917] sm:text-3xl">
                    Chưa có bài viết nào khớp lựa chọn hiện tại
                  </h2>
                  {trimmedQuery ? (
                    <p className="mt-4 break-words text-sm font-light leading-relaxed text-[#57534E] sm:text-[15px]">
                      Từ khóa đã tìm kiếm:{' '}
                      <span className="font-medium text-[#1C1917]">“{displayQuery}”</span>
                    </p>
                  ) : (
                    <p className="mt-4 text-sm font-light leading-relaxed text-[#57534E] sm:text-[15px]">
                      Chuyên mục <span className="font-medium text-[#1C1917]">{selectedCategory}</span> hiện chưa có bài viết.
                    </p>
                  )}
                  <p className="mt-2 text-sm font-light leading-relaxed text-[#57534E] sm:text-[15px]">
                    Hãy thử một từ khóa khác hoặc đặt lại bộ lọc để xem thêm bài viết.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#A68256]/60 px-6 py-3 text-xs font-medium uppercase tracking-[0.16em] text-[#1C1917] transition-all duration-300 hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3EDE4] sm:mt-7 sm:w-auto sm:tracking-[0.18em] xl:min-h-0"
                  >
                    <span>Đặt lại bộ lọc</span>
                  </button>
                </div>
              )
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
                    basePath={basePath}
                  />
                ))}
              </div>

              {/* Load More Pagination */}
              {remainingCount > 0 && (
                <div className="mt-14 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="group inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full border border-[#A68256]/60 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] transition-all duration-300 text-xs uppercase tracking-[0.2em] font-medium"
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
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full border border-[#A68256]/65 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3EDE4] transition-all duration-300 text-xs uppercase tracking-[0.18em] font-medium"
              >
                <span>Xem Bộ Sưu Tập Thực Tế</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/lien-he"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1917] text-[#FAF7F2] hover:bg-[#A68256] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3EDE4] transition-colors duration-300 text-xs uppercase tracking-[0.18em] font-medium"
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
