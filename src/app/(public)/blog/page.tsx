import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getCachedBlogs, getCachedSystemSettings } from '@/lib/cached-queries';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';
import { BlogCard } from '@/components/blog/BlogCard';

export async function generateMetadata(): Promise<Metadata> {
  const [posts, settings] = await Promise.all([
    getCachedBlogs(),
    getCachedSystemSettings(),
  ]);
  const baseUrl = settings.canonicalBaseUrl?.replace(/\/+$/, '') || 'https://plusmoments.vn';
  const hasPosts = posts.length > 0;

  return {
    title: 'Cẩm Nang Cưới & Kinh Nghiệm Chụp Ảnh | PlusMoments Blog',
    description:
      'Chia sẻ kinh nghiệm chụp ảnh cưới ngoại cảnh, chọn váy cưới phù hợp vóc dáng, bí quyết chuẩn bị đám cưới hoàn hảo từ PlusMoments Studio.',
    alternates: {
      canonical: `${baseUrl}/blog`,
    },
    robots: {
      index: hasPosts,
      follow: true,
      googleBot: {
        index: hasPosts,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    openGraph: {
      title: 'Cẩm Nang Cưới & Kinh Nghiệm Chụp Ảnh | PlusMoments Blog',
      description:
        'Chia sẻ kinh nghiệm chụp ảnh cưới ngoại cảnh, chọn váy cưới phù hợp vóc dáng, bí quyết chuẩn bị đám cưới hoàn hảo từ PlusMoments Studio.',
      url: `${baseUrl}/blog`,
      siteName: 'PlusMoments Wedding Pictures & Films',
      locale: 'vi_VN',
      type: 'website',
      images: [
        {
          url: `${baseUrl}/images/og-image.jpg`,
          width: 1200,
          height: 630,
          alt: 'Cẩm Nang Cưới & Kinh Nghiệm Chụp Ảnh | PlusMoments Blog',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Cẩm Nang Cưới & Kinh Nghiệm Chụp Ảnh | PlusMoments Blog',
      description:
        'Chia sẻ kinh nghiệm chụp ảnh cưới ngoại cảnh, chọn váy cưới phù hợp vóc dáng, bí quyết chuẩn bị đám cưới hoàn hảo từ PlusMoments Studio.',
      images: [`${baseUrl}/images/og-image.jpg`],
    },
  };
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams?: { category?: string };
}) {
  const selectedCategory = searchParams?.category;

  const [posts, settings] = await Promise.all([
    getCachedBlogs(),
    getCachedSystemSettings(),
  ]);

  const baseUrl = settings.canonicalBaseUrl || 'https://plusmoments.vn';

  // Trích xuất danh mục duy nhất từ chính mảng bài viết thực tế trong Database
  const dynamicCategories = Array.from(
    new Set(
      posts
        .map((p) => p.category?.trim())
        .filter((cat): cat is string => Boolean(cat))
    )
  );

  const categories = ['Tất Cả', ...dynamicCategories];

  // Lọc chuẩn hóa chuỗi theo danh mục đã chọn
  const filteredPosts =
    !selectedCategory || selectedCategory === 'Tất Cả'
      ? posts
      : posts.filter(
          (p) =>
            (p.category?.trim() || '').toLowerCase() ===
            selectedCategory.trim().toLowerCase()
        );

  return (
    <div className="pt-32 pb-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
      {/* Schema.org BreadcrumbList */}
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: baseUrl },
          { name: 'Cẩm Nang Cưới', item: `${baseUrl}/blog` },
        ]}
      />
      <div className="text-center max-w-2xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2.5 text-[11px] font-sans uppercase tracking-[0.22em] text-[#A68256] font-medium">
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
          <span>✦ Kinh Nghiệm &amp; Cảm Hứng</span>
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
        </div>
        <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl font-normal leading-[1.12] text-[#1C1917]">
          Cẩm Nang Cưới <em className="italic text-[#A68256]">PlusMoments</em>
        </h1>
        <div className="w-20 h-px bg-gradient-to-r from-transparent via-[#A68256] to-transparent mx-auto" aria-hidden="true" />
        <p className="text-sm text-[#57534E] font-light leading-[1.75] max-w-[65ch] mx-auto">
          Những bài viết biên tập chuyên sâu về ánh sáng, tạo dáng tự nhiên và kinh nghiệm chuẩn bị cho ngày hôn lễ trọn vẹn nhất.
        </p>
      </div>

      {/* CATEGORY FILTER CHIPS (Chỉ hiển thị khi có từ 2 danh mục thực tế trở lên) */}
      {dynamicCategories.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          {categories.map((cat) => {
            const isAll = cat === 'Tất Cả';
            const isActive = isAll
              ? !selectedCategory || selectedCategory === 'Tất Cả'
              : selectedCategory?.trim().toLowerCase() === cat.trim().toLowerCase();
            const href = isAll ? '/blog' : `/blog?category=${encodeURIComponent(cat)}`;

            return (
              <Link
                key={cat}
                href={href}
                className={`px-5 py-2.5 rounded-full text-xs uppercase tracking-wider font-medium transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A880] focus-visible:ring-offset-2 ${
                  isActive
                    ? 'bg-charcoal-900 text-white shadow-md font-semibold'
                    : 'bg-white text-charcoal-700 hover:bg-[#C5A880]/15 border border-stone-200/80 shadow-2xs'
                }`}
              >
                {cat}
              </Link>
            );
          })}
        </div>
      )}

      {filteredPosts.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-stone-200/80 p-8 max-w-xl mx-auto space-y-3 shadow-sm">
          <p className="text-sm text-charcoal-600 font-light">
            Chưa có bài viết nào trong chuyên mục này.
          </p>
          <Link
            href="/blog"
            className="inline-block text-xs uppercase tracking-wider font-medium text-luxury-600 hover:text-luxury-800 underline underline-offset-4"
          >
            Xem tất cả bài viết
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredPosts.map((post, idx) => (
            <BlogCard
              key={post.id}
              post={post}
              priority={idx === 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}
