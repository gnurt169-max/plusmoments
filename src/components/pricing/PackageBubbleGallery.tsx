'use client';

import React, { useState, useMemo, useRef, useCallback } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { Maximize2, Play } from 'lucide-react';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';

export interface PackageBubbleGalleryProps {
  pkg: PricingPackageData;
  galleryImages: string[];
  tierCode: string;
  badge: {
    type: 'signature' | 'premium' | null;
    label: string;
  };
  isReversed?: boolean;
  priority?: boolean;
  onOpenLightbox: (initialIndex: number, mergedImages?: string[]) => void;
  onOpenVideo?: (video: GoogleDriveVideoItem) => void;
}

interface BubbleSlot {
  src: string;
  lightboxIndex: number;
  label: string;
}

/**
 * Floating Bubble Image Gallery (Luxury Wedding Editorial Edition)
 * - Thay thế khung chữ nhật truyền thống bằng cụm bong bóng hữu cơ / tròn / oval bọc viền Glassmorphism nhẹ
 * - Giữ nguyên ảnh gốc với object-cover object-[50%_18%] chống cắt đầu hay méo khuôn mặt cô dâu chú rể
 * - Kết hợp CSS3 Floating Animation lệch pha + Mouse Parallax mượt bằng Framer Motion spring (0 re-render)
 * - Tự động chuyển mượt Fade In/Out + Scale Transition khi đổi sang gói dịch vụ khác
 */
export function PackageBubbleGallery({
  pkg,
  galleryImages,
  tierCode,
  badge,
  isReversed = false,
  priority = false,
  onOpenLightbox,
  onOpenVideo,
}: PackageBubbleGalleryProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [failedSrcMap, setFailedSrcMap] = useState<Record<string, boolean>>({});

  // GPU-only mouse parallax values (-1..1), zero React state updates on mousemove
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 105, damping: 22, mass: 0.75 });
  const smoothY = useSpring(pointerY, { stiffness: 105, damping: 22, mass: 0.75 });

  // Multi-depth parallax planes for realistic glass depth
  const mainX = useTransform(smoothX, [-1, 1], [-7, 7]);
  const mainY = useTransform(smoothY, [-1, 1], [-6, 6]);

  const secondaryX = useTransform(smoothX, [-1, 1], [13, -13]);
  const secondaryY = useTransform(smoothY, [-1, 1], [10, -10]);

  const tertiaryX = useTransform(smoothX, [-1, 1], [-12, 12]);
  const tertiaryY = useTransform(smoothY, [-1, 1], [9, -9]);

  const orbNearX = useTransform(smoothX, [-1, 1], [16, -16]);
  const orbNearY = useTransform(smoothY, [-1, 1], [-12, 12]);

  const orbFarX = useTransform(smoothX, [-1, 1], [-11, 11]);
  const orbFarY = useTransform(smoothY, [-1, 1], [11, -11]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType !== 'mouse') return;
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerX.set(Math.max(-1, Math.min(1, normX)));
      pointerY.set(Math.max(-1, Math.min(1, normY)));
    },
    [pointerX, pointerY]
  );

  const handlePointerLeave = useCallback(() => {
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  // Lấy danh sách đầy đủ cho Lightbox (galleryImages + album cover fallback) và tối đa 3 ảnh cho Bubble Gallery
  const { mergedGalleryImages, bubbleSlots } = useMemo(() => {
    const merged: string[] = [];
    const seen = new Set<string>();

    const push = (raw?: string | null) => {
      if (!raw || typeof raw !== 'string') return;
      const clean = raw.trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      merged.push(clean);
    };

    galleryImages.forEach((url) => push(url));
    if (pkg.coverImage) push(pkg.coverImage);
    if (merged.length < 3 && Array.isArray(pkg.albums)) {
      for (const album of pkg.albums) {
        if (merged.length >= 3) break;
        if (album?.coverImage) push(album.coverImage);
      }
    }

    const slots: BubbleSlot[] = merged.slice(0, 3).map((src, idx) => ({
      src,
      lightboxIndex: idx,
      label: `Ảnh mẫu ${idx + 1} gói ${pkg.name}`,
    }));

    return { mergedGalleryImages: merged, bubbleSlots: slots };
  }, [galleryImages, pkg.coverImage, pkg.albums, pkg.name]);

  const firstVideo = useMemo(() => {
    if (!Array.isArray(pkg.videoLinks)) return null;
    return pkg.videoLinks.find((v) => v?.driveUrl?.trim()) || null;
  }, [pkg.videoLinks]);

  const primarySlot = bubbleSlots[0] || null;
  const secondarySlot = bubbleSlots[1] || null;
  const tertiarySlot = bubbleSlots[2] || null;
  const canOpenLightbox = mergedGalleryImages.length > 0;
  const isSignature = badge.type === 'signature';

  const markImageFailed = (src: string) => {
    setFailedSrcMap((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`lg:col-span-5 relative min-h-[430px] sm:min-h-[490px] lg:min-h-[540px] flex items-center justify-center overflow-hidden select-none ${
        isReversed
          ? 'lg:order-2 border-b lg:border-b-0 lg:border-l border-[#A68256]/18'
          : 'lg:order-1 border-b lg:border-b-0 lg:border-r border-[#A68256]/18'
      } ${
        isSignature
          ? 'bg-gradient-to-br from-[#F4E9D8] via-[#FAF5EC] to-[#EADBC6]'
          : 'bg-gradient-to-br from-[#F5EFE6] via-[#FAF7F2] to-[#EFE6D8]'
      }`}
    >
      {/* 1. SOFT CHAMPAGNE & CREAM RADIAL STUDIO BACKDROP */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 26% 24%, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0) 48%), radial-gradient(circle at 78% 76%, rgba(166,130,86,0.16) 0%, rgba(166,130,86,0) 54%), radial-gradient(circle at 50% 48%, rgba(229,201,155,0.22) 0%, rgba(250,247,242,0) 64%)',
        }}
      />

      {/* Subtle architectural champagne orbital ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[86%] max-w-[380px] aspect-square rounded-full border border-[#A68256]/14"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[68%] max-w-[295px] aspect-square rounded-full border border-white/55"
      />

      {/* 2. DECORATIVE TRANSLUCENT GLASS ORBS (SUBTLE FLOATING DEPTH) */}
      <motion.span
        aria-hidden="true"
        style={{ x: orbNearX, y: orbNearY }}
        className="pointer-events-none absolute top-[14%] left-[11%] z-10"
      >
        <span className="block w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/35 backdrop-blur-sm border border-white/75 shadow-[inset_0_2px_8px_rgba(255,255,255,0.9),0_10px_24px_rgba(166,130,86,0.15)] bubble-float-orb-a" />
      </motion.span>

      <motion.span
        aria-hidden="true"
        style={{ x: orbFarX, y: orbFarY }}
        className="pointer-events-none absolute top-[22%] left-[21%] z-10"
      >
        <span className="block w-4 h-4 rounded-full bg-[#E5C99B]/35 backdrop-blur-xs border border-white/80 bubble-float-orb-c" />
      </motion.span>

      <motion.span
        aria-hidden="true"
        style={{ x: orbFarX, y: orbFarY }}
        className="pointer-events-none absolute bottom-[22%] right-[9%] z-10"
      >
        <span className="block w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/30 backdrop-blur-sm border border-white/70 shadow-[inset_0_2px_6px_rgba(255,255,255,0.85),0_8px_20px_rgba(166,130,86,0.16)] bubble-float-orb-b" />
      </motion.span>

      <motion.span
        aria-hidden="true"
        style={{ x: orbNearX, y: orbNearY }}
        className="pointer-events-none absolute bottom-[31%] right-[19%] z-10"
      >
        <span className="block w-3.5 h-3.5 rounded-full bg-[#A68256]/22 border border-white/75 bubble-float-orb-a" />
      </motion.span>

      <motion.span
        aria-hidden="true"
        style={{ x: orbFarX, y: orbFarY }}
        className="pointer-events-none absolute top-[54%] left-[7%] z-10 hidden sm:block"
      >
        <span className="block w-5 h-5 rounded-full bg-white/40 backdrop-blur-xs border border-white/75 bubble-float-orb-c" />
      </motion.span>

      {/* 3. TOP CORNER STAMPS (NEVER OBSCURED) */}
      <span className="absolute top-4 left-4 z-30 px-3 py-1 rounded-full bg-[#1C1917]/80 backdrop-blur-md border border-[#D4B996]/40 text-[10px] font-mono uppercase tracking-[0.22em] text-[#FAF7F2] pointer-events-none shadow-xs">
        {tierCode}
      </span>

      {badge.type && (
        <span
          className={`absolute top-4 right-4 z-30 px-3.5 py-1 rounded-full text-[10px] uppercase tracking-[0.2em] font-semibold backdrop-blur-md pointer-events-none shadow-sm ${
            badge.type === 'signature'
              ? 'bg-[#A68256] text-[#FAF7F2] border border-[#E5C99B]/65'
              : 'bg-[#1C1917]/88 text-[#E5C99B] border border-[#A68256]/55'
          }`}
        >
          {badge.label}
        </span>
      )}

      {/* 4. FLOATING BUBBLE CONSTELLATION WITH SMOOTH FADE + SCALE TRANSITION ON PACKAGE SWITCH */}
      <div className="relative z-20 w-full h-full px-5 sm:px-8 pt-16 pb-20 flex items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pkg.id}
            initial={{ opacity: 0, scale: 0.93 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.45, ease: LUXURY_EASE }}
            className="relative w-full max-w-[380px] sm:max-w-[410px] aspect-[10/11] flex items-center justify-center"
          >
            {primarySlot ? (
              <>
                {/* PRIMARY ORGANIC OVAL HERO BUBBLE */}
                <motion.div
                  style={{ x: mainX, y: mainY }}
                  className={`relative z-20 ${
                    secondarySlot
                      ? 'w-[70%] sm:w-[68%] -translate-x-2 sm:-translate-x-3'
                      : 'w-[78%] sm:w-[76%]'
                  } aspect-[4/5]`}
                >
                  <div className="w-full h-full bubble-float-primary">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenLightbox(primarySlot.lightboxIndex, mergedGalleryImages)
                      }
                      aria-label={`Xem toàn màn hình ảnh chính gói ${pkg.name}`}
                      className="group/bubble relative block w-full h-full p-[7px] sm:p-[9px] rounded-[54%_46%_48%_52%/44%_48%_52%_56%] bg-white/50 backdrop-blur-md border border-white/85 ring-1 ring-[#A68256]/28 shadow-[0_24px_56px_-14px_rgba(120,92,56,0.32),0_10px_24px_-8px_rgba(28,25,23,0.12)] hover:-translate-y-1.5 hover:shadow-[0_32px_66px_-12px_rgba(166,130,86,0.42),0_12px_28px_-8px_rgba(28,25,23,0.16)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256]"
                    >
                      <div className="relative w-full h-full overflow-hidden rounded-[52%_48%_47%_53%/43%_47%_53%_57%] bg-[#EFE7DB]">
                        <img
                          src={
                            failedSrcMap[primarySlot.src]
                              ? '/placeholder.jpg'
                              : primarySlot.src
                          }
                          alt={`Gói dịch vụ cưới ${pkg.name} — PlusMoments`}
                          loading={priority ? 'eager' : 'lazy'}
                          decoding="async"
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          onError={() => markImageFailed(primarySlot.src)}
                          className="w-full h-full object-cover object-[50%_18%] block transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/bubble:scale-105 group-hover/bubble:brightness-[1.06]"
                        />
                        {/* Soft glass specular highlight rim */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/22 via-transparent to-[#1C1917]/15 opacity-80 group-hover/bubble:opacity-65 transition-opacity duration-500"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/45"
                        />
                      </div>
                    </button>
                  </div>
                </motion.div>

                {/* SECONDARY CIRCULAR BUBBLE (UPPER-RIGHT SATELLITE) */}
                {secondarySlot && (
                  <motion.div
                    style={{ x: secondaryX, y: secondaryY }}
                    className="absolute top-[2%] right-[1%] sm:right-[2%] z-30 w-[34%] sm:w-[35%] aspect-square"
                  >
                    <div className="w-full h-full bubble-float-secondary">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(secondarySlot.lightboxIndex, mergedGalleryImages)
                        }
                        aria-label={`Xem ảnh mẫu thứ 2 gói ${pkg.name}`}
                        className="group/bubble relative block w-full h-full p-[5px] sm:p-[6px] rounded-full bg-white/55 backdrop-blur-md border border-white/85 ring-1 ring-[#A68256]/30 shadow-[0_18px_40px_-10px_rgba(120,92,56,0.3),0_6px_16px_-6px_rgba(28,25,23,0.12)] hover:-translate-y-1.5 hover:shadow-[0_24px_48px_-10px_rgba(166,130,86,0.42)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256]"
                      >
                        <div className="relative w-full h-full overflow-hidden rounded-full bg-[#EFE7DB]">
                          <img
                            src={
                              failedSrcMap[secondarySlot.src]
                                ? '/placeholder.jpg'
                                : secondarySlot.src
                            }
                            alt={`Khoảnh khắc cưới nổi bật 2 — Gói ${pkg.name}`}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            onContextMenu={(e) => e.preventDefault()}
                            onError={() => markImageFailed(secondarySlot.src)}
                            className="w-full h-full object-cover object-[50%_18%] block transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/bubble:scale-105 group-hover/bubble:brightness-[1.07]"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-white/25 via-transparent to-[#1C1917]/12"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/50"
                          />
                        </div>
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* TERTIARY ORGANIC OVAL BUBBLE (LOWER-RIGHT / LOWER-LEFT BALANCER) */}
                {tertiarySlot && (
                  <motion.div
                    style={{ x: tertiaryX, y: tertiaryY }}
                    className="absolute bottom-[3%] right-[4%] sm:right-[5%] z-30 w-[31%] sm:w-[32%] aspect-[10/9]"
                  >
                    <div className="w-full h-full bubble-float-tertiary">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(tertiarySlot.lightboxIndex, mergedGalleryImages)
                        }
                        aria-label={`Xem ảnh mẫu thứ 3 gói ${pkg.name}`}
                        className="group/bubble relative block w-full h-full p-[5px] sm:p-[6px] rounded-[46%_54%_52%_48%/54%_46%_54%_46%] bg-white/55 backdrop-blur-md border border-white/85 ring-1 ring-[#A68256]/30 shadow-[0_18px_38px_-10px_rgba(120,92,56,0.28),0_6px_16px_-6px_rgba(28,25,23,0.12)] hover:-translate-y-1.5 hover:shadow-[0_24px_46px_-10px_rgba(166,130,86,0.42)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256]"
                      >
                        <div className="relative w-full h-full overflow-hidden rounded-[44%_56%_50%_50%/52%_44%_56%_48%] bg-[#EFE7DB]">
                          <img
                            src={
                              failedSrcMap[tertiarySlot.src]
                                ? '/placeholder.jpg'
                                : tertiarySlot.src
                            }
                            alt={`Khoảnh khắc cưới nổi bật 3 — Gói ${pkg.name}`}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            onContextMenu={(e) => e.preventDefault()}
                            onError={() => markImageFailed(tertiarySlot.src)}
                            className="w-full h-full object-cover object-[50%_18%] block transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/bubble:scale-105 group-hover/bubble:brightness-[1.07]"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/25 via-transparent to-[#1C1917]/12"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/50"
                          />
                        </div>
                      </button>
                    </div>
                  </motion.div>
                )}
              </>
            ) : (
              <div className="w-[70%] aspect-square rounded-full bg-white/50 backdrop-blur-md border border-[#A68256]/25 flex items-center justify-center font-serif italic text-sm text-[#8C8275] shadow-inner">
                PlusMoments Atelier
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* 5. BOTTOM ACTION PILLS (FULLSCREEN GALLERY & CINEMA FILM — NEVER OBSCURED) */}
      {(canOpenLightbox || firstVideo) && (
        <div className="absolute bottom-4 inset-x-4 z-30 flex flex-wrap items-center justify-center sm:justify-end gap-2 pointer-events-none">
          {firstVideo && onOpenVideo && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenVideo(firstVideo);
              }}
              aria-label={`Xem thước phim kỷ niệm gói ${pkg.name}`}
              className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#A68256]/95 hover:bg-[#8E6D45] border border-[#E5C99B]/65 backdrop-blur-md text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-md"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>Xem Thước Phim</span>
            </button>
          )}

          {canOpenLightbox && (
            <button
              type="button"
              onClick={() => onOpenLightbox(0, mergedGalleryImages)}
              aria-label={`Xem toàn màn hình ${mergedGalleryImages.length} ảnh mẫu gói ${pkg.name}`}
              className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#1C1917]/82 hover:bg-[#A68256] border border-[#D4B996]/45 hover:border-[#E5C99B] backdrop-blur-md text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-md"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#D4B996]" />
              <span>
                {mergedGalleryImages.length > 1
                  ? `Xem ${mergedGalleryImages.length} Ảnh Mẫu`
                  : 'Xem Toàn Màn Hình'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default PackageBubbleGallery;
