import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BrandLogo } from '@/components/common/BrandLogo';
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Instagram,
  Facebook,
  Youtube,
  MessageCircle,
  ArrowRight,
} from 'lucide-react';
import { resolveGoogleMapsUrl } from '@/lib/maps-converter';
import {
  DEFAULT_EMAIL,
  DEFAULT_PHONE,
  DEFAULT_PHONE_DISPLAY,
  DEFAULT_STUDIO_ADDRESS,
  buildTelHref,
  buildZaloUrl,
  formatDisplayPhone,
} from '@/lib/constants/contact';
import {
  FooterConsultCta,
  FooterMapActions,
} from '@/components/layout/FooterInteractiveControls';

function TikTokIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.49 6.27 6.27 0 0 0 1.87-4.48V8.71a8.21 8.21 0 0 0 4.85 1.57v-3.59h-.95Z" />
    </svg>
  );
}

function PinterestIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.017 2C6.486 2 2 6.486 2 12.017c0 4.242 2.636 7.868 6.357 9.318-.088-.792-.167-2.008.035-2.872.182-.781 1.174-4.978 1.174-4.978s-.299-.6-.299-1.486c0-1.392.807-2.432 1.812-2.432.854 0 1.267.641 1.267 1.41 0 .859-.547 2.143-.829 3.334-.236.996.499 1.808 1.481 1.808 1.778 0 3.145-1.875 3.145-4.581 0-2.395-1.721-4.07-4.178-4.07-2.846 0-4.517 2.135-4.517 4.341 0 .86.331 1.782.745 2.283.082.099.094.186.069.287-.076.316-.244.996-.277 1.135-.044.184-.145.223-.335.134-1.251-.582-2.033-2.411-2.033-3.88 0-3.159 2.295-6.06 6.618-6.06 3.475 0 6.175 2.476 6.175 5.786 0 3.452-2.177 6.231-5.199 6.231-1.015 0-1.97-.527-2.297-1.15l-.625 2.382c-.226.871-.837 1.963-1.246 2.629.938.29 1.933.447 2.966.447 5.531 0 10.017-4.486 10.017-10.017C22.034 6.486 17.548 2 12.017 2Z" />
    </svg>
  );
}

export interface FooterLinkItem {
  label: string;
  url: string;
}

export interface FooterAlbumItem {
  id: string;
  title: string;
  slug: string;
}

export interface FooterPackageItem {
  id: string;
  name: string;
  slug: string;
}

export interface FooterPostItem {
  id: string;
  title: string;
  slug: string;
}

export interface FooterProps {
  settings?: any;
  activeAlbums?: FooterAlbumItem[];
  activePackages?: FooterPackageItem[];
  activePosts?: FooterPostItem[];
  hasPublishedBlogs?: boolean;

  brandName?: string | null;
  brandSlogan?: string | null;
  brandBio?: string | null;
  footerAboutText?: string | null;

  address?: string | null;
  studioAddress?: string | null;
  footerAddress?: string | null;

  googleMapsEmbedUrl?: string | null;
  googleMapsShareUrl?: string | null;

  hotline?: string | null;
  hotlineDisplay?: string | null;
  footerHotline?: string | null;

  contactEmail?: string | null;
  email?: string | null;
  footerEmail?: string | null;

  workingHours?: string | null;
  openingHours?: string | null;
  footerWorkingHours?: string | null;

  facebookUrl?: string | null;
  instagramUrl?: string | null;
  youtubeUrl?: string | null;
  tiktokUrl?: string | null;
  pinterestUrl?: string | null;
  zaloUrl?: string | null;

  footerNavCol1Title?: string | null;
  footerNavCol1Links?: FooterLinkItem[] | string | null;

  footerNavCol2Title?: string | null;
  footerNavCol2Links?: FooterLinkItem[] | string | null;

  copyrightText?: string | null;
  footerCopyrightText?: string | null;
  footerPolicyLinks?: FooterLinkItem[] | string | null;
}

export async function Footer(props: FooterProps) {
  // 1. Resolve settings from props or database
  let settings = props.settings;
  if (!settings) {
    settings = await prisma.systemSetting.findFirst().catch(() => null);
  }

  // 2. Resolve latest published Albums from database
  let albums: FooterAlbumItem[] = props.activeAlbums || [];
  if (!props.activeAlbums) {
    albums = await prisma.album
      .findMany({
        where: { published: true },
        take: 4,
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, slug: true },
      })
      .catch(() => []);
  }

  // 3. Resolve latest published Blog Posts from database
  let posts: FooterPostItem[] = props.activePosts || [];
  if (!props.activePosts) {
    posts = await prisma.blogPost
      .findMany({
        where: { published: true },
        take: 3,
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, slug: true },
      })
      .catch(() => []);
  }

  const hasPublishedBlogs =
    props.hasPublishedBlogs !== undefined ? props.hasPublishedBlogs : posts.length > 0;

  // Brand Manifesto & Identity (Admin CMS Synced)
  const aboutText = (
    props.footerAboutText ||
    props.brandBio ||
    settings?.footerAboutText ||
    settings?.brandBio ||
    'Chúng tôi ghi lại những rung cảm tinh khôi và chân thành nhất trong ngày trọng đại bằng ngôn ngữ ánh sáng điện ảnh.'
  ).trim();

  // Social Links (Strict: only render channels configured in Admin)
  const facebookUrl = (props.facebookUrl ?? settings?.facebookUrl ?? '').trim();
  const instagramUrl = (props.instagramUrl ?? settings?.instagramUrl ?? '').trim();
  const youtubeUrl = (props.youtubeUrl ?? settings?.youtubeUrl ?? '').trim();
  const tiktokUrl = (props.tiktokUrl ?? settings?.tiktokUrl ?? '').trim();
  const pinterestUrl = (props.pinterestUrl ?? settings?.pinterestUrl ?? '').trim();

  // Studio Contact Information (DB first, clean 0901577993 fallback)
  const address = (
    props.footerAddress ||
    props.address ||
    props.studioAddress ||
    settings?.footerAddress ||
    settings?.address ||
    settings?.studioAddress ||
    DEFAULT_STUDIO_ADDRESS
  ).trim();

  let googleMapsEmbedUrl = (
    props.googleMapsEmbedUrl ??
    settings?.googleMapsEmbedUrl ??
    ''
  ).trim();

  let googleMapsShareUrl = (
    props.googleMapsShareUrl ??
    settings?.googleMapsShareUrl ??
    ''
  ).trim();

  const rawMapsSource = settings?.googleMapsUrl || props.googleMapsShareUrl;
  if ((!googleMapsEmbedUrl || !googleMapsShareUrl) && rawMapsSource) {
    const resolved = resolveGoogleMapsUrl(rawMapsSource, address);
    if (!googleMapsEmbedUrl) googleMapsEmbedUrl = resolved.embedUrl;
    if (!googleMapsShareUrl) googleMapsShareUrl = resolved.shareUrl;
  }

  const rawHotline = (
    props.footerHotline ||
    props.hotline ||
    settings?.footerHotline ||
    settings?.hotline ||
    DEFAULT_PHONE
  ).trim();

  const hotlineDisplay = (
    props.hotlineDisplay ||
    settings?.hotlineDisplay ||
    formatDisplayPhone(rawHotline) ||
    DEFAULT_PHONE_DISPLAY
  ).trim();

  const telHref = buildTelHref(rawHotline);
  const zaloHref = buildZaloUrl(
    props.zaloUrl ?? settings?.zaloUrl,
    settings?.zaloNumber || rawHotline
  );

  const contactEmail = (
    props.footerEmail ||
    props.contactEmail ||
    props.email ||
    settings?.footerEmail ||
    settings?.contactEmail ||
    settings?.email ||
    DEFAULT_EMAIL
  ).trim();

  const workingHours = (
    props.footerWorkingHours ||
    props.workingHours ||
    props.openingHours ||
    settings?.footerWorkingHours ||
    settings?.workingHours ||
    settings?.openingHours ||
    '09:00 – 21:00 • Thứ 2 – Chủ Nhật'
  ).trim();

  const copyrightText = (
    props.footerCopyrightText ||
    props.copyrightText ||
    settings?.footerCopyrightText ||
    settings?.copyrightText ||
    `© ${new Date().getFullYear()} PlusMoments Wedding Pictures & Films. All rights reserved.`
  ).trim();

  const hasAnySocial = Boolean(
    facebookUrl || instagramUrl || youtubeUrl || tiktokUrl || pinterestUrl
  );

  const featuredAlbums = albums.slice(0, 3);
  const featuredPosts = hasPublishedBlogs ? posts.slice(0, 2) : [];

  // Unified typography tokens (100% consistent across all 4 columns)
  const columnHeadingClass =
    'text-[11px] font-medium uppercase tracking-[0.22em] text-[#C8AA76] mb-5';
  const navLinkClass =
    'text-[13.5px] text-[#E6E0D6]/80 hover:text-[#E5C585] transition-colors duration-200 leading-relaxed';

  return (
    <footer className="relative bg-[#11100E] text-[#E6E0D6]/80 border-t border-[#C8AA76]/25 overflow-hidden">
      {/* Subtle Architectural Radial Top Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_65%_55%_at_50%_0%,rgba(200,170,118,0.10),transparent_72%)]"
      />

      <div className="relative max-w-[1440px] mx-auto px-6 lg:px-10 xl:px-12 pt-14 lg:pt-16">
        {/* =================================================================
            TẦNG 1 — TOP EDITORIAL BAND (BRAND STATEMENT + QUICK BOOKING)
        ================================================================== */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-10 border-b border-white/[0.08]">
          {/* Left: Brand Logo + Italic Slogan */}
          <div className="space-y-2">
            <Link
              href="/"
              className="inline-block hover:opacity-90 transition-opacity outline-none"
            >
              <BrandLogo
                variant="light"
                showSubtitle={false}
                brandNamePart1={settings?.brandNamePart1}
                brandNamePart2={settings?.brandNamePart2}
                logoLightUrl={settings?.logoLightUrl}
                logoType={settings?.logoType}
                logoTextPrimary={settings?.logoTextPrimary}
                logoFontFamily={settings?.logoFontFamily}
                fluidFontSize="clamp(22px, 2vw, 28px)"
                logoFontWeight={settings?.logoFontWeight}
                logoLetterSpacing={settings?.logoLetterSpacing}
                logoColorDark="#FFFFFF"
                logoAccentColor="#DFC28C"
              />
            </Link>
            <p className="font-serif italic text-base sm:text-lg text-[#D6C5A7]/90 font-light tracking-wide">
              More than moments. Pure Emotions.
            </p>
          </div>

          {/* Right: Prominent Hotline + Gold-Bordered Consultation CTA */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <a
              href={telHref}
              className="group inline-flex items-center gap-2.5 text-white hover:text-[#E5C585] transition-colors"
            >
              <span className="w-9 h-9 rounded-full border border-[#C8AA76]/40 bg-[#C8AA76]/10 flex items-center justify-center text-[#DFC28C] group-hover:border-[#E5C585] transition-colors shrink-0">
                <Phone className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="flex flex-col">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#C8AA76]/85 font-medium leading-none">
                  Hotline &amp; Zalo 24/7
                </span>
                <span className="font-mono text-base sm:text-lg font-medium tracking-[0.04em] mt-1 leading-none">
                  {hotlineDisplay}
                </span>
              </span>
            </a>

            <FooterConsultCta />
          </div>
        </div>

        {/* =================================================================
            TẦNG 2 — BALANCED 4-COLUMN 12-COL ARCHITECTURAL GRID
        ================================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 py-12">
          {/* CỘT 1 (3 COLS): VỀ STUDIO & MẠNG XÃ HỘI */}
          <div className="lg:col-span-3 flex flex-col justify-between space-y-5">
            <div>
              <h2 className={columnHeadingClass}>Về Studio</h2>
              {aboutText && (
                <p className="text-[13.5px] text-[#E6E0D6]/75 leading-relaxed font-light line-clamp-3">
                  {aboutText}
                </p>
              )}

              {workingHours && (
                <div className="flex items-center gap-2 mt-4 text-[13px] text-[#E6E0D6]/75 font-light">
                  <Clock className="w-3.5 h-3.5 text-[#C8AA76] shrink-0" aria-hidden="true" />
                  <span>{workingHours}</span>
                </div>
              )}
            </div>

            {hasAnySocial && (
              <div className="flex items-center gap-2.5 pt-1">
                {facebookUrl && (
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook PlusMoments"
                    className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-[#E6E0D6]/75 hover:border-[#C8AA76] hover:text-[#C8AA76] transition-colors duration-200"
                  >
                    <Facebook className="w-4 h-4" />
                  </a>
                )}
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram PlusMoments"
                    className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-[#E6E0D6]/75 hover:border-[#C8AA76] hover:text-[#C8AA76] transition-colors duration-200"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                )}
                {youtubeUrl && (
                  <a
                    href={youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="YouTube PlusMoments"
                    className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-[#E6E0D6]/75 hover:border-[#C8AA76] hover:text-[#C8AA76] transition-colors duration-200"
                  >
                    <Youtube className="w-4 h-4" />
                  </a>
                )}
                {tiktokUrl && (
                  <a
                    href={tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="TikTok PlusMoments"
                    className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-[#E6E0D6]/75 hover:border-[#C8AA76] hover:text-[#C8AA76] transition-colors duration-200"
                  >
                    <TikTokIcon className="w-3.5 h-3.5" />
                  </a>
                )}
                {pinterestUrl && (
                  <a
                    href={pinterestUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Pinterest PlusMoments"
                    className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-[#E6E0D6]/75 hover:border-[#C8AA76] hover:text-[#C8AA76] transition-colors duration-200"
                  >
                    <PinterestIcon className="w-4 h-4" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* CỘT 2 (2 COLS): DỊCH VỤ & KHÁM PHÁ */}
          <div className="lg:col-span-2">
            <h2 className={columnHeadingClass}>Dịch Vụ &amp; Khám Phá</h2>
            <ul className="space-y-3 font-light">
              <li>
                <Link href="/bo-suu-tap" className={navLinkClass}>
                  Bộ Sưu Tập Ảnh Cưới
                </Link>
              </li>
              <li>
                <Link href="/bang-gia" className={navLinkClass}>
                  Gói Dịch Vụ Cưới
                </Link>
              </li>
              <li>
                <Link href="/thiep-cuoi" className={navLinkClass}>
                  Thiệp Cưới Online
                </Link>
              </li>
              <li>
                <Link href="/lich-cuoi" className={navLinkClass}>
                  Lịch Đỏ – Lịch Xanh
                </Link>
              </li>
              {hasPublishedBlogs && (
                <li>
                  <Link href="/blog" className={navLinkClass}>
                    Cẩm Nang Cưới
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* CỘT 3 (4 COLS — CỘT RỘNG NHẤT CHỐNG CẮT CỤT TIÊU ĐỀ): BỘ SƯU TẬP & CẨM NANG */}
          <div className="lg:col-span-4">
            <h2 className={columnHeadingClass}>Bộ Sưu Tập &amp; Cẩm Nang</h2>
            <div className="space-y-2.5 font-light">
              {featuredAlbums.length > 0 && (
                <ul className="space-y-2.5">
                  {featuredAlbums.map((album) => (
                    <li key={album.id} className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-[#C8AA76]/80 font-medium shrink-0 w-14">
                        Album
                      </span>
                      <Link
                        href={`/bo-suu-tap/${album.slug}`}
                        title={album.title}
                        className={`${navLinkClass} line-clamp-1`}
                      >
                        {album.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              {featuredPosts.length > 0 && (
                <ul className="space-y-2.5 pt-2.5 border-t border-white/[0.06]">
                  {featuredPosts.map((post) => (
                    <li key={post.id} className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] uppercase tracking-[0.14em] text-[#A89B86] font-medium shrink-0 w-14">
                        Journal
                      </span>
                      <Link
                        href={`/blog/${post.slug}`}
                        title={post.title}
                        className={`${navLinkClass} line-clamp-1`}
                      >
                        {post.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-2">
                <Link
                  href="/bo-suu-tap"
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#DFC28C] hover:text-white transition-colors"
                >
                  <span>Xem toàn bộ tác phẩm</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* CỘT 4 (3 COLS): LIÊN HỆ STUDIO (DUY NHẤT 1 KHỐI, KHÔNG LẶP ĐỊA CHỈ) */}
          <div className="lg:col-span-3">
            <h2 className={columnHeadingClass}>Liên Hệ Studio</h2>
            <ul className="space-y-3 font-light">
              {address && (
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="w-4 h-4 text-[#C8AA76] shrink-0 mt-1"
                    aria-hidden="true"
                  />
                  <span className="text-[13.5px] text-[#E6E0D6]/85 leading-relaxed">
                    {address}
                  </span>
                </li>
              )}

              <li>
                <div className="pl-6">
                  <FooterMapActions
                    embedUrl={googleMapsEmbedUrl}
                    shareUrl={googleMapsShareUrl}
                    address={address}
                    studioName={settings?.siteName || 'PlusMoments Wedding Studio'}
                  />
                </div>
              </li>

              <li className="flex items-center gap-2.5 pt-1">
                <Phone className="w-4 h-4 text-[#C8AA76] shrink-0" aria-hidden="true" />
                <div className="flex items-center flex-wrap gap-x-2 text-[13.5px]">
                  <a
                    href={telHref}
                    className="font-mono text-[#E6E0D6]/90 hover:text-[#E5C585] transition-colors"
                  >
                    {hotlineDisplay}
                  </a>
                  <span className="text-white/25" aria-hidden="true">•</span>
                  <a
                    href={zaloHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#DFC28C] hover:text-white transition-colors text-[12.5px]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Zalo</span>
                  </a>
                </div>
              </li>

              {contactEmail && (
                <li className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#C8AA76] shrink-0" aria-hidden="true" />
                  <a href={`mailto:${contactEmail}`} className={navLinkClass}>
                    {contactEmail}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        {/* =================================================================
            THANH ĐÁY (BOTTOM LEGAL BAR — CHỪA KHOẢNG AN TOÀN CHO NÚT NỔI)
        ================================================================== */}
        <div className="border-t border-white/[0.08] pt-6 pb-20 lg:pb-10 lg:px-16 xl:px-20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/55">
          <p className="text-center sm:text-left">{copyrightText}</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/chinh-sach-bao-mat"
              className="hover:text-[#E5C585] transition-colors"
            >
              Chính sách quyền riêng tư
            </Link>
            <span className="text-white/25" aria-hidden="true">•</span>
            <Link
              href="/dieu-khoan-dich-vu"
              className="hover:text-[#E5C585] transition-colors"
            >
              Điều khoản dịch vụ
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
