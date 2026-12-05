import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { getCachedAlbumBySlug, getCachedAlbums, getCachedPackages, getCachedSystemSettings } from '@/lib/cached-queries';
import { formatDate, toAbsoluteUrl } from '@/lib/utils';
import { ImageGalleryJsonLd, BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';
import { AlbumMasonryGallery } from '@/components/albums/AlbumMasonryGallery';
import { AlbumVideoFacade } from '@/components/albums/AlbumVideoFacade';
import { GoogleDriveVideoList, type GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import { ProtectedImage } from '@/components/common/ProtectedImage';
import { LinkedPackageCard } from '@/components/common/LinkedPackageCard';
import { AlbumLeftRail } from '@/components/albums/AlbumLeftRail';
import { AlbumRightRail } from '@/components/albums/AlbumRightRail';
import { EditorialReveal } from '@/components/ui/EditorialReveal';
import { ScrollProgressBar } from '@/components/ui/ScrollProgressBar';
import { FloatingStoryPill } from '@/components/ui/FloatingStoryPill';
import { NextStoryTeaser } from '@/components/common/NextStoryTeaser';
import { AlbumLeadTrigger } from '@/components/albums/AlbumLeadTrigger';
import { MapPin, Calendar, Heart, ArrowLeft, Sparkles, Image as ImageIcon, ArrowRight } from 'lucide-react';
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
    } else if (/^[-•*✦]\s+/.test(line)) {
      blocks.push({ type: 'li', content: line.replace(/^[-•*✦]\s+/, '').trim() });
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
  const [album, allAlbums, allPackages, settings] = await Promise.all([
    getCachedAlbumBySlug(params.slug),
    getCachedAlbums(),
    getCachedPackages(),
    getCachedSystemSettings(),
  ]);

  if (!album) {
    notFound();
  }

  const baseUrl = (settings.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/+$/, '');
  const albumUrl = `${baseUrl}/bo-suu-tap/${album.slug}`;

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

  // Find next album for the Next Story Teaser & Side Rail
  const currentIdx = allAlbums.findIndex((a) => a.slug === params.slug);
  const nextAlbum =
    allAlbums.length > 1
      ? allAlbums[(currentIdx + 1) % allAlbums.length]
      : null;

  // Resolve active package or fallback package with safe number serialization
  const rawPackage = album.package || allPackages[0] || null;
  const sideRailPackage = rawPackage
    ? {
        id: rawPackage.id,
        name: rawPackage.name,
        slug: rawPackage.slug,
        price: Number(rawPackage.price) || 0,
        originalPrice: rawPackage.originalPrice != null ? Number(rawPackage.originalPrice) : null,
        unit: rawPackage.unit || 'trọn gói',
        subtitle: rawPackage.subtitle,
        highlightPoints: rawPackage.highlightPoints,
        category: rawPackage.category,
      }
    : null;

  const sideRailNextStory = nextAlbum
    ? {
        title: nextAlbum.title,
        slug: nextAlbum.slug,
        coupleNames: nextAlbum.coupleNames,
        location: nextAlbum.location ? normalizeLocationLabel(nextAlbum.location) : null,
        concept: nextAlbum.concept,
        coverImage: nextAlbum.coverImage,
        categoryName: nextAlbum.concept || 'Album Mới',
      }
    : null;

  // Resolve true physical dimensions (portrait vs landscape) to eliminate jumping/resizing
  const rawResolvedMedia = await resolveMediaListDimensions(album.media);
  const resolvedMedia = rawResolvedMedia.map((m, idx) => ({
    ...m,
    altText: buildEnrichedAltText(m.altText, album.title, album.coupleNames, primarySeoKeyword, idx),
  }));

  // Resolve coverImage true dimensions to adapt Hero layout
  const coverDimension = await resolveImageDimension(album.coverImage);
  const isCoverPortrait = coverDimension.orientation === 'portrait';

  return (
    <div className="pt-28 pb-24">
      {/* 1. EDITORIAL READING PROGRESS BAR */}
      <ScrollProgressBar targetContentId="album-gallery-content" />

      {/* 2. FLOATING STORY & CONSULTATION PILL */}
      <FloatingStoryPill
        title={album.title}
        type="album"
        conceptName={album.concept}
        targetFormId="consultation-section"
        targetContentId="album-gallery-content"
        targetCtaZoneId="linked-package-section"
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
          name: 'PlusMoments Studio',
          address: '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh',
          telephone: '0901577993',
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
          TẦNG 1: KHỐI HERO GIỚI THIỆU BỘ SƯU TẬP (NẰM TRÊN CÙNG, RỘNG RÃI MAX-W-5XL)
      ========================================================================= */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-12 mb-12 sm:mb-16">
        {/* Album Header Info - Harmonious Editorial Header */}
        <EditorialReveal className="text-center max-w-3xl mx-auto">
          {/* Centered Back Link */}
          <div>
            <Link
              href="/bo-suu-tap"
              className="text-[11px] uppercase tracking-[0.2em] text-[#8C6D46] hover:opacity-75 mb-4 inline-flex items-center gap-1.5 transition-opacity"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Tất cả bộ sưu tập</span>
            </Link>
          </div>

          {/* Concept Badge */}
          {album.concept && (
            <div className="mb-4">
              <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
                <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
                <span>✦ {album.concept}</span>
                <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              </span>
            </div>
          )}

          {/* Refined Display Serif Title */}
          <h1 className="font-serif font-normal text-3xl sm:text-4xl md:text-5xl leading-[1.12] tracking-tight text-[#1C1917] max-w-2xl mx-auto">
            {album.title}
          </h1>

          {/* Metadata Row */}
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs tracking-wide text-[#78716C] pt-3">
            {album.coupleNames && (
              <span className="flex items-center gap-1.5 font-medium text-[#1C1917]">
                <Heart className="w-3 h-3 fill-rose-500/20 text-rose-500" />
                <span>{album.coupleNames}</span>
              </span>
            )}
            {album.coupleNames && <span>•</span>}
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3 h-3 text-[#A8A29E]" />
              <span>{normalizeLocationLabel(album.location)}</span>
            </span>
            {album.shootingDate && (
              <>
                <span>•</span>
                <span className="flex items-center gap-1.5 font-mono">
                  <Calendar className="w-3 h-3 text-[#A8A29E]" />
                  <span>{formatDate(album.shootingDate)}</span>
                </span>
              </>
            )}
            <span>•</span>
            <span className="flex items-center gap-1.5 font-mono text-[#78716C]">
              <ImageIcon className="w-3 h-3 text-[#A8A29E]" />
              <span>{album.media.length} tác phẩm</span>
            </span>
          </div>

          {/* Champagne Gold Divider Line */}
          <div className="w-12 h-[1px] bg-[#C5A059]/60 mx-auto my-6" aria-hidden="true" />

          {/* Magazine Editorial Story Description */}
          {album.description && (
            <p className="max-w-xl mx-auto text-[15px] leading-[1.85] text-[#57534E] font-normal">
              {album.description}
            </p>
          )}
        </EditorialReveal>

        {/* 1. ALBUM COVER HERO - Quiet Luxury Gallery Mount (Zero Cropping) */}
        {album.coverImage && (
          isCoverPortrait ? (
            <div className="relative w-full max-w-xl mx-auto flex items-center justify-center overflow-hidden rounded-xl bg-[#F3EDE4]/70 p-2.5 sm:p-4 border border-[#A68256]/22">
              <div className="relative z-10 w-full aspect-[3/4] max-h-[82vh] rounded-sm overflow-hidden">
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
            <div className="relative w-full max-w-5xl mx-auto flex items-center justify-center overflow-hidden rounded-xl bg-[#F3EDE4]/70 p-2.5 sm:p-4 border border-[#A68256]/22">
              <ProtectedImage
                src={album.coverImage}
                alt={coverSeoAlt}
                priority
                objectPosition="object-center"
                sizes="(max-width: 1024px) 95vw, 1024px"
                watermark
                watermarkText="PlusMoments Photography"
                wrapperClassName="relative z-10 w-full max-h-[82vh] rounded-sm transition-transform duration-700 hover:scale-[1.01] flex items-center justify-center overflow-hidden"
                imageClassName="w-full h-auto max-h-[82vh] object-contain"
              />
            </div>
          )
        )}

        {/* 2. CINEMATIC VIDEO HIGHLIGHT & TEASER (FACADE LAZY-LOADED) */}
        {album.videoUrl && (
          <div className="space-y-4 pt-6">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <span className="text-xs uppercase tracking-widest text-charcoal-600 font-semibold flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-luxury-600" />
                <span>Video Highlight & Teaser Cưới Điện Ảnh</span>
              </span>
              <span className="text-xs font-mono text-stone-600">
                Chất lượng 4K UltraHD
              </span>
            </div>
            <AlbumVideoFacade
              videoUrl={album.videoUrl}
              coverImage={album.coverImage}
              albumTitle={album.title}
            />
          </div>
        )}
      </div>

      {/* =========================================================================
          TẦNG 2: BỐ CỤC 3 CỘT (CỘT TRÁI: GÓI DỊCH VỤ - CỘT GIỮA: LƯỚI ẢNH - CỘT PHẢI: TIẾP THEO)
      ========================================================================= */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 xl:grid-cols-[230px_minmax(0,1fr)_230px] gap-8 items-start">
          {/* CỘT 1 (BÊN TRÁI): Gói Thực Hiện (Sticky top-28, tự ẩn khi cuộn tới bottom package) */}
          <AlbumLeftRail
            packageData={sideRailPackage}
            targetBottomSectionId="linked-package-section"
          />

          {/* CỘT 2 (Ở GIỮA): Toàn Bộ Góc Ảnh Trong Album */}
          <main className="min-w-0 space-y-12">
            <div id="album-gallery-content" className="space-y-12">
              {/* THƯỚC PHIM KỶ NIỆM (WEDDING FILM) - GOOGLE DRIVE VIDEOS */}
              {(album as any).videoLinks && Array.isArray((album as any).videoLinks) && (album as any).videoLinks.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                    <span className="text-xs uppercase tracking-widest text-[#1C1917] font-semibold flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-[#8C6D46]" />
                      <span>Thước Phim Kỷ Niệm (Wedding Film)</span>
                    </span>
                    <span className="text-xs font-mono text-stone-500">
                      Phim cưới & Highlight
                    </span>
                  </div>

                  <GoogleDriveVideoList
                    videos={(album as any).videoLinks}
                    coverImage={album.coverImage}
                  />
                </section>
              )}

              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <span className="text-xs uppercase tracking-widest text-charcoal-600 font-semibold flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-luxury-600" />
                    <span>Toàn Bộ Góc Ảnh Trong Album</span>
                  </span>
                  <span className="text-xs font-mono text-stone-600">
                    Nhấp vào ảnh để xem chi tiết
                  </span>
                </div>

                <AlbumMasonryGallery media={resolvedMedia} albumTitle={album.title} />

                {/* Sentinel and Trigger for 100% completion popup */}
                <AlbumLeadTrigger
                  slug={album.slug}
                  albumTitle={album.title}
                  conceptName={album.concept}
                  targetContentId="album-gallery-content"
                />
              </div>
            </div>

            {/* RICH EDITORIAL SEO ARTICLE (MAGAZINE INTERVIEW STYLE WITH SUBTLE DROP CAP) */}
            {editorialBlocks.length > 0 && (
              <EditorialReveal
                as="article"
                className="bg-[#FDFBF7] border border-[#A68256]/22 rounded-xl p-7 sm:p-11 lg:p-14 space-y-6"
              >
                <div className="space-y-2.5 pb-6 border-b border-[#A68256]/20">
                  <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] font-medium text-[#A68256]">
                    <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
                    <span>✦ Editorial Journal • PlusMoments Studio</span>
                  </span>
                  <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917] leading-[1.15]">
                    Câu Chuyện &amp; Ngôn Ngữ Nghệ Thuật Bộ Ảnh {album.title}
                  </h2>
                </div>

                <div className="space-y-4 text-[15px] leading-[1.85] text-[#57534E] font-light max-w-[65ch]">
                  {(() => {
                    let firstParagraphRendered = false;
                    return editorialBlocks.map((block, idx) => {
                      if (block.type === 'h2') {
                        return (
                          <h2
                            key={idx}
                            className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917] pt-4 leading-[1.2]"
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
                            <span className="text-[#A68256] font-bold text-xs mt-1.5 shrink-0">✦</span>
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

                {/* Internal Links & Topic Tags */}
                <div className="pt-6 border-t border-[#E8E2D9] space-y-4">
                  {albumSeoKeywords.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {albumSeoKeywords.map((kw, idx) => (
                        <span
                          key={idx}
                          className="px-3 py-1 rounded-full bg-white border border-[#E5DDD2] text-[11px] text-[#78716C] font-normal"
                        >
                          # {kw}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <Link
                      href="/bo-suu-tap"
                      className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white hover:bg-[#F5F2EB] border border-[#E8E2D9] text-xs font-medium text-[#1C1917] transition-colors group"
                    >
                      <span>Xem thêm Bộ Sưu Tập Cưới</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#8C6D46] group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </Link>
                    <Link
                      href="/bang-gia"
                      className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-white hover:bg-[#F5F2EB] border border-[#E8E2D9] text-xs font-medium text-[#1C1917] transition-colors group"
                    >
                      <span>Khám phá Gói Dịch Vụ Cưới</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#8C6D46] group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </Link>
                    <Link
                      href="/lien-he"
                      className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#231F1D] hover:bg-[#8C6D46] text-xs font-medium text-white transition-colors group"
                    >
                      <span>Liên hệ tư vấn riêng</span>
                      <ArrowRight className="w-3.5 h-3.5 text-amber-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </Link>
                  </div>
                </div>
              </EditorialReveal>
            )}

            {/* LINKED PRICING PACKAGE (CROSS-SELL WIDGET DÀNH CHO CẢ MOBILE LẪN DESKTOP) */}
            <div id="linked-package-section" className="pt-8">
              {album.package ? (
                <LinkedPackageCard
                  packageData={album.package}
                  badgeText="✨ BỘ ẢNH ĐƯỢC THỰC HIỆN VỚI GÓI"
                />
              ) : rawPackage ? (
                <LinkedPackageCard
                  packageData={sideRailPackage as any}
                  badgeText="✨ GÓI CHỤP GỢI Ý CHO PHONG CÁCH NÀY"
                />
              ) : null}
            </div>

            {/* NEXT STORY TEASER (HIỂN THỊ DƯỚI ĐÁY CHO CẢ MOBILE & TABLET) */}
            {nextAlbum && (
              <div className="pt-4">
                <NextStoryTeaser
                  type="album"
                  title={nextAlbum.title}
                  subtitle={nextAlbum.subtitle || nextAlbum.description}
                  coverImage={nextAlbum.coverImage}
                  href={`/bo-suu-tap/${nextAlbum.slug}`}
                  badge={nextAlbum.concept}
                  coupleNames={nextAlbum.coupleNames}
                />
              </div>
            )}

            {/* Consultation CTA tailored to this album */}
            <EditorialReveal id="consultation-section" className="pt-16 max-w-2xl mx-auto">
              <div className="bg-white border-2 border-champagne-gold/40 rounded-3xl p-8 sm:p-10 shadow-xl text-center space-y-4">
                <Sparkles className="w-8 h-8 text-luxury-500 mx-auto" />
                <h2 className="font-serif text-2xl sm:text-3xl font-light text-charcoal-900">
                  Yêu Thích Phong Cách Này?
                </h2>
                <p className="text-xs sm:text-sm text-charcoal-600 font-light leading-relaxed">
                  Để lại thông tin để PlusMoments tư vấn địa điểm, lựa chọn trang phục cưới và báo giá chi tiết cho bộ ảnh tương tự.
                </p>
                <div className="pt-2">
                  <ConsultationForm defaultPackage={album.concept} />
                </div>
              </div>
            </EditorialReveal>
          </main>

          {/* CỘT 3 (BÊN PHẢI): Câu Chuyện Kế Tiếp (Sticky top-28, chỉ hiện trên Desktop xl) */}
          <AlbumRightRail nextStory={sideRailNextStory} />
        </div>
      </div>
    </div>
  );
}

