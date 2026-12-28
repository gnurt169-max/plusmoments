'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Clock,
  CalendarPlus,
  Music,
  Volume2,
  VolumeX,
  Heart,
  Send,
  X,
  CheckCircle2,
  Aperture,
  QrCode,
  RotateCcw,
  Camera,
  Navigation,
  Maximize2,
  Loader2,
} from 'lucide-react';
import type { InvitationViewData } from '../WeddingInvitationView';
import {
  INVITATION_GOOGLE_FONTS_HREF,
  downloadWeddingIcs,
  formatEditorialWeddingDate,
  buildVietQrUrl,
  resolveInvitationTypography,
} from '@/lib/invitations/templates';
import { weddingAudioSynth } from '@/lib/invitations/wedding-audio-synth';
import { FullscreenImageLightbox, type LightboxImageItem } from '../FullscreenImageLightbox';
import { useWeddingDirections } from '../useWeddingDirections';
import { LUXURY_EASE } from '@/lib/motion-tokens';

interface PhotoboothSilverTrayTemplateProps {
  data: InvitationViewData;
  recipientName?: string | null;
  isPreview?: boolean;
}

function getInitial(name?: string | null, fallback = 'P'): string {
  const clean = (name || '').trim();
  if (!clean) return fallback;
  const words = clean.split(/\s+/);
  const last = words[words.length - 1] || clean;
  return last.charAt(0).toUpperCase();
}

function formatShortDate(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '20 . 12 . 2026';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '20 . 12 . 2026';
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(d)
    .split('/');
  return parts.length === 3 ? `${parts[0]} . ${parts[1]} . ${parts[2]}` : parts.join('.');
}

const DRESSCODE_SWATCHES = [
  { name: 'Noir', hex: '#141312' },
  { name: 'Ivory Silk', hex: '#FAF7F2' },
  { name: 'Champagne', hex: '#C5A880' },
  { name: 'Silver Mist', hex: '#B8B6B2' },
];

export function PhotoboothSilverTrayTemplate({
  data,
  recipientName = null,
  isPreview = false,
}: PhotoboothSilverTrayTemplateProps) {
  const [stage, setStage] = useState<'photobooth' | 'tray'>('photobooth');
  const [flashActive, setFlashActive] = useState(false);
  const [showSaveTheDateCard, setShowSaveTheDateCard] = useState(false);
  const [stripReady, setStripReady] = useState(false);

  // Stage 2 interactive modals
  const [isEnvelopeModalOpen, setIsEnvelopeModalOpen] = useState(false);
  const [isRsvpModalOpen, setIsRsvpModalOpen] = useState(false);
  const [isGiftModalOpen, setIsGiftModalOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // Real Vinyl HTML5 Audio + built-in romantic piano synth fallback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);

  // RSVP State
  const [rsvpList, setRsvpList] = useState(data.rsvps || []);
  const [guestName, setGuestName] = useState(recipientName || '');
  const [attendance, setAttendance] = useState<'ATTENDING' | 'DECLINED'>('ATTENDING');
  const [guestCount, setGuestCount] = useState(1);
  const [side, setSide] = useState<'GROOM' | 'BRIDE' | 'BOTH'>('BOTH');
  const [wishMessage, setWishMessage] = useState('');
  const [submittingRsvp, setSubmittingRsvp] = useState(false);
  const [rsvpSuccess, setRsvpSuccess] = useState(false);
  const [rsvpError, setRsvpError] = useState('');

  // Device-aware Google Maps Directions & mobile-only Save to Calendar
  const { directionsUrl, travelMode, isMobileDevice, handleDirectionsClick } =
    useWeddingDirections({
      googleMapsUrl: data.googleMapsUrl,
      venueName: data.venueName,
      venueAddress: data.venueAddress,
    });

  // Extract 5 dynamic visual slots from invitation data:
  // heroPhoto (machine screen), 3 photobooth strip photos, backgroundPhoto (Stage 2 backdrop)
  const { heroPhoto, stripPhotos, backgroundPhoto, allLightboxItems } = useMemo(() => {
    const galleryUrls = (Array.isArray(data.galleryImages) ? data.galleryImages : [])
      .map((img) => (typeof img === 'string' ? img : img?.url))
      .filter((u): u is string => Boolean(u && u.trim()));

    const cover =
      (data.coverImage && data.coverImage.trim()) ||
      galleryUrls[0] ||
      '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp';

    const uniquePool: string[] = [];
    const pushUnique = (u?: string | null) => {
      if (!u || !u.trim()) return;
      const clean = u.trim();
      if (!uniquePool.includes(clean)) uniquePool.push(clean);
    };

    pushUnique(cover);
    galleryUrls.forEach(pushUnique);
    pushUnique(data.groomImage);
    pushUnique(data.brideImage);

    // 3 photos for the B&W Photobooth Film Strip (prefer gallery[0..2], safely filling from pool)
    const stripCandidates = galleryUrls.length >= 3 ? galleryUrls.slice(0, 3) : uniquePool.slice(0, 3);
    const threeStrip: [string, string, string] = [
      stripCandidates[0] || cover,
      stripCandidates[1] || stripCandidates[0] || cover,
      stripCandidates[2] || stripCandidates[1] || stripCandidates[0] || cover,
    ];

    const bg = galleryUrls[3] || galleryUrls[galleryUrls.length - 1] || cover;

    const lbItems: LightboxImageItem[] = uniquePool.map((url, idx) => ({
      id: `pb-${idx}`,
      url,
      caption: `${data.groomName} & ${data.brideName} — Khung hình #${String(idx + 1).padStart(2, '0')}`,
    }));

    return {
      heroPhoto: cover,
      stripPhotos: threeStrip,
      backgroundPhoto: bg,
      allLightboxItems: lbItems,
    };
  }, [data.coverImage, data.galleryImages, data.groomImage, data.brideImage, data.groomName, data.brideName]);

  const formattedDate = useMemo(() => formatShortDate(data.ceremonyDate), [data.ceremonyDate]);
  const editorialDate = useMemo(
    () => formatEditorialWeddingDate(data.ceremonyDate),
    [data.ceremonyDate]
  );

  const groomInitial = getInitial(data.groomName, 'G');
  const brideInitial = getInitial(data.brideName, 'B');
  const displayGroom = data.groomName?.trim() || 'Chú Rể';
  const displayBride = data.brideName?.trim() || 'Cô Dâu';
  const coupleDisplay = `${displayGroom} & ${displayBride}`;
  const typography = useMemo(
    () => resolveInvitationTypography(data.fontFamily),
    [data.fontFamily]
  );
  const accentColor = data.themeColor || '#D4B996';
  const renderStyledCoupleTitle = (ampColor = '#D4B996', ampMarginClass = 'mx-2 sm:mx-3') => (
    <>
      <span>{displayGroom}</span>
      <span
        className={`inv-ampersand inline-block ${ampMarginClass}`}
        style={{ color: ampColor }}
      >
        &amp;
      </span>
      <span>{displayBride}</span>
    </>
  );

  // Stage 1 choreographed flash -> Save The Date card flip -> CTA reveal
  useEffect(() => {
    if (stage !== 'photobooth') return;
    setFlashActive(false);
    setShowSaveTheDateCard(false);
    setStripReady(false);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setShowSaveTheDateCard(true);
      setStripReady(true);
      return;
    }

    const tFlashStart = setTimeout(() => setFlashActive(true), 800);
    const tFlashEnd = setTimeout(() => {
      setFlashActive(false);
      setShowSaveTheDateCard(true);
    }, 1150);
    const tReady = setTimeout(() => setStripReady(true), 1550);

    return () => {
      clearTimeout(tFlashStart);
      clearTimeout(tFlashEnd);
      clearTimeout(tReady);
    };
  }, [stage]);

  // Cleanup audio when unmounting
  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.pause();
      }
      try {
        weddingAudioSynth.pause();
      } catch {
        // ignore
      }
    };
  }, []);

  // Toggle Vinyl Music (Real HTML5 <audio> if musicUrl is configured, else built-in romantic piano synth)
  const toggleVinylMusic = useCallback(() => {
    const hasCustomAudio = Boolean(data.musicUrl && data.musicUrl.trim());

    if (isMusicPlaying) {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      try {
        weddingAudioSynth.pause();
      } catch {
        // ignore
      }
      setIsMusicPlaying(false);
      return;
    }

    if (hasCustomAudio && audioRef.current) {
      audioRef.current
        .play()
        .then(() => setIsMusicPlaying(true))
        .catch(() => {
          // Fallback to romantic synth if audio file fails to decode
          try {
            weddingAudioSynth.setPreset(data.musicPreset || 'romantic-piano');
            weddingAudioSynth.play();
            setIsMusicPlaying(true);
          } catch {
            setIsMusicPlaying(false);
          }
        });
    } else {
      try {
        weddingAudioSynth.setPreset(data.musicPreset || 'romantic-piano');
        weddingAudioSynth.play();
        setIsMusicPlaying(true);
      } catch {
        setIsMusicPlaying(false);
      }
    }
  }, [isMusicPlaying, data.musicUrl, data.musicPreset]);

  const handleOpenStage2 = () => {
    setStage('tray');
  };

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) {
      setRsvpError('Vui lòng nhập tên của bạn để cô dâu chú rể đón tiếp chu đáo.');
      return;
    }

    setSubmittingRsvp(true);
    setRsvpError('');

    const isShowcaseDemo = Boolean(
      data.isShowcase || data.slug?.startsWith('mau-thiep-')
    );

    if (isPreview || isShowcaseDemo || !data.slug) {
      setTimeout(() => {
        setRsvpList((prev) => [
          {
            id: `preview-${Date.now()}`,
            guestName: guestName.trim(),
            attendance,
            guestCount,
            side,
            wishMessage: wishMessage.trim() || null,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        setRsvpSuccess(true);
        setWishMessage('');
        setSubmittingRsvp(false);
      }, 300);
      return;
    }

    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(data.slug)}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: guestName.trim(),
          attendance,
          guestCount,
          side,
          wishMessage: wishMessage.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể gửi xác nhận lúc này.');
      }

      if (json.rsvp) {
        setRsvpList((prev) => [json.rsvp, ...prev]);
      }
      setRsvpSuccess(true);
      setWishMessage('');
    } catch (err: any) {
      setRsvpError(err.message || 'Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmittingRsvp(false);
    }
  };

  const hasGiftInfo = Boolean(
    data.bankAccount || data.bankQrImage || data.brideBankAccount || data.brideBankQrImage
  );

  const groomQrUrl = useMemo(() => {
    if (data.bankQrImage) return data.bankQrImage;
    if (data.bankId && data.bankAccount) {
      return buildVietQrUrl({
        bankId: data.bankId,
        bankAccount: data.bankAccount,
        bankOwner: data.bankOwner || data.groomName,
        giftAmount: data.giftAmount ? Number(data.giftAmount) : undefined,
        giftMessage: data.giftMessage || `Mung cuoi ${data.groomName} & ${data.brideName}`,
      });
    }
    return null;
  }, [data]);

  const openStripLightbox = (photoUrl: string) => {
    const idx = allLightboxItems.findIndex((item) => item.url === photoUrl);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  return (
    <div
      className="relative invitation-root min-h-[100dvh] w-full overflow-x-clip bg-[#0B0A0A] text-[#FAF7F2] selection:bg-[#A68256] selection:text-[#FAF7F2]"
      data-inv-script={typography.fontOption.isScript ? 'true' : 'false'}
      style={
        {
          '--inv-accent': accentColor,
          ...typography.cssVariables,
        } as React.CSSProperties
      }
    >
      {/* Hidden HTML5 Audio Element for Custom Wedding Track */}
      {data.musicUrl && (
        <audio
          ref={audioRef}
          src={data.musicUrl}
          loop
          preload="metadata"
          onEnded={() => setIsMusicPlaying(false)}
        />
      )}

      <AnimatePresence mode="wait">
        {/* ================================================================ */}
        {/* STAGE 1: VINTAGE BRUSHED-STEEL PHOTOBOOTH MACHINE                */}
        {/* ================================================================ */}
        {stage === 'photobooth' ? (
          <motion.section
            key="stage-photobooth"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.55, ease: LUXURY_EASE }}
            className="relative min-h-[100dvh] w-full flex flex-col items-center justify-center px-3.5 sm:px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]"
          >
            {/* Subtle Damask & Velvet Radial Background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-35"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 50% 28%, rgba(212,185,150,0.14) 0%, rgba(11,10,10,0) 62%), radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)',
                backgroundSize: '100% 100%, 24px 24px',
              }}
            />

            {/* Header Typography */}
            <div className="relative z-10 text-center space-y-2 mb-6 sm:mb-8 max-w-md mx-auto">
              <p className="text-[10px] sm:text-xs font-mono uppercase tracking-[0.28em] text-[#D4B996]">
                WE ARE GETTING MARRIED!               </p>
              <h1 className="inv-couple-title font-serif italic font-normal text-3xl sm:text-5xl text-[#FAF7F2] tracking-wide leading-tight">
                {renderStyledCoupleTitle('#D4B996')}
              </h1>
              {recipientName && (
                <p className="text-xs text-[#D6D3D1] font-light pt-0.5">
                  Trân trọng kính mời{' '}
                  <span className="text-[#E5C99B] font-medium">{recipientName}</span>
                </p>
              )}
            </div>

            {/* VINTAGE BRUSHED-STEEL PHOTOBOOTH MACHINE */}
            <div className="relative z-10 w-full max-w-[420px] sm:max-w-[560px] mx-auto">
              <div
                className="relative rounded-2xl p-3 sm:p-4 shadow-[0_28px_80px_rgba(0,0,0,0.85)] border border-white/30"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 3px), linear-gradient(135deg, #dcdcdc 0%, #8e8e8e 22%, #f1f1f1 46%, #777777 69%, #cfcfcf 88%, #666666 100%)',
                }}
              >
                {/* 4 Corner Metallic Rivets */}
                <span
                  aria-hidden="true"
                  className="absolute top-2 left-2 w-2 h-2 rounded-full bg-gradient-to-br from-white to-stone-700 shadow-inner"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-2 right-2 w-2 h-2 rounded-full bg-gradient-to-br from-white to-stone-700 shadow-inner"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-2 left-2 w-2 h-2 rounded-full bg-gradient-to-br from-white to-stone-700 shadow-inner"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-2 right-2 w-2 h-2 rounded-full bg-gradient-to-br from-white to-stone-700 shadow-inner"
                />

                {/* Top Machine Crest */}
                <div className="flex items-center justify-between px-2 pb-2.5 mb-2.5 border-b border-black/25">
                  <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.26em] text-[#1C1917] font-semibold">
                    NOIR ATELIER • AUTOMATIC PHOTOBOOTH
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-widest text-[#1C1917]/80">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
                    <span>READY</span>
                  </span>
                </div>

                {/* 2-CHAMBER MACHINE BODY */}
                <div className="grid grid-cols-12 gap-2.5 sm:gap-3.5 items-stretch">
                  {/* LEFT CHAMBER (7 cols): Screen + Flash -> Save The Date + Riveted Plate */}
                  <div className="col-span-7 flex flex-col justify-between gap-2.5">
                    {/* Recessed Monitor Frame */}
                    <button
                      type="button"
                      onClick={() => setShowSaveTheDateCard((prev) => !prev)}
                      aria-label="Chuyển xem ảnh cặp đôi hoặc thiệp Save the Date"
                      className="relative aspect-[4/5] w-full rounded-xl overflow-hidden bg-[#121110] border-[3px] border-[#262524] shadow-[inset_0_4px_14px_rgba(0,0,0,0.85)] cursor-pointer group"
                    >
                      <AnimatePresence mode="wait">
                        {!showSaveTheDateCard ? (
                          <motion.div
                            key="screen-photo"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.45, ease: LUXURY_EASE }}
                            className="relative w-full h-full"
                          >
                            <img
                              src={heroPhoto}
                              alt={coupleDisplay}
                              className="w-full h-full object-cover object-[50%_18%] grayscale contrast-[1.08]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                            <span className="absolute bottom-2.5 left-2.5 right-2.5 text-[9px] font-mono uppercase tracking-[0.2em] text-[#FAF7F2]/90 flex items-center justify-center gap-1">
                              <Camera className="w-3 h-3 text-[#D4B996]" />
                              <span>CAPTURING MOMENT</span>
                            </span>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="screen-save-date"
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.5, ease: LUXURY_EASE }}
                            className="relative w-full h-full flex flex-col items-center justify-center p-3 sm:p-4 text-center bg-[#141210]"
                          >
                            <img
                              src={heroPhoto}
                              alt=""
                              aria-hidden="true"
                              className="absolute inset-0 w-full h-full object-cover object-[50%_18%] grayscale opacity-22"
                            />
                            <div className="relative z-10 w-full h-full border border-[#D4B996]/45 rounded-lg flex flex-col items-center justify-center px-2 py-3 space-y-2 bg-[#0F0E0D]/55 backdrop-blur-[1px]">
                              <span className="text-[8px] sm:text-[9px] font-mono uppercase tracking-[0.28em] text-[#D4B996]">
                                SAVE THE DATE                               </span>
                              <div className="w-8 h-px bg-[#A68256]/60" />
                              <p className="inv-couple-title font-serif italic text-base sm:text-xl text-[#FAF7F2] leading-snug">
                                {renderStyledCoupleTitle('#E5C99B', 'mx-1.5')}
                              </p>
                              <p className="font-mono text-[11px] sm:text-xs tracking-[0.2em] text-[#E5C99B]">
                                {formattedDate}
                              </p>
                              <p className="text-[9px] sm:text-[10px] text-[#D6D3D1] line-clamp-2 max-w-[160px] font-light">
                                {data.venueName}
                              </p>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Gentle Camera Flash Overlay */}
                      <AnimatePresence>
                        {flashActive && (
                          <motion.div
                            key="flash"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: [0, 0.88, 0] }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.35 }}
                            className="pointer-events-none absolute inset-0 z-20 bg-white"
                          />
                        )}
                      </AnimatePresence>
                    </button>

                    {/* Riveted Brushed-Metal Engraved Plate */}
                    <div
                      className="relative rounded-lg px-2.5 py-2 border border-black/35 shadow-inner flex items-center justify-between"
                      style={{
                        backgroundImage:
                          'linear-gradient(180deg, #e5e5e5 0%, #b5b5b5 50%, #9b9b9b 100%)',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-stone-700 border border-white/60 shrink-0"
                      />
                      <span className="text-[8px] sm:text-[9px] font-mono font-bold uppercase tracking-[0.18em] text-[#1C1917] text-center truncate px-1">
                        PHOTOS DELIVERED HERE ▼
                      </span>
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-stone-700 border border-white/60 shrink-0"
                      />
                    </div>
                  </div>

                  {/* RIGHT CHAMBER (5 cols): Dual Black Rollers + Animated B&W 3-Photo Strip */}
                  <div className="col-span-5 flex flex-col bg-[#161514] rounded-xl border-[3px] border-[#262524] p-2 sm:p-2.5 shadow-[inset_0_6px_16px_rgba(0,0,0,0.9)] overflow-hidden">
                    {/* Dual Glossy Black Rollers Slot */}
                    <div className="relative z-20 mb-1.5 space-y-0.5">
                      <div className="h-2.5 w-full rounded-full bg-gradient-to-b from-[#444] via-[#0d0d0d] to-[#262626] border border-white/10 shadow" />
                      <div className="h-1.5 w-full rounded-full bg-gradient-to-b from-[#080808] to-[#2b2b2b]" />
                    </div>

                    {/* Dispensing Photo Strip Clipping Viewport */}
                    <div className="relative flex-1 overflow-hidden flex items-start justify-center pt-0.5">
                      <motion.div
                        initial={{ y: '-102%', opacity: 0.2 }}
                        animate={{ y: '0%', opacity: 1 }}
                        transition={{
                          duration: 1.55,
                          delay: 0.25,
                          ease: LUXURY_EASE,
                        }}
                        className="w-full bg-[#F9F7F4] p-1.5 sm:p-2 rounded-[3px] shadow-[0_12px_28px_rgba(0,0,0,0.75)] space-y-1.5"
                      >
                        {stripPhotos.map((photoUrl, idx) => (
                          <div
                            key={`pb-strip-${idx}`}
                            className="relative aspect-[4/3] w-full overflow-hidden bg-[#1C1917]"
                          >
                            <img
                              src={photoUrl}
                              alt={`${coupleDisplay} — Photobooth #${idx + 1}`}
                              className="w-full h-full object-cover object-[50%_18%] grayscale contrast-[1.1]"
                            />
                          </div>
                        ))}

                        {/* Photo Strip Footer Signature */}
                        <div className="pt-1 pb-0.5 text-center border-t border-stone-200">
                          <p className="font-serif italic text-[9px] sm:text-[10px] text-[#1C1917] leading-tight truncate">
                            Our Forever Begins
                          </p>
                          <p className="font-mono text-[7px] sm:text-[8px] uppercase tracking-[0.14em] text-[#78716C] truncate mt-0.5">
                            {coupleDisplay}
                          </p>
                        </div>
                      </motion.div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* TAP TO JOIN US CTA */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: stripReady ? 1 : 0.45, y: stripReady ? 0 : 6 }}
              transition={{ duration: 0.55, ease: LUXURY_EASE }}
              className="relative z-10 mt-7 sm:mt-8 flex flex-col items-center gap-2.5"
            >
              <button
                type="button"
                onClick={handleOpenStage2}
                className="luxury-cta-shimmer min-h-[46px] px-8 py-3 rounded-full border border-[#D4B996]/70 bg-[#141210]/85 hover:bg-[#A68256] hover:border-[#E5C99B] text-[#FAF7F2] text-xs uppercase tracking-[0.24em] font-medium transition-all duration-300 cursor-pointer shadow-[0_12px_36px_rgba(0,0,0,0.65)] inline-flex items-center gap-2.5"
              >
                <span>TAP TO JOIN US</span>
                <span aria-hidden="true" className="text-[#D4B996]">
                  PM
                </span>
                <span className="text-[11px] tracking-[0.14em] opacity-90">MỞ THIỆP MỜI</span>
              </button>
              <p className="text-[11px] text-[#A8A29E] font-light tracking-wide">
                Chạm để khám phá khay thiệp bạc &amp; phát bản nhạc tình yêu
              </p>
            </motion.div>
          </motion.section>
        ) : (
          /* ================================================================ */
          /* STAGE 2: ORNATE SILVER TRAY, SILK ENVELOPE & VINYL RECORD PLAYER */
          /* ================================================================ */
          <motion.section
            key="stage-silver-tray"
            initial={{ opacity: 0, scale: 1.01 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: LUXURY_EASE }}
            className="relative min-h-[100dvh] w-full flex flex-col justify-between px-4 sm:px-6 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]"
          >
            {/* Artistic Blurred B&W Wedding Backdrop */}
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
              <img
                src={backgroundPhoto}
                alt=""
                className="w-full h-full object-cover object-[50%_18%] grayscale blur-md scale-105 opacity-28"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#0B0A0A]/85 via-[#0F0E0D]/75 to-[#0B0A0A]/92" />
            </div>

            {/* Top Utility Bar */}
            <header className="relative z-20 w-full max-w-3xl mx-auto flex items-center justify-between gap-3 pb-4">
              <button
                type="button"
                onClick={() => setStage('photobooth')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] uppercase tracking-[0.14em] text-[#E5E5E5] inline-flex items-center gap-1.5 transition-colors cursor-pointer backdrop-blur-md"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#D4B996]" />
                <span>Photobooth</span>
              </button>

              <button
                type="button"
                onClick={toggleVinylMusic}
                aria-label={isMusicPlaying ? 'Tắt nhạc nền đám cưới' : 'Bật nhạc nền đám cưới'}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-full border text-[11px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-all cursor-pointer backdrop-blur-md ${
                  isMusicPlaying
                    ? 'bg-[#A68256]/90 border-[#E5C99B]/60 text-[#FAF7F2]'
                    : 'bg-white/10 hover:bg-white/20 border-white/15 text-[#E5E5E5]'
                }`}
              >
                {isMusicPlaying ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 animate-pulse" />
                    <span>Đang Phát Nhạc</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-[#D4B996]" />
                    <span>Phát Nhạc</span>
                  </>
                )}
              </button>
            </header>

            {/* Center Editorial Title & ORNATE SILVER TRAY */}
            <div className="relative z-10 flex-1 w-full max-w-3xl mx-auto flex flex-col items-center justify-center py-2">
              <div className="text-center space-y-1.5 mb-5 sm:mb-7">
                {recipientName && (
                  <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4B996]">
                    Kính Mời {recipientName}                   </p>
                )}
                <h2 className="inv-couple-title font-serif italic text-3xl sm:text-5xl font-normal text-[#FAF7F2]">
                  {renderStyledCoupleTitle('#D4B996')}
                </h2>
                <p className="font-mono text-xs tracking-[0.24em] text-[#D6D3D1]">
                  {formattedDate} • {data.venueName}
                </p>
              </div>

              {/* ORNATE SILVER TRAY CONTAINER */}
              <div
                className="relative w-full max-w-[540px] rounded-[28px] sm:rounded-[38px] p-2.5 sm:p-3.5 shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
                style={{
                  backgroundImage:
                    'linear-gradient(135deg, #f0f0f0 0%, #a5a5a5 24%, #fbfbfb 48%, #858585 72%, #dcdcdc 90%, #7a7a7a 100%)',
                }}
              >
                {/* Ornate Engraved Corner Filigree SVG */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2 w-[calc(100%-16px)] h-[calc(100%-16px)] opacity-45"
                  viewBox="0 0 400 280"
                  preserveAspectRatio="none"
                >
                  <rect
                    x="6"
                    y="6"
                    width="388"
                    height="268"
                    rx="26"
                    fill="none"
                    stroke="#2B2927"
                    strokeWidth="1.2"
                    strokeDasharray="6 4"
                  />
                </svg>

                {/* Inner Brushed Silver Tray Bed */}
                <div
                  className="relative rounded-[22px] sm:rounded-[30px] p-4 sm:p-6 border border-black/25 shadow-[inset_0_8px_28px_rgba(0,0,0,0.42)]"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 45%, #3a3836 0%, #242220 55%, #161514 100%)',
                  }}
                >
                  <div className="grid grid-cols-12 gap-3.5 sm:gap-5 items-center">
                    {/* LEFT COLUMN (7 cols): Silk Envelope + Rotating Vinyl Record */}
                    <div className="col-span-7 flex flex-col gap-3.5 sm:gap-4">
                      {/* 1. WHITE SILK SAVE-THE-DATE ENVELOPE */}
                      <motion.button
                        type="button"
                        whileHover={{ y: -3 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setIsEnvelopeModalOpen(true)}
                        aria-label="Mở phong bì thiệp mời chính thức"
                        className="relative w-full rounded-xl bg-[#FAF7F2] text-[#1C1917] p-3.5 sm:p-4 text-left border border-[#D4B996]/70 shadow-[0_14px_30px_rgba(0,0,0,0.5)] cursor-pointer group overflow-hidden"
                      >
                        {/* Envelope V-flap hairline */}
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 240 52"
                          preserveAspectRatio="none"
                          className="absolute top-0 left-0 w-full h-10 opacity-45 pointer-events-none"
                        >
                          <path
                            d="M0,0 L120,46 L240,0"
                            fill="none"
                            stroke="#A68256"
                            strokeWidth="1.2"
                          />
                        </svg>

                        {/* Wax Seal Monogram */}
                        <div className="relative z-10 flex items-center justify-between gap-2 mb-2">
                          <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-[#8C6D46] font-semibold">
                            SAVE THE DATE
                          </span>
                          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#DFC18D] via-[#A68256] to-[#6E522E] text-[#FAF7F2] font-serif text-[10px] font-semibold flex items-center justify-center shadow-md border border-[#F2E0BA]/60 shrink-0">
                            {groomInitial}
                            <span className="inv-ampersand inline-block mx-[1px]">&amp;</span>
                            {brideInitial}
                          </span>
                        </div>

                        <p className="relative z-10 font-serif text-sm sm:text-base text-[#1C1917] leading-snug line-clamp-1">
                          {data.venueName}
                        </p>
                        <p className="relative z-10 font-mono text-[10px] tracking-[0.16em] text-[#57534E] mt-0.5">
                          {formattedDate}
                        </p>

                        <div className="relative z-10 mt-2.5 pt-2 border-t border-[#E6DAC8] flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-[#8C6D46] font-medium">
                          <span>Chạm Mở Thiệp</span>
                          <span aria-hidden="true" className="group-hover:translate-x-1 transition-transform">
                            →
                          </span>
                        </div>
                      </motion.button>

                      {/* 2. GLOSSY BLACK VINYL RECORD PLAYER (TAP TO PLAY OUR SONG) */}
                      <button
                        type="button"
                        onClick={toggleVinylMusic}
                        aria-label={
                          isMusicPlaying
                            ? 'Tạm dừng nhạc nền trên đĩa than'
                            : 'Chạm đĩa than để phát nhạc nền đám cưới'
                        }
                        className="relative w-full rounded-xl bg-[#11100F]/90 hover:bg-[#191715] border border-white/15 p-3 sm:p-3.5 flex items-center gap-3 cursor-pointer transition-colors shadow-lg text-left group"
                      >
                        {/* Spinning Vinyl Disc + Tonearm */}
                        <div className="relative w-14 h-14 sm:w-16 sm:h-16 shrink-0">
                          <div
                            className={`w-full h-full rounded-full border border-white/20 shadow-[0_6px_18px_rgba(0,0,0,0.8)] flex items-center justify-center ${
                              isMusicPlaying ? 'animate-[spin_8s_linear_infinite]' : ''
                            }`}
                            style={{
                              backgroundImage:
                                'repeating-radial-gradient(circle at center, #111 0px, #111 2px, #232220 3px, #0d0d0d 4px)',
                            }}
                          >
                            {/* Center Label */}
                            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-[#D4B996] to-[#8C6D46] border border-white/40 flex items-center justify-center">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#141210]" />
                            </div>
                          </div>

                          {/* Metallic Tonearm */}
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute -top-1 -right-1 w-1.5 h-9 rounded-full bg-gradient-to-b from-[#e5e5e5] to-[#7c7c7c] origin-top transition-transform duration-700 shadow ${
                              isMusicPlaying ? 'rotate-[26deg]' : 'rotate-[-6deg]'
                            }`}
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <span className="inline-flex items-center gap-1 text-[9px] font-mono uppercase tracking-[0.2em] text-[#D4B996]">
                            <Music className="w-3 h-3 shrink-0" />
                            <span>{isMusicPlaying ? 'NOW PLAYING' : 'TAP TO PLAY'}</span>
                          </span>
                          <p className="font-serif italic text-xs sm:text-sm text-[#FAF7F2] truncate mt-0.5">
                            Our Wedding Song
                          </p>
                          <span className="text-[10px] text-[#A8A29E] block mt-0.5">
                            {isMusicPlaying ? 'Chạm để tạm dừng' : 'Chạm đĩa than bật nhạc'}
                          </span>
                        </div>
                      </button>
                    </div>

                    {/* RIGHT COLUMN (5 cols): 3. TILTED INTERACTIVE B&W PHOTO STRIP */}
                    <div className="col-span-5 flex items-center justify-center">
                      <div className="w-full max-w-[150px] sm:max-w-[170px] bg-[#FAF8F5] p-1.5 sm:p-2 rounded-[3px] shadow-[0_18px_40px_rgba(0,0,0,0.75)] rotate-[3.5deg] hover:rotate-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] space-y-1.5">
                        {stripPhotos.map((photoUrl, idx) => (
                          <button
                            key={`tray-strip-${idx}`}
                            type="button"
                            onClick={() => openStripLightbox(photoUrl)}
                            aria-label={`Phóng to ảnh cưới số ${idx + 1}`}
                            className="relative block aspect-[4/3] w-full overflow-hidden bg-[#1C1917] group cursor-zoom-in"
                          >
                            <img
                              src={photoUrl}
                              alt={`${coupleDisplay} — Khoảnh khắc #${idx + 1}`}
                              className="w-full h-full object-cover object-[50%_18%] grayscale group-hover:grayscale-0 transition-all duration-500"
                            />
                            <span className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Maximize2 className="w-2.5 h-2.5" />
                            </span>
                          </button>
                        ))}
                        <div className="pt-1 pb-0.5 text-center border-t border-stone-200">
                          <p className="font-serif italic text-[9px] text-[#1C1917] truncate">
                            Our Forever Begins
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Invitation Callout + RSVP CTA Below Tray */}
              <div className="mt-7 sm:mt-8 text-center space-y-4 max-w-md mx-auto">
                <p className="text-xs sm:text-sm text-[#D6D3D1] font-light leading-relaxed">
                  Sự hiện diện của bạn là món quà trân quý nhất trong ngày trọng đại của{' '}
                  <strong className="text-[#FAF7F2] font-medium">{coupleDisplay}</strong>.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRsvpSuccess(false);
                      setIsRsvpModalOpen(true);
                    }}
                    className="luxury-cta-shimmer w-full sm:w-auto min-h-[46px] px-7 py-3 rounded-full bg-[#A68256] hover:bg-[#8E6D45] border border-[#E5C99B]/60 text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium transition-colors cursor-pointer shadow-xl inline-flex items-center justify-center gap-2"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span>XÁC NHẬN THAM DỰ &amp; GỬI LỜI CHÚC</span>
                  </button>

                  {hasGiftInfo && (
                    <button
                      type="button"
                      onClick={() => setIsGiftModalOpen(true)}
                      className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 backdrop-blur-md"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#D4B996]" />
                      <span>Hộp Mừng Cưới</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Subtle PlusMoments Atelier Signature */}
            <footer className="relative z-10 pt-6 text-center">
              <Link
                href="/thiep-cuoi"
                className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.22em] text-[#A8A29E] hover:text-[#D4B996] transition-colors"
              >
                <Aperture className="w-3 h-3 text-[#A68256]" />
                <span>Crafted by PlusMoments Atelier</span>
              </Link>
            </footer>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ================================================================== */}
      {/* MODAL 1: OFFICIAL INVITATION DETAILS (FROM WHITE SILK ENVELOPE)    */}
      {/* ================================================================== */}
      <AnimatePresence>
        {isEnvelopeModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Thiệp mời cưới chính thức"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0B0A0A]/85 backdrop-blur-md"
            onClick={() => setIsEnvelopeModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.35, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-lg max-h-[88dvh] overflow-y-auto no-scrollbar rounded-2xl bg-[#FAF7F2] text-[#1C1917] border border-[#A68256]/40 p-6 sm:p-8 shadow-2xl space-y-6"
            >
              <button
                type="button"
                onClick={() => setIsEnvelopeModalOpen(false)}
                aria-label="Đóng thiệp mời"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#EFE7DB] hover:bg-[#E5D7C3] text-[#1C1917] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center space-y-2 pb-4 border-b border-[#A68256]/25">
                <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#A68256]">
                  TRÂN TRỌNG KÍNH MỜI                 </p>
                <h3 className="inv-couple-title font-serif italic text-3xl text-[#1C1917]">
                  {renderStyledCoupleTitle('#A68256', 'mx-2')}
                </h3>
                {(data.groomParents || data.brideParents) && (
                  <div className="grid grid-cols-2 gap-3 pt-2 text-[11px] text-[#57534E]">
                    {data.groomParents && (
                      <div>
                        <span className="block text-[9px] uppercase tracking-widest text-[#8C6D46] mb-0.5">
                          Nhà Trai
                        </span>
                        <p className="whitespace-pre-line leading-relaxed">{data.groomParents}</p>
                      </div>
                    )}
                    {data.brideParents && (
                      <div>
                        <span className="block text-[9px] uppercase tracking-widest text-[#8C6D46] mb-0.5">
                          Nhà Gái
                        </span>
                        <p className="whitespace-pre-line leading-relaxed">{data.brideParents}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Ceremony & Reception Details */}
              <div className="space-y-3.5 text-sm">
                <div className="p-4 rounded-xl bg-[#FDFBF7] border border-[#A68256]/22 space-y-2">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#A68256] font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Thời Gian Lễ Gia Tiên &amp; Tiệc Cưới</span>
                  </div>
                  <p className="font-serif text-lg text-[#1C1917]">{editorialDate || formattedDate}</p>
                  {data.ceremonyTimeText && (
                    <p className="text-xs text-[#57534E]">{data.ceremonyTimeText}</p>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[#FDFBF7] border border-[#A68256]/22 space-y-2">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#A68256] font-semibold">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Địa Điểm Tổ Chức</span>
                  </div>
                  <p className="font-serif text-lg text-[#1C1917]">{data.venueName}</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">{data.venueAddress}</p>
                </div>

                {/* Dresscode */}
                <div className="p-4 rounded-xl bg-[#FDFBF7] border border-[#A68256]/22 space-y-2.5">
                  <span className="block text-[11px] uppercase tracking-[0.18em] text-[#A68256] font-semibold">
                    Dresscode Gợi Ý
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    {DRESSCODE_SWATCHES.map((sw) => (
                      <div key={sw.name} className="flex flex-col items-center gap-1">
                        <span
                          className="w-8 h-8 rounded-full border border-[#A68256]/40 shadow-sm"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span className="text-[10px] text-[#57534E]">{sw.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {data.storyText && (
                  <p className="text-xs text-[#57534E] font-light italic leading-relaxed text-center px-2">
                    &ldquo;{data.storyText}&rdquo;
                  </p>
                )}
              </div>

              {/* Actions: Google Maps + Save to Calendar (mobile phones only) */}
              {(directionsUrl || isMobileDevice) && (
                <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                  {directionsUrl && (
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleDirectionsClick}
                      aria-label={
                        travelMode === 'two-wheeler'
                          ? 'Chỉ đường Google Maps bằng xe máy'
                          : 'Chỉ đường Google Maps bằng ô tô'
                      }
                      title={
                        travelMode === 'two-wheeler'
                          ? 'Mở chỉ đường Google Maps (Xe máy)'
                          : 'Mở chỉ đường Google Maps (Ô tô)'
                      }
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.15em] font-medium inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#D4B996]" />
                      <span>Chỉ Đường Google Maps</span>
                    </a>
                  )}

                  {isMobileDevice && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadWeddingIcs({
                          groomName: data.groomName,
                          brideName: data.brideName,
                          ceremonyDate: data.ceremonyDate,
                          venueName: data.venueName,
                          venueAddress: data.venueAddress,
                          slug: data.slug || 'noir-photobooth',
                        })
                      }
                      className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-[#F3EDE4] hover:bg-[#EFE7DB] border border-[#A68256]/35 text-[#1C1917] text-xs uppercase tracking-[0.15em] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-[#A68256]" />
                      <span>Lưu Vào Lịch</span>
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================== */}
      {/* MODAL 2: RSVP & WEDDING WISHES (SAVES DIRECTLY TO POSTGRESQL)      */}
      {/* ================================================================== */}
      <AnimatePresence>
        {isRsvpModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận tham dự và gửi lời chúc"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0B0A0A]/85 backdrop-blur-md"
            onClick={() => setIsRsvpModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.35, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md max-h-[88dvh] overflow-y-auto no-scrollbar rounded-2xl bg-[#FAF7F2] text-[#1C1917] border border-[#A68256]/40 p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <button
                type="button"
                onClick={() => setIsRsvpModalOpen(false)}
                aria-label="Đóng hộp thoại RSVP"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#EFE7DB] hover:bg-[#E5D7C3] text-[#1C1917] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="text-center space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#A68256]">
                  SHARE YOUR DETAILS                 </span>
                <h3 className="font-serif text-2xl text-[#1C1917]">
                  Xác Nhận Tham Dự &amp; Gửi Lời Chúc
                </h3>
              </div>

              {rsvpSuccess ? (
                <div className="py-6 text-center space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <p className="font-serif text-xl text-[#1C1917]">Cảm ơn tình cảm của bạn!</p>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    {coupleDisplay} đã nhận được phản hồi và lời chúc tốt đẹp của bạn.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsRsvpModalOpen(false)}
                    className="mt-2 px-6 py-2.5 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] cursor-pointer"
                  >
                    Quay Lại Thiệp
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRsvpSubmit} className="space-y-4">
                  {rsvpError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                      {rsvpError}
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                      Tên Khách Mời *
                    </label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="VD: Anh Minh & Chị Lan"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D4B996]/60 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAttendance('ATTENDING')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        attendance === 'ATTENDING'
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-white text-[#57534E] border-[#D4B996]/50'
                      }`}
                    >
                      Sẽ Tham Dự
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendance('DECLINED')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        attendance === 'DECLINED'
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-white text-[#57534E] border-[#D4B996]/50'
                      }`}
                    >
                      Gửi Lời Chúc Từ Xa
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                        Số Người Đi Cùng
                      </label>
                      <select
                        value={guestCount}
                        onChange={(e) => setGuestCount(Number(e.target.value))}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#D4B996]/60 text-xs text-[#1C1917]"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} khách
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                        Khách Phía
                      </label>
                      <select
                        value={side}
                        onChange={(e) => setSide(e.target.value as any)}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#D4B996]/60 text-xs text-[#1C1917]"
                      >
                        <option value="BOTH">Bạn chung</option>
                        <option value="GROOM">Nhà trai</option>
                        <option value="BRIDE">Nhà gái</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                      Lời Chúc Gửi Dâu &amp; Rể
                    </label>
                    <textarea
                      rows={3}
                      value={wishMessage}
                      onChange={(e) => setWishMessage(e.target.value)}
                      placeholder="Gửi lời chúc phúc đến hai bạn..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D4B996]/60 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingRsvp}
                    className="w-full min-h-[44px] py-3 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submittingRsvp ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Đang Gửi...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Gửi Xác Nhận &amp; Lời Chúc</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Recent Guestbook Wishes */}
              {rsvpList.some((r) => r.wishMessage) && (
                <div className="pt-4 border-t border-[#A68256]/22 space-y-2.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6D46]">
                    Lời Chúc Gần Đây ({rsvpList.filter((r) => r.wishMessage).length})
                  </p>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {rsvpList
                      .filter((r) => r.wishMessage)
                      .slice(0, 6)
                      .map((r) => (
                        <div
                          key={r.id}
                          className="p-3 rounded-xl bg-[#FDFBF7] border border-[#EFE7DB] text-xs"
                        >
                          <p className="font-medium text-[#1C1917]">{r.guestName}</p>
                          <p className="text-[#57534E] font-light mt-0.5 leading-relaxed">
                            {r.wishMessage}
                          </p>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================== */}
      {/* MODAL 3: WEDDING GIFT BOX (VIETQR)                                 */}
      {/* ================================================================== */}
      <AnimatePresence>
        {isGiftModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Hộp mừng cưới"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-[#0B0A0A]/85 backdrop-blur-md"
            onClick={() => setIsGiftModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.32, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-2xl bg-[#FAF7F2] text-[#1C1917] border border-[#A68256]/40 p-6 text-center space-y-4 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setIsGiftModalOpen(false)}
                aria-label="Đóng hộp mừng cưới"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-[#EFE7DB] text-[#1C1917] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#A68256]">
                HỘP MỪNG CƯỚI               </p>
              <h3 className="inv-couple-title font-serif text-xl text-[#1C1917]">
                {renderStyledCoupleTitle('#A68256', 'mx-1.5')}
              </h3>
              {groomQrUrl && (
                <img
                  src={groomQrUrl}
                  alt="Mã QR mừng cưới"
                  className="w-52 h-52 mx-auto rounded-xl border border-[#D4B996]/50 object-contain bg-white p-2"
                />
              )}
              {data.bankAccount && (
                <p className="text-xs font-mono text-[#57534E]">
                  {data.bankOwner || data.groomName} • {data.bankAccount}
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================== */}
      {/* FULLSCREEN LIGHTBOX FOR PHOTOBOOTH FILM STRIP IMAGES               */}
      {/* ================================================================== */}
      <FullscreenImageLightbox
        isOpen={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
        images={allLightboxItems}
        initialIndex={lightboxIndex ?? 0}
        themeColor="#A68256"
      />

      {/* Typography Fonts */}
      <link rel="stylesheet" href={INVITATION_GOOGLE_FONTS_HREF} />

      <style jsx global>{`
        .invitation-root .font-serif {
          font-family: var(--inv-font-serif, 'Cormorant Garamond', Georgia, serif) !important;
        }
        .invitation-root .inv-ampersand {
          font-family: var(--inv-font-ampersand, 'Cormorant Garamond', Georgia, serif) !important;
          font-style: var(--inv-ampersand-style, italic) !important;
          font-weight: var(--inv-ampersand-weight, 400) !important;
          font-size: calc(1em * var(--inv-ampersand-scale, 1.08));
          line-height: 0.85;
          text-transform: none !important;
          letter-spacing: 0 !important;
          vertical-align: -0.02em;
        }
        .invitation-root[data-inv-script='true'] .inv-couple-title {
          text-transform: none !important;
          letter-spacing: 0.01em !important;
          font-style: normal !important;
        }
      `}</style>
    </div>
  );
}

export default PhotoboothSilverTrayTemplate;
