'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Maximize2, Clock, MapPin, Camera } from 'lucide-react';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import { LUXURY_EASE, LUXURY_VIEWPORT } from '@/lib/motion-tokens';
import type {
  FineArtPalette,
  InvitationGalleryImage,
  InvitationTemplateConfig,
} from '@/lib/invitations/templates';
import { InvitationSectionReveal } from '../InvitationSectionReveal';

interface BespokeCoverHeroProps {
  template: InvitationTemplateConfig;
  palette: FineArtPalette;
  accentColor: string;
  monogram: string;
  groomName: string;
  brideName: string;
  editorialDateLine: string;
  ceremonyTimeText?: string | null;
  venueName?: string | null;
  coverImage: string;
  recipientName?: string | null;
  onOpenLightbox: (url: string) => void;
}

function BotanicalSprigSvg({ color, className = '' }: { color: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 180 34"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 17C48 17 72 17 90 17C108 17 132 17 168 17"
        stroke={color}
        strokeWidth="0.9"
        strokeOpacity="0.55"
      />
      <path
        d="M90 17C84 9 74 6 66 8C71 15 80 18 90 17Z"
        fill={color}
        fillOpacity="0.22"
        stroke={color}
        strokeWidth="0.9"
      />
      <path
        d="M90 17C96 9 106 6 114 8C109 15 100 18 90 17Z"
        fill={color}
        fillOpacity="0.22"
        stroke={color}
        strokeWidth="0.9"
      />
      <path
        d="M90 17C85 24 76 28 68 26C73 20 81 17 90 17Z"
        fill={color}
        fillOpacity="0.14"
        stroke={color}
        strokeWidth="0.85"
      />
      <path
        d="M90 17C95 24 104 28 112 26C107 20 99 17 90 17Z"
        fill={color}
        fillOpacity="0.14"
        stroke={color}
        strokeWidth="0.85"
      />
      <circle cx="90" cy="17" r="2.2" fill={color} />
    </svg>
  );
}

function IndochineCornerSvg({
  color,
  className = '',
}: {
  color: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 44 44" fill="none" className={className} aria-hidden="true">
      <path d="M2 42V2H42" stroke={color} strokeWidth="1.4" />
      <path d="M9 36V9H36" stroke={color} strokeWidth="0.9" strokeOpacity="0.7" />
      <rect
        x="13"
        y="13"
        width="5"
        height="5"
        transform="rotate(45 15.5 15.5)"
        stroke={color}
        strokeWidth="0.9"
      />
    </svg>
  );
}

function CoastalWaveSvg({ color, className = '' }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 220 20" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 10C22 3 38 17 56 10C74 3 90 17 108 10C126 3 142 17 160 10C178 3 194 17 216 10"
        stroke={color}
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
    </svg>
  );
}

function formatCompactFilmDate(editorialDateLine: string): string {
  const match = editorialDateLine.match(/(\d{2})\s*\.\s*(\d{2})\s*\.\s*(\d{4})/);
  if (match) {
    return `${match[1]}.${match[2]}.${match[3]}`;
  }
  return '2026';
}

export function BespokeCoverHero({
  template,
  palette,
  accentColor,
  monogram,
  groomName,
  brideName,
  editorialDateLine,
  ceremonyTimeText,
  venueName,
  coverImage,
  recipientName,
  onOpenLightbox,
}: BespokeCoverHeroProps) {
  const variant = template.layoutVariant;
  const hasCoupleNames = Boolean(groomName?.trim() || brideName?.trim());

  // =========================================================================
  // 1. VOGUE EDITORIAL MAGAZINE — Oversized High-Fashion Magazine Masthead
  // =========================================================================
  if (variant === 'vogue') {
    const issueDate = formatCompactFilmDate(editorialDateLine);
    return (
      <section className="relative pt-10 sm:pt-14 pb-16 px-4 sm:px-8 max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: LUXURY_EASE }}
          className="space-y-6"
        >
          {/* Magazine Masthead Top Bar */}
          <div
            className="border-y py-2.5 flex items-center justify-between text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.22em]"
            style={{ borderColor: palette.ink, color: palette.muted }}
          >
            <span>THE WEDDING ISSUE</span>
            <span className="hidden sm:inline font-semibold" style={{ color: palette.ink }}>
              PLUSMOMENTS EDITORIAL
            </span>
            <span>{issueDate}</span>
          </div>

          {/* Oversized Vogue Serif Masthead */}
          <div className="text-center space-y-2 py-1">
            <h1
              className="inv-couple-title font-serif font-normal uppercase tracking-[0.12em] text-4xl sm:text-6xl md:text-7xl leading-[1.06]"
              style={{ color: palette.ink }}
            >
              <span>{groomName}</span>
              <span
                className="inv-ampersand inline-block mx-3 sm:mx-4"
                style={{ color: palette.accentSoft }}
              >
                &amp;
              </span>
              <span>{brideName}</span>
            </h1>
            {recipientName && (
              <p
                className="text-xs font-mono uppercase tracking-[0.22em] pt-1"
                style={{ color: palette.muted }}
              >
                EXCLUSIVELY FOR — {recipientName}
              </p>
            )}
          </div>

          {/* Full-Bleed Crisp Editorial Cover Plate with Magazine Credits */}
          {coverImage && (
            <div className="relative max-w-xl mx-auto">
              <button
                type="button"
                onClick={() => onOpenLightbox(coverImage)}
                aria-label="Xem toàn màn hình ảnh bìa tạp chí cưới"
                className="group relative block w-full overflow-hidden border cursor-zoom-in text-left"
                style={{ borderColor: palette.ink, backgroundColor: palette.surface }}
              >
                <div className="relative w-full aspect-[4/5] overflow-hidden">
                  <ProgressiveImage
                    src={coverImage}
                    alt={`${groomName} & ${brideName}`}
                    priority
                    className="w-full h-full"
                    imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    sizes="(max-width: 768px) 94vw, 576px"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
                  />

                  {/* Magazine Cover Overlay Headlines */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.22em] text-white/90">
                    <span className="px-2.5 py-1 bg-black/55 backdrop-blur-xs">
                      LIMITED EDITION
                    </span>
                    <span className="px-2.5 py-1 bg-black/55 backdrop-blur-xs">
                      {monogram}
                    </span>
                  </div>

                  <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-white">
                    <div className="space-y-1">
                      <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#E6C896]">
                        SAVE THE DATE • SPECIAL FEATURE
                      </p>
                      <p className="font-serif italic text-2xl sm:text-3xl leading-tight">
                        {ceremonyTimeText || editorialDateLine}
                      </p>
                      {venueName && (
                        <p className="text-[11px] font-sans uppercase tracking-[0.16em] text-white/80">
                          {venueName}
                        </p>
                      )}
                    </div>

                    {/* Minimal Editorial Barcode Graphic */}
                    <div
                      aria-hidden="true"
                      className="hidden sm:flex flex-col items-end gap-1 shrink-0 bg-white/95 text-[#111111] px-2 py-1.5"
                    >
                      <div className="flex items-end gap-[1.5px] h-7">
                        {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 2].map((w, i) => (
                          <span
                            key={i}
                            className="bg-[#111111] h-full"
                            style={{ width: `${w}px` }}
                          />
                        ))}
                      </div>
                      <span className="text-[7px] font-mono tracking-widest">
                        PM-{issueDate.replace(/\./g, '')}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            </div>
          )}

          <div className="pt-1 flex justify-center">
            <ChevronDown
              className="w-5 h-5 opacity-60 motion-safe:animate-bounce"
              style={{ color: palette.ink }}
            />
          </div>
        </motion.div>
      </section>
    );
  }

  // =========================================================================
  // 2. INDOCHINE HERITAGE — Neoclassical Emerald & Antique Gold Double Frame
  // =========================================================================
  if (variant === 'indochine') {
    return (
      <section className="relative pt-12 sm:pt-16 pb-16 px-4 sm:px-8 max-w-3xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, ease: LUXURY_EASE }}
          className="relative p-6 sm:p-10"
          style={{
            backgroundColor: palette.surface,
            border: `1px solid ${palette.border}`,
          }}
        >
          {/* 4 Indochine Art-Deco Corner Brackets */}
          <IndochineCornerSvg color={accentColor} className="w-9 h-9 absolute top-2.5 left-2.5" />
          <IndochineCornerSvg
            color={accentColor}
            className="w-9 h-9 absolute top-2.5 right-2.5 rotate-90"
          />
          <IndochineCornerSvg
            color={accentColor}
            className="w-9 h-9 absolute bottom-2.5 left-2.5 -rotate-90"
          />
          <IndochineCornerSvg
            color={accentColor}
            className="w-9 h-9 absolute bottom-2.5 right-2.5 rotate-180"
          />

          <div className="space-y-5 relative z-10">
            <div className="space-y-2">
              <div
                className="inline-flex items-center justify-center w-14 h-14 rotate-45 border mb-2"
                style={{ borderColor: accentColor, backgroundColor: palette.canvas }}
              >
                <span
                  className="-rotate-45 font-serif text-sm tracking-widest font-semibold"
                  style={{ color: accentColor }}
                >
                  {monogram}
                </span>
              </div>
              <p
                className="text-[10px] sm:text-[11px] uppercase tracking-[0.3em] font-medium"
                style={{ color: accentColor }}
              >
                LỄ THÀNH HÔN • TRĂM NĂM HẠNH PHÚC
              </p>
            </div>

            {hasCoupleNames && (
              <h1
                className="inv-couple-title font-serif font-normal text-3xl sm:text-5xl md:text-[3.4rem] leading-[1.15]"
                style={{ color: palette.ink }}
              >
                <span>{groomName}</span>
                <span
                  className="inv-ampersand inline-block mx-3 sm:mx-4"
                  style={{ color: accentColor }}
                >
                  &amp;
                </span>
                <span>{brideName}</span>
              </h1>
            )}

            <div className="flex items-center justify-center gap-3">
              <span className="w-10 h-px" style={{ backgroundColor: palette.border }} />
              <span
                className="w-2 h-2 rotate-45 inline-block"
                style={{ backgroundColor: accentColor }}
              />
              <span className="w-10 h-px" style={{ backgroundColor: palette.border }} />
            </div>

            <div className="space-y-1">
              <p
                className="text-xs sm:text-sm font-mono uppercase tracking-[0.24em]"
                style={{ color: palette.muted }}
              >
                {editorialDateLine}
              </p>
              {ceremonyTimeText && (
                <p className="font-serif italic text-sm sm:text-base" style={{ color: accentColor }}>
                  {ceremonyTimeText}
                </p>
              )}
            </div>

            {coverImage && (
              <div className="pt-3">
                <button
                  type="button"
                  onClick={() => onOpenLightbox(coverImage)}
                  aria-label="Xem toàn màn hình ảnh bìa thiệp Đông Dương"
                  className="group relative block w-full max-w-md mx-auto p-2.5 cursor-zoom-in"
                  style={{
                    border: `1px solid ${accentColor}`,
                    backgroundColor: palette.canvas,
                  }}
                >
                  <div
                    className="p-1.5"
                    style={{ border: `1px solid ${palette.border}` }}
                  >
                    <div className="relative aspect-[3/4] w-full overflow-hidden">
                      <ProgressiveImage
                        src={coverImage}
                        alt={`${groomName} & ${brideName}`}
                        priority
                        className="w-full h-full"
                        imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                        sizes="(max-width: 640px) 88vw, 430px"
                      />
                      <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 bg-[#163832]/85 text-[10px] uppercase tracking-wider text-[#F7F1E5] opacity-0 group-hover:opacity-100 transition-opacity">
                        <Maximize2 className="w-3 h-3" />
                        <span>Phóng to</span>
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </section>
    );
  }

  // =========================================================================
  // 3. BOTANICAL GARDEN & SAGE — Organic Botanical Arch & Olive Sprigs
  // =========================================================================
  if (variant === 'botanical') {
    return (
      <section className="relative pt-14 sm:pt-20 pb-16 px-5 sm:px-8 max-w-3xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: LUXURY_EASE }}
          className="space-y-6"
        >
          <div className="flex flex-col items-center gap-2">
            <BotanicalSprigSvg color={accentColor} className="w-44 h-8" />
            <span
              className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] font-medium"
              style={{ color: accentColor }}
            >
              Garden Wedding Invitation
            </span>
          </div>

          {hasCoupleNames && (
            <h1
              className="inv-couple-title font-serif font-normal text-4xl sm:text-5xl md:text-6xl leading-[1.12]"
              style={{ color: palette.ink }}
            >
              <span>{groomName}</span>
              <span
                className="inv-ampersand inline-block mx-3 sm:mx-4"
                style={{ color: accentColor }}
              >
                &amp;
              </span>
              <span>{brideName}</span>
            </h1>
          )}

          {/* Soft Organic Linen Date Pill */}
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-5 py-2 rounded-full text-xs font-mono uppercase tracking-[0.2em]"
            style={{
              backgroundColor: palette.surface,
              border: `1px solid ${palette.border}`,
              color: palette.ink,
            }}
          >
            <span>{editorialDateLine}</span>
          </div>

          {coverImage && (
            <div className="pt-2 relative max-w-md mx-auto">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-2 rounded-[2.6rem] border border-dashed opacity-50"
                style={{ borderColor: accentColor }}
              />
              <button
                type="button"
                onClick={() => onOpenLightbox(coverImage)}
                aria-label="Xem ảnh bìa tiệc sân vườn"
                className="group relative block w-full overflow-hidden rounded-[2.2rem] p-2.5 cursor-zoom-in"
                style={{
                  backgroundColor: palette.card,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[1.8rem]">
                  <ProgressiveImage
                    src={coverImage}
                    alt={`${groomName} & ${brideName}`}
                    priority
                    className="w-full h-full"
                    imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    sizes="(max-width: 640px) 92vw, 448px"
                  />
                </div>
              </button>
              <BotanicalSprigSvg color={accentColor} className="w-36 h-7 mx-auto mt-4 rotate-180 opacity-80" />
            </div>
          )}
        </motion.div>
      </section>
    );
  }

  // =========================================================================
  // 4. COASTAL PEARL & SUNSET — Airy Destination Wedding Horizon Hero
  // =========================================================================
  if (variant === 'coastal') {
    return (
      <section className="relative pt-14 sm:pt-20 pb-14 px-5 sm:px-8 max-w-3xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: LUXURY_EASE }}
          className="space-y-6"
        >
          <div className="space-y-2">
            <p
              className="text-[10px] sm:text-[11px] uppercase tracking-[0.3em] font-medium"
              style={{ color: palette.accentSoft }}
            >
              DESTINATION WEDDING BY THE SEA
            </p>
            {hasCoupleNames && (
              <h1
                className="inv-couple-title font-serif font-normal text-4xl sm:text-5xl md:text-6xl leading-[1.12] tracking-wide"
                style={{ color: palette.ink }}
              >
                <span>{groomName}</span>
                <span
                  className="inv-ampersand inline-block mx-3 sm:mx-4"
                  style={{ color: palette.accentSoft }}
                >
                  &amp;
                </span>
                <span>{brideName}</span>
              </h1>
            )}
            <CoastalWaveSvg color={palette.accentSoft} className="w-44 h-5 mx-auto" />
            <p
              className="text-xs sm:text-sm font-mono uppercase tracking-[0.22em]"
              style={{ color: accentColor }}
            >
              {editorialDateLine}
            </p>
            {venueName && (
              <p className="text-xs uppercase tracking-[0.18em]" style={{ color: palette.muted }}>
                {venueName}
              </p>
            )}
          </div>

          {coverImage && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onOpenLightbox(coverImage)}
                aria-label="Xem ảnh bìa cưới biển"
                className="group relative block w-full max-w-lg mx-auto overflow-hidden rounded-[2rem] p-3 cursor-zoom-in shadow-[0_20px_50px_rgba(62,92,118,0.12)]"
                style={{
                  backgroundColor: palette.card,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <div className="relative aspect-[4/4.6] w-full overflow-hidden rounded-[1.5rem]">
                  <ProgressiveImage
                    src={coverImage}
                    alt={`${groomName} & ${brideName}`}
                    priority
                    className="w-full h-full"
                    imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    sizes="(max-width: 640px) 92vw, 512px"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#1E2D3B]/55 to-transparent"
                  />
                  <div className="absolute bottom-3.5 inset-x-4 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-[#FAF7F2]">
                    <span>SUNSET CEREMONY</span>
                    <span>{monogram}</span>
                  </div>
                </div>
              </button>
            </div>
          )}
        </motion.div>
      </section>
    );
  }

  // =========================================================================
  // 5. VINTAGE FILM & POLAROID — 35mm Film Sprocket Strip + Tilted Polaroid
  // =========================================================================
  if (variant === 'vintage-film') {
    const compactDate = formatCompactFilmDate(editorialDateLine);
    return (
      <section className="relative pt-10 sm:pt-14 pb-16 px-4 sm:px-8 max-w-3xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: LUXURY_EASE }}
          className="space-y-7"
        >
          {/* Authentic 35mm Film Sprocket Top Strip */}
          <div className="max-w-xl mx-auto rounded-lg bg-[#1F1B18] text-[#D8B480] px-4 py-2.5 border border-[#3B332C] shadow-md">
            <div className="flex items-center justify-between gap-2 mb-1.5 opacity-60">
              {Array.from({ length: 12 }).map((_, i) => (
                <span key={i} className="w-2.5 h-1.5 rounded-[2px] bg-[#F2ECE1]/70" />
              ))}
            </div>
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.22em]">
              <span className="inline-flex items-center gap-1.5">
                <Camera className="w-3 h-3" />
                <span>PORTRA 400 • 35MM</span>
              </span>
              <span>FRAME 01A • {compactDate}</span>
            </div>
          </div>

          <div className="space-y-2">
            <p
              className="text-[10px] font-mono uppercase tracking-[0.28em]"
              style={{ color: accentColor }}
            >
              ANALOG LOVE DOCUMENTARY
            </p>
            {hasCoupleNames && (
              <h1
                className="inv-couple-title font-serif font-normal text-4xl sm:text-5xl md:text-6xl leading-[1.12]"
                style={{ color: palette.ink }}
              >
                <span>{groomName}</span>
                <span
                  className="inv-ampersand inline-block mx-3 sm:mx-4"
                  style={{ color: accentColor }}
                >
                  &amp;
                </span>
                <span>{brideName}</span>
              </h1>
            )}
          </div>

          {/* Tactile Archival Polaroid Cover Print */}
          {coverImage && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onOpenLightbox(coverImage)}
                aria-label="Xem ảnh Polaroid bìa thiệp cưới"
                className="group relative block w-full max-w-[390px] mx-auto bg-[#FFFDF8] p-3.5 pb-12 rounded-[4px] border border-[#D7CCB8] shadow-[0_18px_45px_rgba(38,33,29,0.16)] sm:-rotate-1 hover:rotate-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-zoom-in text-center"
              >
                {/* Archival Masking Tape Top Accent */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 w-24 h-6 bg-[#E5D7BF]/80 border border-[#C8B494]/40 rotate-1 shadow-xs"
                />

                <div className="relative aspect-[4/4.6] w-full overflow-hidden bg-[#26211D]">
                  <ProgressiveImage
                    src={coverImage}
                    alt={`${groomName} & ${brideName}`}
                    priority
                    className="w-full h-full"
                    imageClassName="w-full h-full object-cover object-[50%_18%] sepia-[0.08] contrast-[1.03] transition-transform duration-700 group-hover:scale-[1.03]"
                    sizes="(max-width: 640px) 88vw, 390px"
                  />
                  <span className="pointer-events-none absolute bottom-2 right-2 font-mono text-[10px] tracking-widest text-[#F59E0B] drop-shadow-sm">
                    &apos;{compactDate}
                  </span>
                </div>

                {/* Handwritten-Feel Polaroid Chin Caption */}
                <div className="pt-4 space-y-0.5">
                  <p
                    className="text-xl sm:text-2xl text-[#26211D]"
                    style={{ fontFamily: "'Dancing Script', Georgia, serif" }}
                  >
                    {groomName}{' '}
                    <span className="inv-ampersand inline-block mx-1" style={{ color: accentColor }}>
                      &amp;
                    </span>{' '}
                    {brideName} — Forever Roll
                  </p>
                  <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#7A6B5C]">
                    {ceremonyTimeText || editorialDateLine}
                  </p>
                </div>
              </button>
            </div>
          )}
        </motion.div>
      </section>
    );
  }

  // =========================================================================
  // 6. BLUSH SILK & ROMANTIC — Graceful Double-Arch Frame & Rose Gold Glow
  // =========================================================================
  return (
    <section className="relative pt-14 sm:pt-20 pb-16 px-5 sm:px-8 max-w-3xl mx-auto text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-[360px] h-[360px] rounded-full blur-3xl opacity-35"
        style={{ backgroundColor: palette.accentSoft }}
      />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.85, ease: LUXURY_EASE }}
        className="relative z-10 space-y-6"
      >
        <div className="space-y-2">
          <p
            className="text-[10px] sm:text-[11px] uppercase tracking-[0.3em] font-medium"
            style={{ color: accentColor }}
          >
            WITH LOVE &amp; ROMANCE
          </p>
          {hasCoupleNames && (
            <h1
              className="inv-couple-title font-serif italic font-normal text-4xl sm:text-5xl md:text-6xl leading-[1.14]"
              style={{ color: palette.ink }}
            >
              <span>{groomName}</span>
              <span
                className="inv-ampersand inline-block mx-3 sm:mx-4"
                style={{ color: accentColor }}
              >
                &amp;
              </span>
              <span>{brideName}</span>
            </h1>
          )}
          <p
            className="text-xs sm:text-sm font-mono uppercase tracking-[0.24em]"
            style={{ color: palette.muted }}
          >
            {editorialDateLine}
          </p>
        </div>

        {/* Double Nested Romantic Arch Frame */}
        {coverImage && (
          <div className="pt-3">
            <div
              className="relative max-w-md mx-auto rounded-t-full rounded-b-[2rem] p-3"
              style={{ border: `1px solid ${palette.border}`, backgroundColor: palette.card }}
            >
              <button
                type="button"
                onClick={() => onOpenLightbox(coverImage)}
                aria-label="Xem ảnh bìa vòm lãng mạn"
                className="group relative block w-full overflow-hidden rounded-t-full rounded-b-[1.5rem] p-1.5 cursor-zoom-in"
                style={{ border: `1px solid ${accentColor}` }}
              >
                <div className="relative aspect-[3/4.1] w-full overflow-hidden rounded-t-full rounded-b-[1.25rem]">
                  <ProgressiveImage
                    src={coverImage}
                    alt={`${groomName} & ${brideName}`}
                    priority
                    className="w-full h-full"
                    imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    sizes="(max-width: 640px) 90vw, 430px"
                  />
                </div>
              </button>

              {/* Floating Monogram Rose Gold Seal at Arch Base */}
              <div
                aria-hidden="true"
                className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-12 h-12 rounded-full flex items-center justify-center font-serif text-xs font-semibold shadow-md"
                style={{
                  backgroundColor: palette.card,
                  border: `1px solid ${accentColor}`,
                  color: accentColor,
                }}
              >
                {monogram}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </section>
  );
}

interface BespokeSpecialSectionProps {
  template: InvitationTemplateConfig;
  palette: FineArtPalette;
  accentColor: string;
  ceremonyTimeText?: string | null;
  venueName?: string | null;
}

export function BespokeSpecialSection({
  template,
  palette,
  accentColor,
  ceremonyTimeText,
  venueName,
}: BespokeSpecialSectionProps) {
  // Coastal Pearl: Multi-Stop Destination Itinerary + Interactive Dresscode Color Swatches
  if (template.layoutVariant === 'coastal') {
    const stops = template.itineraryStops || [];
    const swatches = template.dresscodePalette || [];

    return (
      <section className="max-w-2xl mx-auto px-5 sm:px-8 py-12 space-y-10">
        {stops.length > 0 && (
          <InvitationSectionReveal showGoldDivider>
            <div
              className="rounded-3xl p-7 sm:p-10 space-y-7"
              style={{
                backgroundColor: palette.card,
                border: `1px solid ${palette.border}`,
              }}
            >
              <div className="text-center space-y-2">
                <p
                  className="text-[10px] uppercase tracking-[0.28em] font-medium"
                  style={{ color: palette.accentSoft }}
                >
                  DESTINATION ITINERARY
                </p>
                <h3 className="font-serif text-2xl sm:text-3xl font-normal" style={{ color: palette.ink }}>
                  Lịch Trình Ngày Chung Đôi Bên Biển
                </h3>
                <CoastalWaveSvg color={palette.accentSoft} className="w-36 h-4 mx-auto" />
              </div>

              <div className="relative space-y-5 pl-6 before:content-[''] before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-[#D4A373]/50">
                {stops.map((stop, idx) => (
                  <div key={idx} className="relative text-left space-y-1">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[22px] top-1.5 w-3 h-3 rounded-full border-2"
                      style={{
                        backgroundColor: palette.card,
                        borderColor: palette.accentSoft,
                      }}
                    />
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold"
                        style={{
                          backgroundColor: palette.surface,
                          color: accentColor,
                        }}
                      >
                        <Clock className="w-3 h-3" style={{ color: palette.accentSoft }} />
                        {stop.time}
                      </span>
                      <span className="font-serif text-lg font-medium" style={{ color: palette.ink }}>
                        {stop.title}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-light leading-relaxed" style={{ color: palette.muted }}>
                      {stop.subtitle}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </InvitationSectionReveal>
        )}

        {swatches.length > 0 && (
          <InvitationSectionReveal delay={100}>
            <div
              className="rounded-3xl p-7 sm:p-9 text-center space-y-5"
              style={{
                backgroundColor: palette.surface,
                border: `1px solid ${palette.border}`,
              }}
            >
              <div className="space-y-1.5">
                <p
                  className="text-[10px] uppercase tracking-[0.28em] font-medium"
                  style={{ color: accentColor }}
                >
                  DRESSCODE PALETTE
                </p>
                <h4 className="font-serif text-xl sm:text-2xl font-normal" style={{ color: palette.ink }}>
                  Gợi Ý Bảng Màu Trang Phục
                </h4>
                <p className="text-xs font-light max-w-sm mx-auto" style={{ color: palette.muted }}>
                  Để hòa mình vào sắc nắng hoàng hôn &amp; biển xanh, rất mong Quý khách ưu tiên các gam màu nhẹ nhàng sau:
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-1">
                {swatches.map((sw) => (
                  <div key={sw.name} className="flex flex-col items-center gap-2">
                    <span
                      className="w-12 h-12 rounded-full border-2 border-white shadow-md"
                      style={{ backgroundColor: sw.hex }}
                      title={sw.name}
                    />
                    <span className="text-xs font-serif font-medium" style={{ color: palette.ink }}>
                      {sw.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </InvitationSectionReveal>
        )}
      </section>
    );
  }

  // Indochine Heritage: Neoclassical Gia Tiên & Tiệc Cưới Schedule
  if (template.layoutVariant === 'indochine') {
    const stops = template.itineraryStops || [];
    if (stops.length === 0) return null;

    return (
      <section className="max-w-2xl mx-auto px-5 sm:px-8 py-12">
        <InvitationSectionReveal showGoldDivider>
          <div
            className="relative p-7 sm:p-10 space-y-6"
            style={{
              backgroundColor: palette.card,
              border: `1px solid ${palette.border}`,
            }}
          >
            <IndochineCornerSvg color={accentColor} className="w-7 h-7 absolute top-2 left-2" />
            <IndochineCornerSvg color={accentColor} className="w-7 h-7 absolute top-2 right-2 rotate-90" />
            <IndochineCornerSvg color={accentColor} className="w-7 h-7 absolute bottom-2 left-2 -rotate-90" />
            <IndochineCornerSvg color={accentColor} className="w-7 h-7 absolute bottom-2 right-2 rotate-180" />

            <div className="text-center space-y-1.5">
              <p className="text-[10px] uppercase tracking-[0.28em]" style={{ color: accentColor }}>
                NGHI THỨC HÔN LỄ ĐÔNG DƯƠNG
              </p>
              <h3 className="font-serif text-2xl sm:text-3xl font-normal" style={{ color: palette.ink }}>
                Chương Trình Lễ Gia Tiên &amp; Tiệc Cưới
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              {stops.map((s, idx) => (
                <div
                  key={idx}
                  className="p-4 text-center space-y-2"
                  style={{
                    backgroundColor: palette.surface,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <div className="font-mono text-xs tracking-widest font-semibold" style={{ color: accentColor }}>
                    {s.time}
                  </div>
                  <div className="font-serif text-base font-medium" style={{ color: palette.ink }}>
                    {s.title}
                  </div>
                  <p className="text-[11px] font-light leading-relaxed" style={{ color: palette.muted }}>
                    {s.subtitle}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </InvitationSectionReveal>
      </section>
    );
  }

  // Vogue Editorial: Editorial Colophon Bar
  if (template.layoutVariant === 'vogue') {
    return (
      <section className="max-w-3xl mx-auto px-5 sm:px-8 py-6">
        <div
          className="border-y py-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center sm:text-left"
          style={{ borderColor: palette.ink }}
        >
          <div>
            <p className="text-[9px] font-mono uppercase tracking-[0.24em]" style={{ color: palette.muted }}>
              EDITION SCHEDULE
            </p>
            <p className="font-serif text-base mt-0.5" style={{ color: palette.ink }}>
              {ceremonyTimeText || 'Lễ Thành Hôn'}
            </p>
          </div>
          <div>
            <p className="text-[9px] font-mono uppercase tracking-[0.24em]" style={{ color: palette.muted }}>
              LOCATION
            </p>
            <p className="font-serif text-base mt-0.5 flex items-center justify-center sm:justify-start gap-1" style={{ color: palette.ink }}>
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{venueName || 'TP. Hồ Chí Minh'}</span>
            </p>
          </div>
          <div>
            <p className="text-[9px] font-mono uppercase tracking-[0.24em]" style={{ color: palette.muted }}>
              DRESSCODE
            </p>
            <p className="font-serif text-base mt-0.5" style={{ color: palette.ink }}>
              Black-Tie • Ivory • Champagne
            </p>
          </div>
        </div>
      </section>
    );
  }

  return null;
}

interface BespokeGallerySectionProps {
  template: InvitationTemplateConfig;
  palette: FineArtPalette;
  accentColor: string;
  groomName: string;
  brideName: string;
  editorialDateLine: string;
  galleryItems: InvitationGalleryImage[];
  onOpenLightbox: (url: string) => void;
}

export function BespokeGallerySection({
  template,
  palette,
  accentColor,
  groomName,
  brideName,
  editorialDateLine,
  galleryItems,
  onOpenLightbox,
}: BespokeGallerySectionProps) {
  if (galleryItems.length === 0) return null;
  const variant = template.layoutVariant;

  // =========================================================================
  // VOGUE EDITORIAL — Asymmetric 12-Col Lookbook Magazine Spreads
  // =========================================================================
  if (variant === 'vogue') {
    const first = galleryItems[0];
    const second = galleryItems[1];
    const third = galleryItems[2];
    const rest = galleryItems.slice(3);

    return (
      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-10">
        <InvitationSectionReveal>
          <div
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b"
            style={{ borderColor: palette.ink }}
          >
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.26em]" style={{ color: palette.muted }}>
                LOOKBOOK PORTFOLIO • {galleryItems.length} PLATES
              </p>
              <h3 className="font-serif text-3xl sm:text-4xl font-normal mt-1" style={{ color: palette.ink }}>
                The Editorial Gallery
              </h3>
            </div>
            <p className="text-xs font-mono uppercase tracking-[0.18em]" style={{ color: palette.muted }}>
              CHẠM ẢNH ĐỂ XEM TOÀN MÀN HÌNH
            </p>
          </div>
        </InvitationSectionReveal>

        {/* Asymmetric 7:5 Magazine Spread */}
        {(first || second || third) && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {first && (
              <motion.figure
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={LUXURY_VIEWPORT}
                transition={{ duration: 0.7, ease: LUXURY_EASE }}
                className="md:col-span-7 space-y-2"
              >
                <button
                  type="button"
                  onClick={() => onOpenLightbox(first.url)}
                  className="group block w-full overflow-hidden border cursor-zoom-in"
                  style={{ borderColor: palette.border }}
                >
                  <img
                    src={first.url}
                    alt={first.caption || `${groomName} & ${brideName} — Plate 01`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block transition-transform duration-700 group-hover:scale-[1.02]"
                  />
                </button>
                <figcaption className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]" style={{ color: palette.muted }}>
                  <span>PLATE 01</span>
                  <span className="truncate max-w-[70%]">{first.caption || `${groomName} & ${brideName}`}</span>
                </figcaption>
              </motion.figure>
            )}

            <div className="md:col-span-5 space-y-6 md:pt-10">
              {[second, third].filter(Boolean).map((img, i) => (
                <motion.figure
                  key={img!.id || `vogue-side-${i}`}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={LUXURY_VIEWPORT}
                  transition={{ duration: 0.7, delay: i * 0.08, ease: LUXURY_EASE }}
                  className="space-y-2"
                >
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(img!.url)}
                    className="group block w-full overflow-hidden border cursor-zoom-in"
                    style={{ borderColor: palette.border }}
                  >
                    <img
                      src={img!.url}
                      alt={img!.caption || `${groomName} & ${brideName} — Plate 0${i + 2}`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-auto block transition-transform duration-700 group-hover:scale-[1.02]"
                    />
                  </button>
                  <figcaption className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]" style={{ color: palette.muted }}>
                    <span>PLATE 0{i + 2}</span>
                    <span className="truncate max-w-[72%]">{img!.caption || 'Editorial Feature'}</span>
                  </figcaption>
                </motion.figure>
              ))}
            </div>
          </div>
        )}

        {/* Remaining Plates in Crisp 2-Column Editorial Grid */}
        {rest.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            {rest.map((img, idx) => (
              <motion.figure
                key={img.id || `vogue-rest-${idx}`}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={LUXURY_VIEWPORT}
                transition={{ duration: 0.65, ease: LUXURY_EASE }}
                className="space-y-2"
              >
                <button
                  type="button"
                  onClick={() => onOpenLightbox(img.url)}
                  className="group block w-full overflow-hidden border cursor-zoom-in"
                  style={{ borderColor: palette.border }}
                >
                  <img
                    src={img.url}
                    alt={img.caption || `${groomName} & ${brideName} — Plate ${String(idx + 4).padStart(2, '0')}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto block transition-transform duration-700 group-hover:scale-[1.02]"
                  />
                </button>
                <figcaption className="text-[10px] font-mono uppercase tracking-[0.18em]" style={{ color: palette.muted }}>
                  PLATE {String(idx + 4).padStart(2, '0')} {img.caption ? `— ${img.caption}` : ''}
                </figcaption>
              </motion.figure>
            ))}
          </div>
        )}
      </section>
    );
  }

  // =========================================================================
  // VINTAGE FILM & POLAROID — 35mm Sprocket Strip + Tilted Polaroid Cards
  // =========================================================================
  if (variant === 'vintage-film') {
    const compactDate = formatCompactFilmDate(editorialDateLine);
    const filmStripShots = galleryItems.slice(0, 3);
    const polaroidShots = galleryItems.slice(3);

    return (
      <section className="max-w-3xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-10">
        <InvitationSectionReveal showGoldDivider>
          <div className="text-center space-y-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.28em]" style={{ color: accentColor }}>
              35MM ROLL &amp; POLAROID ARCHIVE
            </p>
            <h3 className="font-serif text-2xl sm:text-4xl font-normal" style={{ color: palette.ink }}>
              Cuộn Phim Ký Ức
            </h3>
          </div>
        </InvitationSectionReveal>

        {/* 35mm Contact Film Strip */}
        <div className="rounded-xl bg-[#1A1714] p-4 sm:p-5 border border-[#3B332C] shadow-xl space-y-3">
          <div className="flex items-center justify-between gap-2 opacity-55">
            {Array.from({ length: 14 }).map((_, i) => (
              <span key={i} className="w-3 h-2 rounded-[2px] bg-[#F2ECE1]/70" />
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {filmStripShots.map((img, idx) => (
              <button
                key={img.id || `film-${idx}`}
                type="button"
                onClick={() => onOpenLightbox(img.url)}
                className="group relative overflow-hidden bg-black border border-[#453B32] cursor-zoom-in text-left"
              >
                <div className="aspect-[3/4] w-full overflow-hidden">
                  <img
                    src={img.url}
                    alt={img.caption || `${groomName} & ${brideName} — Frame 0${idx + 1}A`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-[50%_18%] sepia-[0.07] transition-transform duration-700 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="px-2 py-1 flex items-center justify-between text-[9px] font-mono text-[#E0B16A]">
                  <span>0{idx + 1}A</span>
                  <span>KODAK 400</span>
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 opacity-55">
            {Array.from({ length: 14 }).map((_, i) => (
              <span key={i} className="w-3 h-2 rounded-[2px] bg-[#F2ECE1]/70" />
            ))}
          </div>
        </div>

        {/* Staggered Polaroid Cards */}
        {polaroidShots.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-2">
            {polaroidShots.map((img, idx) => {
              const tiltClass = idx % 2 === 0 ? 'sm:-rotate-1' : 'sm:rotate-1';
              return (
                <motion.figure
                  key={img.id || `polaroid-${idx}`}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={LUXURY_VIEWPORT}
                  transition={{ duration: 0.7, ease: LUXURY_EASE }}
                  className={`bg-[#FFFDF8] p-3 pb-8 rounded-[3px] border border-[#D8CDB9] shadow-[0_14px_34px_rgba(38,33,29,0.12)] ${tiltClass} hover:rotate-0 transition-transform duration-500`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(img.url)}
                    className="group block w-full overflow-hidden cursor-zoom-in"
                  >
                    <div className="aspect-[4/4.6] w-full overflow-hidden bg-[#26211D]">
                      <img
                        src={img.url}
                        alt={img.caption || `${groomName} & ${brideName} — Polaroid #${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                    </div>
                  </button>
                  <figcaption className="pt-3 text-center space-y-0.5">
                    <p
                      className="text-lg text-[#26211D]"
                      style={{ fontFamily: "'Dancing Script', Georgia, serif" }}
                    >
                      {img.caption || `Khoảnh khắc #0${idx + 4}`}
                    </p>
                    <p className="text-[9px] font-mono tracking-[0.2em] text-[#7D6E5D]">
                      {compactDate} • 35MM
                    </p>
                  </figcaption>
                </motion.figure>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // =========================================================================
  // BLUSH SILK, BOTANICAL, INDOCHINE, COASTAL — Curated Styled Editorial Grids
  // =========================================================================
  const isArchStyle = variant === 'blush-arch';
  const isIndochine = variant === 'indochine';
  const isBotanical = variant === 'botanical';

  return (
    <section className="max-w-3xl mx-auto px-5 sm:px-8 py-14 sm:py-20 space-y-10">
      <InvitationSectionReveal showGoldDivider>
        <div className="text-center space-y-2">
          <span
            className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] font-medium block"
            style={{ color: accentColor }}
          >
            {isBotanical
              ? 'Garden Lookbook'
              : isIndochine
                ? 'Hồi Ức Đông Dương'
                : isArchStyle
                  ? 'Romantic Moments'
                  : 'Coastal Memories'}
          </span>
          <h3 className="font-serif text-2xl sm:text-4xl font-normal" style={{ color: palette.ink }}>
            Khoảnh Khắc Hạnh Phúc
          </h3>
          {isBotanical && <BotanicalSprigSvg color={accentColor} className="w-36 h-7 mx-auto" />}
        </div>
      </InvitationSectionReveal>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-7">
        {galleryItems.map((img, idx) => {
          const isLeadWide = idx === 0 || idx === 3;
          const wrapperRadius = isArchStyle
            ? idx % 2 === 0
              ? 'rounded-t-[140px] rounded-b-2xl'
              : 'rounded-2xl'
            : isIndochine
              ? 'rounded-none'
              : 'rounded-2xl';

          return (
            <motion.figure
              key={img.id || `styled-gal-${idx}`}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={LUXURY_VIEWPORT}
              transition={{ duration: 0.7, delay: (idx % 2) * 0.08, ease: LUXURY_EASE }}
              className={isLeadWide ? 'sm:col-span-2' : ''}
            >
              <button
                type="button"
                onClick={() => onOpenLightbox(img.url)}
                className={`group relative block w-full overflow-hidden cursor-zoom-in ${wrapperRadius} ${
                  isIndochine ? 'p-2' : ''
                }`}
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <div
                  className={`relative overflow-hidden ${wrapperRadius} ${
                    isLeadWide ? 'aspect-[16/10]' : 'aspect-[3/4]'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.caption || `${groomName} & ${brideName} — Khoảnh khắc #${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                  />
                  <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#12100E]/70 text-[10px] uppercase tracking-wider text-[#FAF7F2] opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3 h-3" />
                    <span>Xem lớn</span>
                  </span>
                </div>
              </button>
              {img.caption && (
                <figcaption
                  className="mt-2.5 text-center font-serif italic text-xs"
                  style={{ color: palette.muted }}
                >
                  {img.caption}
                </figcaption>
              )}
            </motion.figure>
          );
        })}
      </div>
    </section>
  );
}
