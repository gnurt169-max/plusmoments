'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Sparkles,
} from 'lucide-react';
import { LUXURY_EASE } from '@/lib/motion-tokens';

export interface CouturePackageLightboxProps {
  isOpen: boolean;
  onClose: () => void;
  images: string[];
  initialIndex?: number;
  packageName: string;
  onIndexChange?: (newIndex: number) => void;
  onConsult?: () => void;
}

function padTwo(n: number): string {
  return String(Math.max(1, n)).padStart(2, '0');
}

export function CouturePackageLightbox({
  isOpen,
  onClose,
  images,
  initialIndex = 0,
  packageName,
  onIndexChange,
  onConsult,
}: CouturePackageLightboxProps) {
  const [mounted, setMounted] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);

  const wasOpenRef = useRef(false);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const total = images.length;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Initialize currentIndex ONLY when transitioning from closed -> open (never reset while browsing)
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const safeIndex =
        total > 0 ? Math.max(0, Math.min(initialIndex, total - 1)) : 0;
      setCurrentIndex(safeIndex);
      setIsZoomed(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialIndex, total]);

  // Clamp index safely if images list shrinks
  useEffect(() => {
    if (total > 0 && currentIndex >= total) {
      setCurrentIndex(0);
    }
  }, [total, currentIndex]);

  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      if (total === 0) return;
      const wrapped = ((nextIndex % total) + total) % total;
      setCurrentIndex(wrapped);
      setIsZoomed(false);
      onIndexChange?.(wrapped);
    },
    [total, onIndexChange]
  );

  const handlePrev = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => {
      const next = (prev - 1 + total) % total;
      onIndexChange?.(next);
      return next;
    });
    setIsZoomed(false);
  }, [total, onIndexChange]);

  const handleNext = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => {
      const next = (prev + 1) % total;
      onIndexChange?.(next);
      return next;
    });
    setIsZoomed(false);
  }, [total, onIndexChange]);

  // Keyboard navigation: ArrowLeft, ArrowRight, Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (isZoomed) {
          setIsZoomed(false);
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, isZoomed, onClose, handlePrev, handleNext]);

  // Adjacent image preloading (index - 1 & index + 1) for 0ms switching latency
  useEffect(() => {
    if (!isOpen || total <= 1 || typeof window === 'undefined') return;
    const prevIdx = (currentIndex - 1 + total) % total;
    const nextIdx = (currentIndex + 1) % total;
    [images[prevIdx], images[nextIdx]].forEach((src) => {
      if (!src) return;
      const preload = new window.Image();
      preload.decoding = 'async';
      preload.src = src;
    });
  }, [isOpen, currentIndex, total, images]);

  // Auto-center active thumbnail in filmstrip
  useEffect(() => {
    if (!isOpen) return;
    const activeThumb = thumbRefs.current[currentIndex];
    if (activeThumb && typeof activeThumb.scrollIntoView === 'function') {
      activeThumb.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [isOpen, currentIndex]);

  if (!mounted || typeof document === 'undefined' || total === 0) {
    return null;
  }

  const activeSrc = images[currentIndex] || images[0];
  const cleanPackageName = (packageName || 'BESPOKE').trim();

  return createPortal(
    <AnimatePresence>
      {isOpen && activeSrc && (
        <motion.div
          key="couture-package-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Trình xem ảnh gói dịch vụ ${cleanPackageName}`}
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: LUXURY_EASE }}
          className="fixed inset-0 z-[99999] flex flex-col justify-between select-none"
        >
          {/* z-0: Dedicated Warm Charcoal Frosted Backdrop */}
          <div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 z-0 bg-[#141210]/95 backdrop-blur-xl cursor-zoom-out"
          />

          {/* ============================================================== */}
          {/* z-30: TOP EDITORIAL HEADER BAR                                 */}
          {/* ============================================================== */}
          <header
            onClick={(e) => e.stopPropagation()}
            className="relative z-30 w-full flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-3 border-b border-white/10 bg-gradient-to-b from-[#141210]/90 to-transparent"
          >
            {/* Left: Editorial Counter (04 / 08) + Champagne Dot + Package Badge */}
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span className="font-mono text-xs sm:text-[13px] tracking-[0.2em] text-[#D4B996] shrink-0">
                {padTwo(currentIndex + 1)} / {padTwo(total)}
              </span>

              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full bg-[#A68256] shrink-0"
              />

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#A68256]/18 border border-[#A68256]/45 text-[#E5C99B] text-[10px] sm:text-[11px] uppercase tracking-[0.18em] font-medium truncate max-w-[160px] sm:max-w-xs">
                <span aria-hidden="true">✦</span>
                <span className="font-serif tracking-[0.14em] truncate">
                  GÓI {cleanPackageName.toUpperCase()}
                </span>
              </span>
            </div>

            {/* Right: Zoom Toggle + In-Lightbox Consult CTA + Close (ESC) */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsZoomed((prev) => !prev);
                }}
                aria-label={isZoomed ? 'Thu nhỏ ảnh về 1x' : 'Phóng to soi chi tiết 1.75x'}
                title={isZoomed ? 'Thu nhỏ (1x)' : 'Phóng to soi chi tiết (1.75x)'}
                className={`min-h-[40px] sm:min-h-[40px] px-3 sm:px-3.5 py-2 rounded-full border text-xs font-medium transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  isZoomed
                    ? 'bg-[#A68256] border-[#E5C99B]/60 text-[#FAF7F2]'
                    : 'bg-white/10 hover:bg-white/18 border-white/15 text-[#FAF7F2]/90'
                }`}
              >
                {isZoomed ? (
                  <ZoomOut className="w-4 h-4 shrink-0" />
                ) : (
                  <ZoomIn className="w-4 h-4 shrink-0 text-[#D4B996]" />
                )}
                <span className="hidden md:inline">
                  {isZoomed ? 'Thu nhỏ 1x' : 'Phóng to'}
                </span>
              </button>

              {onConsult && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                    onConsult();
                  }}
                  className="luxury-cta-shimmer min-h-[40px] px-3.5 sm:px-4 py-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] border border-[#E5C99B]/50 text-[#FAF7F2] text-[10px] sm:text-[11px] uppercase tracking-[0.15em] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 shadow-lg"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FAF7F2] shrink-0 hidden sm:inline" />
                  <span>Tư Vấn Gói Này ✦</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                aria-label="Đóng trình xem ảnh (ESC)"
                className="min-w-[40px] min-h-[40px] px-3 sm:px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <span className="hidden sm:inline text-[#D6D3D1]">Đóng (ESC)</span>
                <X className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </header>

          {/* ============================================================== */}
          {/* z-20 / z-30: MAIN GALLERY STAGE + LEFT / RIGHT CONTROLS        */}
          {/* ============================================================== */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                if (isZoomed) setIsZoomed(false);
                else onClose();
              }
            }}
            className="relative z-20 flex-1 w-full flex items-center justify-center px-3 sm:px-16 lg:px-24 py-3 overflow-hidden"
          >
            {/* Left Navigation Arrow (z-30) */}
            {total > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                aria-label="Ảnh trước (Mũi tên trái)"
                className="absolute left-3 sm:left-6 lg:left-10 z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-[#A68256] border border-white/15 hover:border-[#E5C99B]/60 backdrop-blur-md text-white flex items-center justify-center transition-all duration-300 cursor-pointer shadow-[0_8px_30px_rgba(0,0,0,0.4)] active:scale-95"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* Animated Main Image Container with Swipe & 1.75x Loupe Zoom */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex items-center justify-center max-w-full max-h-full"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${currentIndex}-${activeSrc}`}
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.985 }}
                  transition={{ duration: 0.32, ease: LUXURY_EASE }}
                  drag={isZoomed || total <= 1 ? false : 'x'}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.18}
                  onDragEnd={(_, info) => {
                    if (isZoomed || total <= 1) return;
                    if (info.offset.x <= -52 || info.velocity.x <= -350) {
                      handleNext();
                    } else if (info.offset.x >= 52 || info.velocity.x >= 350) {
                      handlePrev();
                    }
                  }}
                  className="relative flex items-center justify-center touch-pan-y"
                >
                  <img
                    src={activeSrc}
                    alt={`Gói ${cleanPackageName} — Ảnh mẫu ${padTwo(currentIndex + 1)} / ${padTwo(total)}`}
                    draggable={false}
                    loading="eager"
                    decoding="async"
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setIsZoomed((prev) => !prev);
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`max-h-[68dvh] sm:max-h-[74dvh] max-w-[90vw] sm:max-w-[78vw] w-auto h-auto object-contain rounded-xl border border-white/10 shadow-[0_28px_80px_rgba(0,0,0,0.65)] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isZoomed
                        ? 'scale-[1.75] cursor-zoom-out'
                        : 'scale-100 cursor-zoom-in'
                    }`}
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Right Navigation Arrow (z-30) */}
            {total > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
                aria-label="Ảnh tiếp theo (Mũi tên phải)"
                className="absolute right-3 sm:right-6 lg:right-10 z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white/10 hover:bg-[#A68256] border border-white/15 hover:border-[#E5C99B]/60 backdrop-blur-md text-white flex items-center justify-center transition-all duration-300 cursor-pointer shadow-[0_8px_30px_rgba(0,0,0,0.4)] active:scale-95"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* ============================================================== */}
          {/* z-30: AUTO-CENTERED FILMSTRIP THUMBNAILS                       */}
          {/* ============================================================== */}
          {total > 1 && (
            <footer
              onClick={(e) => e.stopPropagation()}
              className="relative z-30 w-full px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-[#141210]/95 via-[#141210]/70 to-transparent"
            >
              <div className="max-w-4xl mx-auto flex items-center justify-start sm:justify-center gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar py-1.5 px-2">
                {images.map((imgUrl, idx) => {
                  const isActive = idx === currentIndex;
                  return (
                    <button
                      key={`${idx}-${imgUrl}`}
                      ref={(el) => {
                        thumbRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        goToIndex(idx);
                      }}
                      aria-label={`Xem ảnh ${padTwo(idx + 1)} / ${padTwo(total)}`}
                      aria-current={isActive ? 'true' : undefined}
                      className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-all duration-300 cursor-pointer ${
                        isActive
                          ? 'border-[#A68256] ring-2 ring-[#A68256]/70 shadow-[0_0_18px_rgba(166,130,86,0.48)] opacity-100 scale-105'
                          : 'border-white/15 opacity-55 hover:opacity-100 hover:border-white/45'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Ảnh thu nhỏ ${padTwo(idx + 1)}`}
                        loading="lazy"
                        draggable={false}
                        className="w-full h-full object-cover object-[50%_18%] pointer-events-none"
                      />
                    </button>
                  );
                })}
              </div>
            </footer>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default CouturePackageLightbox;
