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
  onOpenLightbox: (initialIndex: number) => void;
  onOpenVideo?: (video: GoogleDriveVideoItem) => void;
}

/**
 * Floating Rectangle Card (Quiet Luxury Wedding Showcase)
 * - Giữ nguyên hình dáng khung ảnh chữ nhật bo góc nhẹ (rounded-2xl), tỷ lệ 4:5 cân đối
 * - Hiệu ứng nổi (Floating Card Effect) với box-shadow nhiều lớp & viền sáng champagne gold mờ
 * - Chuyển động lên xuống nhẹ nhàng (CSS3) kết hợp nghiêng 3D Tilt mượt theo chuột (0 re-render)
 * - Hover nâng khung lên nhẹ, scale 1.03 và tăng chiều sâu đổ bóng
 * - Tự động đổi ảnh theo từng gói (Classic -> Premium) bằng Fade + Scale Transition không giật/tải lại trang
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
  const [isHovered, setIsHovered] = useState(false);

  // GPU-only 3D tilt values (-1..1), zero React state updates on mousemove
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);

  const smoothX = useSpring(pointerX, { stiffness: 135, damping: 22, mass: 0.7 });
  const smoothY = useSpring(pointerY, { stiffness: 135, damping: 22, mass: 0.7 });

  // Subtle architectural 3D tilt angles
  const rotateX = useTransform(smoothY, [-1, 1], [4.5, -4.5]);
  const rotateY = useTransform(smoothX, [-1, 1], [-5.5, 5.5]);
  const glareX = useTransform(smoothX, [-1, 1], ['-12%', '12%']);
  const glareY = useTransform(smoothY, [-1, 1], ['-10%', '10%']);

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

  const handlePointerEnter = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      setIsHovered(true);
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    setIsHovered(false);
    pointerX.set(0);
    pointerY.set(0);
  }, [pointerX, pointerY]);

  const primarySrc = useMemo(() => {
    const cover = typeof pkg.coverImage === 'string' ? pkg.coverImage.trim() : '';
    if (cover) return cover;
    return galleryImages[0] || '';
  }, [pkg.coverImage, galleryImages]);

  const firstVideo = useMemo(() => {
    if (!Array.isArray(pkg.videoLinks)) return null;
    return pkg.videoLinks.find((v) => v?.driveUrl?.trim()) || null;
  }, [pkg.videoLinks]);

  const canOpenLightbox = galleryImages.length > 0;
  const isSignature = badge.type === 'signature';

  const markImageFailed = (src: string) => {
    setFailedSrcMap((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: '1100px' }}
      className={`lg:col-span-5 relative flex items-center justify-center p-5 sm:p-7 lg:p-8 overflow-hidden select-none ${
        isReversed
          ? 'lg:order-2 border-b lg:border-b-0 lg:border-l border-[#A68256]/18'
          : 'lg:order-1 border-b lg:border-b-0 lg:border-r border-[#A68256]/18'
      } ${
        isSignature
          ? 'bg-gradient-to-br from-[#F4E9D8] via-[#FAF5EC] to-[#EADBC6]'
          : 'bg-gradient-to-br from-[#F5EFE6] via-[#FAF7F2] to-[#EFE6D8]'
      }`}
    >
      {/* Subtle warm champagne architectural spotlight backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 28% 22%, rgba(255,255,255,0.78) 0%, rgba(255,255,255,0) 52%), radial-gradient(circle at 76% 80%, rgba(166,130,86,0.16) 0%, rgba(166,130,86,0) 56%)',
        }}
      />

      {/* FLOATING RECTANGULAR STAGE */}
      <div className="relative z-10 w-full max-w-[440px] lg:max-w-none flex flex-col items-center justify-center">
        {/* Soft grounded levitation shadow beneath the rectangular card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 inset-x-7 h-7 rounded-2xl bg-[#6B5030]/35 blur-xl floating-rect-shadow"
        />

        {/* Continuous gentle vertical floating wrapper */}
        <div className="w-full floating-rect-card">
          {/* 3D Tilt interactive card plane */}
          <motion.div
            style={{
              rotateX,
              rotateY,
              transformStyle: 'preserve-3d',
            }}
            className="w-full"
          >
            {/* Hover lift + scale 1.03 + multi-layer floating shadow + luminous champagne gold rim */}
            <div
              className={`group/frame relative w-full aspect-[4/5] rounded-2xl p-[1.5px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isSignature
                  ? 'bg-gradient-to-br from-[#E5C99B]/90 via-[#A68256]/55 to-[#F7F0E4]/85'
                  : 'bg-gradient-to-br from-[#DFC59D]/80 via-[#A68256]/38 to-[#FAF7F2]/85'
              } shadow-[0_24px_52px_-16px_rgba(92,70,44,0.34),0_12px_26px_-10px_rgba(28,25,23,0.18),0_0_0_1px_rgba(166,130,86,0.22)] hover:-translate-y-1.5 hover:scale-[1.03] hover:shadow-[0_34px_68px_-14px_rgba(92,70,44,0.44),0_18px_36px_-12px_rgba(28,25,23,0.24),0_0_24px_rgba(197,160,112,0.3),0_0_0_1px_rgba(197,160,112,0.55)]`}
            >
              {/* Inner Rectangular Photo Canvas */}
              <div className="relative w-full h-full rounded-[14.5px] overflow-hidden bg-[#1E1C1A]">
                {/* Smooth Fade + Scale Transition when switching between packages */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={pkg.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.42, ease: LUXURY_EASE }}
                    className="relative w-full h-full"
                  >
                    {primarySrc ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (canOpenLightbox) onOpenLightbox(0);
                        }}
                        disabled={!canOpenLightbox}
                        aria-label={`Xem toàn màn hình ảnh mẫu gói ${pkg.name}`}
                        className={`block w-full h-full relative text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A880] ${
                          canOpenLightbox ? 'cursor-zoom-in' : 'cursor-default'
                        }`}
                      >
                        <img
                          src={
                            failedSrcMap[primarySrc]
                              ? '/placeholder.jpg'
                              : primarySrc
                          }
                          alt={`Gói dịch vụ cưới ${pkg.name} — PlusMoments`}
                          loading={priority ? 'eager' : 'lazy'}
                          decoding="async"
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          onError={() => markImageFailed(primarySrc)}
                          className="w-full h-full object-cover object-[50%_18%] block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/frame:scale-[1.03]"
                        />
                      </button>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-serif italic text-[#A8A29E]">
                        PlusMoments Atelier
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Subtle champagne specular light sweep responding to 3D tilt */}
                <motion.div
                  aria-hidden="true"
                  style={{ x: glareX, y: glareY }}
                  className={`pointer-events-none absolute -inset-6 z-10 transition-opacity duration-500 ${
                    isHovered ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <div
                    className="w-full h-full"
                    style={{
                      background:
                        'radial-gradient(circle at 32% 24%, rgba(250,240,220,0.22) 0%, rgba(250,240,220,0) 54%)',
                    }}
                  />
                </motion.div>

                {/* Subtle bottom gradient for CTA contrast + delicate inner luminous hairline */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#12100E]/55 via-transparent to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10 rounded-[14.5px] ring-1 ring-inset ring-white/25"
                />

                {/* Tier Stamp Top-Left */}
                <span className="absolute top-4 left-4 z-20 px-3 py-1 rounded-full bg-[#12100E]/75 backdrop-blur-md border border-[#D4B996]/40 text-[10px] font-mono uppercase tracking-[0.22em] text-[#FAF7F2] pointer-events-none">
                  {tierCode}
                </span>

                {/* Flagship Badge Top-Right */}
                {badge.type && (
                  <span
                    className={`absolute top-4 right-4 z-20 px-3.5 py-1 rounded-full text-[10px] uppercase tracking-[0.2em] font-semibold backdrop-blur-md pointer-events-none ${
                      badge.type === 'signature'
                        ? 'bg-[#A68256] text-[#FAF7F2] border border-[#E5C99B]/60 shadow-md'
                        : 'bg-[#1C1917]/90 text-[#E5C99B] border border-[#A68256]/55'
                    }`}
                  >
                    {badge.label}
                  </span>
                )}

                {/* Fullscreen Gallery & Cinema Film Trigger Pills Bottom-Right */}
                {(canOpenLightbox || firstVideo) && (
                  <div className="absolute bottom-4 right-4 left-4 z-20 flex flex-wrap items-center justify-end gap-2 pointer-events-none">
                    {firstVideo && onOpenVideo && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenVideo(firstVideo);
                        }}
                        aria-label={`Xem thước phim kỷ niệm gói ${pkg.name}`}
                        className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#A68256]/95 hover:bg-[#8E6D45] border border-[#E5C99B]/60 backdrop-blur-md text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-lg"
                      >
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>Xem Thước Phim</span>
                      </button>
                    )}

                    {canOpenLightbox && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenLightbox(0);
                        }}
                        aria-label={`Xem toàn màn hình ${galleryImages.length} ảnh mẫu gói ${pkg.name}`}
                        className="pointer-events-auto px-3.5 py-2 rounded-full bg-[#141210]/80 hover:bg-[#A68256] border border-[#D4B996]/45 hover:border-[#E5C99B] backdrop-blur-md text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-all duration-300 cursor-pointer shadow-lg"
                      >
                        <Maximize2 className="w-3.5 h-3.5 text-[#D4B996]" />
                        <span>
                          {galleryImages.length > 1
                            ? `Xem ${galleryImages.length} Ảnh Mẫu`
                            : 'Xem Toàn Màn Hình'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default PackageFloatingFrame;
