'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import { resolvePackageVideoSources } from '@/lib/video-url';
import { LUXURY_EASE } from '@/lib/motion-tokens';

export interface CinematicVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  video: GoogleDriveVideoItem | null;
  packageName: string;
  coverImage?: string;
  onConsult?: () => void;
}

function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const VIRTUAL_DESKTOP_WIDTH = 560;
const VIRTUAL_DESKTOP_HEIGHT = 315; // Exact 16:9 ratio for 560px width

/**
 * Forces Google Drive's /preview iframe to render its clean Desktop bottom control bar
 * on narrow mobile screens (< 560px) by rendering inside a virtual 560x315 box scaled down
 * to fit the actual container width (transform-origin: top left), while preserving the
 * top-right pop-out blocker shield over Google Drive's external [↗] button.
 */
function ScaledDriveFallbackIframe({
  src,
  title,
  isGoogleDrive,
}: {
  src: string;
  title: string;
  isGoogleDrive: boolean;
}) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(VIRTUAL_DESKTOP_WIDTH);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setContainerWidth(w);
    };

    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => measure());
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const shouldVirtualScale = isGoogleDrive && containerWidth > 0 && containerWidth < VIRTUAL_DESKTOP_WIDTH;
  const scale = shouldVirtualScale ? containerWidth / VIRTUAL_DESKTOP_WIDTH : 1;

  return (
    <div ref={wrapperRef} className="relative w-full h-full overflow-hidden bg-black">
      {shouldVirtualScale ? (
        <div
          style={{
            width: `${VIRTUAL_DESKTOP_WIDTH}px`,
            height: `${VIRTUAL_DESKTOP_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
          className="relative bg-black"
        >
          {/* External Google Drive Pop-Out Button ([↗]) Blocker Shield inside 560x315 space */}
          <div
            aria-hidden="true"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
            }}
            className="absolute top-0 right-0 z-20 w-14 h-14 bg-[#0F0E0D] pointer-events-auto cursor-default"
          />

          <iframe
            src={src}
            title={title}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            className="w-full h-full border-0 bg-black block"
          />
        </div>
      ) : (
        <>
          {isGoogleDrive && (
            <div
              aria-hidden="true"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onMouseDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
              }}
              className="absolute top-0 right-0 z-20 w-14 h-14 bg-[#0F0E0D] pointer-events-auto cursor-default"
            />
          )}

          <iframe
            src={src}
            title={title}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            className="w-full h-full border-0 bg-black block"
          />
        </>
      )}
    </div>
  );
}

interface LuxuryHtml5VideoPlayerProps {
  src: string;
  poster?: string;
  title: string;
  onStreamError?: () => void;
}

/**
 * PlusMoments Haute Couture Cinema HUD for direct HTML5 <video> streams
 * (Google Drive direct download stream, .mp4, .webm, Cloudinary, S3, R2):
 * - Zero dark dimming overlay when paused (brightness-100)
 * - Auto-hiding frosted Champagne Gold Play/Pause center button (2s while playing)
 * - Interactive Gold Seekbar (#A68256) with mouse & mobile touch scrubbing + timecode
 * - Mute/Unmute + Fullscreen Landscape neatly inside the 16:9 frame (zero external Drive links)
 */
function LuxuryHtml5VideoPlayer({
  src,
  poster,
  title,
  onStreamError,
}: LuxuryHtml5VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isScrubbingRef = useRef(false);
  const scrubTimeRef = useRef(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubTime, setScrubTime] = useState(0);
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
    }, 2000);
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

  const handleSurfaceClick = useCallback(() => {
    if (!hudVisible && isPlaying) {
      revealHud();
    } else {
      togglePlay();
    }
  }, [hudVisible, isPlaying, revealHud, togglePlay]);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
    revealHud();
  }, [revealHud]);

  const updateBufferedProgress = useCallback((el: HTMLVideoElement) => {
    const dur = el.duration;
    if (!dur || !Number.isFinite(dur) || el.buffered.length === 0) return;
    let maxEnd = 0;
    for (let i = 0; i < el.buffered.length; i++) {
      const end = el.buffered.end(i);
      if (end > maxEnd) maxEnd = end;
    }
    setBufferedPercent(Math.min(100, (maxEnd / dur) * 100));
  }, []);

  const handleSkipBy = useCallback(
    (deltaSeconds: number) => {
      const el = videoRef.current;
      if (!el) return;
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
      const target = Math.max(0, Math.min(dur || el.currentTime + deltaSeconds, el.currentTime + deltaSeconds));
      el.currentTime = target;
      setCurrentTime(target);
      setScrubTime(target);
      scrubTimeRef.current = target;
      revealHud();
    },
    [duration, revealHud]
  );

  const handleScrubStart = useCallback(() => {
    isScrubbingRef.current = true;
    setIsScrubbing(true);
    clearHideTimer();
    setHudVisible(true);
  }, [clearHideTimer]);

  const handleScrubChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const nextTime = Number(e.target.value);
      scrubTimeRef.current = nextTime;
      setScrubTime(nextTime);

      // Keyboard-only interaction (not pointer dragging): commit immediately
      if (!isScrubbingRef.current) {
        const el = videoRef.current;
        if (el) {
          el.currentTime = nextTime;
          setCurrentTime(nextTime);
        }
        revealHud();
      }
    },
    [revealHud]
  );

  const handleScrubCommit = useCallback(() => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    setIsScrubbing(false);

    const el = videoRef.current;
    const targetTime = scrubTimeRef.current;
    if (el && Number.isFinite(targetTime)) {
      el.currentTime = targetTime;
      setCurrentTime(targetTime);
    }
    revealHud();
  }, [revealHud]);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current;
    const videoEl = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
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
          // Orientation lock is optional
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

  const displayedTime = isScrubbing ? scrubTime : currentTime;
  const progressPercent = duration > 0 ? Math.min(100, (displayedTime / duration) * 100) : 0;

  return (
    <div
      ref={containerRef}
      onMouseMove={revealHud}
      onTouchStart={revealHud}
      className="relative w-full h-full bg-black select-none"
    >
      {/* Pure, Un-dimmed HTML5 Video (brightness-100, same-origin Range proxy safe) */}
      <video
        key={src}
        ref={videoRef}
        src={src}
        poster={poster}
        aria-label={title}
        playsInline
        preload="metadata"
        autoPlay
        onClick={handleSurfaceClick}
        onError={() => {
          onStreamError?.();
        }}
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
          updateBufferedProgress(e.currentTarget);
        }}
        onProgress={(e) => {
          updateBufferedProgress(e.currentTarget);
        }}
        onTimeUpdate={(e) => {
          if (!isScrubbingRef.current) {
            setCurrentTime(e.currentTarget.currentTime || 0);
          }
          updateBufferedProgress(e.currentTarget);
        }}
        className="w-full h-full object-contain bg-black block brightness-100 cursor-pointer"
      />

      {/* Center Frosted Champagne Gold Controls: -5s | Play / Pause | +5s (Auto-hides after 2s while playing) */}
      <div
        className={`pointer-events-none absolute inset-0 flex items-center justify-center gap-5 sm:gap-8 transition-opacity duration-300 ${
          hudVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSkipBy(-5);
          }}
          aria-label="Tua lùi 5 giây"
          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#141210]/60 hover:bg-[#A68256] border border-white/20 backdrop-blur-md text-[#FAF7F2] flex flex-col items-center justify-center shadow-lg transition-all duration-200 cursor-pointer active:scale-95 ${
            hudVisible || !isPlaying ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          <span className="text-[9px] font-mono leading-none mt-0.5">-5s</span>
        </button>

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

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSkipBy(5);
          }}
          aria-label="Tua tới 5 giây"
          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#141210]/60 hover:bg-[#A68256] border border-white/20 backdrop-blur-md text-[#FAF7F2] flex flex-col items-center justify-center shadow-lg transition-all duration-200 cursor-pointer active:scale-95 ${
            hudVisible || !isPlaying ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <RotateCw className="w-4 h-4" />
          <span className="text-[9px] font-mono leading-none mt-0.5">+5s</span>
        </button>
      </div>

      {/* Bottom Interactive Gold Seekbar (Pointer-Release Scrubbing + Buffered Track) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute inset-x-0 bottom-0 z-20 px-3 sm:px-4 pt-8 pb-2.5 sm:pb-3 bg-gradient-to-t from-[#0F0E0D]/90 via-[#0F0E0D]/45 to-transparent transition-opacity duration-300 ${
          hudVisible || !isPlaying || isScrubbing ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Interactive Gold Seekbar with Buffered Indicator */}
        <div className="relative w-full h-5 flex items-center mb-1">
          <div className="relative w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
            {/* Buffered video segment */}
            <div
              className="absolute inset-y-0 left-0 bg-white/25 rounded-full transition-[width] duration-200"
              style={{ width: `${bufferedPercent}%` }}
            />
            {/* Played / Scrubbed Gold Progress */}
            <div
              className="absolute inset-y-0 left-0 bg-[#A68256] rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={displayedTime}
            onPointerDown={handleScrubStart}
            onTouchStart={handleScrubStart}
            onMouseDown={handleScrubStart}
            onChange={handleScrubChange}
            onPointerUp={handleScrubCommit}
            onTouchEnd={handleScrubCommit}
            onMouseUp={handleScrubCommit}
            aria-label="Tua tiến trình video"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer touch-none"
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-[#E5C99B] border-2 border-[#141210] shadow-[0_0_10px_rgba(229,201,155,0.85)] transition-transform ${
              isScrubbing ? 'w-4 h-4 scale-110' : 'w-3.5 h-3.5'
            }`}
            style={{ left: `${progressPercent}%` }}
          />
        </div>

        {/* Bottom Tool Row: Play/Pause + Timecode | Mute/Unmute + Fullscreen */}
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
              {formatTimecode(displayedTime)} <span className="text-white/40">/</span>{' '}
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
  const [streamAttemptIndex, setStreamAttemptIndex] = useState(0);
  const [forceIframeFallback, setForceIframeFallback] = useState(false);

  const resolved = useMemo(
    () => (video?.driveUrl ? resolvePackageVideoSources(video.driveUrl) : null),
    [video?.driveUrl]
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset stream attempt state whenever modal opens or video source changes
  useEffect(() => {
    if (isOpen) {
      setStreamAttemptIndex(0);
      setForceIframeFallback(false);
    }
  }, [isOpen, video?.driveUrl]);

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

  const handleDirectStreamError = useCallback(() => {
    if (!resolved) return;
    if (streamAttemptIndex + 1 < resolved.videoUrls.length) {
      setStreamAttemptIndex((prev) => prev + 1);
    } else if (resolved.fallbackIframeUrl) {
      setForceIframeFallback(true);
    }
  }, [resolved, streamAttemptIndex]);

  if (!mounted || typeof document === 'undefined') {
    return null;
  }

  const cleanPackageName = (packageName || 'BESPOKE').trim();
  const displayTitle = video?.title?.trim()
    ? `${cleanPackageName} — ${video.title.trim()}`
    : `${cleanPackageName} — Thước Phim Kỷ Niệm`;

  const activeHtml5Url =
    !forceIframeFallback && resolved && resolved.videoUrls.length > 0
      ? resolved.videoUrls[streamAttemptIndex] || null
      : null;

  const activeIframeUrl =
    !activeHtml5Url && resolved?.fallbackIframeUrl ? resolved.fallbackIframeUrl : null;

  const isDriveIframeFallback = Boolean(activeIframeUrl && resolved?.isGoogleDrive);

  return createPortal(
    <AnimatePresence>
      {isOpen && video && (activeHtml5Url || activeIframeUrl) && (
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
          {/* z-20: CENTERED 16:9 NATIVE STREAM / SAFE FALLBACK STAGE        */}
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
              {activeHtml5Url ? (
                <LuxuryHtml5VideoPlayer
                  src={activeHtml5Url}
                  poster={coverImage}
                  title={displayTitle}
                  onStreamError={handleDirectStreamError}
                />
              ) : activeIframeUrl ? (
                <ScaledDriveFallbackIframe
                  src={activeIframeUrl}
                  title={displayTitle}
                  isGoogleDrive={isDriveIframeFallback}
                />
              ) : null}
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
              Chạm thanh tua bên dưới video để chọn nhanh khoảnh khắc yêu thích, bật âm thanh hoặc xoay ngang toàn màn hình.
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
