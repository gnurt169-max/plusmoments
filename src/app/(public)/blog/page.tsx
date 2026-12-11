import React from 'react';
import type { Metadata } from 'next';
import { getCachedBlogs, getCachedSystemSettings } from '@/lib/cached-queries';
import { ensureBlogCoversDeduplicatedOnce } from '@/lib/blog-media-selector';
import { normalizeBlogCategory } from '@/lib/blog-categories';
import { ensureBlogCategoriesConsolidatedOnce } from '@/lib/blog-categories-server';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';
import { BlogMagazineHub } from '@/components/blog/BlogMagazineHub';
import type { BlogCardData } from '@/components/blog/BlogCard';

export const revalidate = 60; // Refresh blog hub promptly for newly published posts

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
  await Promise.all([
    ensureBlogCoversDeduplicatedOnce(),
    ensureBlogCategoriesConsolidatedOnce(),
  ]);

  const [posts, settings] = await Promise.all([
    getCachedBlogs(),
    getCachedSystemSettings(),
  ]);

  const baseUrl = settings.canonicalBaseUrl?.replace(/\/+$/, '') || 'https://plusmoments.vn';

  const serializedPosts: BlogCardData[] = posts.map((post) => ({
    id: post.id,
    slug: post.slug,
    title: post.title,
    summary: post.summary,
    coverImage: post.coverImage,
    category: normalizeBlogCategory(post.category, post.title),
    author: post.author,
    publishedAt: post.publishedAt ? new Date(post.publishedAt).toISOString() : null,
    createdAt: post.createdAt ? new Date(post.createdAt).toISOString() : null,
  }));

  return (
    <>
      {/* Schema.org BreadcrumbList */}
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: baseUrl },
          { name: 'Cẩm Nang Cưới', item: `${baseUrl}/blog` },
        ]}
      />

      <BlogMagazineHub
        posts={serializedPosts}
        initialCategory={searchParams?.category}
      />
    </>
  );
}
