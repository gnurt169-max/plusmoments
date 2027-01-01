import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { getCachedAlbumBySlug, getCachedAlbums, getCachedSystemSettings } from '@/lib/cached-queries';
import { formatDate, toAbsoluteUrl } from '@/lib/utils';
import { ImageGalleryJsonLd, BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';
import { AlbumLookbookGallery } from '@/components/album/AlbumLookbookGallery';
import { AlbumVideoFacade } from '@/components/albums/AlbumVideoFacade';
import { GoogleDriveVideoList } from '@/components/ui/GoogleDriveVideoPlayer';
import { ProtectedImage } from '@/components/common/ProtectedImage';
import {
  AlbumShopTheLookCard,
  type AlbumShopTheLookPackage,
} from '@/components/albums/AlbumShopTheLookCard';
import { EditorialReveal } from '@/components/ui/EditorialReveal';
import { ScrollProgressBar } from '@/components/ui/ScrollProgressBar';
import { FloatingStoryPill } from '@/components/ui/FloatingStoryPill';
import { AlbumLeadTrigger } from '@/components/albums/AlbumLeadTrigger';
import { ChampagneDivider } from '@/components/motion/LuxuryPrimitives';
import { MapPin, Calendar, Heart, Aperture, ArrowRight, MessageCircle, ChevronRight } from 'lucide-react';
import { normalizeLocationLabel } from '@/lib/album-utils';
import { resolveMediaListDimensions, resolveImageDimension } from '@/lib/server-image-dimensions';

const DEFAULT_SEO_KEYWORDS = ['chụp ảnh cưới cao cấp', 'chụp ảnh cưới TPHCM', 'PlusMoments Studio'];

function buildEnrichedAltText(
  existingAlt: string | null | undefined,
  albumTitle: string,
  coupleNames: string | null | undefined,
  primaryKeyword: string,
  idx: number
): string {
  const trimmed = (existingAlt || '').trim();
  const isGeneric =
    !trimmed ||
    trimmed.toLowerCase() === albumTitle.toLowerCase() ||
    /^.+\s*-\s*ảnh\s*\d+$/i.test(trimmed);

  if (!isGeneric && trimmed.toLowerCase().includes(primaryKeyword.toLowerCase())) {
    return trimmed;
  }

  const couplePart =
    coupleNames && coupleNames.trim() && coupleNames.trim() !== 'Cô dâu & Chú rể'
      ? ` ${coupleNames.trim()}`
      : '';
  const suffix = idx >= 0 ? ` - Khung hình #${idx + 1}` : '';
  return `${primaryKeyword} - ${albumTitle}${couplePart}${suffix} | PlusMoments Studio`;
}

function renderEditorialMarkdownBlocks(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  const blocks: Array<{ type: 'h2' | 'h3' | 'p' | 'li'; content: string }> = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', content: line.replace(/^###\s+/, '').trim() });
    } else if (line.startsWith('## ')) {
      blocks.push({ type: 'h2', content: line.replace(/^##\s+/, '').trim() });
    } else if (line.startsWith('# ')) {
      blocks.push({ type: 'h2', content: line.replace(/^#\s+/, '').trim() });
    } else if (/^[-•*\u2726]\s+/.test(line)) {
      blocks.push({ type: 'li', content: line.replace(/^[-•*\u2726]\s+/, '').trim() });
    } else {
      blocks.push({ type: 'p', content: line.replace(/\*\*(.*?)\*\*/g, '$1') });
    }
  }

  return blocks;
}

const ConsultationForm = dynamic(
  () => import('@/components/home/ConsultationForm').then((mod) => mod.ConsultationForm),
  { ssr: false }
);

export const revalidate = 60;

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const album = await getCachedAlbumBySlug(params.slug);

  if (!album) {
    return { title: 'Không tìm thấy album | PlusMoments' };
  }

  const settings = await getCachedSystemSettings();
  const baseUrl = (settings.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/+$/, '');
  const albumUrl = `${baseUrl}/bo-suu-tap/${album.slug}`;

  const locationDisplay = normalizeLocationLabel(album.location);
  const albumKeywords =
    Array.isArray((album as any).seoKeywords) && (album as any).seoKeywords.length > 0
      ? ((album as any).seoKeywords as string[])
      : DEFAULT_SEO_KEYWORDS;
  const primaryKeyword = albumKeywords[0] || 'chụp ảnh cưới cao cấp';

  const title = album.metaTitle || `${album.title} - ${album.coupleNames} | PlusMoments`;
  const description =
    album.metaDescription ||
    album.subtitle ||
    `Chiêm ngưỡng bộ ảnh ${primaryKeyword} ${album.title} của cặp đôi ${album.coupleNames} tại ${locationDisplay} thực hiện bởi PlusMoments Studio.`;

  const coverImageUrl = toAbsoluteUrl(album.coverImage, baseUrl);
  const coverAlt = buildEnrichedAltText(album.title, album.title, album.coupleNames, primaryKeyword, -1);

  return {
    title,
    description,
    keywords: albumKeywords,
    alternates: {
      canonical: albumUrl,
    },
    openGraph: {
      title,
      description,
      url: albumUrl,
      images: [
        {
          url: coverImageUrl,
          width: 1200,
          height: 800,
          alt: coverAlt,
        },
      ],
      type: 'article',
      locale: 'vi_VN',
      siteName: settings.siteName,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [coverImageUrl],
    },
  };
}

export default async function BoSuuTapDetailPage({ params }: Props) {
  const [album, allAlbums, settings] = await Promise.all([
    getCachedAlbumBySlug(params.slug),
    getCachedAlbums(),
    getCachedSystemSettings(),
  ]);

  if (!album) {
    notFound();
  }

  const baseUrl = (settings.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/+$/, '');
  const albumUrl = `${baseUrl}/bo-suu-tap/${album.slug}`;
  const cleanHotline = (settings.hotline || '0901577993').replace(/[^0-9+]/g, '') || '0901577993';
  const cleanZaloDigits = (settings.zaloNumber || settings.hotline || '0901577993').replace(/[^0-9]/g, '') || '0901577993';
  const zaloHref = settings.zaloUrl?.trim() || `https://zalo.me/${cleanZaloDigits}`;

  const albumSeoKeywords: string[] =
    Array.isArray((album as any).seoKeywords) && (album as any).seoKeywords.length > 0
      ? (album as any).seoKeywords
      : DEFAULT_SEO_KEYWORDS;
  const primarySeoKeyword = albumSeoKeywords[0] || 'chụp ảnh cưới cao cấp';
  const albumSeoArticle: string =
    typeof (album as any).seoArticle === 'string' ? (album as any).seoArticle.trim() : '';
  const editorialBlocks = albumSeoArticle ? renderEditorialMarkdownBlocks(albumSeoArticle) : [];
  const coverSeoAlt = buildEnrichedAltText(
    album.title,
    album.title,
    album.coupleNames,
    primarySeoKeyword,
    -1
  );

  // Select up to 3 related/next published albums (prioritizing same concept first)
  const otherAlbums = allAlbums.filter((a) => a.id !== album.id && a.slug !== params.slug);
  const sameConceptAlbums = album.concept
    ? otherAlbums.filter(
        (a) => a.concept && a.concept.toLowerCase() === album.concept?.toLowerCase()
      )
    : [];
  const remainingAlbums = otherAlbums.filter(
    (a) => !sameConceptAlbums.some((sc) => sc.id === a.id)
  );
  const relatedAlbums = [...sameConceptAlbums, ...remainingAlbums].slice(0, 3);

  // Serialize only the real active/published package attached to this album (never fabricate a fallback package)
  const rawLinkedPackage = album.package as Record<string, any> | null | undefined;
  const isLinkedPackageActive = Boolean(
    rawLinkedPackage &&
      rawLinkedPackage.published !== false &&
      rawLinkedPackage.isActive !== false
  );
  const activeLinkedPackage: AlbumShopTheLookPackage | null =
    isLinkedPackageActive && rawLinkedPackage
      ? {
          id: String(rawLinkedPackage.id),
          name: String(rawLinkedPackage.name),
          slug: String(rawLinkedPackage.slug),
          category:
            typeof rawLinkedPackage.category === 'string'
              ? rawLinkedPackage.category
              : null,
          subtitle:
            typeof rawLinkedPackage.subtitle === 'string'
              ? rawLinkedPackage.subtitle
              : null,
          price:
            rawLinkedPackage.price !== null && rawLinkedPackage.price !== undefined
              ? Number(rawLinkedPackage.price)
              : 0,
          originalPrice:
            rawLinkedPackage.originalPrice !== null &&
            rawLinkedPackage.originalPrice !== undefined
              ? Number(rawLinkedPackage.originalPrice)
              : null,
          unit:
            typeof rawLinkedPackage.unit === 'string' && rawLinkedPackage.unit.trim()
              ? rawLinkedPackage.unit
              : 'trọn gói',
          coverImage:
            typeof rawLinkedPackage.coverImage === 'string' &&
            rawLinkedPackage.coverImage.trim()
              ? rawLinkedPackage.coverImage
              : null,
        }
      : null;

  // Resolve true physical dimensions (portrait vs landscape) to eliminate CLS & preserve zero-crop
  const rawResolvedMedia = await resolveMediaListDimensions(album.media);
  const resolvedMedia = rawResolvedMedia.map((m, idx) => ({
    ...m,
    altText: buildEnrichedAltText(m.altText, album.title, album.coupleNames, primarySeoKeyword, idx),
  }));

  // Resolve coverImage true dimensions to adapt Hero Cover frame cleanly without cropping heads
  const coverDimension = await resolveImageDimension(album.coverImage);
  const isCoverPortrait = coverDimension.orientation === 'portrait';
  const conceptLabel = album.concept || 'Signature Editorial';
  const locationDisplay = normalizeLocationLabel(album.location);
  const sapoText = album.description || album.subtitle || null;

  return (
    <div className="bg-[#FAF7F2] min-h-screen pt-28 md:pt-32 pb-24">
      {/* 1. EDITORIAL READING PROGRESS BAR */}
      <ScrollProgressBar targetContentId="album-gallery-content" />

      {/* 2. FLOATING STORY & CONSULTATION PILL */}
      <FloatingStoryPill
        title={album.title}
        type="album"
        conceptName={album.concept}
        targetFormId="consultation-section"
        targetContentId="album-gallery-content"
        targetCtaZoneId="bespoke-inquiry-banner"
      />

      {/* Schema.org BreadcrumbList, ImageGallery & Organization */}
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: baseUrl },
          { name: 'Bộ Sưu Tập Cưới', item: `${baseUrl}/bo-suu-tap` },
          { name: album.title, item: albumUrl },
        ]}
      />
      <ImageGalleryJsonLd
        name={album.metaTitle || album.title}
        description={album.metaDescription || album.description || album.title}
        url={albumUrl}
        baseUrl={baseUrl}
        keywords={albumSeoKeywords}
        articleBody={albumSeoArticle || album.description || undefined}
        organization={{
          name: settings.siteName || 'PlusMoments Studio',
          address: settings.studioAddress || '32/35 Cao Thắng, P. Bàn Cờ, Q.3, TP. Hồ Chí Minh',
          telephone: cleanHotline,
          url: baseUrl,
        }}
        images={resolvedMedia.map((m) => ({
          url: m.url,
          caption: m.caption || m.altText,
          width: m.width,
          height: m.height,
        }))}
      />

      {/* =========================================================================
          SECTION 1: EDITORIAL ALBUM HEADER & HERO COVER (LOOKBOOK OPENING)
      ========================================================================= */}
      <header className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 md:space-y-14 mb-16 md:mb-24">
        <EditorialReveal className="text-center max-w-4xl mx-auto space-y-5">
          {/* Compact Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="inline-flex items-center justify-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#78716C]"
          >
            <Link
              href="/bo-suu-tap"
              className="hover:text-[#A68256] transition-colors"
            >
              Bộ Sưu Tập
            </Link>
            <ChevronRight className="w-3 h-3 text-[#A68256]/60" />
            <span className="text-[#1C1917] font-medium">{conceptLabel}</span>
          </nav>

          {/* Champagne Gold Concept Eyebrow */}
          <div>
            <span className="inline-flex items-center gap-2.5 text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
              <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>{conceptLabel}</span>
              <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
            </span>
          </div>

          {/* Display Serif H1 Title */}
          <h1 className="font-serif font-normal text-3xl md:text-5xl lg:text-6xl leading-[1.15] tracking-tight text-[#1C1917] max-w-4xl mx-auto">
            {album.title}
          </h1>

          {/* Centered Editorial Sapo */}
          {sapoText && (
            <p className="max-w-2xl mx-auto text-[15px] md:text-base text-[#57534E] leading-relaxed font-light pt-1">
              {sapoText}
            </p>
          )}

          {/* Hairline-Separated Metadata Strip with Quick Consultation CTA */}
          <div className="pt-4">
            <div className="border-y border-[#A68256]/25 py-4 px-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-xs text-[#57534E]">
              {album.coupleNames && (
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1C1917]">
                  <Heart className="w-3.5 h-3.5 text-[#A68256] fill-[#A68256]/20" />
                  <span>{album.coupleNames}</span>
                </span>
              )}
              {album.coupleNames && (
                <span className="text-[#A68256]/40" aria-hidden="true">•</span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#A68256]" />
                <span>{locationDisplay}</span>
              </span>
              <span className="text-[#A68256]/40" aria-hidden="true">•</span>
              <span className="font-mono text-[#1C1917] tracking-wide">
                {resolvedMedia.length} Frames
              </span>
              {album.shootingDate && (
                <>
                  <span className="text-[#A68256]/40" aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Calendar className="w-3.5 h-3.5 text-[#A68256]" />
                    <span>{formatDate(album.shootingDate)}</span>
                  </span>
                </>
              )}
              <span className="text-[#A68256]/40" aria-hidden="true">•</span>
              <span className="uppercase tracking-[0.16em] text-[10px] font-medium text-[#A68256]">
                PlusMoments Signature
              </span>
              <span className="hidden sm:inline text-[#A68256]/40" aria-hidden="true">|</span>
              <a
                href="#consultation-section"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] transition-colors"
              >
                <span>Tư Vấn Concept Này</span>
              </a>
            </div>
          </div>
        </EditorialReveal>

        {/* Hero Cover Frame (Portrait-Safe object-[50%_18%], Zero Head Cropping) */}
        {album.coverImage && (
          isCoverPortrait ? (
            <div className="max-w-xl mx-auto overflow-hidden rounded-sm bg-[#F3EDE4] p-2.5 sm:p-4 border border-[#A68256]/22">
              <div className="relative w-full aspect-[3/4] max-h-[84vh] overflow-hidden rounded-xs">
                <ProtectedImage
                  src={album.coverImage}
                  alt={coverSeoAlt}
                  priority
                  objectPosition="object-[50%_18%]"
                  sizes="(max-width: 640px) 95vw, 560px"
                  watermark
                  watermarkText="PlusMoments Photography"
                  wrapperClassName="w-full h-full"
                  imageClassName="w-full h-full object-cover object-[50%_18%]"
                />
              </div>
            </div>
          ) : (
            <div className="max-w-6xl mx-auto overflow-hidden rounded-sm bg-[#F3EDE4] p-2.5 sm:p-4 border border-[#A68256]/22">
              <ProtectedImage
                src={album.coverImage}
                alt={coverSeoAlt}
                priority
                objectPosition="object-[50%_18%]"
                sizes="(max-width: 1024px) 95vw, 1152px"
                watermark
                watermarkText="PlusMoments Photography"
                wrapperClassName="relative w-full max-h-[84vh] overflow-hidden rounded-xs flex items-center justify-center"
                imageClassName="w-full h-auto max-h-[84vh] object-cover object-[50%_18%]"
              />
            </div>
          )
        )}

        {/* Cinematic Video Highlight & Teaser (if available) */}
        {album.videoUrl && (
          <div className="max-w-5xl mx-auto space-y-4 pt-4">
            <div className="flex items-center justify-between border-b border-[#A68256]/20 pb-3">
              <span className="text-[11px] uppercase tracking-[0.2em] text-[#1C1917] font-medium flex items-center gap-2">
                <Aperture className="w-3.5 h-3.5 text-[#A68256]" />
                <span>Video Highlight &amp; Teaser Cưới Điện Ảnh</span>
              </span>
              <span className="text-[11px] font-mono text-[#78716C]">4K UltraHD</span>
            </div>
            <AlbumVideoFacade
              videoUrl={album.videoUrl}
              coverImage={album.coverImage}
              albumTitle={album.title}
            />
          </div>
        )}
      </header>

      {/* =========================================================================
          SECTION 2: ZERO-CROP EDITORIAL LOOKBOOK GALLERY & WEDDING FILMS
      ========================================================================= */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 md:space-y-28">
        <div id="album-gallery-content" className="space-y-16">
          {/* Google Drive Wedding Films (if available) */}
          {(album as any).videoLinks &&
            Array.isArray((album as any).videoLinks) &&
            (album as any).videoLinks.length > 0 && (
              <section className="max-w-5xl mx-auto space-y-4">
                <div className="flex items-center justify-between border-b border-[#A68256]/20 pb-3">
                  <span className="text-[11px] uppercase tracking-[0.2em] text-[#1C1917] font-medium flex items-center gap-2">
                    <Aperture className="w-3.5 h-3.5 text-[#A68256]" />
                    <span>Thước Phim Kỷ Niệm (Wedding Film)</span>
                  </span>
                  <span className="text-[11px] font-mono text-[#78716C]">
                    Phim cưới &amp; Highlight
                  </span>
                </div>

                <GoogleDriveVideoList
                  videos={(album as any).videoLinks}
                  coverImage={album.coverImage}
                />
              </section>
            )}

          {/* Zero-Crop Rhythmic Editorial Lookbook + Velvet Cinema Lightbox */}
          <section aria-label={`Bộ sưu tập ảnh cưới ${album.title}`}>
            <AlbumLookbookGallery media={resolvedMedia} albumTitle={album.title} />

            {/* Subtle 100% completion sentinel */}
            <AlbumLeadTrigger
              slug={album.slug}
              albumTitle={album.title}
              conceptName={album.concept}
              coverImage={album.coverImage}
              targetContentId="album-gallery-content"
            />
          </section>
        </div>

        {/* =========================================================================
            SECTION 3: EDITORIAL SEO ARTICLE (WARM IVORY CARD WITH DROP CAP)
        ========================================================================= */}
        {editorialBlocks.length > 0 && (
          <EditorialReveal
            as="article"
            className="bg-[#FDFBF7] border border-[#A68256]/20 rounded-xl max-w-3xl mx-auto p-8 md:p-14 space-y-6"
          >
            <div className="space-y-3 pb-6 border-b border-[#A68256]/20">
              <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
                <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
                <span>Editorial Journal • PlusMoments Studio</span>
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917] leading-[1.2]">
                Câu Chuyện &amp; Ngôn Ngữ Nghệ Thuật Bộ Ảnh {album.title}
              </h2>
            </div>

            <div className="space-y-5 text-[15px] leading-[1.85] text-[#57534E] font-light max-w-[65ch]">
              {(() => {
                let firstParagraphRendered = false;
                return editorialBlocks.map((block, idx) => {
                  if (block.type === 'h2') {
                    return (
                      <h2
                        key={idx}
                        className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917] pt-4 leading-[1.25]"
                      >
                        {block.content}
                      </h2>
                    );
                  }
                  if (block.type === 'h3') {
                    return (
                      <h3
                        key={idx}
                        className="font-serif text-lg font-medium text-[#1C1917] pt-2 leading-snug"
                      >
                        {block.content}
                      </h3>
                    );
                  }
                  if (block.type === 'li') {
                    return (
                      <div key={idx} className="flex items-start gap-2.5 pl-1">
                        
                        <span>{block.content}</span>
                      </div>
                    );
                  }
                  const isDropCap = !firstParagraphRendered && block.content.trim().length > 40;
                  if (isDropCap) firstParagraphRendered = true;
                  return (
                    <p
                      key={idx}
                      className={
                        isDropCap
                          ? 'first-letter:float-left first-letter:font-serif first-letter:text-5xl first-letter:leading-[0.82] first-letter:pr-3 first-letter:pt-1 first-letter:text-[#A68256] first-letter:font-normal'
                          : undefined
                      }
                    >
                      {block.content}
                    </p>
                  );
                });
              })()}
            </div>

            {/* SEO Topic Tags & Internal Links */}
            <div className="pt-6 border-t border-[#A68256]/20 space-y-5">
              {albumSeoKeywords.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {albumSeoKeywords.map((kw, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-full bg-[#FAF7F2] border border-[#A68256]/20 text-[11px] text-[#78716C]"
                    >
                      # {kw}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Link
                  href="/bo-suu-tap"
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/20 text-xs font-medium text-[#1C1917] transition-colors group"
                >
                  <span>Bộ Sưu Tập Cưới</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A68256] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </Link>
                <Link
                  href="/bang-gia"
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/20 text-xs font-medium text-[#1C1917] transition-colors group"
                >
                  <span>Gói Dịch Vụ Cưới</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A68256] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </Link>
                <Link
                  href="/lien-he"
                  className="flex items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#1C1917] hover:bg-[#A68256] text-xs font-medium text-[#FAF7F2] transition-colors group"
                >
                  <span>Đặt Lịch Tư Vấn Riêng</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#D4B996] group-hover:translate-x-0.5 transition-transform shrink-0" />
                </Link>
              </div>
            </div>
          </EditorialReveal>
        )}

        {/* =========================================================================
            SECTION 4: BESPOKE INQUIRY BANNER & LINKED PACKAGE
        ========================================================================= */}
        <section id="bespoke-inquiry-banner" className="space-y-10">
          <EditorialReveal className="bg-[#F3EDE4]/85 border border-[#A68256]/25 rounded-xl max-w-4xl mx-auto p-8 sm:p-12 md:p-14 text-center space-y-6">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>Bespoke Wedding Experience</span>
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
            </span>

            <h2 className="font-serif font-normal text-2xl sm:text-3xl md:text-4xl text-[#1C1917] leading-[1.2] max-w-2xl mx-auto">
              Lưu giữ câu chuyện tình yêu của riêng hai bạn theo cách tinh tế nhất
            </h2>

            <p className="text-sm sm:text-[15px] text-[#57534E] font-light leading-relaxed max-w-xl mx-auto">
              Mỗi bộ ảnh tại PlusMoments đều được thiết kế riêng từ bảng ánh sáng, trang phục cưới đến mạch cảm xúc. Chia sẻ cùng ekip ý tưởng của hai bạn để nhận bản gợi ý concept cá nhân hóa.
            </p>

            <ChampagneDivider className="mx-auto max-w-[120px]" />

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <a
                href="#consultation-section"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium transition-colors"
              >
                <span>Nhận Tư Vấn Concept Này</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#D4B996]" />
              </a>
              <a
                href={zaloHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#FDFBF7] hover:bg-[#FAF7F2] border border-[#A68256]/45 text-[#1C1917] text-xs uppercase tracking-[0.18em] font-medium transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#A68256]" />
                <span>Chat Zalo Với Ekip</span>
              </a>
            </div>
          </EditorialReveal>

          {/* Shop the Look & Real-Time Slot Checker (Strictly Real Linked Package) */}
          <div id="linked-package-section" className="max-w-4xl mx-auto">
            <AlbumShopTheLookCard
              linkedPackage={activeLinkedPackage}
              albumTitle={album.title}
            />
          </div>
        </section>

        {/* =========================================================================
            SECTION 5: "KHÁM PHÁ CÂU CHUYỆN TIẾP THEO" (NEXT / RELATED ALBUMS)
        ========================================================================= */}
        {relatedAlbums.length > 0 && (
          <section className="pt-10 border-t border-[#A68256]/20 space-y-10">
            <EditorialReveal className="text-center space-y-3">
              <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
                <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
                <span>Next Exhibitions</span>
                <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              </span>
              <h2 className="font-serif font-normal text-2xl sm:text-3xl md:text-4xl text-[#1C1917]">
                Khám Phá Câu Chuyện Tiếp Theo
              </h2>
            </EditorialReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
              {relatedAlbums.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/bo-suu-tap/${rel.slug}`}
                  className="group block space-y-4"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm bg-[#F3EDE4] border border-[#A68256]/20">
                    {rel.coverImage ? (
                      <img
                        src={rel.coverImage}
                        alt={rel.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#A8A29E] font-serif italic text-sm">
                        PlusMoments
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    />
                  </div>

                  <div className="space-y-1.5 text-center px-2">
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-[#A68256] font-medium">
                      {rel.concept || 'Wedding Story'}
                    </span>
                    <h3 className="font-serif font-normal text-lg sm:text-xl text-[#1C1917] group-hover:text-[#A68256] transition-colors leading-snug line-clamp-2">
                      {rel.title}
                    </h3>
                    <p className="text-xs text-[#78716C] font-light">
                      {[rel.coupleNames, rel.location ? normalizeLocationLabel(rel.location) : null]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* =========================================================================
            SECTION 6: BESPOKE CONSULTATION FORM ANCHOR
        ========================================================================= */}
        <EditorialReveal id="consultation-section" className="max-w-2xl mx-auto pt-4">
          <div className="bg-[#FDFBF7] border border-[#A68256]/25 rounded-xl p-8 sm:p-12 text-center space-y-4">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
              <Aperture className="w-3.5 h-3.5" />
              <span>Private Consultation</span>
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917]">
              Đặt Lịch Tư Vấn Concept Tương Tự
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] font-light leading-relaxed max-w-lg mx-auto">
              Để lại thông tin để chuyên viên PlusMoments gửi trọn bộ gợi ý địa điểm, váy cưới nhập khẩu và lịch trình chụp phù hợp nhất cho hai bạn.
            </p>
            <div className="pt-3">
              <ConsultationForm defaultPackage={album.concept} />
            </div>
          </div>
        </EditorialReveal>
      </main>
    </div>
  );
}
