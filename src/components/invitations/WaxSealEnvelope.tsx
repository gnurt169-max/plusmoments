'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Aperture, X } from 'lucide-react';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import type { FineArtPalette } from '@/lib/invitations/templates';

interface WaxSealEnvelopeProps {
  groomName: string;
  brideName: string;
  guestName?: string | null;
  ceremonyDateText?: string;
  coverImage?: string | null;
  palette: FineArtPalette;
  accentColor: string;
  isPreview?: boolean;
  onOpen: () => void;
  onDismissPreview?: () => void;
}

export function WaxSealEnvelope({
  groomName,
  brideName,
  guestName,
  ceremonyDateText,
  coverImage,
  palette,
  accentColor,
  isPreview = false,
  onOpen,
  onDismissPreview,
}: WaxSealEnvelopeProps) {
  const [isOpeningFlap, setIsOpeningFlap] = useState(false);
  const [isFadingOut, setIsFadingOut] = useState(false);

  const groomInitial =
    (groomName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || '';
  const brideInitial =
    (brideName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || '';
  const monogram =
    groomInitial || brideInitial
      ? `${groomInitial}${groomInitial && brideInitial ? ' & ' : ''}${brideInitial}`
      : '';

  const displayGuest = guestName?.trim() ? guestName.trim() : 'Quý Khách';

  const handleUnseal = () => {
    if (isOpeningFlap) return;
    setIsOpeningFlap(true);

    // Trigger audio & open callback immediately inside user gesture
    onOpen();

    setTimeout(() => {
      setIsFadingOut(true);
    }, 780);
  };

  return (
    <motion.div
      data-lenis-prevent
      initial={{ opacity: 1 }}
      animate={{
        opacity: isFadingOut ? 0 : 1,
        scale: isFadingOut ? 1.04 : 1,
      }}
      transition={{ duration: 0.65, ease: LUXURY_EASE }}
      className={`${
        isPreview ? 'absolute inset-0 z-50 overflow-hidden' : 'fixed inset-0 z-50'
      } flex items-center justify-center p-4 sm:p-6 bg-[#12100E]/[0.88] backdrop-blur-2xl`}
      style={{ perspective: '1400px' }}
    >
      {/* Subtle Ambient Background Cover Glow */}
      {coverImage && (
        <div
          className="absolute inset-0 -z-10 bg-cover bg-center opacity-20 blur-3xl pointer-events-none scale-110"
          style={{ backgroundImage: `url(${coverImage})` }}
          aria-hidden="true"
        />
      )}

      {/* Optional Close Preview button inside CMS Builder */}
      {isPreview && onDismissPreview && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDismissPreview();
          }}
          className="absolute top-3.5 right-3.5 z-50 px-3 py-1.5 rounded-full bg-[#1C1917]/80 hover:bg-[#1C1917] text-[#FAF7F2] text-[11px] flex items-center gap-1 border border-white/15 cursor-pointer"
          title="Đóng phong bì xem nội dung"
        >
          <X className="w-3.5 h-3.5" />
          <span>Bỏ qua</span>
        </button>
      )}

      {/* 3D Fine-Art Paper Envelope Container */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`Chạm vào con dấu sáp ${monogram} để mở thiệp mời cưới gửi ${displayGuest}`}
        onClick={handleUnseal}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleUnseal();
          }
        }}
        className={`w-[90vw] ${
          isPreview ? 'max-w-[310px]' : 'max-w-[390px]'
        } aspect-[3/4.3] cursor-pointer select-none relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4B996] rounded-[24px]`}
      >
        {/* Envelope Body (Haute Couture Fine-Art Paper) */}
        <div
          className="relative w-full h-full rounded-[24px] overflow-hidden flex flex-col items-center justify-between p-6 sm:p-8 text-center"
          style={{
            background: `linear-gradient(175deg, ${palette.envelopeTop} 0%, ${palette.envelopeBottom} 100%)`,
            border: `1px solid ${palette.border}`,
            boxShadow: '0 32px 72px rgba(0, 0, 0, 0.58)',
          }}
        >
          {/* Subtle Fine-Art Paper Grain Texture Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.045] mix-blend-multiply"
            style={{
              backgroundImage:
                'radial-gradient(rgba(28,25,23,0.7) 0.5px, transparent 0.5px)',
              backgroundSize: '6px 6px',
            }}
          />

          {/* Inner Hairline Metallic Frame */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3.5 rounded-[16px] z-10"
            style={{ border: `1px solid ${palette.border}` }}
          />

          {/* 3D Triangular Flap (Rotates cleanly along X axis) */}
          <motion.div
            aria-hidden="true"
            initial={{ rotateX: 0 }}
            animate={{ rotateX: isOpeningFlap ? -180 : 0 }}
            transition={{ duration: 0.85, ease: LUXURY_EASE }}
            className={`absolute top-0 left-0 right-0 h-[35%] pointer-events-none ${
              isOpeningFlap ? 'z-0' : 'z-30'
            }`}
            style={{
              transformOrigin: 'top center',
              transformStyle: 'preserve-3d',
            }}
          >
            <svg
              viewBox="0 0 390 155"
              className="w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.16)]"
              preserveAspectRatio="none"
            >
              <polygon
                points="0,0 390,0 195,152"
                fill={palette.flapFill}
                stroke={palette.flapStroke}
                strokeWidth="1.25"
              />
              <polyline
                points="20,0 195,138 370,0"
                fill="none"
                stroke={accentColor}
                strokeWidth="0.9"
                strokeOpacity="0.48"
              />
            </svg>
          </motion.div>

          {/* Embossed Metallic Monogram Wax Seal */}
          <div className="relative w-full pt-10 sm:pt-12 flex justify-center z-40">
            <motion.div
              animate={
                isOpeningFlap
                  ? { scale: 1.18, opacity: 0, y: -8 }
                  : { scale: 1, opacity: 1, y: 0 }
              }
              whileHover={!isOpeningFlap ? { scale: 1.05 } : undefined}
              whileTap={!isOpeningFlap ? { scale: 0.96 } : undefined}
              transition={{ duration: 0.45, ease: LUXURY_EASE }}
              className="w-[72px] h-[72px] rounded-full flex flex-col items-center justify-center relative overflow-hidden"
              style={{
                background: `radial-gradient(circle at 32% 32%, ${palette.waxSealFrom} 0%, ${palette.waxSealMid} 52%, ${palette.waxSealTo} 100%)`,
                boxShadow:
                  '0 12px 28px rgba(0, 0, 0, 0.38), inset 0 2px 5px rgba(255, 255, 255, 0.42), inset 0 -3px 6px rgba(0, 0, 0, 0.28)',
                border: `2.5px solid ${palette.waxSealFrom}99`,
              }}
            >
              {/* Embossed Inner Ring */}
              <div
                aria-hidden="true"
                className="absolute inset-1.5 rounded-full pointer-events-none"
                style={{ border: `1px solid ${palette.waxSealInk}33` }}
              />
              <span
                className="font-serif font-semibold text-[15px] tracking-[0.14em] select-none"
                style={{ color: palette.waxSealInk }}
              >
                {monogram}
              </span>
              <span
                className="w-5 h-px my-0.5 opacity-45"
                style={{ backgroundColor: palette.waxSealInk }}
              />
              <Aperture
                className="w-2.5 h-2.5 opacity-75"
                style={{ color: palette.waxSealInk }}
              />
            </motion.div>
          </div>

          {/* Inner Sliding Card Typography & Personalized Guest Name */}
          <motion.div
            animate={
              isOpeningFlap
                ? { y: -34, scale: 1.03 }
                : { y: 0, scale: 1 }
            }
            transition={{ duration: 0.85, ease: LUXURY_EASE }}
            className="relative z-20 w-full flex-1 flex flex-col items-center justify-center px-2 pt-3"
          >
            {/* Personalized Recipient Salutation */}
            <div
              className="text-[10px] font-mono uppercase tracking-[0.26em] font-medium mb-1.5"
              style={{ color: accentColor }}
            >
              Trân Trọng Kính Mời
            </div>

            <div
              className="font-serif italic text-lg sm:text-xl leading-snug mb-4 px-3 py-1 rounded-full"
              style={{
                color: palette.ink,
                borderBottom: `1px solid ${palette.border}`,
              }}
            >
              {displayGuest}
            </div>

            {/* Subtle Eyebrow */}
            <div
              className="text-[9px] uppercase tracking-[0.26em] mb-1.5 opacity-75"
              style={{ color: palette.muted }}
            >
              Lễ Thành Hôn
            </div>

            {/* Couple Names */}
            {(groomName || brideName) && (
              <h2
                className="inv-couple-title font-serif text-2xl sm:text-[26px] font-normal leading-tight tracking-tight"
                style={{ color: palette.ink }}
              >
                <span>{groomName}</span>
                {groomName && brideName && (
                  <span
                    className="inv-ampersand block my-1"
                    style={{ color: accentColor }}
                  >
                    &amp;
                  </span>
                )}
                <span>{brideName}</span>
              </h2>
            )}

            {ceremonyDateText && (
              <div
                className="text-[11px] font-serif uppercase tracking-[0.2em] mt-3 opacity-85"
                style={{ color: palette.muted }}
              >
                {ceremonyDateText}
              </div>
            )}
          </motion.div>

          {/* Bottom Tap Instruction */}
          <div className="relative z-20 pb-1">
            <span
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[10px] uppercase tracking-[0.18em] font-medium"
              style={{
                backgroundColor: `${accentColor}1A`,
                color: accentColor,
                border: `1px solid ${palette.border}`,
              }}
            >
              <Aperture className="w-3 h-3" />
              <span>Chạm dấu sáp để mở thiệp</span>
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default WaxSealEnvelope;
