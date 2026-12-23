'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Aperture,
  ArrowDown,
  ArrowRight,
  KeyRound,
  RotateCcw,
  ExternalLink,
  Music,
  MapPin,
  Heart,
} from 'lucide-react';
import {
  INVITATION_TEMPLATES,
  type FineArtThemeId,
} from '@/lib/invitations/templates';
import { CustomerPinModal } from './CustomerPinModal';

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

export interface HeroSamplePreviewItem {
  templateId: FineArtThemeId;
  slug: string;
  groomName: string;
  brideName: string;
  ceremonyTimeText?: string | null;
  venueName?: string | null;
  coverImage?: string | null;
}

interface InvitationAtelierHeroProps {
  samplesByTheme: Partial<Record<FineArtThemeId, HeroSamplePreviewItem>>;
  fallbackCoverImage: string;
}

function buildMonogram(groomName: string, brideName: string): string {
  const g = groomName.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || 'M';
  const b = brideName.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || 'P';
  return `${g} & ${b}`;
}

export function InvitationAtelierHero({
  samplesByTheme,
  fallbackCoverImage,
}: InvitationAtelierHeroProps) {
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState<FineArtThemeId>('silk-champagne');
  const [isEnvelopeOpen, setIsEnvelopeOpen] = useState(false);

  const themeList = useMemo(() => Object.values(INVITATION_TEMPLATES), []);
  const currentTemplate = INVITATION_TEMPLATES[activeTheme];
  const palette = currentTemplate.palette;

  const activeSample = samplesByTheme[activeTheme];
  const previewGroom = activeSample?.groomName || 'Hoàng Minh';
  const previewBride = activeSample?.brideName || 'Khánh Phương';
  const previewMonogram = buildMonogram(previewGroom, previewBride);
  const previewDate = activeSample?.ceremonyTimeText || '18:00 — Thứ Bảy, 12.12.2026';
  const previewVenue = activeSample?.venueName || 'Grand Ballroom • TP. Hồ Chí Minh';
  const previewImage = activeSample?.coverImage || fallbackCoverImage;
  const fullPreviewHref = activeSample?.slug
    ? `/thiep-cuoi/${activeSample.slug}`
    : `/thiep-cuoi/tao-moi?theme=${activeTheme}&template=${activeTheme}`;

  const handleSelectTheme = (themeId: FineArtThemeId) => {
    setActiveTheme(themeId);
    setIsEnvelopeOpen(false);
  };

  return (
    <>
      <section className="relative overflow-hidden bg-[#FAF7F2] pt-28 sm:pt-32 lg:pt-36 pb-16 lg:pb-24">
        {/* Subtle Warm Radial Glow (Quiet Luxury Atmospheric Depth) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-[520px] h-[520px] rounded-full bg-[#D4B996]/15 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* =================================================================
                LEFT COLUMN (60% — 7/12): EDITORIAL COPY & STREAMLINED CTAs
            ================================================================= */}
            <div className="lg:col-span-7 space-y-6 lg:pr-4">
              <div className="inline-flex items-center gap-2.5 text-[11px] sm:text-xs font-sans uppercase tracking-[0.22em] font-medium text-[#A68256]">
                <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
                <span>ĐẶC QUYỀN THIỆP CƯỚI ĐIỆN TỬ BESPOKE • PLUSMOMENTS</span>
              </div>

              <h1 className="font-serif font-normal text-4xl md:text-5xl lg:text-6xl leading-[1.12] tracking-tight text-[#1C1917]">
                Thiệp Cưới Điện Tử{' '}
                <em className="italic font-normal text-[#A68256] block mt-1">
                  Chuẩn Giấy Mỹ Thuật Haute Couture
                </em>
              </h1>

              <p className="text-sm sm:text-base text-[#57534E] font-light leading-[1.8] max-w-[56ch]">
                Khởi đầu ngày chung đôi bằng nghi thức mở phong bì niêm phong sáp 3D trang trọng, in tên riêng từng vị khách mời ngay trên bìa thiệp, vang lên giai điệu dương cầm du dương và quản lý xác nhận tham dự (RSVP) tinh gọn chỉ trong một chạm.
              </p>

              {/* Primary + Secondary CTA Cluster (Clear Visual Hierarchy) */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <Link
                  href="/thiep-cuoi/tao-moi"
                  className="group relative overflow-hidden inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs sm:text-[13px] uppercase tracking-[0.16em] font-medium transition-all duration-300 shadow-[0_12px_30px_rgba(166,130,86,0.28)]"
                >
                  <Aperture className="w-4 h-4 text-[#F7E7C8] shrink-0" aria-hidden="true" />
                  <span>Tự Thiết Kế Thiệp Ngay (Miễn Phí)</span>
                </Link>

                <a
                  href="#bo-suu-tap-thiep-mau"
                  className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-[#FDFBF7] hover:bg-[#F3EDE4] border border-[#A68256]/45 text-[#1C1917] text-xs sm:text-[13px] uppercase tracking-[0.16em] font-medium transition-colors duration-300"
                >
                  <span>Xem Bộ Sưu Tập Thiệp Mẫu</span>
                  <ArrowDown className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
                </a>
              </div>

              {/* Subtle Inline Returning Couple Action (Preserves CustomerPinModal Flow) */}
              <div className="pt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-[13px] text-[#57534E]">
                <span className="inline-flex items-center gap-1.5 font-light">
                  <KeyRound className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
                  <span>Đã tạo thiệp trước đó?</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsPinModalOpen(true)}
                  className="group inline-flex items-center gap-1 font-medium text-[#1C1917] hover:text-[#A68256] underline decoration-[#A68256]/55 underline-offset-4 transition-colors cursor-pointer"
                >
                  <span>Mở &amp; Chỉnh Sửa Thiệp Đã Tạo</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[#A68256] transition-transform duration-300 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Quiet Luxury Trust Micro-Bar */}
              <div className="pt-4 border-t border-[#A68256]/20 flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] uppercase tracking-[0.16em] text-[#8C8275]">
                <span>10 Mẫu Thiệp Bespoke Độc Bản</span>
                <span>Cá Nhân Hóa Tên Khách (?to=)</span>
                <span>Miễn Phí Khởi Tạo</span>
              </div>
            </div>

            {/* =================================================================
                RIGHT COLUMN (40% — 5/12): INTERACTIVE LUXURY PHONE MOCKUP
            ================================================================= */}
            <div className="lg:col-span-5 flex flex-col items-center">
              {/* Slender Bespoke Handset Frame with Fine Champagne Rim */}
              <div className="relative w-full max-w-[330px] sm:max-w-[348px]">
                {/* Soft Metallic Halo */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-3 rounded-[3rem] border border-[#A68256]/20"
                />

                <div className="relative rounded-[2.6rem] p-2.5 bg-[#1C1917] border border-[#A68256]/45 shadow-[0_28px_70px_rgba(28,25,23,0.18)]">
                  {/* Top Subtle Speaker Notch */}
                  <div
                    aria-hidden="true"
                    className="absolute top-4 left-1/2 -translate-x-1/2 z-30 w-20 h-4 rounded-full bg-[#12100E] flex items-center justify-center"
                  >
                    <span className="w-8 h-1 rounded-full bg-[#2E2925]" />
                  </div>

                  {/* Interactive Screen Viewport */}
                  <div
                    className="relative aspect-[9/16.2] w-full rounded-[2.05rem] overflow-hidden transition-colors duration-500"
                    style={{ backgroundColor: palette.canvas, color: palette.ink }}
                  >
                    {/* Subtle Fine-Art Paper Grain Texture */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-[0.04] mix-blend-multiply"
                      style={{
                        backgroundImage:
                          'radial-gradient(rgba(28,25,23,0.8) 0.6px, transparent 0.6px)',
                        backgroundSize: '8px 8px',
                      }}
                    />

                    {/* Live Top Bar Inside Screen */}
                    <div className="relative z-20 pt-8 px-4 pb-2 flex items-center justify-between text-[9px] uppercase tracking-[0.2em]">
                      <span style={{ color: palette.accent }}>PlusMoments</span>
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: `${palette.surface}CC`,
                          border: `1px solid ${palette.border}`,
                          color: palette.muted,
                        }}
                      >
                        <Music className="w-2.5 h-2.5" style={{ color: palette.accent }} />
                        <span>{currentTemplate.name}</span>
                      </span>
                    </div>

                    {/* Interactive Stage: Sealed 3D Envelope <-> Revealed Bespoke Card */}
                    <div className="relative h-[calc(100%-58px)] px-4 pb-4 flex flex-col justify-center">
                      <AnimatePresence mode="wait">
                        {!isEnvelopeOpen ? (
                          <motion.div
                            key={`sealed-${activeTheme}`}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.45, ease: LUXURY_EASE }}
                            className="flex flex-col items-center justify-between h-full py-4"
                          >
                            {/* Personalized Guest Header */}
                            <div className="text-center space-y-1.5 pt-2">
                              <p
                                className="text-[9px] uppercase tracking-[0.28em]"
                                style={{ color: palette.accent }}
                              >
                                Trân Trọng Kính Mời
                              </p>
                              <p
                                className="font-serif italic text-xl leading-snug"
                                style={{ color: palette.ink }}
                              >
                                Quý Khách Danh Dự
                              </p>
                              <p
                                className="text-[10px] tracking-[0.14em] uppercase"
                                style={{ color: palette.muted }}
                              >
                                Lễ Thành Hôn • {previewGroom} &amp; {previewBride}
                              </p>
                            </div>

                            {/* 3D Fine-Art Wax-Seal Envelope Visual */}
                            <div
                              className="relative w-full aspect-[4/3] rounded-xl overflow-hidden shadow-lg"
                              style={{
                                perspective: 1000,
                                background: `linear-gradient(165deg, ${palette.envelopeTop} 0%, ${palette.envelopeBottom} 100%)`,
                                border: `1px solid ${palette.border}`,
                              }}
                            >
                              {/* Top V-Flap SVG Line */}
                              <svg
                                viewBox="0 0 300 130"
                                className="absolute top-0 inset-x-0 w-full h-auto pointer-events-none"
                                aria-hidden="true"
                              >
                                <path
                                  d="M0,0 L150,108 L300,0 Z"
                                  fill={palette.flapFill}
                                  stroke={palette.flapStroke}
                                  strokeWidth="1.2"
                                />
                              </svg>

                              {/* Bottom Diagonal Seam Lines */}
                              <svg
                                viewBox="0 0 300 225"
                                className="absolute inset-0 w-full h-full pointer-events-none opacity-65"
                                aria-hidden="true"
                              >
                                <line
                                  x1="0"
                                  y1="225"
                                  x2="122"
                                  y2="112"
                                  stroke={palette.flapStroke}
                                  strokeWidth="1"
                                />
                                <line
                                  x1="300"
                                  y1="225"
                                  x2="178"
                                  y2="112"
                                  stroke={palette.flapStroke}
                                  strokeWidth="1"
                                />
                              </svg>

                              {/* Interactive Embossed Monogram Wax Seal Button */}
                              <button
                                type="button"
                                onClick={() => setIsEnvelopeOpen(true)}
                                aria-label="Chạm để mở con dấu sáp niêm phong thiệp mẫu"
                                className="group/seal absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center cursor-pointer focus-visible:outline-none"
                              >
                                <span
                                  className="relative w-16 h-16 rounded-full flex items-center justify-center font-serif text-sm font-semibold tracking-wider transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/seal:scale-105 active:scale-95"
                                  style={{
                                    background: `radial-gradient(circle at 30% 28%, ${palette.waxSealFrom} 0%, ${palette.waxSealMid} 56%, ${palette.waxSealTo} 100%)`,
                                    color: palette.waxSealInk,
                                    boxShadow:
                                      '0 10px 24px rgba(0,0,0,0.3), inset 0 1px 2px rgba(255,255,255,0.45)',
                                  }}
                                >
                                  <span
                                    className="w-12 h-12 rounded-full flex items-center justify-center"
                                    style={{ border: `1px solid ${palette.waxSealInk}33` }}
                                  >
                                    {previewMonogram}
                                  </span>
                                </span>
                              </button>

                              <div
                                className="absolute bottom-3 inset-x-0 text-center text-[9px] uppercase tracking-[0.22em]"
                                style={{ color: palette.muted }}
                              >
                                Save The Date
                              </div>
                            </div>

                            {/* Interactive Touch Prompt */}
                            <button
                              type="button"
                              onClick={() => setIsEnvelopeOpen(true)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[10px] uppercase tracking-[0.2em] font-medium transition-transform hover:scale-[1.02] active:scale-95 cursor-pointer"
                              style={{
                                backgroundColor: palette.accent,
                                color: palette.isDark ? '#1C1917' : '#FAF7F2',
                              }}
                            >
                              <span>Chạm Mở Con Dấu Sáp</span>
                            </button>
                          </motion.div>
                        ) : (
                          <motion.div
                            key={`opened-${activeTheme}`}
                            initial={{ opacity: 0, y: 26 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 12 }}
                            transition={{ duration: 0.65, ease: LUXURY_EASE }}
                            className="flex flex-col h-full justify-between pt-1"
                          >
                            {/* Real Couple Cover Photo (Portrait-Safe object-[50%_18%]) */}
                            <div
                              className="relative aspect-[4/4.3] w-full rounded-xl overflow-hidden shrink-0"
                              style={{ border: `1px solid ${palette.border}` }}
                            >
                              <img
                                src={previewImage}
                                alt={`${previewGroom} & ${previewBride}`}
                                className="w-full h-full object-cover object-[50%_18%]"
                              />
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
                              />
                              <div className="absolute bottom-2.5 inset-x-3 text-center text-[#FAF7F2]">
                                <p className="text-[8px] uppercase tracking-[0.24em] text-[#E6C896]">
                                  The Wedding Of
                                </p>
                                <p className="font-serif text-lg leading-tight mt-0.5">
                                  {previewGroom} <span className="italic text-[#E6C896]">&amp;</span>{' '}
                                  {previewBride}
                                </p>
                              </div>
                            </div>

                            {/* Revealed Editorial Ceremony Details */}
                            <div
                              className="mt-2.5 rounded-xl p-3 text-center space-y-1.5"
                              style={{
                                backgroundColor: palette.surface,
                                border: `1px solid ${palette.border}`,
                              }}
                            >
                              <p
                                className="text-[9px] uppercase tracking-[0.2em] font-medium"
                                style={{ color: palette.accent }}
                              >
                                {previewDate}
                              </p>
                              <p
                                className="text-[11px] flex items-center justify-center gap-1 truncate"
                                style={{ color: palette.ink }}
                              >
                                <MapPin
                                  className="w-3 h-3 shrink-0"
                                  style={{ color: palette.accent }}
                                />
                                <span className="truncate">{previewVenue}</span>
                              </p>
                              <div className="pt-1 flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.14em]">
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full"
                                  style={{
                                    border: `1px solid ${palette.border}`,
                                    color: palette.muted,
                                  }}
                                >
                                  <Heart className="w-2.5 h-2.5" style={{ color: palette.accent }} />
                                  <span>Xác Nhận RSVP</span>
                                </span>
                                <Link
                                  href={fullPreviewHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-medium"
                                  style={{
                                    backgroundColor: palette.accent,
                                    color: palette.isDark ? '#1C1917' : '#FAF7F2',
                                  }}
                                >
                                  <span>Mở Thật</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </Link>
                              </div>
                            </div>

                            {/* Replay Envelope Button */}
                            <div className="pt-2 flex justify-center">
                              <button
                                type="button"
                                onClick={() => setIsEnvelopeOpen(false)}
                                className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] opacity-85 hover:opacity-100 transition-opacity cursor-pointer"
                                style={{ color: palette.accent }}
                              >
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                <span>Gấp Lại Phong Bì</span>
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              </div>

              {/* 10 Bespoke Template Swatches Right Under Phone */}
              <div className="mt-5 w-full max-w-[380px]">
                <p className="text-center text-[10px] uppercase tracking-[0.22em] text-[#8C8275] mb-2.5">
                  Chọn thử 10 phong cách thiệp cưới
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {themeList.map((tpl) => {
                    const isSelected = activeTheme === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTheme(tpl.id)}
                        aria-pressed={isSelected}
                        title={`${tpl.name} — ${tpl.vietnameseName}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-left transition-all duration-300 cursor-pointer border ${
                          isSelected
                            ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917] shadow-xs'
                            : 'bg-[#FDFBF7] text-[#57534E] border-[#A68256]/25 hover:border-[#A68256]/60 hover:text-[#1C1917]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                          style={{
                            background: `linear-gradient(135deg, ${tpl.palette.canvas} 52%, ${tpl.palette.accent} 52%)`,
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-[10px] font-medium whitespace-nowrap">
                          {tpl.name.split('&')[0].trim()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <CustomerPinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
      />
    </>
  );
}

export default InvitationAtelierHero;
