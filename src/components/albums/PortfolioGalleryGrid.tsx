'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Loader2,
  Search,
  SlidersHorizontal,
  MapPin,
  Film,
  RotateCcw,
  X,
} from 'lucide-react';
import { AlbumCard, AlbumCardData } from './AlbumCard';
import {
  normalizeLocationLabel,
  extractNormalizedLocations,
  getShortConceptLabel,
} from '@/lib/album-utils';
import { LUXURY_EASE } from '@/lib/motion-tokens';

interface PortfolioGalleryGridProps {
  albums: AlbumCardData[];
}

/**
 * PortfolioGalleryGrid:
 * - 1-row sticky smart toolbar (Concept tabs left, compact Search + collapsible "Bộ lọc" button right).
 * - Advanced filter drawer (Địa điểm, Video Highlight, Sắp xếp) DEFAULT CLOSED so the first row of wedding
 *   albums renders immediately above the fold on 1280×720 and 1440×900 screens.
 * - Progressive Infinite Loading (12 initial albums, +8 per batch).
 */
export function PortfolioGalleryGrid({ albums }: PortfolioGalleryGridProps) {
  const [selectedConcept, setSelectedConcept] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');
  const [videoOnly, setVideoOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'DEFAULT' | 'TITLE_ASC'>('DEFAULT');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isFilterOpen, setIsFilterOpen] = useState<boolean>(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);

  const [visibleCount, setVisibleCount] = useState<number>(12);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Sync optional initial URL query params (?concept=..., ?location=..., ?video=true)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const c = params.get('concept') || params.get('category');
    const l = params.get('location');
    const v = params.get('video') === 'true';
    if (c && c !== 'Tất Cả') setSelectedConcept(c);
    if (l && l !== 'Tất Cả' && l !== 'Tất Cả Địa Điểm') setSelectedLocation(l);
    if (v) setVideoOnly(true);
  }, []);

  // Pre-compute normalized locations per album
  const albumLocationsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    albums.forEach((album) => {
      map.set(album.id, extractNormalizedLocations(album.location));
    });
    return map;
  }, [albums]);

  // Dynamic Concept tabs derived from real DB albums (deduplicated by short label)
  const conceptsList = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ label: string; value: string }> = [];
    albums.forEach((a) => {
      const raw = a.concept?.trim();
      if (!raw) return;
      const short = getShortConceptLabel(raw);
      const key = short.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ label: short, value: raw });
    });
    return list;
  }, [albums]);

  // Dynamic Locations sorted by album count descending
  const locationsList = useMemo(() => {
    const counts: Record<string, number> = {};
    albums.forEach((album) => {
      const locs = albumLocationsMap.get(album.id) || [];
      locs.forEach((loc) => {
        counts[loc] = (counts[loc] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([loc, count]) => ({ label: loc, count }));
  }, [albums, albumLocationsMap]);

  const hasVideoCount = useMemo(
    () => albums.filter((a) => Boolean(a.videoUrl?.trim())).length,
    [albums]
  );

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (selectedLocation !== 'ALL') count++;
    if (videoOnly) count++;
    if (sortBy !== 'DEFAULT') count++;
    return count;
  }, [selectedLocation, videoOnly, sortBy]);

  const hasAnyActiveFilter = Boolean(
    selectedConcept !== 'ALL' || searchQuery.trim() || activeAdvancedFilterCount > 0
  );

  const updateUrl = (concept: string, location: string, onlyVideo: boolean) => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (concept !== 'ALL') params.set('concept', concept);
    if (location !== 'ALL') params.set('location', location);
    if (onlyVideo) params.set('video', 'true');
    const qs = params.toString();
    window.history.replaceState(null, '', qs ? `/bo-suu-tap?${qs}` : '/bo-suu-tap');
  };

  const handleConceptChange = (value: string) => {
    setSelectedConcept(value);
    updateUrl(value, selectedLocation, videoOnly);
  };

  const handleLocationChange = (value: string) => {
    setSelectedLocation(value);
    updateUrl(selectedConcept, value, videoOnly);
  };

  const handleToggleVideo = () => {
    const next = !videoOnly;
    setVideoOnly(next);
    updateUrl(selectedConcept, selectedLocation, next);
  };

  const resetAllFilters = () => {
    setSelectedConcept('ALL');
    setSelectedLocation('ALL');
    setVideoOnly(false);
    setSortBy('DEFAULT');
    setSearchQuery('');
    updateUrl('ALL', 'ALL', false);
  };

  const filteredAlbums = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = albums.filter((album) => {
      if (selectedConcept !== 'ALL') {
        const c = album.concept?.trim().toLowerCase() || '';
        const sel = selectedConcept.trim().toLowerCase();
        const shortSel = getShortConceptLabel(selectedConcept).trim().toLowerCase();
        const match =
          c === sel || c.includes(sel) || c.includes(shortSel) || sel.includes(c);
        if (!match) return false;
      }

      if (selectedLocation !== 'ALL') {
        const albumLocs = albumLocationsMap.get(album.id) || [];
        const normSel = normalizeLocationLabel(selectedLocation).toLowerCase();
        const match =
          albumLocs.some(
            (loc) => loc.toLowerCase() === normSel || loc.toLowerCase().includes(normSel)
          ) || normalizeLocationLabel(album.location || '').toLowerCase() === normSel;
        if (!match) return false;
      }

      if (videoOnly && !album.videoUrl?.trim()) {
        return false;
      }

      if (q) {
        const haystack = `${album.title || ''} ${album.coupleNames || ''} ${album.concept || ''} ${album.location || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    if (sortBy === 'TITLE_ASC') {
      return [...list].sort((a, b) => (a.title || '').localeCompare(b.title || '', 'vi'));
    }
    return list;
  }, [albums, selectedConcept, selectedLocation, videoOnly, searchQuery, sortBy, albumLocationsMap]);

  // Reset visible count on filter changes
  useEffect(() => {
    setVisibleCount(12);
  }, [selectedConcept, selectedLocation, videoOnly, searchQuery, sortBy]);

  // Progressive infinite loading observer
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredAlbums.length, prev + 8));
        }
      },
      { rootMargin: '450px 0px', threshold: 0.05 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [filteredAlbums.length]);

  const visibleAlbums = useMemo(
    () => filteredAlbums.slice(0, visibleCount),
    [filteredAlbums, visibleCount]
  );

  if (albums.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <div className="text-center py-16 bg-[#FDFBF7] rounded-2xl border border-[#A68256]/20 p-6 sm:p-8 max-w-xl mx-auto space-y-3">
          <h2 className="font-serif text-xl sm:text-2xl text-[#1C1917] font-normal">
            Đang cập nhật các bộ sưu tập mới
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] font-light max-w-md mx-auto">
            Ekip PlusMoments đang cập nhật các bộ ảnh cưới mới nhất. Xin vui lòng quay lại sau ít phút.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="[overflow-anchor:none]">
      {/* =====================================================================
          1. SINGLE-ROW STICKY SMART TOOLBAR (~52px) + COLLAPSIBLE FILTER PANEL
      ====================================================================== */}
      <div className="sticky top-16 z-30 bg-[#FAF7F2]/95 backdrop-blur-xl border-y border-[#A68256]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 min-h-[52px] py-2">
            {/* LEFT: Concept / Style Tabs (Single row, ZERO duplicates) */}
            <nav
              aria-label="Lọc theo phong cách ảnh cưới"
              className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar snap-x min-w-0 py-0.5"
            >
              <button
                type="button"
                onClick={() => handleConceptChange('ALL')}
                className={`shrink-0 snap-start px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedConcept === 'ALL'
                    ? 'bg-[#1C1917] text-[#FAF7F2]'
                    : 'bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E] hover:border-[#A68256] hover:text-[#1C1917]'
                }`}
              >
                Tất Cả ({albums.length})
              </button>

              {conceptsList.map((concept) => {
                const isActive =
                  selectedConcept !== 'ALL' &&
                  (selectedConcept.trim().toLowerCase() === concept.value.trim().toLowerCase() ||
                    selectedConcept.trim().toLowerCase() === concept.label.trim().toLowerCase());
                return (
                  <button
                    key={concept.label}
                    type="button"
                    onClick={() => handleConceptChange(isActive ? 'ALL' : concept.value)}
                    className={`shrink-0 snap-start px-3.5 py-1.5 rounded-full border text-[11px] uppercase tracking-[0.12em] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF7F2]'
                        : 'bg-[#FDFBF7] border-[#A68256]/25 text-[#57534E] hover:border-[#A68256] hover:text-[#1C1917]'
                    }`}
                  >
                    {concept.label}
                  </button>
                );
              })}
            </nav>

            {/* RIGHT: Compact Search + Collapsible "Bộ lọc" Button */}
            <div className="shrink-0 flex items-center gap-2">
              <div className="hidden md:block relative w-44 xl:w-56">
                <Search className="w-3.5 h-3.5 text-[#8C8275] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm cặp đôi, địa điểm..."
                  aria-label="Tìm kiếm bộ sưu tập"
                  className="w-full h-9 pl-8 pr-7 rounded-full bg-[#FDFBF7] border border-[#A68256]/25 text-xs text-[#1C1917] placeholder:text-[#8C8275] focus:outline-none focus:border-[#A68256] transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsMobileSearchOpen((v) => !v)}
                aria-label="Mở ô tìm kiếm"
                aria-expanded={isMobileSearchOpen}
                className={`md:hidden w-9 h-9 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer ${
                  isMobileSearchOpen || searchQuery
                    ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF7F2]'
                    : 'bg-[#FDFBF7] border-[#A68256]/30 text-[#1C1917]'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setIsFilterOpen((v) => !v)}
                aria-expanded={isFilterOpen}
                aria-controls="portfolio-advanced-filter-panel"
                className={`h-9 px-3.5 rounded-full border text-[11px] uppercase tracking-[0.12em] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isFilterOpen || activeAdvancedFilterCount > 0
                    ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF7F2]'
                    : 'bg-[#FDFBF7] border-[#A68256]/30 text-[#1C1917] hover:border-[#A68256]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Bộ lọc{activeAdvancedFilterCount > 0 ? ` (${activeAdvancedFilterCount})` : ''}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile expandable search */}
          <AnimatePresence initial={false}>
            {isMobileSearchOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: LUXURY_EASE }}
                className="md:hidden overflow-hidden"
              >
                <div className="pb-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm theo tên cặp đôi, concept, địa điểm..."
                      className="w-full h-9 pl-9 pr-8 rounded-full bg-[#FDFBF7] border border-[#A68256]/30 text-xs text-[#1C1917] placeholder:text-[#8C8275] focus:outline-none focus:border-[#A68256]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Xóa từ khóa"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* COLLAPSIBLE ADVANCED FILTER DRAWER (Default CLOSED) */}
          <AnimatePresence initial={false}>
            {isFilterOpen && (
              <motion.div
                id="portfolio-advanced-filter-panel"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.28, ease: LUXURY_EASE }}
                className="overflow-hidden border-t border-[#A68256]/15"
              >
                <div className="py-4 space-y-3.5">
                  {/* Locations Row */}
                  {locationsList.length > 0 && (
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#8C8275] font-medium">
                        <MapPin className="w-3.5 h-3.5 text-[#A68256]" />
                        <span>Địa điểm chụp</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleLocationChange('ALL')}
                          className={`px-3 py-1.5 rounded-full text-xs transition-colors cursor-pointer ${
                            selectedLocation === 'ALL'
                              ? 'bg-[#1C1917] text-[#FAF7F2] font-medium'
                              : 'bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E] hover:border-[#A68256]'
                          }`}
                        >
                          Mọi địa điểm
                        </button>
                        {locationsList.map((loc) => {
                          const isActive =
                            selectedLocation.toLowerCase() === loc.label.toLowerCase();
                          return (
                            <button
                              key={loc.label}
                              type="button"
                              onClick={() => handleLocationChange(isActive ? 'ALL' : loc.label)}
                              className={`px-3 py-1.5 rounded-full text-xs transition-colors cursor-pointer inline-flex items-center gap-1 ${
                                isActive
                                  ? 'bg-[#1C1917] text-[#FAF7F2] font-medium'
                                  : 'bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E] hover:border-[#A68256]'
                              }`}
                            >
                              <span>{loc.label}</span>
                              <span className="text-[10px] opacity-70 font-mono">
                                ({loc.count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Secondary Controls: Video Highlight + Sort + Result Count + Reset */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#A68256]/15 text-xs">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {hasVideoCount > 0 && (
                        <button
                          type="button"
                          onClick={handleToggleVideo}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                            videoOnly
                              ? 'bg-[#A68256] border-[#A68256] text-[#FAF7F2]'
                              : 'bg-[#FDFBF7] border-[#A68256]/30 text-[#1C1917] hover:border-[#A68256]'
                          }`}
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>Có Video Highlight ({hasVideoCount})</span>
                        </button>
                      )}

                      <select
                        aria-label="Sắp xếp bộ sưu tập"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as 'DEFAULT' | 'TITLE_ASC')}
                        className="px-3 py-1.5 rounded-full bg-[#FDFBF7] border border-[#A68256]/25 text-xs text-[#1C1917] focus:outline-none focus:border-[#A68256] cursor-pointer"
                      >
                        <option value="DEFAULT">Sắp xếp: Nổi bật &amp; Mới nhất</option>
                        <option value="TITLE_ASC">Sắp xếp: Tên A → Z</option>
                      </select>

                      <span className="text-[#57534E]">
                        Hiển thị <strong className="text-[#1C1917]">{filteredAlbums.length}</strong> / {albums.length} album
                      </span>
                    </div>

                    {hasAnyActiveFilter && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#8C6D46] hover:text-[#1C1917] underline underline-offset-4 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Xóa bộ lọc</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* =====================================================================
          2. PHOTO-FIRST ALBUMS GRID — APPEARS IMMEDIATELY ABOVE THE FOLD
      ====================================================================== */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6 space-y-8">
        {filteredAlbums.length === 0 ? (
          <div className="text-center py-14 bg-[#FDFBF7] rounded-2xl border border-dashed border-[#A68256]/35 p-6 sm:p-8 max-w-xl mx-auto space-y-3">
            <Search className="w-6 h-6 text-[#A68256] mx-auto" />
            <h2 className="font-serif text-xl text-[#1C1917] font-normal">
              Không tìm thấy bộ sưu tập phù hợp
            </h2>
            <p className="text-xs text-[#57534E] font-light">
              Thử đổi từ khóa hoặc xóa bộ lọc để xem toàn bộ {albums.length} bộ sưu tập thực tế.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-5 py-2 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Xem Tất Cả ({albums.length})
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 lg:gap-6 [overflow-anchor:none]">
              {visibleAlbums.map((album, idx) => (
                <div key={album.id} className="h-full">
                  <AlbumCard album={album} priority={idx < 4} idx={idx} />
                </div>
              ))}
            </div>

            {/* PROGRESSIVE INFINITE SENTINEL & STATUS BAR */}
            {visibleCount < filteredAlbums.length && (
              <div ref={sentinelRef} className="pt-4 pb-2 text-center space-y-2.5">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E] text-xs font-mono">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A68256]" />
                  <span>
                    Đang hiển thị <strong>{visibleAlbums.length}</strong> / {filteredAlbums.length} bộ sưu tập
                  </span>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setVisibleCount((prev) => Math.min(filteredAlbums.length, prev + 8))
                    }
                    className="text-xs text-[#1C1917] hover:text-[#A68256] font-medium underline underline-offset-4 cursor-pointer transition-colors"
                  >
                    Tải thêm {Math.min(8, filteredAlbums.length - visibleAlbums.length)} bộ sưu tập
                  </button>
                </div>
              </div>
            )}

            {visibleCount >= filteredAlbums.length && filteredAlbums.length > 8 && (
              <div className="pt-4 pb-2 text-center text-xs text-[#8C8275] font-mono tracking-wide">
                Đã hiển thị trọn vẹn {filteredAlbums.length} bộ sưu tập
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default PortfolioGalleryGrid;
