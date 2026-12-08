'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX, Film, AlertCircle } from 'lucide-react';
import { resolvePackageVideoSources } from '@/lib/video-url';

export interface GoogleDriveVideoItem {
  id: string;
  title?: string;
  driveUrl: string;
  aspectRatio?: '16:9' | '9:16';
}

/**
 * Tự động nhận diện và trích xuất File ID từ mọi định dạng link Google Drive phổ biến:
 * - https://drive.google.com/file/d/<FILE_ID>/view...
 * - https://drive.google.com/file/d/<FILE_ID>/preview
 * - https://drive.google.com/open?id=<FILE_ID>
 * - https://drive.google.com/uc?id=<FILE_ID>&export=download
 * - Link trực tiếp hoặc chuỗi ID thuần
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const url = rawUrl.trim();

  // Pattern 1: /file/d/<FILE_ID>/...
  const matchFileD = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (matchFileD && matchFileD[1]) return matchFileD[1];

  // Pattern 2: ?id=<FILE_ID> hoặc &id=<FILE_ID>
  const matchIdParam = url.match(/[?&]id=([a-zA-Z0-9_-]+)/i);
  if (matchIdParam && matchIdParam[1]) return matchIdParam[1];

  // Pattern 3: /d/<FILE_ID>
  const matchD = url.match(/\/d\/([a-zA-Z0-9_-]+)/i);
  if (matchD && matchD[1]) return matchD[1];

  // Pattern 4: Nếu người dùng dán trực tiếp File ID (chuỗi alphanumeric từ 20 ký tự trở lên)
  if (/^[a-zA-Z0-9_-]{20,60}$/.test(url)) {
    return url;
  }

  return null;
}

/**
 * Tạo URL nhúng chuẩn phát video từ Google Drive File ID với đầy đủ thanh điều khiển (seek bar, volume, HD, fullscreen)
 */
export function getGoogleDriveEmbedUrl(
  rawUrlOrId: string,
  options?: { autoPlay?: boolean; hd?: boolean }
): string | null {
  const fileId = extractGoogleDriveFileId(rawUrlOrId);
  if (!fileId) return null;

  const params = new URLSearchParams();
  if (options?.hd !== false) {
    params.set('vq', 'hd1080');
  }
  if (options?.autoPlay) {
    params.set('autoplay', '1');
  }

  const query = params.toString();
  return `https://drive.google.com/file/d/${fileId}/preview${query ? `?${query}` : ''}`;
}

interface GoogleDriveVideoPlayerProps {
  video: GoogleDriveVideoItem;
  coverImage?: string;
  className?: string;
  autoMountOnScroll?: boolean;
  autoPlay?: boolean;
  roundedClass?: string;
  hideWatermarkBadge?: boolean;
  fillContainer?: boolean;
}

/**
 * Trình phát Video Google Drive với Lazy Load qua IntersectionObserver & Khóa cứng khung hình chống CLS
 */
export function GoogleDriveVideoPlayer({
  video,
  coverImage,
  className = '',
  autoMountOnScroll = true,
  autoPlay = false,
  roundedClass = 'rounded-2xl',
  hideWatermarkBadge = false,
  fillContainer = false,
}: GoogleDriveVideoPlayerProps) {
  const [isVisible, setIsVisible] = useState(!autoMountOnScroll || autoPlay);
  const [hasStarted, setHasStarted] = useState(autoPlay);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [useIframeFallback, setUseIframeFallback] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const resolved = useMemo(() => resolvePackageVideoSources(video.driveUrl), [video.driveUrl]);
  const nativeStreamUrl = resolved?.videoUrls?.[0] || null;
  const fallbackIframeUrl = resolved?.fallbackIframeUrl || null;
  const isGoogleDrive = Boolean(resolved?.isGoogleDrive);

  const isPortrait = video.aspectRatio === '9:16';
  const aspectClass = fillContainer
    ? 'w-full h-full'
    : isPortrait
      ? 'aspect-[9/16] max-w-[340px] mx-auto'
      : 'aspect-video w-full';

  // Reset playback state when video source changes
  useEffect(() => {
    setUseIframeFallback(false);
    setHasStarted(autoPlay);
    setIsPlaying(false);
  }, [video.driveUrl, autoPlay]);

  useEffect(() => {
    if (!autoMountOnScroll || isVisible) return;

    const target = containerRef.current;
    if (!target) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.disconnect();
          }
        });
      },
      { rootMargin: '300px 0px', threshold: 0 }
    );

    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [autoMountOnScroll, isVisible]);

  const handleTogglePlay = useCallback(() => {
    if (!hasStarted) {
      setHasStarted(true);
      // Let React mount/play video
      setTimeout(() => {
        videoRef.current?.play().catch(() => {});
      }, 30);
      return;
    }

    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [hasStarted]);

  const handleToggleMute = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  }, []);

  if (!nativeStreamUrl && !fallbackIframeUrl) {
    return (
      <div
        className={`relative ${aspectClass} rounded-2xl bg-[#1C1917] border border-amber-900/30 flex flex-col items-center justify-center p-6 text-center text-stone-400 ${className}`}
      >
        <AlertCircle className="w-8 h-8 text-amber-500/80 mb-2" />
        <p className="text-xs font-medium text-stone-300">Đường dẫn video không hợp lệ</p>
        <p className="text-[11px] text-stone-500 mt-1 max-w-sm">
          Vui lòng kiểm tra lại đường dẫn video và đảm bảo đã bật chia sẻ công khai.
        </p>
      </div>
    );
  }

  const shouldRenderNativeVideo = Boolean(nativeStreamUrl && !useIframeFallback);
  const shouldRenderIframe = Boolean(!shouldRenderNativeVideo && fallbackIframeUrl && (isVisible || hasStarted || autoPlay));

  return (
    <div
      ref={containerRef}
      className={`relative ${roundedClass} overflow-hidden border border-stone-800/80 shadow-md bg-[#141210] transition-all ${aspectClass} ${
        shouldRenderIframe && isGoogleDrive ? 'min-h-[280px]' : ''
      } ${className}`}
    >
      {shouldRenderNativeVideo ? (
        <div className="relative w-full h-full bg-[#141210] select-none group">
          {/* Native HTTP Range-Streamed HTML5 Video (Bright poster from frame 0, never black) */}
          <video
            ref={videoRef}
            src={isVisible || hasStarted || autoPlay ? nativeStreamUrl || undefined : undefined}
            poster={coverImage || undefined}
            aria-label={video.title || 'Thước Phim Kỷ Niệm — PlusMoments'}
            playsInline
            preload="metadata"
            autoPlay={autoPlay}
            onClick={handleTogglePlay}
            onPlay={() => {
              setHasStarted(true);
              setIsPlaying(true);
            }}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onError={() => {
              if (fallbackIframeUrl) {
                setUseIframeFallback(true);
              }
            }}
            className="w-full h-full object-cover bg-[#141210] block brightness-100 cursor-pointer"
          />

          {/* Bright Cover Poster & Center Champagne Gold Play Button before playback starts */}
          {!isPlaying && (
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={`Phát video ${video.title || 'Thước Phim Kỷ Niệm'}`}
              className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center cursor-pointer bg-black/15 hover:bg-black/25 transition-colors"
            >
              {coverImage && !hasStarted && (
                <img
                  src={coverImage}
                  alt={video.title || 'Thước Phim Kỷ Niệm'}
                  className="absolute inset-0 w-full h-full object-cover object-[50%_18%] pointer-events-none"
                  loading="eager"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/55 via-transparent to-transparent"
              />
              <span className="relative z-10 w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#A68256]/95 hover:bg-[#8E6D45] border border-[#E5C99B]/70 backdrop-blur-md flex items-center justify-center text-[#FAF7F2] shadow-[0_12px_36px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform duration-300">
                <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-current translate-x-0.5" />
              </span>
            </button>
          )}

          {/* Compact Inline Playback Controls (Play/Pause + Mute) when started */}
          {hasStarted && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between pointer-events-none"
            >
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Tạm dừng video' : 'Tiếp tục phát video'}
                className="pointer-events-auto w-9 h-9 rounded-full bg-[#141210]/75 hover:bg-[#A68256] border border-white/20 backdrop-blur-md text-[#FAF7F2] flex items-center justify-center transition-colors cursor-pointer shadow-md"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                className="pointer-events-auto w-9 h-9 rounded-full bg-[#141210]/75 hover:bg-[#A68256] border border-white/20 backdrop-blur-md text-[#FAF7F2] flex items-center justify-center transition-colors cursor-pointer shadow-md"
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-[#D6D3D1]" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Fallback Iframe Mode (Only used when Drive direct stream returns HTTP 422 or for YouTube/Vimeo) */}
          {isGoogleDrive && (
            !hideWatermarkBadge ? (
              <div
                className="absolute top-2.5 right-2.5 z-20 pointer-events-auto select-none min-w-[138px] h-9 sm:h-10 px-3.5 rounded-full bg-[#1C1917]/95 border border-[#C5A059]/40 backdrop-blur-md flex items-center justify-center gap-2 shadow-md cursor-default"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                }}
                title="PlusMoments Wedding Film"
                aria-label="PlusMoments Wedding Film"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5C585] shadow-[0_0_8px_#E5C585] shrink-0 animate-pulse" />
                <span className="text-[10px] tracking-[0.22em] uppercase text-[#E5C585] font-medium font-mono whitespace-nowrap">
                  PLUSMOMENTS FILM
                </span>
              </div>
            ) : (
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
                className="absolute top-0 right-0 z-20 w-14 h-14 bg-[#0F0E0D] pointer-events-auto cursor-default"
              />
            )
          )}

          {shouldRenderIframe && fallbackIframeUrl ? (
            <iframe
              src={fallbackIframeUrl}
              title={video.title || 'Video - PlusMoments Film'}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              className={`w-full h-full border-0 ${roundedClass} bg-black block`}
            />
          ) : (
            <button
              type="button"
              onClick={() => setHasStarted(true)}
              className="w-full h-full group cursor-pointer relative flex flex-col items-center justify-center p-6 text-center overflow-hidden"
            >
              {coverImage && (
                <img
                  src={coverImage}
                  alt={video.title || 'Video Thumbnail'}
                  className="absolute inset-0 w-full h-full object-cover object-[50%_18%] opacity-70 group-hover:opacity-85 transition-opacity duration-500"
                  loading="lazy"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent pointer-events-none" />
              <div className="relative z-10 w-14 h-14 rounded-full bg-[#A68256]/95 border border-[#E5C99B]/60 flex items-center justify-center text-white shadow-2xl group-hover:scale-105 transition-transform duration-300">
                <Play className="w-6 h-6 fill-white translate-x-0.5" />
              </div>
            </button>
          )}
        </>
      )}
    </div>
  );
}

interface GoogleDriveVideoListProps {
  videos?: GoogleDriveVideoItem[] | null;
  coverImage?: string;
  className?: string;
}

/**
 * Hiển thị danh sách Video Google Drive phân theo tỷ lệ 16:9 và 9:16
 */
export function GoogleDriveVideoList({
  videos,
  coverImage,
  className = '',
}: GoogleDriveVideoListProps) {
  if (!videos || !Array.isArray(videos) || videos.length === 0) {
    return null;
  }

  // Lọc các video có đường dẫn hợp lệ
  const validVideos = videos.filter((v) => extractGoogleDriveFileId(v.driveUrl) !== null);
  if (validVideos.length === 0) return null;

  const landscapeVideos = validVideos.filter((v) => v.aspectRatio !== '9:16');
  const portraitVideos = validVideos.filter((v) => v.aspectRatio === '9:16');

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 1. Các video ngang 16:9 (Trải rộng toàn cột) */}
      {landscapeVideos.length > 0 && (
        <div className="space-y-6">
          {landscapeVideos.map((video, idx) => (
            <div key={video.id || idx} className="space-y-2">
              {video.title && (
                <div className="flex items-center gap-2 text-stone-700">
                  <Film className="w-4 h-4 text-[#8C6D46]" />
                  <span className="font-serif font-medium text-sm text-stone-900">{video.title}</span>
                </div>
              )}
              <GoogleDriveVideoPlayer video={video} coverImage={coverImage} />
            </div>
          ))}
        </div>
      )}

      {/* 2. Các video dọc 9:16 (Xếp lưới 2 cột gọn gàng) */}
      {portraitVideos.length > 0 && (
        <div className="pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
            {portraitVideos.map((video, idx) => (
              <div key={video.id || idx} className="space-y-2">
                {video.title && (
                  <div className="text-center font-serif font-medium text-xs text-stone-800 line-clamp-1">
                    {video.title}
                  </div>
                )}
                <GoogleDriveVideoPlayer video={video} coverImage={coverImage} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
