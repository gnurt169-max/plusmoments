import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogMagazineHub } from '@/components/blog/BlogMagazineHub';
import type { BlogCardData } from '@/components/blog/BlogCard';
import { BLOG_TEST_POSTS } from '@/data/blog-test-posts';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Blog thử nghiệm | PlusMoments',
  robots: { index: false, follow: false },
};

export default function BlogTestPage({
  searchParams,
}: {
  searchParams?: { category?: string };
}) {
  if (process.env.NODE_ENV !== 'development') notFound();

  const posts: BlogCardData[] = BLOG_TEST_POSTS.map((post) => ({
    id: post.id,
    slug: post.slug,
    title: post.title,
    summary: post.summary,
    coverImage: post.coverImage,
    category: post.category,
    author: post.author,
    publishedAt: post.publishedAt,
    createdAt: post.createdAt,
  }));

  return (
    <BlogMagazineHub
      posts={posts}
      initialCategory={searchParams?.category}
      basePath="/blog-test"
      isTestData
    />
  );
}
