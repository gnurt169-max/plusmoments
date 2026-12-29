'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import { resolvePackageVideoSources } from '@/lib/video-url';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import {
  QUICK_PREVIEW_CLIP_SECONDS,
  type IndexedComparisonPackage,
  extractPackagePreviewMedia,
  formatComparisonPrice,
  getPackageStyleMeta,
} from '@/lib/package-comparison';

export interface ComparisonQuickPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  activePackageId: string | null;
  comparisonEntries: IndexedComparisonPackage[];
  onSelectPackage: (pkgId: string) => void;
  onConsult: (pkg: PricingPackageData) => void;
  initialTab?: 'photos' | 'video';
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const whole = Math.floor(sec);
  const mins = Math.floor(whole / 60);
  const rem = whole % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

interface QuickClipPlayerProps {
  video: GoogleDriveVideoItem;
  poster?: string;
  packageName: string;
}

/**
 * Trình phát clip xem nhanh (~15 giây mặc định) cho bảng so sánh:
 * - Chỉ khởi tạo và tải dữ liệu khi người dùng mở tab Clip mẫu (lazy-load hoàn toàn)
 * - Ưu tiên HTML5 Range stream kèm chế độ dừng nhẹ ở mốc 15s (có nút xem tiếp trọn vẹn)
 * - Tự động fallback sang iframe an toàn (kèm khiên che nút pop-out Google Drive)
 */
function QuickClipPlayer({ video, poster, packageName }: QuickClipPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [streamAttemptIdx, setStreamAttemptIdx] = useState(0);
  const [forceIframe, setForceIframe] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [allowFullPlayback, setAllowFullPlayback] = useState(false);
  const [reachedPreviewCap, setReachedPreviewCap] = useState(false);

  const resolved = useMemo(
    () => resolvePackageVideoSources(video.driveUrl),
    [video.driveUrl]
  );

  useEffect(() => {
    setStreamAttemptIdx(0);
    setForceIframe(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAllowFullPlayback(false);
    setReachedPreviewCap(false);
  }, [video.driveUrl]);

  const activeHtml5Url =
    !forceIframe && resolved && resolved.videoUrls.length > 0
      ? resolved.videoUrls[streamAttemptIdx] || null
      : null;

  const activeIframeUrl =
    !activeHtml5Url && resolved?.fallbackIframeUrl
      ? resolved.fallbackIframeUrl
      : null;

  const isDriveIframe = Boolean(activeIframeUrl && resolved?.isGoogleDrive);
  const isPortrait = video.aspectRatio === '9:16';

  const handleStreamError = useCallback(() => {
    if (!resolved) return;
    if (streamAttemptIdx + 1 < resolved.videoUrls.length) {
      setStreamAttemptIdx((prev) => prev + 1);
    } else if (resolved.fallbackIframeUrl) {
      setForceIframe(true);
    }
  }, [resolved, streamAttemptIdx]);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (reachedPreviewCap) {
      el.currentTime = 0;
      setReachedPreviewCap(false);
      el.play().catch(() => {});
      return;
    }
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [reachedPreviewCap]);

  const handleReplayShort = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
    setReachedPreviewCap(false);
    el.play().catch(() => {});
  }, []);

  const handleWatchFull = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    setAllowFullPlayback(true);
    setReachedPreviewCap(false);
    el.play().catch(() => {});
  }, []);

  const toggleMute = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  }, []);

  const effectiveCap =
    !allowFullPlayback && duration > QUICK_PREVIEW_CLIP_SECONDS + 1
      ? QUICK_PREVIEW_CLIP_SECONDS
      : duration;

  const progressPct =
    effectiveCap > 0 ? Math.min(100, (currentTime / effectiveCap) * 100) : 0;

  if (!activeHtml5Url && !activeIframeUrl) {
    return (
      <div className="aspect-video w-full rounded-xl bg-[#1C1917] flex items-center justify-center p-6 text-center text-xs text-[#D6D3D1]">
        Không thể tải thước phim mẫu cho gói {packageName}.
      </div>
    );
  }

  return (
    <div
      className={`relative mx-auto overflow-hidden rounded-xl border border-[#A68256]/30 bg-[#141210] shadow-[0_12px_32px_rgba(28,25,23,0.18)] ${
        isPortrait ? 'aspect-[9/16] max-h-[54dvh] w-auto' : 'aspect-video w-full'
      }`}
    >
      {activeHtml5Url ? (
        <div className="relative w-full h-full bg-[#141210] select-none">
          <video
            key={activeHtml5Url}
            ref={videoRef}
            src={activeHtml5Url}
            poster={poster || undefined}
            aria-label={video.title || `Clip mẫu gói ${packageName}`}
            playsInline
            preload="metadata"
            onClick={togglePlay}
            onError={handleStreamError}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration || 0);
            }}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime || 0;
              setCurrentTime(t);
              if (
                !allowFullPlayback &&
                duration > QUICK_PREVIEW_CLIP_SECONDS + 1 &&
                t >= QUICK_PREVIEW_CLIP_SECONDS
              ) {
                e.currentTarget.pause();
                setReachedPreviewCap(true);
              }
            }}
            className="w-full h-full object-contain bg-[#141210] cursor-pointer block"
          />

          {/* Top Left: Preview Duration Tag */}
          <div className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#141210]/75 border border-[#D4B996]/40 backdrop-blur-md text-[10px] font-mono uppercase tracking-[0.14em] text-[#E5C99B]">
            <Film className="w-3 h-3 shrink-0" />
            <span>
              {allowFullPlayback
                ? 'Đang phát trọn vẹn'
                : `Xem nhanh ~${QUICK_PREVIEW_CLIP_SECONDS}s`}
            </span>
          </div>

          {/* Initial Play Button Overlay (before starting) */}
          {!isPlaying && !reachedPreviewCap && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label={`Phát clip mẫu gói ${packageName}`}
              className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors cursor-pointer"
            >
              <span className="w-14 h-14 rounded-full bg-[#A68256]/95 hover:bg-[#8E6D45] border border-[#E5C99B]/70 text-[#FAF7F2] flex items-center justify-center shadow-xl transition-transform hover:scale-105">
                <Play className="w-6 h-6 fill-current translate-x-0.5" />
              </span>
            </button>
          )}

          {/* 15s Preview End Prompt */}
          {reachedPreviewCap && (
            <div className="absolute inset-0 z-20 bg-[#141210]/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4 text-center">
              <p className="font-serif text-sm sm:text-base text-[#FAF7F2]">
                Hết đoạn xem nhanh {QUICK_PREVIEW_CLIP_SECONDS} giây của gói {packageName}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleReplayShort}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/12 hover:bg-white/22 border border-white/25 text-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Phát lại {QUICK_PREVIEW_CLIP_SECONDS}s</span>
                </button>
                <button
                  type="button"
                  onClick={handleWatchFull}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-medium transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Xem tiếp trọn vẹn</span>
                </button>
              </div>
            </div>
          )}

          {/* Compact Bottom Progress & Controls */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-20 px-3 pt-6 pb-2.5 bg-gradient-to-t from-[#0F0E0D]/90 via-[#0F0E0D]/50 to-transparent space-y-1.5"
          >
            <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-[#A68256] rounded-full transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[#FAF7F2]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Tạm dừng clip' : 'Phát clip'}
                  className="w-7 h-7 rounded-full bg-white/15 hover:bg-[#A68256] flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current translate-x-[0.5px]" />
                  )}
                </button>
                <span className="font-mono text-[11px] tabular-nums text-[#FAF7F2]/90">
                  {formatSeconds(currentTime)}
                  {effectiveCap > 0 && (
                    <span className="text-[#D4B996]">
                      {' '}
                      / {formatSeconds(effectiveCap)}
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {!allowFullPlayback && duration > QUICK_PREVIEW_CLIP_SECONDS + 1 && (
                  <button
                    type="button"
                    onClick={handleWatchFull}
                    className="px-2.5 py-1 rounded-full bg-white/12 hover:bg-[#A68256] text-[10px] font-medium text-[#FAF7F2] transition-colors cursor-pointer"
                  >
                    Xem trọn clip
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                  className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
                >
                  {isMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#D6D3D1]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : activeIframeUrl ? (
        <div className="relative w-full h-full bg-black">
          {isDriveIframe && (
            <div
              aria-hidden="true"
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              className="absolute top-0 right-0 z-20 w-14 h-14 bg-[#0F0E0D] pointer-events-auto cursor-default"
            />
          )}
          <iframe
            src={activeIframeUrl}
            title={video.title || `Clip mẫu gói ${packageName}`}
            loading="lazy"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            className="w-full h-full border-0 bg-black block"
          />
        </div>
      ) : null}
    </div>
  );
}

export function ComparisonQuickPreviewModal({
  isOpen,
  onClose,
  activePackageId,
  comparisonEntries,
  onSelectPackage,
  onConsult,
  initialTab = 'photos',
}: ComparisonQuickPreviewModalProps) {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'photos' | 'video'>(initialTab);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  const activeEntry = useMemo(() => {
    if (!activePackageId) return comparisonEntries[0] || null;
    return (
      comparisonEntries.find((entry) => entry.pkg.id === activePackageId) ||
      comparisonEntries[0] ||
      null
    );
  }, [activePackageId, comparisonEntries]);

  const media = useMemo(
    () => (activeEntry ? extractPackagePreviewMedia(activeEntry.pkg) : null),
    [activeEntry]
  );

  const styleMeta = useMemo(
    () =>
      activeEntry
        ? getPackageStyleMeta(activeEntry.pkg, activeEntry.originalIndex)
        : null,
    [activeEntry]
  );

  // Đồng bộ tab hợp lệ mỗi khi mở modal hoặc đổi sang gói khác đang so sánh
  useEffect(() => {
    if (!isOpen || !media) return;
    setActiveImageIdx(0);
    if (activeTab === 'video' && !media.video && media.images.length > 0) {
      setActiveTab('photos');
    } else if (activeTab === 'photos' && media.images.length === 0 && media.video) {
      setActiveTab('video');
    }
  }, [isOpen, activeEntry?.pkg.id, media, activeTab]);

  // Đặt lại initialTab khi modal mở mới
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setActiveImageIdx(0);
    }
  }, [isOpen, initialTab]);

  // Chặn cuộn nền an toàn (tránh xung đột overflow)
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const images = media?.images || [];
  const totalImages = images.length;

  const handlePrevImage = useCallback(() => {
    if (totalImages <= 1) return;
    setActiveImageIdx((prev) => (prev - 1 + totalImages) % totalImages);
  }, [totalImages]);

  const handleNextImage = useCallback(() => {
    if (totalImages <= 1) return;
    setActiveImageIdx((prev) => (prev + 1) % totalImages);
  }, [totalImages]);

  // Hỗ trợ phím ESC đóng modal và mũi tên trái/phải đổi ảnh mẫu
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (activeTab === 'photos' && e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevImage();
      } else if (activeTab === 'photos' && e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextImage();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, activeTab, onClose, handlePrevImage, handleNextImage]);

  if (!mounted || typeof document === 'undefined' || !activeEntry || !media || !styleMeta) {
    return null;
  }

  const { pkg, tierLabel, badge } = activeEntry;
  const formattedPrice = formatComparisonPrice(pkg.price);
  const currentImg = images[activeImageIdx] || images[0] || '';

  const styleToneClass =
    styleMeta.tone === 'cinema'
      ? 'bg-[#1C1917] text-[#E5C99B] border-[#A68256]/55'
      : styleMeta.tone === 'hybrid'
        ? 'bg-[#F7F0E4] text-[#8C6D46] border-[#A68256]/45'
        : 'bg-[#F3EDE4] text-[#57534E] border-[#A68256]/30';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="comparison-quick-preview-modal"
          role="dialog"
          aria-modal="true"
          aria-label={`Xem nhanh sản phẩm mẫu gói ${pkg.name}`}
          data-lenis-prevent
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: LUXURY_EASE }}
          className="fixed inset-0 z-[99998] flex items-center justify-center p-3 sm:p-5"
        >
          {/* Backdrop */}
          <div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 bg-[#141210]/80 backdrop-blur-md cursor-pointer"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.28, ease: LUXURY_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-2xl overflow-hidden bg-[#FAF7F2] border border-[#A68256]/35 shadow-[0_24px_70px_rgba(20,18,16,0.45)]"
          >
            {/* 1. QUICK SWITCHER BAR BETWEEN CURRENTLY COMPARED PACKAGES */}
            {comparisonEntries.length > 1 && (
              <div className="px-4 sm:px-6 pt-3.5 pb-3 bg-[#F3EDE4]/90 border-b border-[#A68256]/20 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 min-w-0">
                  <span className="hidden sm:inline text-[10px] uppercase tracking-[0.16em] font-medium text-[#78716C] shrink-0 mr-1">
                    Chuyển nhanh:
                  </span>
                  {comparisonEntries.map((entry) => {
                    const entryMedia = extractPackagePreviewMedia(entry.pkg);
                    const isCurrent = entry.pkg.id === pkg.id;
                    const entryStyle = getPackageStyleMeta(
                      entry.pkg,
                      entry.originalIndex
                    );

                    return (
                      <button
                        key={entry.pkg.id}
                        type="button"
                        onClick={() => onSelectPackage(entry.pkg.id)}
                        disabled={!entryMedia.hasMedia}
                        aria-current={isCurrent ? 'true' : undefined}
                        title={
                          entryMedia.hasMedia
                            ? `Xem mẫu gói ${entry.pkg.name} — ${entryStyle.styleTag}`
                            : `Gói ${entry.pkg.name} chưa có ảnh/clip mẫu`
                        }
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-all ${
                          isCurrent
                            ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF7F2] shadow-xs cursor-pointer'
                            : !entryMedia.hasMedia
                              ? 'bg-[#FAF7F2]/50 border-[#A68256]/15 text-[#A8A29E] opacity-50 cursor-not-allowed'
                              : 'bg-[#FDFBF7] border-[#A68256]/30 text-[#1C1917] hover:border-[#A68256] hover:bg-[#FAF7F2] cursor-pointer'
                        }`}
                      >
                        <span className="font-mono text-[10px] opacity-75">
                          0{entry.originalIndex + 1}
                        </span>
                        <span className="font-serif text-[12px] sm:text-[13px]">
                          {entry.pkg.name}
                        </span>
                        {entryMedia.video ? (
                          <Film
                            className={`w-3 h-3 shrink-0 ${
                              isCurrent ? 'text-[#E5C99B]' : 'text-[#A68256]'
                            }`}
                          />
                        ) : entryMedia.images.length > 0 ? (
                          <ImageIcon
                            className={`w-3 h-3 shrink-0 ${
                              isCurrent ? 'text-[#E5C99B]' : 'text-[#8C8275]'
                            }`}
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng xem nhanh mẫu (ESC)"
                  className="w-8 h-8 rounded-full bg-[#FDFBF7] hover:bg-[#1C1917] border border-[#A68256]/30 text-[#1C1917] hover:text-[#FAF7F2] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* 2. PACKAGE IDENTITY & STYLE TAG HEADER */}
            <div className="px-4 sm:px-6 py-4 bg-[#FDFBF7] border-b border-[#A68256]/18 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C8275]">
                    {tierLabel}
                  </span>
                  <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917] leading-none">
                    {pkg.name}
                  </h3>
                  {badge.label && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] uppercase tracking-[0.14em] font-semibold ${
                        badge.isLuxury
                          ? 'bg-[#A68256] text-[#FAF7F2]'
                          : 'bg-[#1C1917] text-[#E5C99B]'
                      }`}
                    >
                      {badge.label}
                    </span>
                  )}
                  <span className="text-xs font-medium text-[#57534E]">
                    • {formattedPrice || 'Thiết kế riêng'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] uppercase tracking-[0.14em] font-semibold ${styleToneClass}`}
                  >
                    {styleMeta.styleTag}
                  </span>
                  <span className="text-xs text-[#57534E] font-light">
                    {styleMeta.styleLabel}
                  </span>
                </div>
              </div>

              {/* Media Mode Switcher (Photos vs ~15s Clip) + Close if single entry */}
              <div className="flex items-center gap-2 shrink-0">
                {images.length > 0 && media.video && (
                  <div className="inline-flex p-1 rounded-full bg-[#F3EDE4] border border-[#A68256]/25">
                    <button
                      type="button"
                      onClick={() => setActiveTab('photos')}
                      aria-pressed={activeTab === 'photos'}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                        activeTab === 'photos'
                          ? 'bg-[#1C1917] text-[#FAF7F2]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Ảnh mẫu ({images.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('video')}
                      aria-pressed={activeTab === 'video'}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                        activeTab === 'video'
                          ? 'bg-[#A68256] text-[#FAF7F2]'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Clip ~{QUICK_PREVIEW_CLIP_SECONDS}s</span>
                    </button>
                  </div>
                )}

                {comparisonEntries.length <= 1 && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Đóng xem nhanh mẫu (ESC)"
                    className="w-8 h-8 rounded-full bg-[#F3EDE4] hover:bg-[#1C1917] border border-[#A68256]/30 text-[#1C1917] hover:text-[#FAF7F2] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* 3. SCROLLABLE MEDIA STAGE (LAZY-LOADED PHOTOS OR ~15s CLIP) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {activeTab === 'video' && media.video ? (
                <div className="space-y-3">
                  <QuickClipPlayer
                    video={media.video}
                    poster={images[0] || pkg.coverImage}
                    packageName={pkg.name}
                  />
                  {media.video.title && (
                    <p className="text-xs text-[#57534E] text-center font-serif italic">
                      {media.video.title}
                    </p>
                  )}
                </div>
              ) : images.length > 0 ? (
                <div className="space-y-3.5">
                  {/* Main Representative Photo Frame (Portrait-safe object-[50%_18%]) */}
                  <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#1E1C1A] border border-[#A68256]/25">
                    {currentImg && !failedImages[currentImg] ? (
                      <img
                        key={currentImg}
                        src={currentImg}
                        alt={`Ảnh mẫu ${activeImageIdx + 1}/${totalImages} — Gói ${pkg.name} (${styleMeta.styleTag})`}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [currentImg]: true,
                          }))
                        }
                        className="w-full h-full object-cover object-[50%_18%] block"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#A8A29E] p-6 text-center">
                        <ImageIcon className="w-7 h-7 text-[#A68256]/60" />
                        <span className="text-xs font-serif italic">
                          Đang cập nhật ảnh mẫu cho gói {pkg.name}
                        </span>
                      </div>
                    )}

                    {/* Counter pill */}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#141210]/70 backdrop-blur-md border border-white/15 text-[10px] font-mono tracking-[0.16em] text-[#FAF7F2]">
                      0{activeImageIdx + 1} / 0{totalImages}
                    </span>

                    {/* Quick Jump to Clip pill if package also has a video */}
                    {media.video && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('video')}
                        className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#A68256]/95 hover:bg-[#8E6D45] border border-[#E5C99B]/55 text-[#FAF7F2] text-[10px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer shadow-md"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Xem clip ~{QUICK_PREVIEW_CLIP_SECONDS}s</span>
                      </button>
                    )}

                    {/* Prev / Next arrows */}
                    {totalImages > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={handlePrevImage}
                          aria-label="Ảnh mẫu trước"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#141210]/65 hover:bg-[#A68256] border border-white/20 text-[#FAF7F2] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleNextImage}
                          aria-label="Ảnh mẫu tiếp theo"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#141210]/65 hover:bg-[#A68256] border border-white/20 text-[#FAF7F2] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* 2–3 Representative Thumbnail Strip */}
                  {totalImages > 1 && (
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                      {images.map((imgUrl, idx) => {
                        const isSelected = idx === activeImageIdx;
                        return (
                          <button
                            key={`${pkg.id}-thumb-${idx}`}
                            type="button"
                            onClick={() => setActiveImageIdx(idx)}
                            aria-label={`Xem ảnh mẫu ${idx + 1} của gói ${pkg.name}`}
                            aria-current={isSelected ? 'true' : undefined}
                            className={`relative aspect-[16/10] rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-[#1E1C1A] ${
                              isSelected
                                ? 'border-[#A68256] ring-2 ring-[#A68256]/35 opacity-100'
                                : 'border-transparent opacity-70 hover:opacity-100 hover:border-[#A68256]/50'
                            }`}
                          >
                            <img
                              src={imgUrl}
                              alt={`Ảnh thu nhỏ ${idx + 1} gói ${pkg.name}`}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover object-[50%_18%] block"
                            />
                            <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#141210]/70 text-[9px] font-mono text-[#FAF7F2]">
                              0{idx + 1}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-10 rounded-xl bg-[#FDFBF7] border border-dashed border-[#A68256]/30 text-center space-y-2">
                  <ImageIcon className="w-7 h-7 text-[#A68256]/60 mx-auto" />
                  <p className="font-serif text-sm text-[#57534E] italic">
                    Gói {pkg.name} hiện chưa có ảnh hoặc clip mẫu đính kèm.
                  </p>
                </div>
              )}

              {/* Style Insight Caption */}
              <div className="px-4 py-3 rounded-xl bg-[#FDFBF7] border border-[#A68256]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#57534E]">
                <p className="leading-relaxed font-light">
                  <strong className="font-medium text-[#1C1917]">
                    Phong cách {pkg.name}:
                  </strong>{' '}
                  {pkg.subtitle?.trim() || styleMeta.description}
                </p>
                {comparisonEntries.length > 1 && (
                  <span className="text-[11px] text-[#8C8275] shrink-0 hidden sm:inline">
                    Chọn gói ở thanh trên để đối chiếu trực tiếp
                  </span>
                )}
              </div>
            </div>

            {/* 4. FOOTER ACTION BAR */}
            <div className="px-4 sm:px-6 py-3.5 bg-[#F3EDE4]/85 border-t border-[#A68256]/20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <span className="hidden sm:inline text-[11px] text-[#78716C]">
                Phím ← → đổi ảnh • ESC để đóng
              </span>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-full bg-[#FDFBF7] hover:bg-[#EFE7DB] border border-[#A68256]/35 text-[#1C1917] text-[11px] uppercase tracking-[0.14em] font-medium transition-colors cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onConsult(pkg);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium transition-colors cursor-pointer"
                >
                  <span>Tư Vấn Gói {pkg.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default ComparisonQuickPreviewModal;
