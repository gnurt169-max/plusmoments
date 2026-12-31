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

export interface PackageFloatingFrameProps {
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

interface FloatingRectSlot {
  src: string;
  lightboxIndex: number;
}

/**
 * Floating 3-Rectangle Gallery (Quiet Luxury Wedding Editorial)
 * - 3 khung ảnh chữ nhật bo góc nhẹ (10–12px), kích thước khác nhau bố trí đan xen tạo chiều sâu:
 *   + Khung chính (4:5) lớn nhất ở trung tâm
 *   + Khung phụ trên-phải (4:5) & khung phụ dưới-trái (4:3) cân bằng đường chéo
 * - Chuyển động nổi lên xuống lệch pha (CSS3 GPU-only) + Mouse Parallax đa tầng mượt (0 re-render)
 * - Hover nâng khung nhẹ, scale 1.03 và tăng độ nổi bóng đổ
 * - Đổi gói dịch vụ (Classic -> Premium) cập nhật mượt cả 3 ảnh bằng Fade + Scale Transition
 * - Tôn trọng tỷ lệ ảnh & khuôn mặt (object-cover object-[50%_18%]) và prefers-reduced-motion
 */
export function PackageFloatingFrame({
  pkg,
  galleryImages,
  tierCode,
  badge,
  isReversed = false,
  priority = false,
  onOpenLightbox,
  onOpenVideo,
}: PackageFloatingFrameProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [failedSrcMap, setFailedSrcMap] = useState<Record<string, boolean>>({});

  // GPU-only mouse parallax values (-1..1), zero React state updates on mousemove
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 115, damping: 24, mass: 0.75 });
  const smoothY = useSpring(pointerY, { stiffness: 115, damping: 24, mass: 0.75 });

  // Multi-depth subtle parallax planes for the 3 rectangular frames
  const mainX = useTransform(smoothX, [-1, 1], [-6, 6]);
  const mainY = useTransform(smoothY, [-1, 1], [-5, 5]);

  const upperX = useTransform(smoothX, [-1, 1], [12, -12]);
  const upperY = useTransform(smoothY, [-1, 1], [9, -9]);

  const lowerX = useTransform(smoothX, [-1, 1], [-11, 11]);
  const lowerY = useTransform(smoothY, [-1, 1], [8, -8]);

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

  // Tổng hợp tối đa 3 ảnh thực tế của gói (coverImage + demoImages + album liên kết)
  const { mergedGalleryImages, slots } = useMemo(() => {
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

    const resolvedSlots: FloatingRectSlot[] = merged.slice(0, 3).map((src, idx) => ({
      src,
      lightboxIndex: idx,
    }));

    return { mergedGalleryImages: merged, slots: resolvedSlots };
  }, [galleryImages, pkg.coverImage, pkg.albums]);

  const firstVideo = useMemo(() => {
    if (!Array.isArray(pkg.videoLinks)) return null;
    return pkg.videoLinks.find((v) => v?.driveUrl?.trim()) || null;
  }, [pkg.videoLinks]);

  const primarySlot = slots[0] || null;
  const upperSlot = slots[1] || null;
  const lowerSlot = slots[2] || null;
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
      className={`lg:col-span-5 relative min-h-[430px] sm:min-h-[500px] lg:min-h-[540px] flex items-center justify-center overflow-hidden select-none ${
        isReversed
          ? 'lg:order-2 border-b lg:border-b-0 lg:border-l border-[#A68256]/18'
          : 'lg:order-1 border-b lg:border-b-0 lg:border-r border-[#A68256]/18'
      } ${
        isSignature
          ? 'bg-gradient-to-br from-[#F4E9D8] via-[#FAF5EC] to-[#EADBC6]'
          : 'bg-gradient-to-br from-[#F6F0E7] via-[#FAF7F2] to-[#EFE6D8]'
      }`}
    >
      {/* Warm cream & champagne editorial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 26% 22%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 52%), radial-gradient(circle at 78% 78%, rgba(166,130,86,0.14) 0%, rgba(166,130,86,0) 56%)',
        }}
      />

      {/* Subtle architectural hairline rectangle accent in background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-5 sm:inset-7 rounded-[14px] border border-[#A68256]/12"
      />

      {/* TOP CORNER STAMPS (NEVER OBSCURED) */}
      <span className="absolute top-4 left-4 z-30 px-3 py-1 rounded-full bg-[#1C1917]/82 backdrop-blur-sm border border-[#D4B996]/40 text-[10px] font-mono uppercase tracking-[0.22em] text-[#FAF7F2] pointer-events-none shadow-xs">
        {tierCode}
      </span>

      {badge.type && (
        <span
          className={`absolute top-4 right-4 z-30 px-3.5 py-1 rounded-full text-[10px] uppercase tracking-[0.2em] font-semibold pointer-events-none shadow-sm ${
            badge.type === 'signature'
              ? 'bg-[#A68256] text-[#FAF7F2] border border-[#E5C99B]/60'
              : 'bg-[#1C1917]/90 text-[#E5C99B] border border-[#A68256]/55'
          }`}
        >
          {badge.label}
        </span>
      )}

      {/* 3-RECTANGLE FLOATING EDITORIAL COLLAGE STAGE */}
      <div className="relative z-20 w-full h-full px-4 sm:px-7 lg:px-6 pt-16 pb-20 flex items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pkg.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.42, ease: LUXURY_EASE }}
            className="relative w-full max-w-[350px] sm:max-w-[400px] lg:max-w-[420px] aspect-[10/11] flex items-center justify-center"
          >
            {primarySlot ? (
              <>
                {/* Soft grounded shadow beneath the center hero rectangle */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-[4%] h-6 rounded-[12px] bg-[#6B5030]/30 blur-xl floating-rect-shadow ${
                    upperSlot || lowerSlot ? 'w-[58%]' : 'w-[68%]'
                  }`}
                />

                {/* 1. PRIMARY CENTER HERO RECTANGLE (LARGEST, 4:5 PORTRAIT) */}
                <motion.div
                  style={{ x: mainX, y: mainY }}
                  className={`relative z-20 ${
                    upperSlot || lowerSlot
                      ? 'w-[68%] sm:w-[66%]'
                      : 'w-[78%] sm:w-[76%]'
                  } aspect-[4/5]`}
                >
                  <div className="w-full h-full floating-rect-main">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenLightbox(primarySlot.lightboxIndex, mergedGalleryImages)
                      }
                      aria-label={`Xem toàn màn hình ảnh chính gói ${pkg.name}`}
                      className={`group/rect relative block w-full h-full p-[3px] rounded-[12px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] hover:z-40 hover:-translate-y-1.5 hover:scale-[1.03] ${
                        isSignature
                          ? 'bg-[#FAF7F2] border border-[#C9A87C]/75 shadow-[0_24px_50px_-14px_rgba(92,70,44,0.36),0_10px_22px_-10px_rgba(28,25,23,0.16)] hover:shadow-[0_32px_64px_-12px_rgba(92,70,44,0.46),0_16px_30px_-10px_rgba(28,25,23,0.22)]'
                          : 'bg-[#FAF7F2] border border-[#A68256]/40 shadow-[0_22px_46px_-14px_rgba(92,70,44,0.30),0_10px_22px_-10px_rgba(28,25,23,0.15)] hover:shadow-[0_30px_60px_-12px_rgba(92,70,44,0.42),0_16px_30px_-10px_rgba(28,25,23,0.20)]'
                      }`}
                    >
                      <div className="relative w-full h-full overflow-hidden rounded-[9px] bg-[#EFE7DB]">
                        <img
                          src={
                            failedSrcMap[primarySlot.src]
                              ? '/placeholder.jpg'
                              : primarySlot.src
                          }
                          alt={`Gói dịch vụ cưới ${pkg.name} — Khoảnh khắc chính`}
                          loading={priority ? 'eager' : 'lazy'}
                          decoding="async"
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          onError={() => markImageFailed(primarySlot.src)}
                          className="w-full h-full object-cover object-[50%_18%] block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/rect:scale-[1.03]"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1917]/18 via-transparent to-transparent"
                        />
                      </div>
                    </button>
                  </div>
                </motion.div>

                {/* 2. SECONDARY RECTANGLE — UPPER-RIGHT OFFSET (4:5 PORTRAIT) */}
                {upperSlot && (
                  <motion.div
                    style={{ x: upperX, y: upperY }}
                    className="absolute top-[1%] right-0 z-30 w-[34%] sm:w-[33%] aspect-[4/5]"
                  >
                    <div className="w-full h-full floating-rect-upper">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(upperSlot.lightboxIndex, mergedGalleryImages)
                        }
                        aria-label={`Xem ảnh mẫu thứ 2 gói ${pkg.name}`}
                        className="group/rect relative block w-full h-full p-[3px] rounded-[10px] bg-[#FAF7F2] border border-[#A68256]/42 shadow-[0_18px_36px_-10px_rgba(92,70,44,0.30),0_6px_16px_-6px_rgba(28,25,23,0.14)] hover:z-40 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#A68256]/75 hover:shadow-[0_26px_48px_-10px_rgba(92,70,44,0.42),0_12px_22px_-6px_rgba(28,25,23,0.20)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256]"
                      >
                        <div className="relative w-full h-full overflow-hidden rounded-[7px] bg-[#EFE7DB]">
                          <img
                            src={
                              failedSrcMap[upperSlot.src]
                                ? '/placeholder.jpg'
                                : upperSlot.src
                            }
                            alt={`Gói dịch vụ cưới ${pkg.name} — Khoảnh khắc 2`}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            onContextMenu={(e) => e.preventDefault()}
                            onError={() => markImageFailed(upperSlot.src)}
                            className="w-full h-full object-cover object-[50%_18%] block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/rect:scale-[1.04]"
                          />
                        </div>
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* 3. TERTIARY RECTANGLE — LOWER-LEFT OFFSET (4:3 EDITORIAL FRAME) */}
                {lowerSlot && (
                  <motion.div
                    style={{ x: lowerX, y: lowerY }}
                    className="absolute bottom-[1%] left-0 z-30 w-[39%] sm:w-[38%] aspect-[4/3]"
                  >
                    <div className="w-full h-full floating-rect-lower">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(lowerSlot.lightboxIndex, mergedGalleryImages)
                        }
                        aria-label={`Xem ảnh mẫu thứ 3 gói ${pkg.name}`}
                        className="group/rect relative block w-full h-full p-[3px] rounded-[10px] bg-[#FAF7F2] border border-[#A68256]/42 shadow-[0_18px_36px_-10px_rgba(92,70,44,0.30),0_6px_16px_-6px_rgba(28,25,23,0.14)] hover:z-40 hover:-translate-y-1.5 hover:scale-[1.03] hover:border-[#A68256]/75 hover:shadow-[0_26px_48px_-10px_rgba(92,70,44,0.42),0_12px_22px_-6px_rgba(28,25,23,0.20)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256]"
                      >
                        <div className="relative w-full h-full overflow-hidden rounded-[7px] bg-[#EFE7DB]">
                          <img
                            src={
                              failedSrcMap[lowerSlot.src]
                                ? '/placeholder.jpg'
                                : lowerSlot.src
                            }
                            alt={`Gói dịch vụ cưới ${pkg.name} — Khoảnh khắc 3`}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            onContextMenu={(e) => e.preventDefault()}
                            onError={() => markImageFailed(lowerSlot.src)}
                            className="w-full h-full object-cover object-[50%_18%] block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/rect:scale-[1.04]"
                          />
                        </div>
                      </button>
                    </div>
                  </motion.div>
                )}
              </>
            ) : (
              <div className="w-[74%] aspect-[4/5] rounded-[12px] bg-[#FDFBF7] border border-[#A68256]/25 flex items-center justify-center font-serif italic text-sm text-[#8C8275] shadow-sm">
                PlusMoments Atelier
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* BOTTOM ACTION PILLS (FULLSCREEN GALLERY & CINEMA FILM — NEVER OBSCURED) */}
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
              className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#A68256]/95 hover:bg-[#8E6D45] border border-[#E5C99B]/60 text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-md"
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
              className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#1C1917]/85 hover:bg-[#A68256] border border-[#D4B996]/45 hover:border-[#E5C99B] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-md"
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

export default PackageFloatingFrame;
