import Link from 'next/link';
import { ArrowLeft, ArrowRight, Calendar, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { ScrollProgressBar } from '@/components/ui/ScrollProgressBar';
import { BlogArticleTableOfContents } from '@/components/blog/BlogArticleTableOfContents';
import { formatDate } from '@/lib/utils';

export interface BlogArticleContentPost {
  title: string;
  category?: string | null;
  author?: string | null;
  publishedAt: Date | string;
  coverImage?: string | null;
  summary?: string | null;
  keywords?: string[];
}

export interface BlogArticleRelatedPost {
  id: string;
  slug: string;
  title: string;
  category?: string | null;
  coverImage?: string | null;
}

interface BlogPostArticleContentProps {
  post: BlogArticleContentPost;
  tocHeadings: Array<{ id: string; text: string }>;
  relatedPosts: BlogArticleRelatedPost[];
  basePath?: string;
  backPath?: string;
  isTestData?: boolean;
  floatingContent?: ReactNode;
  structuredDataContent?: ReactNode;
  bodyBeforeContent?: ReactNode;
  galleryContent?: ReactNode;
  beforeRelatedPosts?: ReactNode;
  afterRelatedPosts?: ReactNode;
  children: ReactNode;
}

export function BlogPostArticleContent({
  post,
  tocHeadings,
  relatedPosts,
  basePath = '/blog',
  backPath = '/blog',
  isTestData = false,
  floatingContent,
  structuredDataContent,
  bodyBeforeContent,
  galleryContent,
  beforeRelatedPosts,
  afterRelatedPosts,
  children,
}: BlogPostArticleContentProps) {
  const formattedDate = formatDate(post.publishedAt);

  return (
    <article className="pt-32 pb-24">
      <ScrollProgressBar targetContentId="blog-body-content" />
      {floatingContent}
      {structuredDataContent}

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className={isTestData ? 'flex flex-wrap items-center justify-between gap-3' : undefined}>
          <Link
            href={backPath}
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-charcoal-500 hover:text-charcoal-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại cẩm nang cưới</span>
          </Link>
          {isTestData && (
            <span className="inline-flex items-center rounded-full border border-amber-700/30 bg-amber-100 px-3 py-1 text-[10px] font-semibold tracking-[0.16em] text-amber-900">
              DỮ LIỆU THỬ NGHIỆM
            </span>
          )}
        </div>

        <header className="space-y-4 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2.5 text-[11px] font-sans uppercase tracking-[0.22em] text-[#A68256] font-medium">
            <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
            <span>✦ {post.category}</span>
            <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#1C1917] leading-[1.12] tracking-tight">
            {post.title}
          </h1>

          <div className="flex items-center justify-center gap-6 text-xs text-[#8C8275] font-mono pt-2">
            <span className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#A68256]" />
              {post.author}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#A68256]" />
              {formattedDate}
            </span>
          </div>
        </header>

        <div className="relative aspect-[16/10] w-full rounded-sm overflow-hidden border border-[#A68256]/22 bg-[#F3EDE4]">
          <ProgressiveImage
            src={post.coverImage || ''}
            alt={post.title}
            priority
            objectPosition="object-[50%_18%]"
            aspectRatio="16/10"
            aspectClassName="aspect-[16/10]"
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="w-full h-full"
            imageClassName="w-full h-full object-cover object-[50%_18%]"
          />
        </div>

        <div id="blog-body-content" className="max-w-3xl mx-auto space-y-10">
          <div className="prose prose-stone max-w-none text-charcoal-800 leading-relaxed font-light space-y-6 pt-4 text-sm sm:text-base">
            <p className="font-serif text-lg sm:text-xl font-normal text-charcoal-900 italic border-l-2 border-luxury-500 pl-4 py-1">
              {post.summary}
            </p>

            <BlogArticleTableOfContents headings={tocHeadings} />

            {bodyBeforeContent}

            <div className="space-y-6">{children}</div>

            <div className="not-prose mt-10 pt-6 border-t border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-charcoal-900 text-champagne-gold font-serif font-bold text-sm flex items-center justify-center shrink-0">
                  PM
                </div>
                <div>
                  <p className="text-xs font-semibold text-charcoal-900">
                    {post.author || 'PlusMoments Editorial Team'}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Ban Biên Tập Tạp Chí Cưới &amp; Nhiếp Ảnh Phóng Sự PlusMoments
                  </p>
                </div>
              </div>

              {(post.keywords?.length ?? 0) > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {post.keywords?.slice(0, 6).map((keyword) => (
                    <span
                      key={keyword}
                      className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[11px] border border-stone-200"
                    >
                      #{keyword}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {galleryContent}
        </div>

        {beforeRelatedPosts}

        {relatedPosts.length > 0 && (
          <section className="pt-10 border-t border-champagne-dark/30 space-y-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#A68256]">
                  ✦ CẨM NANG CƯỚI LIÊN QUAN
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-light text-charcoal-900 mt-1">
                  Bài Viết Liên Quan &amp; Mới Cập Nhật
                </h2>
              </div>
              <Link
                href={basePath}
                className="text-xs font-semibold text-[#8C6D46] hover:text-charcoal-900 inline-flex items-center gap-1 shrink-0"
              >
                <span>Xem tất cả</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {relatedPosts.map((related) => (
                <Link
                  key={related.id}
                  href={`${basePath}/${related.slug}`}
                  className="group bg-[#FDFBF7] rounded-xl overflow-hidden border border-[#A68256]/22 hover:border-[#A68256]/60 transition-all flex flex-col"
                >
                  {related.coverImage && (
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F3EDE4]">
                      <img
                        src={related.coverImage}
                        alt={related.title}
                        loading="lazy"
                        className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  )}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#A68256]">
                        {related.category}
                      </span>
                      <h3 className="font-serif text-base text-charcoal-900 group-hover:text-[#8C6D46] transition-colors line-clamp-2 leading-snug">
                        {related.title}
                      </h3>
                    </div>
                    <span className="text-[11px] text-[#8C6D46] font-medium inline-flex items-center gap-1 pt-1">
                      <span>Đọc bài viết</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {afterRelatedPosts}
      </div>
    </article>
  );
}
