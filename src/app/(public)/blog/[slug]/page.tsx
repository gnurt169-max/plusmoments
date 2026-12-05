import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getCachedBlogBySlug, getCachedBlogs, getCachedSystemSettings } from '@/lib/cached-queries';
import { formatDate, toAbsoluteUrl } from '@/lib/utils';
import { ConsultationForm } from '@/components/home/ConsultationForm';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';
import { ProtectedImage } from '@/components/common/ProtectedImage';
import { SafeImage } from '@/components/common/SafeImage';
import { LinkedPackageCard } from '@/components/common/LinkedPackageCard';
import { isOptimizedUploadWebp } from '@/lib/image-utils';
import { ArrowLeft, ArrowRight, Calendar, User, Sparkles, Images } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import DOMPurify from 'isomorphic-dompurify';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { ScrollProgressBar } from '@/components/ui/ScrollProgressBar';
import { FloatingStoryPill } from '@/components/ui/FloatingStoryPill';
import { NextStoryTeaser } from '@/components/common/NextStoryTeaser';
import { GoogleDriveVideoList, type GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import { resolveMediaListDimensions } from '@/lib/server-image-dimensions';

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getCachedBlogBySlug(params.slug);

  if (!post) {
    return { title: 'Không tìm thấy bài viết | PlusMoments' };
  }

  const settings = await getCachedSystemSettings();
  const baseUrl = settings.canonicalBaseUrl || 'https://plusmoments.vn';
  const postUrl = `${baseUrl}/blog/${post.slug}`;

  const title = post.metaTitle || `${post.title} | PlusMoments Blog`;
  const description = post.metaDescription || post.summary;

  const coverImageUrl = toAbsoluteUrl(post.coverImage, baseUrl);

  return {
    title,
    description,
    alternates: {
      canonical: postUrl,
    },
    openGraph: {
      title,
      description,
      url: postUrl,
      images: [{ url: coverImageUrl, width: 1200, height: 630 }],
      type: 'article',
      publishedTime: new Date(post.publishedAt).toISOString(),
      authors: [post.author],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [coverImageUrl],
    },
  };
}

function extractTocHeadings(markdown: string): Array<{ id: string; text: string }> {
  if (!markdown) return [];
  const headings: Array<{ id: string; text: string }> = [];
  const regex = /^##\s+(.+)$/gim;
  let match: RegExpExecArray | null;
  let idx = 1;
  while ((match = regex.exec(markdown)) !== null) {
    const clean = match[1].replace(/\*\*|\*/g, '').trim();
    if (clean) {
      headings.push({ id: `muc-${idx}`, text: clean });
      idx += 1;
    }
  }
  return headings;
}

function formatHtmlOrMarkdown(raw: string, headingCounter?: { current: number }): string {
  if (!raw) return '';
  let str = raw.trim();

  // If text does not contain HTML tags, convert markdown formatting into luxurious HTML
  const hasHtml = /<[a-z][\s\S]*>/i.test(str);
  if (!hasHtml) {
    // Horizontal rules
    str = str.replace(/^\s*---+\s*$/gim, '<hr class="my-8 border-stone-200/80" />');

    // Blockquotes
    str = str.replace(
      /^>\s?(.*)$/gim,
      '<blockquote class="my-5 pl-4 py-2 border-l-2 border-luxury-500 bg-champagne/30 rounded-r-xl text-charcoal-800 italic font-serif text-base leading-relaxed">$1</blockquote>'
    );

    // Markdown headers (with anchor IDs for Table of Contents)
    str = str.replace(
      /^###\s+(.*$)/gim,
      '<h3 class="font-serif text-xl sm:text-2xl font-light text-charcoal-900 mt-7 mb-3">$1</h3>'
    );
    str = str.replace(/^##\s+(.*$)/gim, (_full, titleText: string) => {
      const idx = headingCounter ? ++headingCounter.current : 1;
      return `<h2 id="muc-${idx}" class="scroll-mt-28 font-serif text-2xl sm:text-3xl font-light text-charcoal-900 mt-10 mb-4 border-b border-stone-200/70 pb-2.5">${titleText}</h2>`;
    });
    str = str.replace(
      /^#\s+(.*$)/gim,
      '<h2 class="font-serif text-3xl sm:text-4xl font-light text-charcoal-900 mt-10 mb-4">$1</h2>'
    );

    // Markdown links [text](url) -> internal/external styled anchors
    str = str.replace(
      /\[([^\]]+)\]\(([^)\s]+)\)/g,
      (_m, label: string, href: string) => {
        const isExternal = /^https?:\/\//i.test(href) && !href.includes('plusmoments.vn');
        const targetAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a href="${href}"${targetAttrs} class="text-luxury-700 font-medium underline underline-offset-4 decoration-luxury-400/70 hover:text-luxury-900 hover:decoration-luxury-700 transition-colors">${label}</a>`;
      }
    );

    // Bold & italic
    str = str.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-charcoal-900">$1</strong>');
    str = str.replace(/\*(.*?)\*/g, '<em class="italic text-charcoal-800">$1</em>');

    // Bullet lists
    str = str.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="my-1 text-stone-700 leading-relaxed">$1</li>');
    str = str.replace(/((?:<li.*<\/li>\s*)+)/gim, '<ul class="list-disc pl-5 my-4 space-y-1.5 text-stone-700">$1</ul>');

    // Paragraphs
    const paras = str.split(/\n\s*\n/);
    str = paras
      .map((p) => {
        const trimmed = p.trim();
        if (!trimmed) return '';
        if (
          trimmed.startsWith('<h') ||
          trimmed.startsWith('<ul') ||
          trimmed.startsWith('<ol') ||
          trimmed.startsWith('<blockquote') ||
          trimmed.startsWith('<hr')
        ) {
          return trimmed;
        }
        return `<p class="text-stone-700 leading-relaxed mb-5 font-light text-base sm:text-[17px]">${trimmed.replace(/\n/g, '<br/>')}</p>`;
      })
      .join('\n');
  } else {
    // Enhance existing HTML tags with luxurious styling classes
    str = str
      .replace(/<h2>/gi, '<h2 class="font-serif text-2xl sm:text-3xl font-light text-charcoal-900 mt-10 mb-4 border-b border-stone-200/70 pb-2.5">')
      .replace(/<h3>/gi, '<h3 class="font-serif text-xl sm:text-2xl font-light text-charcoal-900 mt-7 mb-3">')
      .replace(/<p>/gi, '<p class="text-stone-700 leading-relaxed mb-5 font-light text-base sm:text-[17px]">')
      .replace(/<ul>/gi, '<ul class="list-disc pl-5 my-4 space-y-1.5 text-stone-700">')
      .replace(/<ol>/gi, '<ol class="list-decimal pl-5 my-4 space-y-1.5 text-stone-700">')
      .replace(/<li>/gi, '<li class="my-1 leading-relaxed">');
  }

  return str;
}

function renderContentWithImages(
  content: string,
  images: Array<{
    id: string;
    url: string;
    alt: string | null;
    caption: string | null;
    orderIndex: number;
    width?: number | null;
    height?: number | null;
    orientation?: 'landscape' | 'portrait';
  }>,
  postTitle: string,
  photoAlbumCreditMap?: Map<string, { title: string; slug: string }>
) {
  const usedIndices = new Set<number>();
  const headingCounter = { current: 0 };
  // Match [image:N] OR ![alt](url) optionally followed on the next line by an italic *caption*
  const pattern = /(?:\[image:(\d+)\])|(?:!\[(.*?)\]\((.*?)\)(?:\s*\n\s*\*([^*\n]+)\*)?)/g;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(content)) !== null) {
    const textBefore = content.substring(lastIndex, match.index);
    if (textBefore.trim()) {
      parts.push(
        <div
          key={`text-${lastIndex}`}
          className="prose prose-stone max-w-none text-charcoal-800 leading-relaxed font-light"
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(formatHtmlOrMarkdown(textBefore, headingCounter)),
          }}
        />
      );
    }

    if (match[1] !== undefined) {
      const num = parseInt(match[1], 10);
      const imgIdx = num - 1;
      const targetImg = images[imgIdx];

      if (targetImg) {
        usedIndices.add(imgIdx);
        const isPortrait = targetImg.orientation === 'portrait';
        parts.push(
          <figure
            key={`sc-img-${match.index}`}
            className="my-8 flex flex-col items-center w-full break-inside-avoid"
          >
            <div className={`w-full ${isPortrait ? 'max-w-md sm:max-w-lg' : 'max-w-3xl'}`}>
              <ProgressiveImage
                src={targetImg.url}
                alt={targetImg.alt || postTitle}
                orientation={targetImg.orientation}
                objectPosition="object-[50%_18%]"
                aspectRatio={isPortrait ? '3/4' : '3/2'}
                aspectClassName={isPortrait ? 'aspect-[3/4]' : 'aspect-[3/2]'}
                priority={false}
                watermark
                watermarkText="PlusMoments Photography"
                className="rounded-sm border border-[#A68256]/22"
                imageClassName="w-full h-full object-cover object-[50%_18%] block"
              />
            </div>
            {targetImg.caption && (
              <figcaption className="mt-3 text-center text-xs sm:text-sm text-[#78716C] italic font-serif max-w-xl px-4">
                {targetImg.caption}
              </figcaption>
            )}
          </figure>
        );
      }
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const mdAlt = match[2];
      const mdUrl = match[3];
      const italicCaption = match[4]?.trim();
      const matchedIdx = images.findIndex((im) => im.url === mdUrl);
      if (matchedIdx >= 0) usedIndices.add(matchedIdx);
      const matchedImg = matchedIdx >= 0 ? images[matchedIdx] : null;
      const isPortrait = matchedImg?.orientation === 'portrait';
      const sourceAlbum = photoAlbumCreditMap?.get(mdUrl);

      parts.push(
        <figure
          key={`md-img-${match.index}`}
          className="my-8 flex flex-col items-center w-full break-inside-avoid"
        >
          <div className={`w-full ${isPortrait ? 'max-w-md sm:max-w-lg' : 'max-w-3xl'}`}>
            <ProgressiveImage
              src={mdUrl}
              alt={mdAlt || matchedImg?.alt || postTitle}
              orientation={matchedImg?.orientation || 'landscape'}
              objectPosition="object-[50%_18%]"
              aspectRatio={isPortrait ? '3/4' : '3/2'}
              aspectClassName={isPortrait ? 'aspect-[3/4]' : 'aspect-[3/2]'}
              priority={false}
              watermark
              watermarkText="PlusMoments Photography"
              className="rounded-sm border border-[#A68256]/22"
              imageClassName="w-full h-full object-cover object-[50%_18%] block"
            />
          </div>
          {(italicCaption || mdAlt) && (
            <figcaption className="mt-3 text-center text-xs sm:text-sm text-[#78716C] italic font-serif max-w-xl px-4 leading-relaxed">
              {italicCaption || mdAlt}
            </figcaption>
          )}
          {sourceAlbum && (
            <Link
              href={`/bo-suu-tap/${sourceAlbum.slug}`}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-luxury-700 hover:text-luxury-900 bg-champagne/50 hover:bg-champagne px-2.5 py-0.5 rounded-full border border-champagne-dark/30 transition-colors"
            >
              <Images className="w-3 h-3" />
              <span>Xem bộ sưu tập: {sourceAlbum.title}</span>
              <ArrowRight className="w-2.5 h-2.5" />
            </Link>
          )}
        </figure>
      );
    }

    lastIndex = pattern.lastIndex;
  }

  const remainingText = content.substring(lastIndex);
  if (remainingText.trim()) {
    parts.push(
      <div
        key={`text-${lastIndex}`}
        className="prose prose-stone max-w-none text-charcoal-800 leading-relaxed font-light"
        dangerouslySetInnerHTML={{
          __html: DOMPurify.sanitize(formatHtmlOrMarkdown(remainingText, headingCounter)),
        }}
      />
    );
  }

  return { parts, usedIndices };
}

interface BlogImageItem {
  id: string;
  url: string;
  alt: string | null;
  caption: string | null;
  orientation?: 'landscape' | 'portrait';
}

function renderBlogFigureCard(
  img: BlogImageItem,
  aspectClass: string,
  wrapperClass: string = 'w-full',
  isPriority: boolean = false
) {
  const isPortrait = img.orientation === 'portrait';
  const resolvedAspect = aspectClass || (isPortrait ? 'aspect-[3/4]' : 'aspect-[3/2]');

  return (
    <figure className={`flex flex-col items-center ${wrapperClass} overflow-hidden my-3 sm:my-4`}>
      <ProgressiveImage
        src={img.url}
        alt={img.alt || 'Hình ảnh phóng sự cưới'}
        orientation={img.orientation}
        objectPosition="object-[50%_18%]"
        aspectRatio={resolvedAspect.includes('3/4') ? '3/4' : '3/2'}
        aspectClassName={resolvedAspect}
        priority={isPriority}
        watermark
        watermarkText="PlusMoments Photography"
        className="rounded-sm border border-[#A68256]/22"
        imageClassName="w-full h-full object-cover object-[50%_18%] block"
      />
      {img.caption && (
        <figcaption className="mt-2.5 sm:mt-3 text-center text-xs sm:text-sm text-[#78716C] italic font-serif max-w-xl px-4 leading-relaxed">
          {img.caption}
        </figcaption>
      )}
    </figure>
  );
}

function renderBalancedBlogImageSection(images: BlogImageItem[]) {
  const rows: Array<
    | { type: 'pair-portrait'; items: [BlogImageItem, BlogImageItem] }
    | { type: 'pair-landscape'; items: [BlogImageItem, BlogImageItem] }
    | { type: 'single-portrait'; items: [BlogImageItem] }
    | { type: 'single-landscape'; items: [BlogImageItem] }
  > = [];

  let i = 0;
  while (i < images.length) {
    const current = images[i];
    const next = images[i + 1];

    if (next && next.orientation === current.orientation) {
      if (current.orientation === 'portrait') {
        rows.push({ type: 'pair-portrait', items: [current, next] });
      } else {
        rows.push({ type: 'pair-landscape', items: [current, next] });
      }
      i += 2;
    } else {
      if (current.orientation === 'portrait') {
        rows.push({ type: 'single-portrait', items: [current] });
      } else {
        rows.push({ type: 'single-landscape', items: [current] });
      }
      i += 1;
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6 pt-4 [overflow-anchor:none]">
      {rows.map((row, rowIdx) => {
        if (row.type === 'pair-portrait') {
          return (
            <div
              key={`row-pair-port-${rowIdx}-${row.items[0].id}`}
              className="grid grid-cols-1 sm:grid-cols-2 gap-5 md:gap-6 items-start"
            >
              {row.items.map((img) => renderBlogFigureCard(img, 'aspect-[3/4]', 'w-full'))}
            </div>
          );
        }

        if (row.type === 'pair-landscape') {
          return (
            <div
              key={`row-pair-land-${rowIdx}-${row.items[0].id}`}
              className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6 items-start"
            >
              {row.items.map((img) => renderBlogFigureCard(img, 'aspect-[3/2]', 'w-full'))}
            </div>
          );
        }

        if (row.type === 'single-portrait') {
          return (
            <div
              key={`row-single-port-${rowIdx}-${row.items[0].id}`}
              className="flex justify-center"
            >
              {renderBlogFigureCard(
                row.items[0],
                'aspect-[3/4]',
                'w-full max-w-[460px] mx-auto'
              )}
            </div>
          );
        }

        // single-landscape
        return (
          <div
            key={`row-single-land-${rowIdx}-${row.items[0].id}`}
            className="w-full flex justify-center"
          >
            {renderBlogFigureCard(
              row.items[0],
              'aspect-[3/2]',
              'w-full max-w-4xl mx-auto'
            )}
          </div>
        );
      })}
    </div>
  );
}

export default async function BlogPostPage({ params }: Props) {
  const [post, allBlogs, settings] = await Promise.all([
    getCachedBlogBySlug(params.slug),
    getCachedBlogs(),
    getCachedSystemSettings(),
  ]);

  if (!post) {
    notFound();
  }

  const baseUrl = settings.canonicalBaseUrl || 'https://plusmoments.vn';
  const postUrl = `${baseUrl}/blog/${post.slug}`;

  // Find next blog post for Next Story Teaser
  const currentIdx = allBlogs.findIndex((b) => b.slug === params.slug);
  const nextPost =
    allBlogs.length > 1
      ? allBlogs[(currentIdx + 1) % allBlogs.length]
      : null;

  const resolvedImages = await resolveMediaListDimensions(post.images || []);

  // Query related wedding albums (explicit relatedAlbumIds first, fallback to 3 latest published albums)
  const explicitAlbumIds: string[] = Array.isArray((post as any).relatedAlbumIds)
    ? (post as any).relatedAlbumIds.filter(Boolean)
    : [];

  let relatedAlbums: Array<{
    id: string;
    title: string;
    slug: string;
    coupleNames: string;
    concept: string;
    location: string;
    coverImage: string;
    media: Array<{ url: string }>;
  }> = [];

  try {
    if (explicitAlbumIds.length > 0) {
      relatedAlbums = await prisma.album.findMany({
        where: { id: { in: explicitAlbumIds }, published: true },
        select: {
          id: true,
          title: true,
          slug: true,
          coupleNames: true,
          concept: true,
          location: true,
          coverImage: true,
          media: { select: { url: true }, take: 30 },
        },
      });
    }

    // Fallback or top-up to at least 2–3 published albums so no blog post is ever empty
    if (relatedAlbums.length < 2) {
      const existingIds = new Set(relatedAlbums.map((a) => a.id));
      const fallbackAlbums = await prisma.album.findMany({
        where: {
          published: true,
          ...(existingIds.size > 0 ? { id: { notIn: Array.from(existingIds) } } : {}),
        },
        orderBy: [{ featured: 'desc' }, { updatedAt: 'desc' }],
        take: 3 - relatedAlbums.length,
        select: {
          id: true,
          title: true,
          slug: true,
          coupleNames: true,
          concept: true,
          location: true,
          coverImage: true,
          media: { select: { url: true }, take: 20 },
        },
      });
      relatedAlbums = [...relatedAlbums, ...fallbackAlbums];
    }
  } catch (err) {
    console.warn('[BLOG_RELATED_ALBUMS_QUERY_WARNING]', err);
  }

  // Build map from photo URL -> source Album for subtle inline credit badge under inline photos
  const photoAlbumCreditMap = new Map<string, { title: string; slug: string }>();
  for (const album of relatedAlbums) {
    if (album.coverImage) {
      photoAlbumCreditMap.set(album.coverImage, { title: album.title, slug: album.slug });
    }
    for (const m of album.media || []) {
      if (m.url) {
        photoAlbumCreditMap.set(m.url, { title: album.title, slug: album.slug });
      }
    }
  }

  const { parts: renderedContent, usedIndices } = renderContentWithImages(
    post.content,
    resolvedImages,
    post.title,
    photoAlbumCreditMap
  );

  const unusedImages = resolvedImages.filter((_, idx) => !usedIndices.has(idx));

  // Article JSON-LD with absolute image URL for 100% Google Rich Results validation
  const absoluteCoverImage = post.coverImage
    ? post.coverImage.startsWith('http')
      ? post.coverImage
      : `https://plusmoments.vn${post.coverImage.startsWith('/') ? '' : '/'}${post.coverImage}`
    : undefined;

  const tocHeadings = extractTocHeadings(post.content);
  const wordCount = (post.content || '').split(/\s+/).filter(Boolean).length;
  const postKeywords: string[] = Array.isArray((post as any).keywords) ? (post as any).keywords : [];

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.metaDescription || post.summary,
    image: absoluteCoverImage,
    datePublished: new Date(post.publishedAt).toISOString(),
    dateModified: new Date(post.updatedAt).toISOString(),
    articleSection: post.category,
    wordCount,
    ...(postKeywords.length > 0 ? { keywords: postKeywords.join(', ') } : {}),
    inLanguage: 'vi-VN',
    author: {
      '@type': 'Organization',
      name: post.author || 'PlusMoments Editorial Team',
      url: baseUrl,
    },
    publisher: {
      '@type': 'Organization',
      name: settings.siteName,
      logo: {
        '@type': 'ImageObject',
        url: `${baseUrl}/logo.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
  };

  return (
    <article className="pt-32 pb-24">
      {/* 1. EDITORIAL READING PROGRESS BAR */}
      <ScrollProgressBar targetContentId="blog-body-content" />

      {/* 2. FLOATING STORY & CONSULTATION PILL */}
      <FloatingStoryPill
        title={post.title}
        type="blog"
        conceptName={post.category || undefined}
        targetFormId="consultation-section"
        targetContentId="blog-body-content"
        targetCtaZoneId={post.package ? 'linked-package-section' : 'consultation-section'}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: baseUrl },
          { name: 'Cẩm Nang Cưới', item: `${baseUrl}/blog` },
          { name: post.title, item: postUrl },
        ]}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div>
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-charcoal-500 hover:text-charcoal-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại cẩm nang cưới</span>
          </Link>
        </div>

        <div className="space-y-4 text-center max-w-3xl mx-auto">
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
              {formatDate(post.publishedAt)}
            </span>
          </div>
        </div>

        {/* Featured Wide Cover Image (Art Print Frame, Portrait-Safe Focal Point) */}
        <div className="relative aspect-[16/10] w-full rounded-sm overflow-hidden border border-[#A68256]/22 bg-[#F3EDE4]">
          <ProgressiveImage
            src={post.coverImage || ''}
            alt={post.title}
            priority={true}
            objectPosition="object-[50%_18%]"
            aspectRatio="16/10"
            aspectClassName="aspect-[16/10]"
            sizes="(max-width: 1024px) 100vw, 1024px"
            className="w-full h-full"
            imageClassName="w-full h-full object-cover object-[50%_18%]"
          />
        </div>

        {/* Body Content & Story Gallery in Focused Editorial Reading Column (max-w-3xl mx-auto) */}
        <div id="blog-body-content" className="max-w-3xl mx-auto space-y-10">
          <div className="prose prose-stone max-w-none text-charcoal-800 leading-relaxed font-light space-y-6 pt-4 text-sm sm:text-base">
            <p className="font-serif text-lg sm:text-xl font-normal text-charcoal-900 italic border-l-2 border-luxury-500 pl-4 py-1">
              {post.summary}
            </p>

            {/* MỤC LỤC BÀI VIẾT (TABLE OF CONTENTS) */}
            {tocHeadings.length >= 2 && (
              <nav
                aria-label="Mục lục bài viết"
                className="not-prose my-6 p-5 rounded-2xl bg-[#FAF8F5] border border-[#E8E2D9] space-y-2.5"
              >
                <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-luxury-700">
                  Mục Lục Bài Viết
                </p>
                <ol className="space-y-1.5 list-decimal pl-5 text-sm text-charcoal-700">
                  {tocHeadings.map((h) => (
                    <li key={h.id}>
                      <a
                        href={`#${h.id}`}
                        className="hover:text-luxury-700 hover:underline underline-offset-4 transition-colors"
                      >
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            {/* VIDEO ĐÍNH KÈM TRONG BÀI VIẾT (GOOGLE DRIVE VIDEOS) */}
            {(post as any).videoLinks && Array.isArray((post as any).videoLinks) && (post as any).videoLinks.length > 0 && (
              <div className="not-prose my-8 space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <span className="text-xs uppercase tracking-widest text-[#1C1917] font-semibold flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-[#8C6D46]" />
                    <span>Video Đính Kèm Trong Bài Viết</span>
                  </span>
                  <span className="text-xs font-mono text-stone-500">
                    Google Drive Player
                  </span>
                </div>

                <GoogleDriveVideoList
                  videos={(post as any).videoLinks}
                  coverImage={post.coverImage}
                />
              </div>
            )}

            <div className="space-y-6">
              {renderedContent}
            </div>

            {/* EDITORIAL AUTHOR SIGNATURE & SEO KEYWORDS */}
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

              {postKeywords.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {postKeywords.slice(0, 6).map((kw) => (
                    <span
                      key={kw}
                      className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[11px] border border-stone-200"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unplaced Images / Story Gallery */}
          {unusedImages.length > 0 && (
            <section className="pt-10 mt-10 border-t border-champagne-dark/30 space-y-6">
              <div className="text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 text-luxury-600 text-xs uppercase tracking-widest font-semibold">
                  <Images className="w-4 h-4" />
                  <span>Bộ Sưu Tập Phóng Sự</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-light text-charcoal-900">
                  Khoảnh Khắc Trong Bài Viết
                </h2>
                <p className="text-xs sm:text-sm text-stone-500 font-light">
                  Các khung hình trọn vẹn trong buổi chụp
                </p>
              </div>

              {renderBalancedBlogImageSection(unusedImages)}
            </section>
          )}
        </div>

        {/* BỘ SƯU TẬP THỰC TẾ LIÊN QUAN */}
        {relatedAlbums.length > 0 && (
          <section className="pt-10 border-t border-champagne-dark/30 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-luxury-600 text-[11px] uppercase tracking-[0.2em] font-semibold">
                  <Images className="w-3.5 h-3.5" />
                  <span>Cảm Hứng Ảnh Cưới Thực Tế</span>
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-light text-charcoal-900">
                  Bộ Sưu Tập Thực Tế Liên Quan
                </h2>
              </div>
              <Link
                href="/bo-suu-tap"
                className="inline-flex items-center gap-1 text-xs font-medium text-luxury-700 hover:text-luxury-900 transition-colors"
              >
                <span>Xem tất cả bộ sưu tập</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div
              className={`grid grid-cols-1 gap-6 ${
                relatedAlbums.length === 2
                  ? 'sm:grid-cols-2'
                  : 'sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {relatedAlbums.slice(0, 3).map((album) => (
                <Link
                  key={album.id}
                  href={`/bo-suu-tap/${album.slug}`}
                  className="group bg-[#FDFBF7] rounded-xl overflow-hidden border border-[#A68256]/22 hover:border-[#A68256]/55 shadow-[0_6px_22px_rgba(28,25,23,0.03)] transition-all duration-500 flex flex-col"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3EDE4]">
                    <ProgressiveImage
                      src={album.coverImage || ''}
                      alt={album.title}
                      objectPosition="object-[50%_18%]"
                      aspectRatio="4/3"
                      aspectClassName="aspect-[4/3]"
                      sizes="(max-width: 640px) 92vw, (max-width: 1024px) 45vw, 320px"
                      className="w-full h-full"
                      imageClassName="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-700 ease-out"
                    />
                    {album.concept && (
                      <span className="absolute top-3 left-3 z-10 px-2.5 py-0.5 rounded-full bg-charcoal-900/80 backdrop-blur-xs text-[10px] uppercase tracking-wider text-champagne-light font-medium">
                        {album.concept}
                      </span>
                    )}
                  </div>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1">
                      <p className="text-[11px] uppercase tracking-widest text-luxury-700 font-semibold">
                        {album.coupleNames}
                      </p>
                      <h3 className="font-serif text-base sm:text-lg font-medium text-charcoal-900 group-hover:text-luxury-700 transition-colors line-clamp-2 leading-snug">
                        {album.title}
                      </h3>
                    </div>

                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs font-semibold text-luxury-700 group-hover:text-luxury-900">
                      <span>Xem trọn bộ ảnh</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* LINKED PRICING PACKAGE (CROSS-SELL WIDGET) */}
        {post.package && (
          <div id="linked-package-section" className="pt-8">
            <LinkedPackageCard
              packageData={post.package}
              badgeText="✨ GÓI DỊCH VỤ ĐỀ XUẤT TRONG BÀI VIẾT"
            />
          </div>
        )}

        {/* 3. NEXT STORY TEASER (HÀNH TRÌNH TIẾP THEO) */}
        {nextPost && (
          <NextStoryTeaser
            type="blog"
            title={nextPost.title}
            subtitle={nextPost.summary}
            coverImage={nextPost.coverImage}
            href={`/blog/${nextPost.slug}`}
            badge={nextPost.category}
          />
        )}

        {/* 4. Bottom Consultation Box */}
        <div id="consultation-section" className="pt-12 border-t border-champagne-dark/30">
          <div className="bg-white border-2 border-champagne-gold/40 rounded-3xl p-8 sm:p-10 shadow-lg text-center space-y-4">
            <Sparkles className="w-8 h-8 text-luxury-500 mx-auto" />
            <h2 className="font-serif text-2xl font-light text-charcoal-900">
              Bạn Đang Chuẩn Bị Cho Ngày Cưới?
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600 font-light max-w-md mx-auto">
              Đừng ngần ngại để lại thông tin để chuyên gia của PlusMoments hỗ trợ bạn lên ý tưởng concept và lộ trình chụp ảnh trọn vẹn nhất.
            </p>
            <div className="pt-2 max-w-xl mx-auto">
              <ConsultationForm />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

