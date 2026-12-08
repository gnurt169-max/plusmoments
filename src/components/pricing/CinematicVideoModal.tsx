'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import {
  GoogleDriveVideoPlayer,
  extractGoogleDriveFileId,
  type GoogleDriveVideoItem,
} from '@/components/ui/GoogleDriveVideoPlayer';
import { LUXURY_EASE } from '@/lib/motion-tokens';

export interface CinematicVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  video: GoogleDriveVideoItem | null;
  packageName: string;
  coverImage?: string;
  onConsult?: () => void;
}

function getDirectEmbedUrl(rawUrl: string): { type: 'iframe' | 'video' | 'drive'; url: string } {
  const url = (rawUrl || '').trim();

  // 1. Direct MP4 / WebM / MOV video file
  if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url)) {
    return { type: 'video', url };
  }

  // 2. YouTube watch / share / embed URL
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch?.[1]) {
    return {
      type: 'iframe',
      url: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1`,
    };
  }

  // 3. Vimeo URL
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch?.[1]) {
    return {
      type: 'iframe',
      url: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`,
    };
  }

  // 4. Google Drive URL or File ID
  if (extractGoogleDriveFileId(url)) {
    return { type: 'drive', url };
  }

  return { type: 'iframe', url };
}

export function CinematicVideoModal({
  isOpen,
  onClose,
  video,
  packageName,
  coverImage,
  onConsult,
}: CinematicVideoModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Lock body scroll cleanly while Cinema Video Modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Capture Escape key so closing video modal never accidentally closes a parent modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  const cleanPackageName = (packageName || 'BESPOKE').trim();
  const displayTitle = video?.title?.trim()
    ? `${cleanPackageName} — ${video.title.trim()}`
    : `${cleanPackageName} — Thước Phim Kỷ Niệm`;
  const source = video?.driveUrl ? getDirectEmbedUrl(video.driveUrl) : null;

  return createPortal(
    <AnimatePresence>
      {isOpen && video && source && (
        <motion.div
          key="cinematic-video-modal"
          role="dialog"
          aria-modal="true"
          aria-label={displayTitle}
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: LUXURY_EASE }}
          className="fixed inset-0 z-[100000] h-[100dvh] w-full flex flex-col justify-between p-4 sm:p-8 select-none"
        >
          {/* z-0: Cinema-Grade Deep Dark Backdrop (Guaranteed opaque dark contrast in Tailwind v3) */}
          <div
            aria-hidden="true"
            onClick={onClose}
            style={{ backgroundColor: 'rgba(15, 14, 13, 0.96)' }}
            className="fixed inset-0 z-0 bg-[#0F0E0D]/[0.96] backdrop-blur-2xl"
          />

          {/* ============================================================== */}
          {/* z-30: TOP HEADER BAR (SAFE-AREA AWARE, HIGH CONTRAST)          */}
          {/* ============================================================== */}
          <header
            onClick={(e) => e.stopPropagation()}
            className="relative z-30 w-full max-w-4xl mx-auto flex items-center justify-between gap-3 pt-[max(0.25rem,env(safe-area-inset-top))] pb-3 border-b border-white/15"
          >
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full bg-[#A68256] shadow-[0_0_12px_rgba(166,130,86,0.85)] shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#D4B996] font-medium">
                    PLUSMOMENTS FILM
                  </span>
                  <span className="hidden sm:inline-block text-[9px] font-mono uppercase tracking-[0.16em] text-[#E5C99B] bg-[#A68256]/20 border border-[#A68256]/45 px-2 py-0.5 rounded-full">
                    HD 1080P
                  </span>
                </div>
                <h3 className="font-serif text-sm sm:text-lg font-normal text-[#FAF7F2] truncate leading-snug">
                  {displayTitle}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Đóng trình phát video (ESC)"
              title="Đóng trình phát video (ESC)"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </header>

          {/* ============================================================== */}
          {/* z-20: CENTERED 16:9 UNOBSTRUCTED VIDEO PLAYER STAGE            */}
          {/* ============================================================== */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
            className="relative z-20 flex-1 w-full flex items-center justify-center py-3 sm:py-5"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.32, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl mx-auto aspect-video rounded-xl overflow-hidden bg-black border border-white/15 shadow-2xl"
            >
              {source.type === 'video' ? (
                <video
                  src={source.url}
                  poster={coverImage || undefined}
                  controls
                  playsInline
                  autoPlay
                  className="w-full h-full object-contain bg-black block"
                />
              ) : source.type === 'drive' ? (
                <GoogleDriveVideoPlayer
                  video={video}
                  autoMountOnScroll={false}
                  autoPlay={true}
                  coverImage={coverImage}
                  hideWatermarkBadge={true}
                  fillContainer={true}
                  roundedClass="rounded-xl"
                  className="w-full h-full border-0 shadow-none"
                />
              ) : (
                <iframe
                  src={source.url}
                  title={displayTitle}
                  allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                  allowFullScreen
                  className="w-full h-full border-0 bg-black block"
                />
              )}
            </motion.div>
          </div>

          {/* ============================================================== */}
          {/* z-30: FOOTER CAPTION & BESPOKE CONSULTATION CTA                */}
          {/* ============================================================== */}
          <footer
            onClick={(e) => e.stopPropagation()}
            className="relative z-30 w-full max-w-4xl mx-auto flex flex-col items-center gap-3.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <p className="text-xs sm:text-sm text-[#D6D3D1] text-center max-w-md mx-auto leading-relaxed font-light">
              Ở chế độ rạp chiếu phim, bạn có thể dễ dàng tua video, đổi chất lượng HD và chỉnh âm lượng hoặc phóng to toàn màn hình trên thanh công cụ phía dưới.
            </p>

            {onConsult && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                  onConsult();
                }}
                className="luxury-cta-shimmer min-h-[44px] px-6 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] border border-[#E5C99B]/55 text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer"
              >
                <span>✦ Tư Vấn Gói Dịch Vụ Này</span>
              </button>
            )}
          </footer>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default CinematicVideoModal;
