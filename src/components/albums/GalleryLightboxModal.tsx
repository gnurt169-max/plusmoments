'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ProtectedImage } from '@/components/common/ProtectedImage';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Heart,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { GalleryMediaItem } from './AlbumMasonryGallery';

export interface GalleryLightboxModalProps {
  selectedIndex: number;
  validMedia: GalleryMediaItem[];
  albumTitle: string;
  isCurrentLiked: boolean;
  onClose: () => void;
  onSelectIndex: (index: number) => void;
  onToggleLike: (photoId: string, e?: React.MouseEvent) => void;
}

export function GalleryLightboxModal({
  selectedIndex,
  validMedia,
  albumTitle,
  isCurrentLiked,
  onClose,
  onSelectIndex,
  onToggleLike,
}: GalleryLightboxModalProps) {
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);

  // Touch gesture tracking refs
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const lastTapRef = useRef<number>(0);
  const initialPinchDistanceRef = useRef<number | null>(null);
  const thumbnailScrollRef = useRef<HTMLDivElement>(null);

  const currentItem = validMedia[selectedIndex] || validMedia[0];

  const handleNext = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      onSelectIndex((selectedIndex + 1) % validMedia.length);
      setIsZoomed(false);
      setZoomScale(1);
    },
    [selectedIndex, validMedia.length, onSelectIndex]
  );

  const handlePrev = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      onSelectIndex((selectedIndex - 1 + validMedia.length) % validMedia.length);
      setIsZoomed(false);
      setZoomScale(1);
    },
    [selectedIndex, validMedia.length, onSelectIndex]
  );

  // Auto-scroll active thumbnail into center of strip
  useEffect(() => {
    if (thumbnailScrollRef.current) {
      const thumbEl = thumbnailScrollRef.current.children[selectedIndex] as HTMLElement;
      if (thumbEl) {
        window.requestAnimationFrame(() => {
          thumbEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        });
      }
    }
  }, [selectedIndex]);

  // Lock background scroll cleanly while Luxury Lightbox is open
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  // Keyboard navigation (Esc, Left, Right)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, handleNext, handlePrev]);

  // Touch handlers for swipe navigation and double-tap zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      initialPinchDistanceRef.current = Math.hypot(dx, dy);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && initialPinchDistanceRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const currentDist = Math.hypot(dx, dy);
      const ratio = currentDist / initialPinchDistanceRef.current;
      const newScale = Math.min(Math.max(1, ratio), 2.5);
      setZoomScale(newScale);
      setIsZoomed(newScale > 1.1);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (initialPinchDistanceRef.current) {
      initialPinchDistanceRef.current = null;
      if (zoomScale < 1.1) {
        setZoomScale(1);
        setIsZoomed(false);
      }
      return;
    }

    if (!touchStartRef.current) return;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    const dt = Date.now() - touchStartRef.current.time;

    // Detect double tap
    const now = Date.now();
    if (dt < 300 && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      if (now - lastTapRef.current < 350) {
        setIsZoomed((prev) => !prev);
        setZoomScale((prev) => (prev > 1 ? 1 : 2));
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;
    }

    // Detect horizontal swipe (>= 48px)
    if (!isZoomed && Math.abs(dx) >= 48 && Math.abs(dy) < 75 && dt < 450) {
      if (dx < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }

    touchStartRef.current = null;
  };

  if (!currentItem) return null;

  const formattedIndex = String(selectedIndex + 1).padStart(2, '0');
  const formattedTotal = String(validMedia.length).padStart(2, '0');

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`Trình xem ảnh toàn màn hình album: ${albumTitle}`}
      data-lenis-prevent
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: LUXURY_EASE }}
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-50 bg-[#12100E]/96 backdrop-blur-xl flex flex-col justify-between p-2 sm:p-4 select-none touch-pan-y"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between text-[#FAF7F2] z-30 pt-2 px-2 sm:px-5"
      >
        {/* Left: Zero-Padded Counter & Album Title */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <span className="px-3 py-1 rounded-full bg-white/10 border border-[#A68256]/35 backdrop-blur-xs text-[11px] font-mono tracking-wider font-medium text-[#D4B996] shrink-0">
            {formattedIndex} / {formattedTotal}
          </span>
          <span className="text-xs sm:text-sm font-serif font-normal text-[#FAF7F2]/85 truncate max-w-[150px] sm:max-w-md">
            {albumTitle}
          </span>
        </div>

        {/* Right: Actions (Heart Concept, Zoom 1x/2x Toggle, Close) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Heart Button */}
          <button
            type="button"
            onClick={(e) => onToggleLike(currentItem.id, e)}
            aria-label={isCurrentLiked ? 'Bỏ thích ảnh này' : 'Thích ảnh này'}
            title={isCurrentLiked ? 'Xóa khỏi Concept Yêu Thích' : 'Lưu Concept Yêu Thích'}
            className={`p-2 sm:p-2.5 rounded-full transition-all active:scale-90 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12100E] ${
              isCurrentLiked
                ? 'bg-rose-500/20 text-rose-400 border border-rose-400/50'
                : 'bg-white/10 hover:bg-white/20 border border-white/10 text-[#FAF7F2]'
            }`}
          >
            <Heart className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${isCurrentLiked ? 'fill-current' : ''}`} />
          </button>

          {/* Zoom 1x / 2x Toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomed((prev) => !prev);
              setZoomScale((prev) => (prev > 1 ? 1 : 2));
            }}
            aria-label={isZoomed ? 'Thu nhỏ ảnh về 1x' : 'Phóng to ảnh 2x'}
            title={isZoomed ? 'Thu nhỏ (1x)' : 'Phóng to chi tiết (2x)'}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-full border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12100E] ${
              isZoomed
                ? 'bg-[#A68256]/25 border-[#C5A070]/60 text-[#D4B996]'
                : 'bg-white/10 hover:bg-white/20 border-white/10 text-[#FAF7F2]'
            }`}
          >
            {isZoomed ? (
              <ZoomOut className="w-4 h-4 text-[#D4B996]" />
            ) : (
              <ZoomIn className="w-4 h-4" />
            )}
            <span className="text-[11px] font-mono tracking-wide">
              {isZoomed ? '2x' : '1x'}
            </span>
          </button>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem ảnh"
            title="Đóng (ESC)"
            className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-full bg-white/12 hover:bg-white/25 border border-white/15 text-[#FAF7F2] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12100E]"
          >
            <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-widest text-[#FAF7F2]/70">
              ESC
            </span>
            <X className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
          </button>
        </div>
      </div>

      {/* Central Image Viewport with Pinch & Double Tap Zoom */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex-1 flex items-center justify-center py-1 sm:py-2 overflow-hidden"
      >
        {/* Desktop Prev Button */}
        {validMedia.length > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Xem ảnh trước"
            title="Ảnh trước (←)"
            className="hidden md:flex absolute left-3 sm:left-6 z-30 p-3 rounded-full bg-[#1C1917]/75 hover:bg-[#1C1917] border border-[#A68256]/30 hover:border-[#C5A070] text-[#FAF7F2] transition-all backdrop-blur-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12100E]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Uncropped Protected Image with Velvet Scale + Fade Transition */}
        <AnimatePresence mode="wait">
          <motion.button
            key={currentItem.id}
            type="button"
            aria-label={isZoomed ? 'Thu nhỏ ảnh' : 'Phóng to ảnh'}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: zoomScale }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.4, ease: LUXURY_EASE }}
            className="flex items-center justify-center max-h-[75vh] sm:max-h-[80vh] max-w-[94vw] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-offset-2 rounded-sm border-none bg-transparent p-0"
            style={{
              cursor: isZoomed ? 'zoom-out' : 'zoom-in',
            }}
            onClick={() => {
              setIsZoomed((prev) => !prev);
              setZoomScale((prev) => (prev > 1 ? 1 : 2));
            }}
          >
            <ProtectedImage
              src={currentItem.url}
              alt={currentItem.altText || albumTitle}
              priority
              watermark
              watermarkText="PlusMoments Photography"
              wrapperClassName="rounded-sm shadow-2xl flex items-center justify-center"
              imageClassName="max-h-[75vh] sm:max-h-[80vh] max-w-[94vw] w-auto h-auto object-contain"
            />
          </motion.button>
        </AnimatePresence>

        {/* Desktop Next Button */}
        {validMedia.length > 1 && (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Xem ảnh tiếp theo"
            title="Ảnh tiếp theo (→)"
            className="hidden md:flex absolute right-3 sm:right-6 z-30 p-3 rounded-full bg-[#1C1917]/75 hover:bg-[#1C1917] border border-[#A68256]/30 hover:border-[#C5A070] text-[#FAF7F2] transition-all backdrop-blur-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12100E]"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Area: Caption & Horizontal Filmstrip Thumbnail Strip */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="z-30 space-y-2 pt-1 pb-1 max-w-4xl mx-auto w-full"
      >
        {/* Caption / Swipe Tip */}
        <div className="text-center text-xs text-[#E7DFD5] font-light px-4 truncate">
          {currentItem.caption ? (
            <p className="font-serif italic text-[#D4B996]">{currentItem.caption}</p>
          ) : (
            <p className="text-[11px] text-[#A8A29E] tracking-wide">
              Vuốt ngang hoặc dùng phím ← → để đổi ảnh • Chạm đúp để phóng to chi tiết 2x
            </p>
          )}
        </div>

        {/* HORIZONTAL FILMSTRIP THUMBNAIL STRIP */}
        <div
          ref={thumbnailScrollRef}
          className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1.5 px-3 max-w-full justify-start sm:justify-center"
        >
          {validMedia.map((thumb, idx) => (
            <button
              key={thumb.id}
              type="button"
              onClick={() => {
                onSelectIndex(idx);
                setIsZoomed(false);
                setZoomScale(1);
              }}
              aria-label={`Chuyển đến ảnh ${idx + 1}`}
              className={`relative shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-sm overflow-hidden transition-all duration-300 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12100E] ${
                selectedIndex === idx
                  ? 'ring-2 ring-[#C5A070] border-[#D4B996] scale-105 opacity-100'
                  : 'border-white/15 opacity-40 hover:opacity-85'
              }`}
            >
              <img
                src={thumb.url}
                alt=""
                className="w-full h-full object-cover object-[50%_18%] pointer-events-none"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

export default GalleryLightboxModal;

