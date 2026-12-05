'use client';

import React, { useState, useEffect, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, Heart, Sparkles } from 'lucide-react';
import { LUXURY_EASE, LUXURY_VIEWPORT } from '@/lib/motion-tokens';
import type { GalleryMediaItem } from '@/components/albums/AlbumMasonryGallery';

const GalleryLightboxModal = dynamic(
  () => import('@/components/albums/GalleryLightboxModal'),
  { ssr: false }
);

export type { GalleryMediaItem };

interface IndexedPhoto {
  item: GalleryMediaItem;
  originalIndex: number;
}

type EditorialRow =
  | { type: 'wide-single'; photo: IndexedPhoto; key: string }
  | { type: 'portrait-solo'; photo: IndexedPhoto; key: string }
  | { type: 'pair'; photos: [IndexedPhoto, IndexedPhoto]; orientation: 'portrait' | 'landscape'; key: string };

function buildEditorialSequence(
  items: IndexedPhoto[],
  mode: 'all' | 'landscape' | 'portrait'
): EditorialRow[] {
  const rows: EditorialRow[] = [];

  if (mode === 'portrait') {
    for (let i = 0; i < items.length; i += 2) {
      if (i + 1 < items.length) {
        rows.push({
          type: 'pair',
          photos: [items[i], items[i + 1]],
          orientation: 'portrait',
          key: `p-pair-${items[i].item.id}-${items[i + 1].item.id}`,
        });
      } else {
        rows.push({
          type: 'portrait-solo',
          photo: items[i],
          key: `p-solo-${items[i].item.id}`,
        });
      }
    }
    return rows;
  }

  if (mode === 'landscape') {
    let preferWide = true;
    let i = 0;
    while (i < items.length) {
      if (preferWide || i + 1 >= items.length) {
        rows.push({
          type: 'wide-single',
          photo: items[i],
          key: `l-wide-${items[i].item.id}`,
        });
        i += 1;
        preferWide = false;
      } else {
        rows.push({
          type: 'pair',
          photos: [items[i], items[i + 1]],
          orientation: 'landscape',
          key: `l-pair-${items[i].item.id}-${items[i + 1].item.id}`,
        });
        i += 2;
        preferWide = true;
      }
    }
    return rows;
  }

  // Default editorial pacing ('all'):
  // Preserves curated photo order, never pairs portrait with landscape,
  // alternates wide landscape spreads with balanced 2-column diptychs.
  let lastWasWideLandscape = false;
  let i = 0;
  while (i < items.length) {
    const curr = items[i];
    const next = items[i + 1];

    if (curr.item.orientation === 'portrait') {
      if (next && next.item.orientation === 'portrait') {
        rows.push({
          type: 'pair',
          photos: [curr, next],
          orientation: 'portrait',
          key: `all-p-pair-${curr.item.id}-${next.item.id}`,
        });
        i += 2;
      } else {
        rows.push({
          type: 'portrait-solo',
          photo: curr,
          key: `all-p-solo-${curr.item.id}`,
        });
        i += 1;
      }
      lastWasWideLandscape = false;
    } else {
      // Landscape photo: open with wide spread, then alternate with landscape diptych if 2 consecutive landscapes
      if (lastWasWideLandscape && next && next.item.orientation === 'landscape') {
        rows.push({
          type: 'pair',
          photos: [curr, next],
          orientation: 'landscape',
          key: `all-l-pair-${curr.item.id}-${next.item.id}`,
        });
        i += 2;
        lastWasWideLandscape = false;
      } else {
        rows.push({
          type: 'wide-single',
          photo: curr,
          key: `all-l-wide-${curr.item.id}`,
        });
        i += 1;
        lastWasWideLandscape = true;
      }
    }
  }

  return rows;
}

interface AlbumLookbookGalleryProps {
  media: GalleryMediaItem[];
  albumTitle: string;
}

export function AlbumLookbookGallery({
  media,
  albumTitle,
}: AlbumLookbookGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [likedPhotos, setLikedPhotos] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [viewFilter, setViewFilter] = useState<'all' | 'landscape' | 'portrait'>('all');

  const validMedia: GalleryMediaItem[] = useMemo(() => {
    return (media || [])
      .filter((item) => Boolean(item && item.url && item.url.trim().length > 0))
      .map((item) => {
        const orientation: 'portrait' | 'landscape' =
          item.orientation ||
          (item.width && item.height && item.height > item.width ? 'portrait' : 'landscape');
        return {
          ...item,
          orientation,
        };
      });
  }, [media]);

  const allIndexed = useMemo<IndexedPhoto[]>(
    () => validMedia.map((item, originalIndex) => ({ item, originalIndex })),
    [validMedia]
  );

  const landscapeIndexed = useMemo(
    () => allIndexed.filter((entry) => entry.item.orientation === 'landscape'),
    [allIndexed]
  );

  const portraitIndexed = useMemo(
    () => allIndexed.filter((entry) => entry.item.orientation === 'portrait'),
    [allIndexed]
  );

  const editorialRows = useMemo(() => {
    if (viewFilter === 'landscape') {
      return buildEditorialSequence(landscapeIndexed, 'landscape');
    }
    if (viewFilter === 'portrait') {
      return buildEditorialSequence(portraitIndexed, 'portrait');
    }
    return buildEditorialSequence(allIndexed, 'all');
  }, [allIndexed, landscapeIndexed, portraitIndexed, viewFilter]);

  // Restore liked photos from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('pm_liked_photos');
      if (saved) {
        setLikedPhotos(JSON.parse(saved));
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2400);
  };

  const toggleLikePhoto = (photoId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setLikedPhotos((prev) => {
      const next = { ...prev, [photoId]: !prev[photoId] };
      try {
        localStorage.setItem('pm_liked_photos', JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      if (next[photoId]) {
        showToast('Đã lưu khung hình vào Concept Yêu Thích');
      } else {
        showToast('Đã gỡ khung hình khỏi danh sách yêu thích');
      }
      return next;
    });
  };

  const likedCountInAlbum = validMedia.filter((m) => likedPhotos[m.id]).length;
  const hasBothOrientations = landscapeIndexed.length > 0 && portraitIndexed.length > 0;

  if (validMedia.length === 0) {
    return (
      <div className="py-20 text-center bg-[#FDFBF7] rounded-xl border border-[#A68256]/20 max-w-3xl mx-auto">
        <p className="font-serif italic text-[#78716C] text-base">
          Bộ ảnh đang được ekip PlusMoments tinh chỉnh ánh sáng và sẽ sớm ra mắt.
        </p>
      </div>
    );
  }

  const renderLookbookFrame = (entry: IndexedPhoto, delay = 0) => {
    const { item, originalIndex } = entry;
    const isLiked = Boolean(likedPhotos[item.id]);
    const frameNumber = String(originalIndex + 1).padStart(2, '0');

    return (
      <motion.figure
        key={item.id}
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={LUXURY_VIEWPORT}
        transition={{ duration: 0.7, delay, ease: LUXURY_EASE }}
        className="group relative"
      >
        {/* Zero-Crop Natural Aspect Frame (w-full h-auto block) */}
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="relative overflow-hidden rounded-sm bg-[#F3EDE4] border border-[#A68256]/20 transition-colors duration-500 group-hover:border-[#A68256]/45"
        >
          <button
            type="button"
            onClick={() => setSelectedIndex(originalIndex)}
            aria-label={`Xem toàn màn hình khung hình ${frameNumber} — ${item.altText || albumTitle}`}
            className="block w-full p-0 m-0 border-none bg-transparent cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] focus-visible:ring-inset"
          >
            <img
              src={item.url}
              alt={item.altText || `${albumTitle} — Khung hình #${originalIndex + 1}`}
              width={item.width || undefined}
              height={item.height || undefined}
              loading={originalIndex < 2 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
              className="w-full h-auto block pointer-events-none select-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
            />

            {/* Subtle editorial veil on hover */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/25 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"
            />

            {/* Subtle bottom-left film watermark */}
            <span
              aria-hidden="true"
              className="pointer-events-none select-none absolute bottom-3 left-3 text-[10px] font-serif tracking-[0.22em] uppercase text-[#FAF7F2]/40 drop-shadow-xs"
            >
              PlusMoments
            </span>

            {/* Bottom-right Fullscreen Expand Pill (never covers center/subject) */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#12100E]/75 backdrop-blur-sm border border-[#C5A070]/40 text-[10px] uppercase tracking-[0.14em] text-[#FAF7F2] opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"
            >
              <Maximize2 className="w-3 h-3 text-[#D4B996]" />
              <span>Xem toàn màn hình</span>
            </span>
          </button>

          {/* Subtle Top-Right Heart Button */}
          <button
            type="button"
            onClick={(e) => toggleLikePhoto(item.id, e)}
            aria-label={isLiked ? 'Bỏ yêu thích khung hình này' : 'Lưu khung hình yêu thích'}
            title={isLiked ? 'Xóa khỏi Concept Yêu Thích' : 'Lưu Concept Yêu Thích'}
            className={`absolute top-3 right-3 z-20 p-2 rounded-full backdrop-blur-sm transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] ${
              isLiked
                ? 'bg-[#12100E]/75 border border-rose-400/50 text-rose-400 opacity-100'
                : 'bg-[#12100E]/55 border border-white/15 text-[#FAF7F2]/90 opacity-0 group-hover:opacity-100 hover:bg-[#12100E]/80'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Delicate Editorial Caption (only if caption exists) */}
        {item.caption && item.caption.trim().length > 0 && (
          <figcaption className="mt-3 text-center font-serif italic text-xs sm:text-[13px] text-[#78716C] tracking-wide px-2">
            {item.caption.trim()}
          </figcaption>
        )}
      </motion.figure>
    );
  };

  return (
    <>
      {/* Subtle Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.3, ease: LUXURY_EASE }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#1C1917]/95 border border-[#C5A070]/40 text-[#FAF7F2] text-xs tracking-wide backdrop-blur-md flex items-center gap-2 pointer-events-none"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D4B996]" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quiet Luxury Lookbook Filter & Status Strip */}
      <div className="max-w-5xl mx-auto mb-8 md:mb-12 flex flex-wrap items-center justify-between gap-4 border-b border-[#A68256]/20 pb-4">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#78716C]">
          <span className="text-[#A68256]">✦</span>
          <span>Lookbook Exhibition</span>
          <span className="text-[#A68256]/40">•</span>
          <span className="font-mono text-[#1C1917]">
            {String(validMedia.length).padStart(2, '0')} Frames
          </span>
          {likedCountInAlbum > 0 && (
            <>
              <span className="text-[#A68256]/40">•</span>
              <span className="inline-flex items-center gap-1 text-[#A68256] font-medium">
                <Heart className="w-3 h-3 fill-current" />
                <span>{likedCountInAlbum} đã lưu</span>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasBothOrientations && (
            <div
              role="tablist"
              aria-label="Lọc bố cục khung hình"
              className="inline-flex items-center p-0.5 rounded-full bg-[#F3EDE4] border border-[#A68256]/20 text-[11px]"
            >
              {(
                [
                  { id: 'all', label: 'Tất Cả' },
                  { id: 'landscape', label: `Ảnh Ngang (${landscapeIndexed.length})` },
                  { id: 'portrait', label: `Ảnh Dọc (${portraitIndexed.length})` },
                ] as const
              ).map((tab) => {
                const active = viewFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setViewFilter(tab.id)}
                    className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1C1917] text-[#FAF7F2] font-medium'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          <span className="hidden sm:inline text-[11px] italic font-serif text-[#78716C]">
            Nhấp ảnh để mở Cinema Lightbox
          </span>
        </div>
      </div>

      {/* Rhythmic Editorial Lookbook Sequence (Zero-Crop w-full h-auto) */}
      <div className="space-y-8 md:space-y-14">
        {editorialRows.map((row) => {
          if (row.type === 'wide-single') {
            return (
              <div key={row.key} className="max-w-4xl lg:max-w-5xl mx-auto">
                {renderLookbookFrame(row.photo, 0)}
              </div>
            );
          }

          if (row.type === 'portrait-solo') {
            return (
              <div key={row.key} className="max-w-2xl mx-auto">
                {renderLookbookFrame(row.photo, 0)}
              </div>
            );
          }

          return (
            <div
              key={row.key}
              className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 items-start"
            >
              {renderLookbookFrame(row.photos[0], 0)}
              {renderLookbookFrame(row.photos[1], 0.08)}
            </div>
          );
        })}
      </div>

      {/* Velvet Cinema Lightbox (Dynamically Loaded) */}
      <AnimatePresence>
        {selectedIndex !== null && (
          <GalleryLightboxModal
            selectedIndex={selectedIndex}
            validMedia={validMedia}
            albumTitle={albumTitle}
            isCurrentLiked={Boolean(
              validMedia[selectedIndex] && likedPhotos[validMedia[selectedIndex].id]
            )}
            onClose={() => setSelectedIndex(null)}
            onSelectIndex={(idx) => setSelectedIndex(idx)}
            onToggleLike={toggleLikePhoto}
          />
        )}
      </AnimatePresence>
    </>
  );
}

export default AlbumLookbookGallery;
