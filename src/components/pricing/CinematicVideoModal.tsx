'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
} from 'lucide-react';
import {
  extractGoogleDriveFileId,
  getGoogleDriveEmbedUrl,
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

type ResolvedVideoSource =
  | { type: 'video'; url: string }
  | { type: 'iframe'; url: string };

function resolveVideoSource(rawUrl: string): ResolvedVideoSource | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;

  // 1. Direct HTML5 video streams (.mp4, .webm, .mov, Cloudinary/S3/R2 video URLs)
  if (
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) ||
    /res\.cloudinary\.com\/.+\/video\/upload\//i.test(url)
  ) {
    return { type: 'video', url };
  }

  // 2. YouTube watch / share / embed / shorts URL
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch?.[1]) {
    return {
      type: 'iframe',
      url: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
    };
  }

  // 3. Vimeo URL
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch?.[1]) {
    return {
      type: 'iframe',
      url: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&playsinline=1&title=0&byline=0&portrait=0`,
    };
  }

  // 4. Google Drive URL or File ID -> exact full-frame /preview embed (zero-crop)
  const driveId = extractGoogleDriveFileId(url);
  if (driveId) {
    const embedUrl = getGoogleDriveEmbedUrl(driveId, { autoPlay: true, hd: true });
    if (embedUrl) {
      return { type: 'iframe', url: embedUrl };
    }
  }

  return { type: 'iframe', url };
}

function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface LuxuryHtml5VideoPlayerProps {
  src: string;
  poster?: string;
  title: string;
}

/**
 * PlusMoments Custom Luxury Cinema HUD for direct HTML5 video streams (.mp4/.webm/Cloudinary/S3/R2):
 * - Zero dark dimming overlay when paused (brightness-100)
 * - Auto-hiding frosted Champagne Gold Play/Pause center button (2.5s)
 * - Interactive Gold Seekbar supporting both mouse drag & mobile touch scrubbing + real-time timecode
 * - Mute/Unmute, Playback Speed, and Fullscreen Landscape controls cleanly inside the 16:9 frame
 */
function LuxuryHtml5VideoPlayer({ src, poster, title }: LuxuryHtml5VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHudHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setHudVisible(false);
      }
    }, 2500);
  }, [clearHideTimer]);

  const revealHud = useCallback(() => {
    setHudVisible(true);
    scheduleHudHide();
  }, [scheduleHudHide]);

  useEffect(() => {
    return () => clearHideTimer();
  }, [clearHideTimer]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      revealHud();
    } else {
      el.pause();
      clearHideTimer();
      setHudVisible(true);
    }
  }, [revealHud, clearHideTimer]);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
    revealHud();
  }, [revealHud]);

  const cyclePlaybackRate = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    const rates = [1, 1.25, 1.5, 0.75];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    el.playbackRate = next;
    setPlaybackRate(next);
    revealHud();
  }, [playbackRate, revealHud]);

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const el = videoRef.current;
      if (!el) return;
      const nextTime = Number(e.target.value);
      el.currentTime = nextTime;
      setCurrentTime(nextTime);
      revealHud();
    },
    [revealHud]
  );

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    const videoEl = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!container) return;

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (container.requestFullscreen) {
        await container.requestFullscreen();
        try {
          const orientation = screen.orientation as ScreenOrientation & {
            lock?: (o: string) => Promise<void>;
          };
          if (orientation?.lock) {
            await orientation.lock('landscape');
          }
        } catch {
          // Orientation lock is optional and may be unsupported on desktop/iOS
        }
      } else if (videoEl?.webkitEnterFullscreen) {
        videoEl.webkitEnterFullscreen();
      }
    } catch {
      if (videoEl?.webkitEnterFullscreen) {
        videoEl.webkitEnterFullscreen();
      }
    }
    revealHud();
  }, [revealHud]);

  const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={revealHud}
      onTouchStart={revealHud}
      className="relative w-full h-full bg-black select-none group"
    >
      {/* Pure, Un-dimmed HTML5 Video (brightness-100 even when paused) */}
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        aria-label={title}
        playsInline
        preload="metadata"
        autoPlay
        onClick={togglePlay}
        onPlay={() => {
          setIsPlaying(true);
          scheduleHudHide();
        }}
        onPause={() => {
          setIsPlaying(false);
          clearHideTimer();
          setHudVisible(true);
        }}
        onEnded={() => {
          setIsPlaying(false);
          clearHideTimer();
          setHudVisible(true);
        }}
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime || 0);
        }}
        className="w-full h-full object-contain bg-black block brightness-100 cursor-pointer"
      />

      {/* Center Frosted Champagne Gold Play / Pause Button (Auto-hides after 2.5s while playing) */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${
          hudVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay();
          }}
          aria-label={isPlaying ? 'Tạm dừng video' : 'Phát video'}
          className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#141210]/65 hover:bg-[#A68256] border border-[#D4B996]/60 backdrop-blur-md text-[#FAF7F2] flex items-center justify-center shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition-all duration-300 cursor-pointer active:scale-95 ${
            hudVisible || !isPlaying ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {isPlaying ? (
            <Pause className="w-6 h-6 sm:w-7 sm:h-7 fill-current" />
          ) : (
            <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current translate-x-0.5" />
          )}
        </button>
      </div>

      {/* Bottom Interactive Gold Seekbar & Compact Controls Bar (Always inside 16:9 frame) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-x-0 bottom-0 z-20 px-3 sm:px-4 pt-8 pb-2.5 sm:pb-3 bg-gradient-to-t from-[#0F0E0D]/90 via-[#0F0E0D]/45 to-transparent transition-opacity duration-300 ${
          hudVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Interactive Gold Seekbar */}
        <div className="relative w-full h-5 flex items-center mb-1">
          <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full bg-[#A68256] rounded-full transition-[width] duration-75"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Tua tiến trình video"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#E5C99B] border-2 border-[#141210] shadow-[0_0_10px_rgba(229,201,155,0.85)]"
            style={{ left: `${progressPercent}%` }}
          />
        </div>

        {/* Bottom Tool Row */}
        <div className="flex items-center justify-between gap-2 text-[#FAF7F2]">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#A68256] flex items-center justify-center transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current translate-x-[1px]" />
              )}
            </button>

            <span className="font-mono text-[11px] sm:text-xs tracking-wider text-[#FAF7F2]/90 tabular-nums">
              {formatTimecode(currentTime)} <span className="text-white/40">/</span>{' '}
              <span className="text-[#D4B996]">{formatTimecode(duration)}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-[#D6D3D1]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#FAF7F2]" />
              )}
            </button>

            <button
              type="button"
              onClick={cyclePlaybackRate}
              aria-label={`Tốc độ phát hiện tại ${playbackRate}x`}
              className="h-8 px-2.5 rounded-full bg-white/10 hover:bg-white/20 font-mono text-[11px] text-[#E5C99B] transition-colors cursor-pointer"
            >
              {playbackRate}x
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Phóng to toàn màn hình ngang'}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-[#A68256] flex items-center justify-center transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize className="w-4 h-4" />
              ) : (
                <Maximize className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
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
  const source = video?.driveUrl ? resolveVideoSource(video.driveUrl) : null;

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
          {/* z-0: Cinema-Grade Deep Dark Backdrop (Tailwind v3 Safe) */}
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
          {/* z-20: CENTERED 16:9 ZERO-CROP FULL-FRAME VIDEO STAGE           */}
          {/* ============================================================== */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
            className="relative z-20 flex-1 w-full flex items-center justify-center py-3 sm:py-5"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.32, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl mx-auto aspect-video rounded-2xl overflow-hidden border border-[#A68256]/30 shadow-[0_24px_80px_rgba(0,0,0,0.85)] bg-black"
            >
              {source.type === 'video' ? (
                <LuxuryHtml5VideoPlayer
                  src={source.url}
                  poster={coverImage}
                  title={displayTitle}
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
              Chạm thanh tua bên dưới video để chọn nhanh khoảnh khắc yêu thích, bật HD hoặc xoay ngang toàn màn hình.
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
                <span>✦ TƯ VẤN GÓI DỊCH VỤ NÀY</span>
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
