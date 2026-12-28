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
import { ArrowLeft, ArrowRight, Calendar, User, Images } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import DOMPurify from 'isomorphic-dompurify';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { ScrollProgressBar } from '@/components/ui/ScrollProgressBar';
import { FloatingStoryPill } from '@/components/ui/FloatingStoryPill';
import { NextStoryTeaser } from '@/components/common/NextStoryTeaser';
import { GoogleDriveVideoList, type GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import { resolveMediaListDimensions } from '@/lib/server-image-dimensions';
import { sanitizeEditorialCaption } from '@/lib/blog-media-selector';
import {
  sanitizeBlogMarkdownContent,
  stripLeadingMarkdownHashes,
} from '@/lib/blog-markdown';

interface Props {
  params: { slug: string };
}

export const revalidate = 60;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getCachedBlogBySlug(params.slug);

  if (!post) {
    return {
      title: 'Không tìm thấy bài viết | PlusMoments',
      robots: { index: false, follow: false },
    };
  }

  const settings = await getCachedSystemSettings();
  const baseUrl = (settings.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/+$/, '');
  const postUrl = `${baseUrl}/blog/${post.slug}`;

  const title = post.metaTitle || `${post.title} | PlusMoments Blog`;
  const description = post.metaDescription || post.summary;

  const coverImageUrl = toAbsoluteUrl(post.coverImage, baseUrl);
  const postKeywords: string[] = Array.isArray((post as any).keywords)
    ? (post as any).keywords.filter(Boolean)
    : [];
  const ogImages = [
    { url: coverImageUrl, width: 1200, height: 630, alt: post.title },
    ...(post.images || [])
      .map((img) => ({
        url: toAbsoluteUrl(img.url, baseUrl),
        alt: img.alt || post.title,
      }))
      .filter((img) => img.url && img.url !== coverImageUrl)
      .slice(0, 3),
  ];

  return {
    title,
    description,
    ...(postKeywords.length > 0 ? { keywords: postKeywords } : {}),
    alternates: {
      canonical: postUrl,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    openGraph: {
      title,
      description,
      url: postUrl,
      images: ogImages,
      type: 'article',
      publishedTime: new Date(post.publishedAt).toISOString(),
      modifiedTime: new Date(post.updatedAt).toISOString(),
      section: post.category,
      ...(postKeywords.length > 0 ? { tags: postKeywords } : {}),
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

function extractTocHeadings(content: string): Array<{ id: string; text: string }> {
  if (!content) return [];
  const normalized = sanitizeBlogMarkdownContent(content);
  const headings: Array<{ id: string; text: string }> = [];
  const hasHtmlH2 = /<h2[\s>]/i.test(normalized);
  let idx = 1;

  if (hasHtmlH2) {
    const htmlRegex = /<h2[^>]*>([\s\S]*?)<\/h2>/gi;
    let match: RegExpExecArray | null;
    while ((match = htmlRegex.exec(normalized)) !== null) {
      const clean = stripLeadingMarkdownHashes(match[1].replace(/<[^>]+>/g, ''));
      if (clean) {
        headings.push({ id: `muc-${idx}`, text: clean });
        idx += 1;
      }
    }
  } else {
    const mdRegex = /^##\s+(.+)$/gim;
    let match: RegExpExecArray | null;
    while ((match = mdRegex.exec(normalized)) !== null) {
      const clean = stripLeadingMarkdownHashes(match[1].replace(/\*\*|\*/g, ''));
      if (clean) {
        headings.push({ id: `muc-${idx}`, text: clean });
        idx += 1;
      }
    }
  }

  return headings;
}

function extractFaqItems(content: string): Array<{ question: string; answer: string }> {
  if (!content) return [];
  const normalized = sanitizeBlogMarkdownContent(content);
  const faqs: Array<{ question: string; answer: string }> = [];

  // Locate FAQ section starting from "## Câu Hỏi Thường Gặp" / "## FAQ" / "<h2>...Câu Hỏi...</h2>"
  const faqStartMatch = normalized.match(
    /(?:^##\s+[^\n]*(?:câu hỏi thường gặp|faq|giải đáp)[^\n]*$|<h2[^>]*>[^<]*(?:câu hỏi thường gặp|faq|giải đáp)[^<]*<\/h2>)/im
  );
  if (!faqStartMatch || faqStartMatch.index === undefined) return [];

  const afterFaqHeader = normalized.slice(faqStartMatch.index + faqStartMatch[0].length);
  // Stop at the next H2 or horizontal rule if another section follows
  const nextSectionMatch = afterFaqHeader.match(/(?:\n##\s+|<h2[\s>])/i);
  const faqBody =
    nextSectionMatch && nextSectionMatch.index !== undefined
      ? afterFaqHeader.slice(0, nextSectionMatch.index)
      : afterFaqHeader;

  // Support Markdown ### / #### Question + answer paragraphs
  const mdQaRegex = /^#{3,6}\s+(.+)\n+([\s\S]*?)(?=\n#{3,6}\s+|\n---|$)/gm;
  let match: RegExpExecArray | null;
  while ((match = mdQaRegex.exec(faqBody)) !== null) {
    const question = stripLeadingMarkdownHashes(
      match[1].replace(/\*\*|\*/g, '').replace(/^\d+\.\s*/, '')
    );
    const answer = match[2]
      .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*|\*/g, '')
      .replace(/^>\s?/gm, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (question && answer.length >= 20) {
      faqs.push({ question, answer: answer.slice(0, 500) });
    }
  }

  // Fallback for HTML <h3>Question</h3><p>Answer</p>
  if (faqs.length === 0) {
    const htmlQaRegex = /<h[34][^>]*>([\s\S]*?)<\/h[34]>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
    while ((match = htmlQaRegex.exec(faqBody)) !== null) {
      const question = stripLeadingMarkdownHashes(match[1].replace(/<[^>]+>/g, ''));
      const answer = match[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (question && answer.length >= 20) {
        faqs.push({ question, answer: answer.slice(0, 500) });
      }
    }
  }

  return faqs.slice(0, 6);
}

function convertMarkdownTablesToHtml(input: string): string {
  const lines = input.split('\n');
  const out: string[] = [];
  let i = 0;

  const isSeparatorLine = (line: string) =>
    /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);

  const splitRow = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());

  while (i < lines.length) {
    if (
      i + 1 < lines.length &&
      lines[i].includes('|') &&
      isSeparatorLine(lines[i + 1])
    ) {
      const headerCells = splitRow(lines[i]);
      i += 2; // Skip header + separator
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        bodyRows.push(splitRow(lines[i]));
        i++;
      }

      const theadHtml = `<thead class="bg-[#F3EDE4] border-b border-[#A68256]/30"><tr>${headerCells
        .map(
          (cell) =>
            `<th class="px-4 py-3 font-serif text-xs sm:text-sm font-medium text-[#1C1917] tracking-wide whitespace-nowrap">${cell}</th>`
        )
        .join('')}</tr></thead>`;

      const tbodyHtml = `<tbody class="divide-y divide-[#A68256]/15">${bodyRows
        .map(
          (row, rIdx) =>
            `<tr class="${rIdx % 2 === 1 ? 'bg-[#FAF7F2]/70' : 'bg-[#FDFBF7]'}">${row
              .map(
                (cell, cIdx) =>
                  `<td class="px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                    cIdx === 0 ? 'font-medium text-[#1C1917]' : 'text-[#57534E] font-light'
                  }">${cell}</td>`
              )
              .join('')}</tr>`
        )
        .join('')}</tbody>`;

      out.push(
        `\n<div class="not-prose my-8 overflow-x-auto rounded-sm border border-[#A68256]/25 bg-[#FDFBF7] shadow-[0_8px_28px_rgba(28,25,23,0.04)]"><table class="w-full text-left border-collapse min-w-[520px]">${theadHtml}${tbodyHtml}</table></div>\n`
      );
      continue;
    }

    out.push(lines[i]);
    i++;
  }

  return out.join('\n');
}

function formatHtmlOrMarkdown(raw: string, headingCounter?: { current: number }): string {
  if (!raw) return '';
  let str = sanitizeBlogMarkdownContent(raw);

  // Convert Markdown headings even if the chunk contains mixed inline HTML tags
  const convertMarkdownHeadings = (input: string) => {
    let out = input;
    out = out.replace(
      /^\s*#{4,6}\s+(.*$)/gim,
      (_full, titleText: string) =>
        `<h4 class="font-serif text-lg sm:text-xl font-normal text-[#1C1917] mt-6 mb-2.5 tracking-tight">${stripLeadingMarkdownHashes(titleText)}</h4>`
    );
    out = out.replace(
      /^\s*###\s+(.*$)/gim,
      (_full, titleText: string) =>
        `<h3 class="font-serif text-xl sm:text-2xl font-normal text-[#1C1917] mt-8 mb-3 tracking-tight">${stripLeadingMarkdownHashes(titleText)}</h3>`
    );
    out = out.replace(/^\s*##\s+(.*$)/gim, (_full, titleText: string) => {
      const idx = headingCounter ? ++headingCounter.current : 1;
      return `<h2 id="muc-${idx}" class="scroll-mt-28 font-serif text-2xl sm:text-3xl font-normal text-[#1C1917] mt-12 mb-4 border-b border-[#A68256]/25 pb-3 tracking-tight">${stripLeadingMarkdownHashes(titleText)}</h2>`;
    });
    out = out.replace(
      /^\s*#\s+(.*$)/gim,
      (_full, titleText: string) =>
        `<h2 class="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917] mt-10 mb-4">${stripLeadingMarkdownHashes(titleText)}</h2>`
    );
    return out;
  };

  // Detect block-level HTML (not stray inline tags or comparisons like "< 100")
  const hasBlockHtml = /<(?:p|div|h[1-6]|ul|ol|table|blockquote|section|article)\b/i.test(str);
  if (!hasBlockHtml) {
    // 1. Markdown tables (before paragraph splitting)
    str = convertMarkdownTablesToHtml(str);

    // 2. Horizontal rules
    str = str.replace(/^\s*---+\s*$/gim, '<hr class="my-8 border-[#A68256]/25" />');

    // 3. Blockquotes (Luxury editorial callout on warm sand with champagne border)
    str = str.replace(
      /^>\s?(.*)$/gim,
      '<blockquote class="not-prose my-6 pl-5 pr-5 py-4 border-l-2 border-[#A68256] bg-[#F3EDE4]/75 rounded-r-sm text-[#1C1917] italic font-serif text-base sm:text-[17px] leading-[1.8]">$1</blockquote>'
    );

    // 4. Markdown headers (# .. ###### with anchor IDs for Table of Contents)
    str = convertMarkdownHeadings(str);

    // 5. Markdown links [text](url) -> internal/external styled anchors
    str = str.replace(
      /\[([^\]]+)\]\(([^)\s]+)\)/g,
      (_m, label: string, href: string) => {
        const isExternal = /^https?:\/\//i.test(href) && !href.includes('plusmoments.vn');
        const targetAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
        return `<a href="${href}"${targetAttrs} class="text-[#8E6D45] font-medium underline underline-offset-4 decoration-[#A68256]/50 hover:text-[#1C1917] hover:decoration-[#A68256] transition-colors">${label}</a>`;
      }
    );

    // 6. Bold & italic
    str = str.replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-[#1C1917]">$1</strong>');
    str = str.replace(/\*(.*?)\*/g, '<em class="italic text-[#44403C]">$1</em>');

    // 7. Bullet lists
    str = str.replace(/^\s*[-*]\s+(.*$)/gim, '<li class="my-1.5 text-[#57534E] leading-[1.8]">$1</li>');
    str = str.replace(/((?:<li.*<\/li>\s*)+)/gim, '<ul class="list-disc pl-5 my-5 space-y-1.5 text-[#57534E]">$1</ul>');

    // 8. Paragraphs (ensure heading blocks are always isolated on their own paragraph boundary)
    str = str.replace(/(<\/h[2-4]>)\s*\n(?!\n)/gi, '$1\n\n');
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
          trimmed.startsWith('<div') ||
          trimmed.startsWith('<table') ||
          trimmed.startsWith('<hr')
        ) {
          return trimmed;
        }
        return `<p class="text-[#57534E] leading-[1.85] mb-5 font-light text-base sm:text-[17px]">${trimmed.replace(/\n/g, '<br/>')}</p>`;
      })
      .join('\n');
  } else {
    // Also convert any stray Markdown headings embedded inside mixed HTML content
    str = convertMarkdownHeadings(str);
    // Enhance existing HTML tags with luxurious styling classes + anchor IDs for TOC
    str = str
      .replace(/<h2([^>]*)>/gi, (_m, attrs: string) => {
        const idx = headingCounter ? ++headingCounter.current : 1;
        const hasId = /\bid\s*=/i.test(attrs);
        return `<h2${hasId ? '' : ` id="muc-${idx}"`}${attrs} class="scroll-mt-28 font-serif text-2xl sm:text-3xl font-normal text-[#1C1917] mt-12 mb-4 border-b border-[#A68256]/25 pb-3 tracking-tight">`;
      })
      .replace(/<h3([^>]*)>/gi, '<h3$1 class="font-serif text-xl sm:text-2xl font-normal text-[#1C1917] mt-8 mb-3 tracking-tight">')
      .replace(/<h4([^>]*)>/gi, '<h4$1 class="font-serif text-lg sm:text-xl font-normal text-[#1C1917] mt-6 mb-2.5 tracking-tight">')
      .replace(/<p>/gi, '<p class="text-[#57534E] leading-[1.85] mb-5 font-light text-base sm:text-[17px]">')
      .replace(/<ul>/gi, '<ul class="list-disc pl-5 my-5 space-y-1.5 text-[#57534E]">')
      .replace(/<ol>/gi, '<ol class="list-decimal pl-5 my-5 space-y-1.5 text-[#57534E]">')
      .replace(/<li>/gi, '<li class="my-1.5 leading-[1.8]">')
      .replace(
        /<blockquote>/gi,
        '<blockquote class="not-prose my-6 pl-5 pr-5 py-4 border-l-2 border-[#A68256] bg-[#F3EDE4]/75 rounded-r-sm text-[#1C1917] italic font-serif text-base sm:text-[17px] leading-[1.8]">'
      )
      .replace(
        /<table>/gi,
        '<div class="not-prose my-8 overflow-x-auto rounded-sm border border-[#A68256]/25 bg-[#FDFBF7]"><table class="w-full text-left border-collapse min-w-[520px]">'
      )
      .replace(/<\/table>/gi, '</table></div>')
      .replace(/<th>/gi, '<th class="px-4 py-3 bg-[#F3EDE4] font-serif text-xs sm:text-sm font-medium text-[#1C1917] border-b border-[#A68256]/30">')
      .replace(/<td>/gi, '<td class="px-4 py-3 text-xs sm:text-sm text-[#57534E] font-light border-b border-[#A68256]/15 leading-relaxed">');
  }

  // Final defensive guard: strip any lingering raw "### " prefix inside rendered HTML tags
  str = str.replace(/(<(?:h[1-6]|p|li|strong|em|span)[^>]*>)\s*#{1,6}\s+/gi, '$1');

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

  type InlineToken =
    | { type: 'text'; key: string; html: string }
    | {
        type: 'image';
        key: string;
        url: string;
        alt: string;
        caption: string;
        orientation: 'landscape' | 'portrait';
        sourceAlbum?: { title: string; slug: string };
      };

  const tokens: InlineToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(content)) !== null) {
    const textBefore = content.substring(lastIndex, match.index);
    if (textBefore.trim()) {
      tokens.push({
        type: 'text',
        key: `text-${lastIndex}`,
        html: DOMPurify.sanitize(formatHtmlOrMarkdown(textBefore, headingCounter)),
      });
    }

    if (match[1] !== undefined) {
      const num = parseInt(match[1], 10);
      const imgIdx = num - 1;
      const targetImg = images[imgIdx];

      if (targetImg) {
        usedIndices.add(imgIdx);
        const sourceAlbum = photoAlbumCreditMap?.get(targetImg.url);
        tokens.push({
          type: 'image',
          key: `sc-img-${match.index}`,
          url: targetImg.url,
          alt: targetImg.alt || postTitle,
          caption: sanitizeEditorialCaption(targetImg.caption, sourceAlbum?.title),
          orientation: targetImg.orientation || 'landscape',
          sourceAlbum,
        });
      }
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const mdAlt = match[2];
      const mdUrl = match[3];
      const italicCaption = match[4]?.trim();
      const matchedIdx = images.findIndex((im) => im.url === mdUrl);
      if (matchedIdx >= 0) usedIndices.add(matchedIdx);
      const matchedImg = matchedIdx >= 0 ? images[matchedIdx] : null;
      const sourceAlbum = photoAlbumCreditMap?.get(mdUrl);
      const displayCaption = sanitizeEditorialCaption(
        italicCaption || matchedImg?.caption || mdAlt,
        sourceAlbum?.title
      );

      tokens.push({
        type: 'image',
        key: `md-img-${match.index}`,
        url: mdUrl,
        alt: mdAlt || matchedImg?.alt || postTitle,
        caption: displayCaption,
        orientation: matchedImg?.orientation || 'landscape',
        sourceAlbum,
      });
    }

    lastIndex = pattern.lastIndex;
  }

  const remainingText = content.substring(lastIndex);
  if (remainingText.trim()) {
    tokens.push({
      type: 'text',
      key: `text-${lastIndex}`,
      html: DOMPurify.sanitize(formatHtmlOrMarkdown(remainingText, headingCounter)),
    });
  }

  // Group immediately consecutive images into a 2-column Haute Couture Editorial Diptych
  const parts: React.ReactNode[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type === 'text') {
      parts.push(
        <div
          key={token.key}
          className="prose prose-stone max-w-none text-charcoal-800 leading-relaxed font-light"
          dangerouslySetInnerHTML={{ __html: token.html }}
        />
      );
      continue;
    }

    const nextToken = tokens[i + 1];
    if (nextToken && nextToken.type === 'image') {
      const pair = [token, nextToken];
      const bothLandscape = pair[0].orientation === 'landscape' && pair[1].orientation === 'landscape';
      const diptychAspect = bothLandscape ? 'aspect-[4/3]' : 'aspect-[4/5] sm:aspect-[3/4]';
      const diptychRatio = bothLandscape ? '4/3' : '3/4';

      parts.push(
        <div
          key={`diptych-${pair[0].key}-${pair[1].key}`}
          className="not-prose my-10 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-start"
        >
          {pair.map((img) => (
            <figure
              key={img.key}
              className="flex flex-col items-center w-full break-inside-avoid"
            >
              <div
                className={`w-full overflow-hidden rounded-xl border border-[#A68256]/22 bg-[#F3EDE4]/60 ${diptychAspect} max-h-[500px]`}
              >
                <ProgressiveImage
                  src={img.url}
                  alt={img.alt}
                  orientation={img.orientation}
                  objectPosition="object-[50%_18%]"
                  aspectRatio={diptychRatio}
                  aspectClassName={`${diptychAspect} max-h-[500px]`}
                  priority={false}
                  watermark
                  watermarkText="PlusMoments Photography"
                  className="w-full h-full max-h-[500px] rounded-xl"
                  imageClassName="w-full h-full max-h-[500px] mx-auto object-cover object-[50%_18%] rounded-xl block"
                />
              </div>
              {img.caption && (
                <figcaption className="mt-2.5 text-center text-xs sm:text-[13px] text-[#78716C] italic font-serif px-2 leading-relaxed">
                  {img.caption}
                </figcaption>
              )}
              {img.sourceAlbum && (
                <Link
                  href={`/bo-suu-tap/${img.sourceAlbum.slug}`}
                  className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-luxury-700 hover:text-luxury-900 bg-champagne/50 hover:bg-champagne px-2.5 py-0.5 rounded-full border border-champagne-dark/30 transition-colors"
                >
                  <Images className="w-2.5 h-2.5" />
                  <span>{img.sourceAlbum.title}</span>
                  <ArrowRight className="w-2.5 h-2.5" />
                </Link>
              )}
            </figure>
          ))}
        </div>
      );
      i += 1;
      continue;
    }

    const isPortrait = token.orientation === 'portrait';
    parts.push(
      <figure
        key={token.key}
        className="not-prose my-9 flex flex-col items-center w-full break-inside-avoid"
      >
        <div
          className={`w-full overflow-hidden rounded-xl border border-[#A68256]/22 bg-[#F3EDE4]/60 ${
            isPortrait ? 'max-w-lg max-h-[540px]' : 'max-w-3xl max-h-[540px]'
          }`}
        >
          <ProgressiveImage
            src={token.url}
            alt={token.alt}
            orientation={token.orientation}
            objectPosition="object-[50%_18%]"
            aspectRatio={isPortrait ? '3/4' : '3/2'}
            aspectClassName={isPortrait ? 'aspect-[3/4] max-h-[540px]' : 'aspect-[3/2] max-h-[540px]'}
            priority={false}
            watermark
            watermarkText="PlusMoments Photography"
            className="w-full h-full max-h-[540px] rounded-xl"
            imageClassName="w-full h-full max-h-[540px] mx-auto object-cover object-[50%_18%] rounded-xl block"
          />
        </div>
        {token.caption && (
          <figcaption className="mt-3 text-center text-xs sm:text-sm text-[#78716C] italic font-serif max-w-2xl px-4 leading-relaxed">
            {token.caption}
          </figcaption>
        )}
        {token.sourceAlbum && (
          <Link
            href={`/bo-suu-tap/${token.sourceAlbum.slug}`}
            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-luxury-700 hover:text-luxury-900 bg-champagne/50 hover:bg-champagne px-2.5 py-0.5 rounded-full border border-champagne-dark/30 transition-colors"
          >
            <Images className="w-3 h-3" />
            <span>Xem bộ sưu tập: {token.sourceAlbum.title}</span>
            <ArrowRight className="w-2.5 h-2.5" />
          </Link>
        )}
      </figure>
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
  const faqItems = extractFaqItems(post.content);
  const wordCount = (post.content || '').split(/\s+/).filter(Boolean).length;
  const postKeywords: string[] = Array.isArray((post as any).keywords) ? (post as any).keywords : [];

  const faqSchema =
    faqItems.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqItems.map((item) => ({
            '@type': 'Question',
            name: item.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.answer,
            },
          })),
        }
      : null;

  // Build multi-image ImageObject[] array (cover + all inline photos) for Google Image SEO & Rich Results
  const schemaImages: Array<{ '@type': 'ImageObject'; url: string; caption?: string; name?: string }> = [];
  const seenSchemaImgUrls = new Set<string>();
  if (absoluteCoverImage) {
    seenSchemaImgUrls.add(absoluteCoverImage);
    schemaImages.push({
      '@type': 'ImageObject',
      url: absoluteCoverImage,
      name: post.title,
      caption: post.summary,
    });
  }
  for (const img of resolvedImages) {
    const absUrl = toAbsoluteUrl(img.url, baseUrl);
    if (!absUrl || seenSchemaImgUrls.has(absUrl)) continue;
    seenSchemaImgUrls.add(absUrl);
    schemaImages.push({
      '@type': 'ImageObject',
      url: absUrl,
      name: img.alt || post.title,
      ...(img.caption ? { caption: sanitizeEditorialCaption(img.caption) } : {}),
    });
  }

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.metaDescription || post.summary,
    image: schemaImages.length > 0 ? schemaImages : absoluteCoverImage,
    datePublished: new Date(post.publishedAt).toISOString(),
    dateModified: new Date(post.updatedAt).toISOString(),
    articleSection: post.category,
    about: {
      '@type': 'Thing',
      name: post.category,
    },
    isAccessibleForFree: true,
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
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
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
            <span>{post.category}</span>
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

            {/* MỤC LỤC BÀI VIẾT TỰ ĐỘNG (COLLAPSIBLE EDITORIAL TABLE OF CONTENTS) */}
            {tocHeadings.length >= 2 && (
              <nav
                aria-label="Mục lục bài viết"
                className="not-prose my-8 rounded-sm bg-[#F3EDE4]/70 border border-[#A68256]/25 overflow-hidden"
              >
                <details open className="group">
                  <summary className="list-none cursor-pointer px-5 sm:px-6 py-4 flex items-center justify-between border-b border-[#A68256]/15 select-none">
                    <span className="text-[11px] uppercase tracking-[0.22em] font-semibold text-[#8E6D45] flex items-center gap-2">
                      <span>Mục Lục Bài Viết</span>
                      <span className="text-[10px] font-mono text-[#78716C] font-normal">
                        ({tocHeadings.length} phần)
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-[#8E6D45] group-open:rotate-180 transition-transform duration-200">
                      ▾
                    </span>
                  </summary>
                  <ol className="px-5 sm:px-6 py-4 space-y-2.5 text-sm text-[#44403C]">
                    {tocHeadings.map((h, idx) => (
                      <li key={h.id} className="flex items-baseline gap-3">
                        <span className="font-mono text-[11px] text-[#A68256] shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <a
                          href={`#${h.id}`}
                          className="hover:text-[#A68256] hover:underline underline-offset-4 decoration-[#A68256]/50 transition-colors leading-snug"
                        >
                          {h.text}
                        </a>
                      </li>
                    ))}
                  </ol>
                </details>
              </nav>
            )}

            {/* VIDEO ĐÍNH KÈM TRONG BÀI VIẾT (GOOGLE DRIVE VIDEOS) */}
            {(post as any).videoLinks && Array.isArray((post as any).videoLinks) && (post as any).videoLinks.length > 0 && (
              <div className="not-prose my-8 space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <span className="text-xs uppercase tracking-widest text-[#1C1917] font-semibold flex items-center gap-2">
                    <span className="w-4 h-px bg-[#A68256]" aria-hidden="true" />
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
              badgeText="GÓI DỊCH VỤ ĐỀ XUẤT TRONG BÀI VIẾT"
            />
          </div>
        )}

        {/* 3. RELATED & NEWEST BLOG POSTS (INTERNAL LINKING FOR DEEP GOOGLEBOT CRAWLING) */}
        {(() => {
          const otherPosts = allBlogs.filter((p) => p.slug !== post.slug);
          const sameCategory = otherPosts.filter((p) => p.category === post.category);
          const recentOthers = otherPosts.filter((p) => p.category !== post.category);
          const relatedBlogPosts = [...sameCategory, ...recentOthers].slice(0, 3);

          if (relatedBlogPosts.length === 0) return null;

          return (
            <section className="pt-10 border-t border-champagne-dark/30 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#A68256]">
                    CẨM NANG CƯỚI LIÊN QUAN
                  </span>
                  <h2 className="font-serif text-2xl sm:text-3xl font-light text-charcoal-900 mt-1">
                    Bài Viết Liên Quan &amp; Mới Cập Nhật
                  </h2>
                </div>
                <Link
                  href="/blog"
                  className="text-xs font-semibold text-[#8C6D46] hover:text-charcoal-900 inline-flex items-center gap-1 shrink-0"
                >
                  <span>Xem tất cả</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {relatedBlogPosts.map((rel) => (
                  <Link
                    key={rel.id}
                    href={`/blog/${rel.slug}`}
                    className="group bg-[#FDFBF7] rounded-xl overflow-hidden border border-[#A68256]/22 hover:border-[#A68256]/60 transition-all flex flex-col"
                  >
                    {rel.coverImage && (
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F3EDE4]">
                        <img
                          src={rel.coverImage}
                          alt={rel.title}
                          loading="lazy"
                          className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                      <div className="space-y-1">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#A68256]">
                          {rel.category}
                        </span>
                        <h3 className="font-serif text-base text-charcoal-900 group-hover:text-[#8C6D46] transition-colors line-clamp-2 leading-snug">
                          {rel.title}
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
          );
        })()}

        {/* 4. NEXT STORY TEASER (HÀNH TRÌNH TIẾP THEO) */}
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
            <div className="mx-auto w-10 h-10 rounded-full border border-[#A68256]/40 bg-[#FAF7F2] text-[#A68256] font-serif text-xs tracking-[0.18em] flex items-center justify-center">
              PM
            </div>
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

