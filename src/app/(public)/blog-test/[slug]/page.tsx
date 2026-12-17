import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlogPostArticleContent } from '@/components/blog/BlogPostArticleContent';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { BLOG_TEST_POSTS } from '@/data/blog-test-posts';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bài viết mẫu thử nghiệm | PlusMoments',
  robots: { index: false, follow: false },
};

export default function BlogTestPostPage({ params }: { params: { slug: string } }) {
  if (process.env.NODE_ENV !== 'development') notFound();

  const post = BLOG_TEST_POSTS.find((item) => item.slug === params.slug);
  if (!post) notFound();

  const relatedPosts = [
    ...BLOG_TEST_POSTS.filter(
      (item) => item.slug !== post.slug && item.category === post.category
    ),
    ...BLOG_TEST_POSTS.filter(
      (item) => item.slug !== post.slug && item.category !== post.category
    ),
  ].slice(0, 3);
  const tocHeadings = post.sections.map((section, index) => ({
    id: `muc-${index + 1}`,
    text: section.heading,
  }));

  return (
    <BlogPostArticleContent
      post={post}
      tocHeadings={tocHeadings}
      relatedPosts={relatedPosts}
      basePath="/blog-test"
      backPath="/blog-test"
      isTestData
    >
      {post.sections.map((section, index) => (
        <section key={section.heading} className="space-y-5">
          <h2
            id={`muc-${index + 1}`}
            className="scroll-mt-28 font-serif text-2xl sm:text-3xl font-normal text-[#1C1917] mt-12 mb-4 border-b border-[#A68256]/25 pb-3 tracking-tight"
          >
            {section.heading}
          </h2>
          {section.paragraphs.map((paragraph) => (
            <p
              key={paragraph}
              className="text-[#57534E] leading-[1.85] mb-5 font-light text-base sm:text-[17px]"
            >
              {paragraph}
            </p>
          ))}
          <figure className="not-prose my-9 flex flex-col items-center w-full">
            <div className="w-full overflow-hidden rounded-xl border border-[#A68256]/22 bg-[#F3EDE4]/60">
              <ProgressiveImage
                src={section.image}
                alt={section.imageAlt}
                objectPosition="object-[50%_18%]"
                aspectRatio="3/2"
                aspectClassName="aspect-[3/2]"
                className="w-full"
                imageClassName="w-full h-full object-cover object-[50%_18%]"
              />
            </div>
            <figcaption className="mt-3 text-center text-sm text-[#78716C] italic font-serif max-w-2xl px-4 leading-relaxed">
              {section.caption}
            </figcaption>
          </figure>
        </section>
      ))}
    </BlogPostArticleContent>
  );
}
