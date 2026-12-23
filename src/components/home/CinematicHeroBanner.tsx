'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ScrollCue } from '@/components/ui/ScrollCue';
import { EditorialLineReveal, MagneticWrap } from '@/components/motion/LuxuryPrimitives';
import { LUXURY_EASE } from '@/lib/motion-tokens';

export interface HeroStatItem {
  label: string;
  value: string;
}

export interface HeroFloatingAlbum {
  id: string;
  slug: string;
  title: string;
  coupleNames?: string | null;
  coverImage: string;
}

export interface CinematicHeroBannerProps {
  heroBanner?: string;
  heroBadge?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  slides?: string[];
  stats?: HeroStatItem[];
  floatingAlbums?: HeroFloatingAlbum[];
  heroFloatingImages?: string[];
}

interface FloatingSlotConfig {
  desktop: string;
  baseRotation: number;
  swayDuration: string;
  swayDelay: string;
  aspectRatio: string;
  zIndex: string;
  opacityClass?: string;
}

// =============================================================================
// BẢNG TỌA ĐỘ DESKTOP CÓ SAFE ZONE CHỐNG ĐÈ HEADER (top >= 104px) & TRUNG TÂM
// =============================================================================

// MẪU 1: 1 đến 4 ảnh (4 khung lớn đối xứng 2 trái - 2 phải, dưới Header >= 112px)
const SLOTS_4: FloatingSlotConfig[] = [
  {
    desktop: 'top-[112px] lg:top-[120px] left-[3%] lg:left-[4.5%] w-40 lg:w-48 xl:w-60',
    baseRotation: -4.5,
    swayDuration: '5.4s',
    swayDelay: '0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[12]',
  },
  {
    desktop: 'bottom-[9%] lg:bottom-[10%] left-[4%] lg:left-[6%] w-40 lg:w-48 xl:w-60',
    baseRotation: 4.0,
    swayDuration: '5.9s',
    swayDelay: '0.4s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[12]',
  },
  {
    desktop: 'top-[112px] lg:top-[120px] right-[3%] lg:right-[4.5%] w-40 lg:w-48 xl:w-60',
    baseRotation: 4.5,
    swayDuration: '5.6s',
    swayDelay: '0.2s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[12]',
  },
  {
    desktop: 'bottom-[9%] lg:bottom-[10%] right-[4%] lg:right-[6%] w-40 lg:w-48 xl:w-60',
    baseRotation: -4.0,
    swayDuration: '6.1s',
    swayDelay: '0.8s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[12]',
  },
];

// MẪU 2: 5 hoặc 6 ảnh (3 cánh trái + 3 cánh phải xếp tầng so le, giữ Safe Zone Header)
const SLOTS_6: FloatingSlotConfig[] = [
  {
    desktop: 'top-[104px] lg:top-[110px] left-[1.5%] lg:left-[2.5%] w-32 lg:w-42 xl:w-52',
    baseRotation: -4.8,
    swayDuration: '5.4s',
    swayDelay: '0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[12]',
  },
  {
    desktop: 'top-[49%] -translate-y-1/2 left-[9.5%] lg:left-[12%] xl:left-[13.5%] w-28 lg:w-36 xl:w-44',
    baseRotation: 3.0,
    swayDuration: '5.8s',
    swayDelay: '0.4s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  {
    desktop: 'bottom-[6%] left-[1.5%] lg:left-[2.5%] w-34 lg:w-44 xl:w-54',
    baseRotation: 4.5,
    swayDuration: '6.1s',
    swayDelay: '0.8s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[12]',
  },
  {
    desktop: 'top-[104px] lg:top-[110px] right-[1.5%] lg:right-[2.5%] w-32 lg:w-42 xl:w-52',
    baseRotation: 4.8,
    swayDuration: '5.6s',
    swayDelay: '0.3s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[12]',
  },
  {
    desktop: 'top-[49%] -translate-y-1/2 right-[9.5%] lg:right-[12%] xl:right-[13.5%] w-28 lg:w-36 xl:w-44',
    baseRotation: -3.0,
    swayDuration: '6.3s',
    swayDelay: '0.7s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  {
    desktop: 'bottom-[6%] right-[1.5%] lg:right-[2.5%] w-34 lg:w-44 xl:w-54',
    baseRotation: -4.5,
    swayDuration: '5.9s',
    swayDelay: '1.1s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[12]',
  },
];

// MẪU 3: 7–8+ ảnh (4 cánh trái + 4 cánh phải cân xứng, tuyệt đối không chạm Header h-20 & khối tiêu đề trung tâm)
const SLOTS_8_PLUS: FloatingSlotConfig[] = [
  // 0. Cánh trái: Góc trên ngoài (Safe Zone >= 104px dưới Header)
  {
    desktop: 'top-[104px] lg:top-[108px] left-[1.5%] lg:left-[2.2%] xl:left-[2.5%] w-32 lg:w-40 xl:w-48',
    baseRotation: -4.5,
    swayDuration: '5.4s',
    swayDelay: '0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[12]',
  },
  // 1. Cánh trái: Trên trong (so le xuống sâu dưới Header, không đè chữ trung tâm)
  {
    desktop: 'top-[27%] lg:top-[28%] left-[12.5%] lg:left-[14%] xl:left-[15%] w-24 lg:w-32 xl:w-40',
    baseRotation: 3.0,
    swayDuration: '5.8s',
    swayDelay: '0.4s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 2. Cánh trái: Dưới trong (so le)
  {
    desktop: 'bottom-[19%] lg:bottom-[20%] left-[11.5%] lg:left-[13%] xl:left-[14%] w-24 lg:w-32 xl:w-40',
    baseRotation: -2.6,
    swayDuration: '6.2s',
    swayDelay: '0.8s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 3. Cánh trái: Góc dưới ngoài
  {
    desktop: 'bottom-[5%] lg:bottom-[6%] left-[1.5%] lg:left-[2.2%] xl:left-[2.5%] w-34 lg:w-42 xl:w-52',
    baseRotation: 4.5,
    swayDuration: '5.6s',
    swayDelay: '1.1s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[12]',
  },
  // 4. Cánh phải: Góc trên ngoài (Safe Zone >= 104px dưới Header)
  {
    desktop: 'top-[104px] lg:top-[108px] right-[1.5%] lg:right-[2.2%] xl:right-[2.5%] w-32 lg:w-40 xl:w-48',
    baseRotation: 4.5,
    swayDuration: '5.9s',
    swayDelay: '0.3s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[12]',
  },
  // 5. Cánh phải: Trên trong (so le)
  {
    desktop: 'top-[27%] lg:top-[28%] right-[12.5%] lg:right-[14%] xl:right-[15%] w-24 lg:w-32 xl:w-40',
    baseRotation: -3.0,
    swayDuration: '6.3s',
    swayDelay: '0.7s',
    aspectRatio: 'aspect-[4/5]',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 6. Cánh phải: Dưới trong (so le)
  {
    desktop: 'bottom-[19%] lg:bottom-[20%] right-[11.5%] lg:right-[13%] xl:right-[14%] w-24 lg:w-32 xl:w-40',
    baseRotation: 2.6,
    swayDuration: '5.3s',
    swayDelay: '1.0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 7. Cánh phải: Góc dưới ngoài
  {
    desktop: 'bottom-[5%] lg:bottom-[6%] right-[1.5%] lg:right-[2.2%] xl:right-[2.5%] w-34 lg:w-42 xl:w-52',
    baseRotation: -4.5,
    swayDuration: '5.7s',
    swayDelay: '0.2s',
    aspectRatio: 'aspect-[4/3]',
    zIndex: 'z-[12]',
  },
];

const MAX_VISIBLE_HERO_SLOTS = 8;
const WAVE_INTERVAL_MS = 5000; // Chu kỳ 5.0s (trong dải 4.5s - 5.5s)
const WAVE_STAGGER_MS = 160;   // Độ trễ nối tiếp 160ms giữa từng thẻ trong nhóm 4 ảnh
const PRELOAD_TIMEOUT_MS = 3500;

// Hai nhóm sóng chéo cân xứng trái–phải: [0, 2, 5, 7] rồi luân phiên [1, 3, 4, 6]
const WAVE_SLOT_GROUPS: readonly (readonly number[])[] = [
  [0, 2, 5, 7],
  [1, 3, 4, 6],
];

// Cache preload ảnh cấp module để tránh tải trùng lặp nhiều lần
const preloadedUrlCache = new Map<string, Promise<boolean>>();

function preloadHeroImage(url: string): Promise<boolean> {
  if (typeof window === 'undefined' || !url) return Promise.resolve(false);

  const existing = preloadedUrlCache.get(url);
  if (existing) return existing;

  const task = new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      resolve(ok);
    };

    const timeoutId = window.setTimeout(() => finish(true), PRELOAD_TIMEOUT_MS);

    const img = new window.Image();
    img.decoding = 'async';

    const decodeAndResolve = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(true));
      } else {
        finish(true);
      }
    };

    img.onload = decodeAndResolve;
    img.onerror = () => finish(false);
    img.src = url;

    if (img.complete && img.naturalWidth > 0) {
      decodeAndResolve();
    }
  });

  preloadedUrlCache.set(url, task);
  return task;
}

function getFloatingSlot(index: number, totalVisible: number): FloatingSlotConfig {
  if (totalVisible <= 4) {
    return SLOTS_4[index] || SLOTS_4[0];
  }
  if (totalVisible === 5) {
    const mapping5 = [0, 1, 2, 3, 5];
    const slotIdx = mapping5[index] ?? index;
    return SLOTS_6[slotIdx] || SLOTS_6[0];
  }
  if (totalVisible === 6) {
    return SLOTS_6[index] || SLOTS_6[0];
  }
  return SLOTS_8_PLUS[index % MAX_VISIBLE_HERO_SLOTS];
}

function getMobileGridCols(count: number): string {
  if (count <= 2) return 'grid-cols-2 max-w-[260px]';
  if (count === 3) return 'grid-cols-3 max-w-[340px]';
  if (count === 4) return 'grid-cols-2 max-w-[260px]';
  if (count <= 6) return 'grid-cols-3 max-w-[340px]';
  return 'grid-cols-4 max-w-sm';
}

export function CinematicHeroBanner({
  heroBanner,
  heroBadge = 'BESPOKE WEDDING PHOTOGRAPHY & CINEMA',
  heroTitle = 'Nơi Tình Yêu Trở Thành Tác Phẩm Nghệ Thuật',
  heroSubtitle = 'PlusMoments không đơn thuần chụp lại những tư thế, chúng tôi lưu giữ ánh nhìn say đắm, những cái ôm siết chặt và rung cảm thuần khiết nhất của hai bạn trong từng khung hình điện ảnh.',
  slides = [],
  stats,
  floatingAlbums = [],
  heroFloatingImages = [],
}: CinematicHeroBannerProps) {
  const prefersReducedMotion = useReducedMotion();

  // 1. Danh sách Album thật từ PostgreSQL (ưu tiên floatingAlbums, fallback tương thích heroFloatingImages)
  const resolvedFloatingAlbums: HeroFloatingAlbum[] = React.useMemo(() => {
    const seenKeys = new Set<string>();
    const fromAlbums: HeroFloatingAlbum[] = [];

    for (const album of floatingAlbums || []) {
      const slug = album?.slug?.trim();
      const cover = album?.coverImage?.trim();
      if (!slug || !cover) continue;
      const dedupeKey = album.id || slug;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      fromAlbums.push({
        id: album.id || slug,
        slug,
        title: album.title?.trim() || 'Bộ Sưu Tập Cưới',
        coupleNames: album.coupleNames?.trim() || null,
        coverImage: cover,
      });
    }

    if (fromAlbums.length > 0) {
      return fromAlbums;
    }

    const uniqueFallbackUrls = Array.from(
      new Set(
        (heroFloatingImages || [])
          .map((u) => (typeof u === 'string' ? u.trim() : ''))
          .filter(Boolean)
      )
    );
    return uniqueFallbackUrls.map((url, idx) => ({
      id: `fallback-${idx}`,
      slug: '',
      title: `Bộ Sưu Tập Cưới #${idx + 1}`,
      coupleNames: null,
      coverImage: url,
    }));
  }, [floatingAlbums, heroFloatingImages]);

  // 1B. Quản lý 8 vị trí hiển thị + Sóng luân phiên nhóm 4 thẻ có Preload + Khóa riêng từng thẻ khi hover
  const visibleSlotCount = Math.min(resolvedFloatingAlbums.length, MAX_VISIBLE_HERO_SLOTS);
  const [slotAlbumIndices, setSlotAlbumIndices] = useState<number[]>(() =>
    Array.from({ length: visibleSlotCount }, (_, idx) => idx)
  );

  const slotAlbumIndicesRef = useRef<number[]>(slotAlbumIndices);
  slotAlbumIndicesRef.current = slotAlbumIndices;

  // Khóa riêng từng thẻ khách đang rê chuột hoặc focus để không đổi ảnh giữa chừng
  const hoveredSlotsRef = useRef<Set<number>>(new Set());
  const waveTurnRef = useRef(0);
  const nextAlbumCursorRef = useRef(MAX_VISIBLE_HERO_SLOTS);

  const albumListSignature = resolvedFloatingAlbums.map((a) => a.id).join('|');
  useEffect(() => {
    const count = Math.min(resolvedFloatingAlbums.length, MAX_VISIBLE_HERO_SLOTS);
    const initial = Array.from({ length: count }, (_, idx) => idx);
    setSlotAlbumIndices(initial);
    slotAlbumIndicesRef.current = initial;
    waveTurnRef.current = 0;
    nextAlbumCursorRef.current = count;
  }, [albumListSignature, resolvedFloatingAlbums.length]);

  // Preload nhẹ các ảnh ngoài màn hình đầu tiên ngay sau khi mount để chu kỳ sóng đầu tiên mượt 0ms
  useEffect(() => {
    if (resolvedFloatingAlbums.length <= MAX_VISIBLE_HERO_SLOTS) return;
    const warmTimer = window.setTimeout(() => {
      const nextBatch = resolvedFloatingAlbums.slice(
        MAX_VISIBLE_HERO_SLOTS,
        MAX_VISIBLE_HERO_SLOTS + 4
      );
      nextBatch.forEach((album) => {
        void preloadHeroImage(album.coverImage);
      });
    }, 1200);
    return () => window.clearTimeout(warmTimer);
  }, [albumListSignature, resolvedFloatingAlbums]);

  // Chu kỳ Staggered Multi-Card Wave (4 thẻ so le mỗi 5.0s, stagger 160ms, 100% preloaded)
  useEffect(() => {
    const total = resolvedFloatingAlbums.length;
    if (total <= MAX_VISIBLE_HERO_SLOTS) return;
    if (prefersReducedMotion) return;

    const mediaReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (mediaReduced) return;

    let cancelled = false;
    let inFlight = false;
    const staggerTimeouts: number[] = [];

    const runWave = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;

      try {
        const currentSlots = slotAlbumIndicesRef.current;
        if (currentSlots.length < MAX_VISIBLE_HERO_SLOTS) return;

        // Chọn nhóm 4 khe chéo nhau theo lượt: [0, 2, 5, 7] <-> [1, 3, 4, 6]
        const waveSlots = WAVE_SLOT_GROUPS[waveTurnRef.current % WAVE_SLOT_GROUPS.length];
        waveTurnRef.current += 1;

        // Lọc ra các khe không bị hover; giới hạn số khe đổi <= số album đang ẩn để tuyệt đối không lặp
        const availableOffscreenCount = Math.max(0, total - currentSlots.length);
        const maxSwapThisWave = Math.min(waveSlots.length, availableOffscreenCount);
        const eligibleSlots = waveSlots
          .filter((slotIdx) => !hoveredSlotsRef.current.has(slotIdx))
          .slice(0, maxSwapThisWave);

        if (eligibleSlots.length === 0) return;

        // Tuyển chọn ứng viên album mới không trùng với bất kỳ tấm nào đang hiển thị hoặc vừa được đặt chỗ
        const reservedAlbums = new Set<number>(currentSlots);
        const plannedSwaps: Array<{ slotIdx: number; nextAlbumIdx: number; url: string }> = [];

        let cursor = nextAlbumCursorRef.current % total;
        for (const slotIdx of eligibleSlots) {
          let found = -1;
          for (let step = 0; step < total; step++) {
            const candidate = (cursor + step) % total;
            if (!reservedAlbums.has(candidate)) {
              found = candidate;
              cursor = (candidate + 1) % total;
              break;
            }
          }
          if (found === -1) break;
          reservedAlbums.add(found);
          plannedSwaps.push({
            slotIdx,
            nextAlbumIdx: found,
            url: resolvedFloatingAlbums[found].coverImage,
          });
        }
        nextAlbumCursorRef.current = cursor;

        if (plannedSwaps.length === 0) return;

        // Bước 1: Preload + decode toàn bộ ảnh sắp xuất hiện trước khi kích hoạt hiệu ứng chuyển cảnh
        const preloadResults = await Promise.all(
          plannedSwaps.map(async (item) => ({
            ...item,
            loaded: await preloadHeroImage(item.url),
          }))
        );

        if (cancelled) return;

        const readySwaps = preloadResults.filter((item) => item.loaded);
        if (readySwaps.length === 0) return;

        // Bước 2: Kích hoạt chuyển cảnh từng thẻ nối tiếp nhau với độ trễ stagger 160ms
        readySwaps.forEach((swap, orderIdx) => {
          const timeoutId = window.setTimeout(() => {
            if (cancelled) return;
            // Kiểm tra lại hover ngay thời điểm commit để bảo vệ tuyệt đối thẻ khách vừa đưa chuột vào
            if (hoveredSlotsRef.current.has(swap.slotIdx)) return;

            setSlotAlbumIndices((prev) => {
              if (prev.length < MAX_VISIBLE_HERO_SLOTS) return prev;
              // Bảo vệ chống trùng tuyệt đối ngay cả khi có trạng thái bất đồng bộ
              if (prev.includes(swap.nextAlbumIdx)) return prev;
              const next = [...prev];
              next[swap.slotIdx] = swap.nextAlbumIdx;
              return next;
            });
          }, orderIdx * WAVE_STAGGER_MS);

          staggerTimeouts.push(timeoutId);
        });
      } finally {
        inFlight = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void runWave();
    }, WAVE_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      staggerTimeouts.forEach((id) => window.clearTimeout(id));
    };
  }, [resolvedFloatingAlbums, albumListSignature, prefersReducedMotion]);

  const visibleSlotAlbums = slotAlbumIndices
    .map((albumIdx) => resolvedFloatingAlbums[albumIdx])
    .filter((a): a is HeroFloatingAlbum => Boolean(a));

  // 2. ẢNH NỀN HERO BANNER SẮC NÉT (Z-0)
  const backgroundBanner =
    heroBanner?.trim() || (slides && slides.length > 0 ? slides[0]?.trim() : '');

  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6500);

    return () => clearInterval(timer);
  }, [slides.length]);

  // DB-only stats list (no fabricated fallback numbers)
  const statList: HeroStatItem[] = Array.isArray(stats)
    ? stats.filter((s) => s && (s.value?.trim() || s.label?.trim())).slice(0, 3)
    : [];

  const renderTitle = () => {
    const raw = heroTitle?.trim() || 'Nơi Tình Yêu Trở Thành Tác Phẩm Nghệ Thuật';
    const highlightPhrase = 'Tác Phẩm Nghệ Thuật';

    if (raw.includes(highlightPhrase)) {
      const parts = raw.split(highlightPhrase);
      const line1 = (parts[0] || '').trim();
      const line2 = (
        <>
          <span className="italic font-light text-[#E5C585] drop-shadow-[0_2px_12px_rgba(229,197,133,0.35)]">
            {highlightPhrase}
          </span>
          {parts[1] ? ` ${parts[1].trim()}` : ''}
        </>
      );
      return (
        <EditorialLineReveal
          immediate
          delay={0.12}
          lines={line1 ? [line1, line2] : [line2]}
        />
      );
    }

    const words = raw.split(/\s+/);
    if (words.length >= 6) {
      const mid = Math.ceil(words.length / 2);
      return (
        <EditorialLineReveal
          immediate
          delay={0.12}
          lines={[words.slice(0, mid).join(' '), words.slice(mid).join(' ')]}
        />
      );
    }

    return <EditorialLineReveal immediate delay={0.12} lines={[raw]} />;
  };

  return (
    <section className="relative w-full min-h-screen md:h-screen md:min-h-[760px] md:max-h-[1080px] flex flex-col md:justify-center justify-between items-center overflow-x-hidden md:overflow-hidden bg-[#14110F] pt-24 md:pt-24 pb-8 md:pb-8 select-none">
      {/* =========================================================================
          1. CRISP CINEMATIC BACKGROUND LAYER (Z-0) - 100% SẮC NÉT, KHÔNG BLUR
      ========================================================================= */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#14110F] pointer-events-none">
        {backgroundBanner ? (
          <div className="relative w-full h-full will-change-transform animate-luxury-ken-burns">
            <Image
              src={backgroundBanner}
              alt="PlusMoments Luxury Wedding Photography"
              fill
              priority
              unoptimized
              sizes="100vw"
              className="object-cover object-[50%_20%] select-none pointer-events-none"
            />
          </div>
        ) : null}
      </div>

      {/* =========================================================================
          2. REFINED CINEMATIC VIGNETTE & AMBIENT GOLD GLOW (Z-10)
      ========================================================================= */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#14110E]/82 via-[#14110E]/36 to-[#0E0D0B]/55 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#14110E]/75 via-[#14110E]/35 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(212,185,150,0.12)_0%,_transparent_65%)] z-10 pointer-events-none" />

      {/* =========================================================================
          3A. DESKTOP FLOATING & SWAYING ALBUM CARDS (HIDDEN ON MOBILE, MD+ ONLY)
          - Header Safe Zone (top >= 104px): không bao giờ đè logo, menu hay nút Header
          - Đổi nhóm 4 ảnh theo sóng chéo (stagger 160ms) với Preload + Dual-Layer Crossfade
          - Khóa riêng từng thẻ khi khách rê chuột / focus
      ========================================================================= */}
      {visibleSlotAlbums.length > 0 && (
        <div className="hidden md:block absolute inset-0 z-[18] pointer-events-none overflow-hidden">
          {visibleSlotAlbums.map((album, slotIdx) => {
            const slot = getFloatingSlot(slotIdx, visibleSlotAlbums.length);
            const entranceDelay = `${(0.1 + slotIdx * 0.08).toFixed(2)}s`;
            const albumHref = album.slug ? `/bo-suu-tap/${album.slug}` : '/bo-suu-tap';
            const displayLabel = album.coupleNames || album.title;

            return (
              <Link
                key={`float-slot-desk-${slotIdx}`}
                href={albumHref}
                aria-label={`Xem trọn bộ sưu tập ${album.title}`}
                title={`Xem bộ sưu tập: ${album.title}`}
                onMouseEnter={() => {
                  hoveredSlotsRef.current.add(slotIdx);
                }}
                onMouseLeave={() => {
                  hoveredSlotsRef.current.delete(slotIdx);
                }}
                onFocus={() => {
                  hoveredSlotsRef.current.add(slotIdx);
                }}
                onBlur={() => {
                  hoveredSlotsRef.current.delete(slotIdx);
                }}
                className={`hero-float-card group/card block absolute pointer-events-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C585] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14110F] rounded-2xl hover:z-[30] focus-visible:z-[30] ${slot.desktop} ${slot.aspectRatio} ${slot.zIndex} ${slot.opacityClass || ''}`}
                style={{
                  animation: `heroEntrance 0.85s cubic-bezier(0.16, 1, 0.3, 1) ${entranceDelay} forwards`,
                  opacity: 0,
                }}
              >
                {/* Middle Swaying Wrapper: tạm dừng nhẹ nhàng khi hover/focus */}
                <div
                  className="hero-float-sway w-full h-full"
                  style={{
                    animation: `heroGentleSway${slotIdx % 8} ${slot.swayDuration} ease-in-out ${slot.swayDelay} infinite`,
                    transformOrigin: 'center center',
                  }}
                >
                  {/* Luxury Glassmorphic Champagne Bordered Photo Card */}
                  <div className="relative w-full h-full rounded-2xl p-1 sm:p-1.5 bg-white/10 backdrop-blur-md border border-[#C5A059]/40 group-hover/card:border-[#E5C585] group-focus-visible/card:border-[#E5C585] shadow-2xl group-hover/card:shadow-[0_18px_40px_rgba(197,160,89,0.42)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-105 group-focus-visible/card:scale-105 group-hover/card:brightness-[1.06] overflow-hidden">
                    <div className="relative w-full h-full rounded-xl overflow-hidden bg-[#1A1614]">
                      {/* Dual-Layer Crossfade + Motion (Enter 850ms / Exit 750ms, Zero Flash, Rotation-Safe) */}
                      <AnimatePresence mode="sync" initial={false}>
                        <motion.div
                          key={album.id}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, scale: 1.06, y: 10, filter: 'blur(4px)' }
                          }
                          animate={{
                            opacity: 1,
                            scale: 1,
                            y: 0,
                            filter: 'blur(0px)',
                            transition: {
                              duration: prefersReducedMotion ? 0.25 : 0.85,
                              ease: LUXURY_EASE,
                            },
                          }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : {
                                  opacity: 0,
                                  scale: 0.96,
                                  y: -8,
                                  filter: 'blur(4px)',
                                  transition: {
                                    duration: 0.75,
                                    ease: LUXURY_EASE,
                                  },
                                }
                          }
                          style={{ willChange: 'transform, opacity' }}
                          className="absolute inset-0"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={album.coverImage}
                            alt={`Bộ sưu tập cưới ${album.title} — PlusMoments`}
                            decoding="async"
                            draggable={false}
                            className="w-full h-full object-cover object-[50%_18%] select-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-[1.06]"
                          />
                        </motion.div>
                      </AnimatePresence>

                      {/* Lớp phủ tối mỏng tinh tế ở cạnh dưới để nổi bật tên Album khi hover */}
                      <div className="absolute inset-0 z-10 bg-gradient-to-t from-[#14110E]/88 via-[#14110E]/20 to-transparent opacity-45 group-hover/card:opacity-100 group-focus-visible/card:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none" />

                      {/* Nhãn tên Album & mũi tên nhỏ → ở cạnh dưới khi di chuột */}
                      <div className="absolute inset-x-0 bottom-0 z-20 px-2.5 py-2.5 sm:px-3 sm:py-3 flex items-center justify-between gap-1.5 translate-y-2 opacity-0 group-hover/card:translate-y-0 group-hover/card:opacity-100 group-focus-visible/card:translate-y-0 group-focus-visible/card:opacity-100 transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none">
                        <span className="font-serif text-[12px] xl:text-[13px] font-normal text-[#FAF7F2] leading-tight truncate drop-shadow-sm">
                          {displayLabel}
                        </span>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[#E5C585] shrink-0 group-hover/card:translate-x-0.5 transition-transform duration-300"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* =========================================================================
          4. CENTER SOFT RADIAL BACKDROP (Z-[15]) - BẢO VỆ ĐỘ TƯƠNG PHẢN CHỮ DESKTOP
      ========================================================================= */}
      <div className="hidden md:block absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(18,16,14,0.78)_0%,rgba(18,16,14,0.35)_55%,transparent_100%)] z-[15] pointer-events-none" />

      {/* =========================================================================
          5. CENTER CONTENT AREA: BADGE, GRAND TITLE, DESCRIPTIONS, CTAS & MOBILE SHOWCASE (Z-[25])
      ========================================================================= */}
      <div className="relative z-[25] pointer-events-none max-w-3xl mx-auto px-4 sm:px-5 text-center flex flex-col items-center my-auto w-full">
        {/* 1. Tagline Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#C5A059]/40 bg-black/60 backdrop-blur-md mb-4 sm:mb-6 shadow-md">
          <span className="text-[10px] sm:text-[11px] font-sans tracking-[0.22em] text-[#E5C585] uppercase font-semibold">
            {heroBadge}
          </span>
        </div>

        {/* 2. Grand Editorial Display Serif Title (leading-[1.12]) */}
        <div className="min-h-[70px] sm:min-h-[140px] flex items-center justify-center mb-4 sm:mb-6">
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-normal text-[#FAF7F2] tracking-tight leading-[1.12] drop-shadow-[0_4px_22px_rgba(20,17,14,0.75)]">
            {renderTitle()}
          </h1>
        </div>

        {/* 3. Emotional Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.32, ease: LUXURY_EASE }}
          className="max-w-xl text-stone-200 font-sans text-xs sm:text-[15px] font-light leading-relaxed mb-6 sm:mb-10 drop-shadow-md px-2"
        >
          {heroSubtitle}
        </motion.p>

        {/* 4. Dual Call To Action */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.44, ease: LUXURY_EASE }}
          className="pointer-events-auto flex flex-col sm:flex-row items-center gap-3 sm:gap-4 mb-7 sm:mb-10 w-full sm:w-auto"
        >
          <MagneticWrap maxOffset={4} className="w-full sm:w-auto">
            <Link
              href="/bo-suu-tap"
              className="luxury-cta-shimmer group relative w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#A68256] hover:bg-[#8E6D43] text-white text-xs uppercase tracking-[0.18em] font-semibold transition-all duration-400 border border-[#E5C585]/55 shadow-[0_12px_32px_rgba(166,130,86,0.38)] hover:shadow-[0_16px_40px_rgba(197,160,112,0.5)] cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Khám Phá Bộ Sưu Tập</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#FAF7F2] group-hover:translate-x-1 transition-transform duration-300" />
            </Link>
          </MagneticWrap>

          <MagneticWrap maxOffset={3} className="w-full sm:w-auto">
            <Link
              href="#tu-van"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-[#FAF7F2]/10 hover:bg-[#FAF7F2]/20 backdrop-blur-md border border-[#D4B996]/55 hover:border-[#FAF7F2] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium transition-all duration-300 cursor-pointer shadow-md text-center"
            >
              Đặt Lịch Tư Vấn Riêng
            </Link>
          </MagneticWrap>
        </motion.div>

        {/* 5. Balanced 3-Column Glassmorphic Social Proof Bar (DB-driven only) */}
        {statList.length > 0 && (
          <div className="pointer-events-auto w-full max-w-xl mx-auto bg-black/50 backdrop-blur-md border border-white/15 rounded-2xl py-3 sm:py-3.5 px-2 shadow-2xl">
            <div
              className={`grid ${
                statList.length === 1
                  ? 'grid-cols-1'
                  : statList.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-3'
              } divide-x divide-white/15 text-center`}
            >
              {statList.map((stat, idx) => (
                <div key={`${stat.label}-${idx}`} className="px-2">
                  <div
                    className={`font-serif text-lg sm:text-2xl font-light tracking-wide ${
                      idx === statList.length - 1 ? 'text-[#E5C585]' : 'text-white'
                    }`}
                  >
                    {stat.value}
                  </div>
                  <div className="text-[9px] sm:text-[11px] tracking-wider uppercase text-stone-300/90 font-medium mt-0.5 truncate">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =========================================================================
            6. MOBILE ARTFUL ALBUM SHOWCASE (BLOCK MD:HIDDEN)
        ========================================================================= */}
        {visibleSlotAlbums.length > 0 && (
          <div className="pointer-events-auto block md:hidden w-full max-w-sm sm:max-w-md mx-auto mt-6 mb-2 z-20">
            <div className="flex items-center justify-center gap-2 mb-3">
              <div className="h-px w-6 bg-[#C5A059]/40" />
              <span className="text-[10px] font-sans uppercase tracking-[0.2em] text-[#E5C585] font-semibold">
                Chạm Ảnh Để Xem Trọn Bộ ({resolvedFloatingAlbums.length} Album)
              </span>
              <div className="h-px w-6 bg-[#C5A059]/40" />
            </div>

            <div className={`grid gap-2.5 mx-auto ${getMobileGridCols(visibleSlotAlbums.length)}`}>
              {visibleSlotAlbums.map((album, slotIdx) => {
                const entranceDelay = `${(0.1 + slotIdx * 0.08).toFixed(2)}s`;
                const swayDuration = `${(5.0 + (slotIdx % 4) * 0.4).toFixed(1)}s`;
                const swayDelay = `${((slotIdx % 5) * 0.25).toFixed(2)}s`;
                const albumHref = album.slug ? `/bo-suu-tap/${album.slug}` : '/bo-suu-tap';
                const displayLabel = album.coupleNames || album.title;

                return (
                  <Link
                    key={`mobile-slot-${slotIdx}`}
                    href={albumHref}
                    aria-label={`Xem trọn bộ sưu tập ${album.title}`}
                    onTouchStart={() => hoveredSlotsRef.current.add(slotIdx)}
                    onTouchEnd={() => hoveredSlotsRef.current.delete(slotIdx)}
                    className="hero-float-card group/mcard block relative aspect-[3/4] min-h-[44px] rounded-xl p-1 bg-white/10 backdrop-blur-sm border border-[#C5A059]/35 active:border-[#E5C585] shadow-lg overflow-hidden cursor-pointer touch-manipulation"
                    style={{
                      animation: `heroEntrance 0.7s cubic-bezier(0.16, 1, 0.3, 1) ${entranceDelay} forwards`,
                      opacity: 0,
                    }}
                  >
                    <div
                      className="hero-float-sway w-full h-full relative rounded-lg overflow-hidden bg-[#1A1614]"
                      style={{
                        animation: `heroGentleSway${slotIdx % 8} ${swayDuration} ease-in-out ${swayDelay} infinite`,
                        transformOrigin: 'center center',
                      }}
                    >
                      <AnimatePresence mode="sync" initial={false}>
                        <motion.div
                          key={album.id}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, scale: 1.05, y: 6 }
                          }
                          animate={{
                            opacity: 1,
                            scale: 1,
                            y: 0,
                            transition: {
                              duration: prefersReducedMotion ? 0.2 : 0.8,
                              ease: LUXURY_EASE,
                            },
                          }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : {
                                  opacity: 0,
                                  scale: 0.97,
                                  y: -5,
                                  transition: { duration: 0.7, ease: LUXURY_EASE },
                                }
                          }
                          style={{ willChange: 'transform, opacity' }}
                          className="absolute inset-0"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={album.coverImage}
                            alt={`Bộ sưu tập cưới ${album.title}`}
                            decoding="async"
                            draggable={false}
                            className="w-full h-full object-cover object-[50%_18%] select-none transition-transform duration-500 group-active/mcard:scale-105"
                          />
                        </motion.div>
                      </AnimatePresence>
                      <div className="absolute inset-0 z-10 bg-gradient-to-t from-[#14110E]/85 via-[#14110E]/15 to-transparent pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-0 z-20 px-1.5 py-1.5 flex items-center justify-between gap-1 pointer-events-none">
                        <span className="font-serif text-[9.5px] text-[#FAF7F2] leading-tight truncate drop-shadow-sm">
                          {displayLabel}
                        </span>
                        <ArrowRight
                          className="w-2.5 h-2.5 text-[#E5C585] shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          7. SLIDE INDICATOR BARS & SCROLL CUE
      ========================================================================= */}
      <div className="relative md:absolute bottom-0 md:bottom-6 inset-x-0 z-20 flex flex-col items-center gap-3 pointer-events-auto mt-6 md:mt-0">
        {slides && slides.length > 1 && (
          <div className="flex items-center justify-center gap-2">
            {slides.map((_, idx) => {
              const isActive = idx === currentSlide;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentSlide(idx)}
                  aria-label={`Xem ảnh slide ${idx + 1}`}
                  className="relative h-1 w-9 sm:w-12 rounded-full overflow-hidden bg-white/25 cursor-pointer touch-manipulation group py-1 -my-1"
                >
                  <span
                    className={`block h-1 rounded-full ${
                      isActive
                        ? 'bg-[#C5A059] w-full animate-[slideProgress_6.5s_linear_forwards]'
                        : 'bg-transparent group-hover:bg-white/40'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}

        <ScrollCue label="Scroll to explore" variant="dark" targetId="explore-content" />
      </div>

      {/* Global Embedded Keyframes — Gentle Floating Sway bounded within Header Safe Zone */}
      <style jsx global>{`
        .hero-float-card:hover .hero-float-sway,
        .hero-float-card:focus-visible .hero-float-sway {
          animation-play-state: paused !important;
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-float-card {
            animation: none !important;
            opacity: 1 !important;
          }
          .hero-float-sway {
            animation: none !important;
          }
        }
        @keyframes slideProgress {
          0% {
            width: 0%;
          }
          100% {
            width: 100%;
          }
        }
        @keyframes heroEntrance {
          0% {
            opacity: 0;
            transform: translate3d(0, 22px, 0) scale(0.92);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        @keyframes heroGentleSway0 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-4.5deg);
          }
          50% {
            transform: translate3d(0, -7px, 0) rotate(-2.5deg);
          }
        }
        @keyframes heroGentleSway1 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(3.0deg);
          }
          50% {
            transform: translate3d(0, 8px, 0) rotate(1.2deg);
          }
        }
        @keyframes heroGentleSway2 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-2.6deg);
          }
          50% {
            transform: translate3d(0, -7px, 0) rotate(-0.8deg);
          }
        }
        @keyframes heroGentleSway3 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(4.5deg);
          }
          50% {
            transform: translate3d(0, 8px, 0) rotate(2.5deg);
          }
        }
        @keyframes heroGentleSway4 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(4.5deg);
          }
          50% {
            transform: translate3d(0, -7px, 0) rotate(2.5deg);
          }
        }
        @keyframes heroGentleSway5 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-3.0deg);
          }
          50% {
            transform: translate3d(0, 8px, 0) rotate(-1.2deg);
          }
        }
        @keyframes heroGentleSway6 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(2.6deg);
          }
          50% {
            transform: translate3d(0, -7px, 0) rotate(0.8deg);
          }
        }
        @keyframes heroGentleSway7 {
          0%, 100% {
            transform: translate3d(0, 0, 0) rotate(-4.5deg);
          }
          50% {
            transform: translate3d(0, 8px, 0) rotate(-2.5deg);
          }
        }
      `}</style>
    </section>
  );
}

export default CinematicHeroBanner;
