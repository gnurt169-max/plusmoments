'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion, type Variants } from 'framer-motion';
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
  /** Vị trí đối xứng cánh trái/phải + Safe Zone dưới Header (top >= 104px) */
  positionClass: string;
  /** Kích thước đồng nhất tỷ lệ dọc 3:4 (aspect-[3/4]) */
  sizeClass: string;
  baseRotation: number;
  swayDuration: string;
  swayDelay: string;
  zIndex: string;
  opacityClass?: string;
}

// Hằng số rỗng cố định tham chiếu — tuyệt đối không tạo [] mới mỗi lần render
const EMPTY_ALBUMS: HeroFloatingAlbum[] = [];
const EMPTY_STRINGS: string[] = [];

// =============================================================================
// KHÓA ĐỒNG BỘ 100% KHUNG DỌC TỶ LỆ 3:4 CHO TẤT CẢ VỊ TRÍ ALBUM HERO (DESKTOP)
// Chênh nhẹ ~10% giữa 4 góc ngoài và 4 ô trong tạo chiều sâu điện ảnh, 100% dáng dọc
// =============================================================================
const OUTER_PORTRAIT_SIZE = 'aspect-[3/4] w-[140px] lg:w-[152px] xl:w-[168px]';
const INNER_PORTRAIT_SIZE = 'aspect-[3/4] w-[124px] lg:w-[136px] xl:w-[150px]';

const SLOTS_4: FloatingSlotConfig[] = [
  {
    positionClass: 'top-[110px] lg:top-[116px] left-[3%] lg:left-[4.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: -4.5,
    swayDuration: '5.4s',
    swayDelay: '0s',
    zIndex: 'z-[12]',
  },
  {
    positionClass: 'bottom-[68px] lg:bottom-[76px] left-[4%] lg:left-[5.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: 4.0,
    swayDuration: '5.9s',
    swayDelay: '0.4s',
    zIndex: 'z-[12]',
  },
  {
    positionClass: 'top-[110px] lg:top-[116px] right-[3%] lg:right-[4.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: 4.5,
    swayDuration: '5.6s',
    swayDelay: '0.2s',
    zIndex: 'z-[12]',
  },
  {
    positionClass: 'bottom-[68px] lg:bottom-[76px] right-[4%] lg:right-[5.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: -4.0,
    swayDuration: '6.1s',
    swayDelay: '0.8s',
    zIndex: 'z-[12]',
  },
];

const SLOTS_6: FloatingSlotConfig[] = [
  {
    positionClass: 'top-[104px] lg:top-[108px] left-[1.8%] lg:left-[2.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: -4.8,
    swayDuration: '5.4s',
    swayDelay: '0s',
    zIndex: 'z-[12]',
  },
  {
    positionClass: 'top-[50%] -translate-y-1/2 left-[10%] xl:left-[12%] 2xl:left-[13.5%]',
    sizeClass: INNER_PORTRAIT_SIZE,
    baseRotation: 3.0,
    swayDuration: '5.8s',
    swayDelay: '0.4s',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  {
    positionClass: 'bottom-[64px] lg:bottom-[72px] left-[1.8%] lg:left-[2.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: 4.5,
    swayDuration: '6.1s',
    swayDelay: '0.8s',
    zIndex: 'z-[12]',
  },
  {
    positionClass: 'top-[104px] lg:top-[108px] right-[1.8%] lg:right-[2.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: 4.8,
    swayDuration: '5.6s',
    swayDelay: '0.3s',
    zIndex: 'z-[12]',
  },
  {
    positionClass: 'top-[50%] -translate-y-1/2 right-[10%] xl:right-[12%] 2xl:right-[13.5%]',
    sizeClass: INNER_PORTRAIT_SIZE,
    baseRotation: -3.0,
    swayDuration: '6.3s',
    swayDelay: '0.7s',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  {
    positionClass: 'bottom-[64px] lg:bottom-[72px] right-[1.8%] lg:right-[2.5%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: -4.5,
    swayDuration: '5.9s',
    swayDelay: '1.1s',
    zIndex: 'z-[12]',
  },
];

// 8 vị trí dọc 3:4 đối xứng hoàn hảo 4 trái – 4 phải, Safe Zone >= 104px dưới Header
const SLOTS_8_PLUS: FloatingSlotConfig[] = [
  // 0. Cánh trái: Góc trên ngoài
  {
    positionClass: 'top-[104px] lg:top-[108px] left-[1.5%] xl:left-[2.2%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: -4.5,
    swayDuration: '5.4s',
    swayDelay: '0s',
    zIndex: 'z-[12]',
  },
  // 1. Cánh trái: Trên trong (so le)
  {
    positionClass: 'top-[26%] lg:top-[27%] left-[10.5%] xl:left-[12%] 2xl:left-[13.5%]',
    sizeClass: INNER_PORTRAIT_SIZE,
    baseRotation: 3.0,
    swayDuration: '5.8s',
    swayDelay: '0.4s',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 2. Cánh trái: Dưới trong (so le)
  {
    positionClass: 'bottom-[20%] lg:bottom-[21%] left-[10%] xl:left-[11.5%] 2xl:left-[13%]',
    sizeClass: INNER_PORTRAIT_SIZE,
    baseRotation: -2.6,
    swayDuration: '6.2s',
    swayDelay: '0.8s',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 3. Cánh trái: Góc dưới ngoài
  {
    positionClass: 'bottom-[64px] lg:bottom-[72px] left-[1.5%] xl:left-[2.2%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: 4.5,
    swayDuration: '5.6s',
    swayDelay: '1.1s',
    zIndex: 'z-[12]',
  },
  // 4. Cánh phải: Góc trên ngoài
  {
    positionClass: 'top-[104px] lg:top-[108px] right-[1.5%] xl:right-[2.2%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: 4.5,
    swayDuration: '5.9s',
    swayDelay: '0.3s',
    zIndex: 'z-[12]',
  },
  // 5. Cánh phải: Trên trong (so le)
  {
    positionClass: 'top-[26%] lg:top-[27%] right-[10.5%] xl:right-[12%] 2xl:right-[13.5%]',
    sizeClass: INNER_PORTRAIT_SIZE,
    baseRotation: -3.0,
    swayDuration: '6.3s',
    swayDelay: '0.7s',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 6. Cánh phải: Dưới trong (so le)
  {
    positionClass: 'bottom-[20%] lg:bottom-[21%] right-[10%] xl:right-[11.5%] 2xl:right-[13%]',
    sizeClass: INNER_PORTRAIT_SIZE,
    baseRotation: 2.6,
    swayDuration: '5.3s',
    swayDelay: '1.0s',
    zIndex: 'z-[11]',
    opacityClass: 'opacity-95',
  },
  // 7. Cánh phải: Góc dưới ngoài (chừa thoáng trên các nút nổi góc dưới)
  {
    positionClass: 'bottom-[68px] lg:bottom-[76px] right-[1.5%] xl:right-[2.2%]',
    sizeClass: OUTER_PORTRAIT_SIZE,
    baseRotation: -4.5,
    swayDuration: '5.7s',
    swayDelay: '0.2s',
    zIndex: 'z-[12]',
  },
];

const MAX_VISIBLE_HERO_SLOTS = 8;
const INITIAL_WAVE_DELAY_MS = 2500; // Chạy nhịp đầu tiên sau 2.5s
const WAVE_INTERVAL_MS = 3000;      // Lặp lại đều đặn mỗi 3.0s
const WAVE_STAGGER_SEC = 0.09;      // Độ trễ 90ms giữa từng thẻ (0ms, 90ms, 180ms, 270ms)

function getWaveGroupsForSlotCount(visibleCount: number): readonly (readonly number[])[] {
  if (visibleCount >= 8) {
    // Nhịp chẵn: [0, 2, 5, 7], Nhịp lẻ: [1, 3, 4, 6]
    return [
      [0, 2, 5, 7],
      [1, 3, 4, 6],
    ];
  }
  if (visibleCount === 7) {
    return [
      [0, 2, 5, 6],
      [1, 3, 4, 6],
    ];
  }
  if (visibleCount === 6) {
    return [
      [0, 2, 4],
      [1, 3, 5],
    ];
  }
  if (visibleCount === 5) {
    return [
      [0, 2, 4],
      [1, 3, 0],
    ];
  }
  return [[0, 1, 2, 3]];
}

// Variants chuyển cảnh 2 lớp chồng nhau (Exit 450ms / Enter 550ms + 90ms stagger)
const cardSwapVariants: Variants = {
  initial: () => ({
    opacity: 0,
    scale: 1.07,
    y: 12,
  }),
  animate: (delaySec: number = 0) => ({
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: 0.55,
      delay: delaySec,
      ease: LUXURY_EASE,
    },
  }),
  exit: (delaySec: number = 0) => ({
    opacity: 0,
    scale: 0.94,
    y: -10,
    transition: {
      duration: 0.45,
      delay: delaySec,
      ease: LUXURY_EASE,
    },
  }),
};

const cardReducedVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.25 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
};

/**
 * Preload ảnh bìa vào bộ nhớ trình duyệt để chuyển cảnh 0% nháy đen,
 * xử lý sạch cả ảnh có sẵn trong cache lẫn lỗi tải (không bao giờ treo Promise).
 */
function preloadHeroImage(url: string): void {
  if (typeof window === 'undefined' || !url) return;
  const img = new window.Image();
  img.decoding = 'async';
  img.onload = () => {
    if (typeof img.decode === 'function') {
      img.decode().catch(() => {});
    }
  };
  img.onerror = () => {};
  img.src = url;
  if (img.complete && img.naturalWidth > 0 && typeof img.decode === 'function') {
    img.decode().catch(() => {});
  }
}

/**
 * Tìm phép gán derangement (không ô nào nhận lại đúng album nó vừa hiển thị ở nhịp trước).
 */
function findDerangement(pool: number[], forbiddenPerIndex: number[]): number[] | null {
  const n = pool.length;
  const used = new Array<boolean>(n).fill(false);
  const current = new Array<number>(n).fill(-1);

  function backtrack(pos: number): boolean {
    if (pos === n) return true;
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      if (pool[i] === forbiddenPerIndex[pos]) continue;
      used[i] = true;
      current[pos] = pool[i];
      if (backtrack(pos + 1)) return true;
      used[i] = false;
    }
    return false;
  }

  return backtrack(0) ? current : null;
}

/**
 * Tính toán bộ gán mới đồng bộ (synchronous, 0ms) cho 4 vị trí mục tiêu:
 * - Khi > 8 Album: ưu tiên lấy Album off-screen xoay vòng công bằng; nếu off-screen < 4 thì bổ sung bằng derangement.
 * - Khi 4..8 Album: thực hiện derangement ngay trong nhóm ô mục tiêu, bảo đảm 0% trùng ảnh trên màn hình.
 */
function computeNextWaveAssignments(
  currentSlots: number[],
  targetSlots: readonly number[],
  hoveredSlot: number | null,
  totalAlbums: number,
  cursorStart: number
): {
  nextIndices: number[];
  slotDelays: number[];
  nextCursor: number;
} | null {
  const visibleCount = currentSlots.length;
  if (visibleCount < 4 || totalAlbums < 4) {
    return null;
  }

  const mutableSlots = targetSlots.filter(
    (slotIdx) => slotIdx >= 0 && slotIdx < visibleCount && slotIdx !== hoveredSlot
  );
  if (mutableSlots.length === 0) return null;

  const mutableSet = new Set<number>(mutableSlots);
  const fixedAlbumSet = new Set<number>();
  const currentOnScreenSet = new Set<number>(currentSlots);

  for (let s = 0; s < visibleCount; s++) {
    if (!mutableSet.has(s)) {
      fixedAlbumSet.add(currentSlots[s]);
    }
  }

  // 1. Ưu tiên tuyệt đối các Album đang nằm ngoài màn hình (off-screen)
  const offscreenCandidates: number[] = [];
  for (let step = 0; step < totalAlbums; step++) {
    const idx = (cursorStart + step) % totalAlbums;
    if (!currentOnScreenSet.has(idx) && !fixedAlbumSet.has(idx)) {
      offscreenCandidates.push(idx);
    }
  }

  // 2. Tập Album rời khỏi mutableSlots (dùng bổ sung nếu off-screen < mutableSlots.length)
  const leavingCandidates = mutableSlots
    .map((slotIdx) => currentSlots[slotIdx])
    .filter((albumIdx) => !fixedAlbumSet.has(albumIdx));

  if (mutableSlots.length === 1 && offscreenCandidates.length === 0) {
    return null;
  }

  const chosenPool: number[] = [];
  const chosenSet = new Set<number>();

  let lastPickedOffscreen = -1;
  for (const idx of offscreenCandidates) {
    if (chosenPool.length >= mutableSlots.length) break;
    if (!chosenSet.has(idx)) {
      chosenPool.push(idx);
      chosenSet.add(idx);
      lastPickedOffscreen = idx;
    }
  }

  if (chosenPool.length < mutableSlots.length) {
    const rotatedLeaving = [
      ...leavingCandidates.slice(1),
      ...leavingCandidates.slice(0, 1),
    ];
    for (const idx of rotatedLeaving) {
      if (chosenPool.length >= mutableSlots.length) break;
      if (!chosenSet.has(idx)) {
        chosenPool.push(idx);
        chosenSet.add(idx);
      }
    }
  }

  if (chosenPool.length < mutableSlots.length) {
    return null;
  }

  const oldAlbumsPerSlot = mutableSlots.map((slotIdx) => currentSlots[slotIdx]);
  const assigned = findDerangement(chosenPool, oldAlbumsPerSlot);
  if (!assigned) return null;

  const nextIndices = [...currentSlots];
  const slotDelays = new Array<number>(visibleCount).fill(0);

  mutableSlots.forEach((slotIdx, orderIdx) => {
    nextIndices[slotIdx] = assigned[orderIdx];
    slotDelays[slotIdx] = Number((orderIdx * WAVE_STAGGER_SEC).toFixed(2));
  });

  if (new Set(nextIndices).size !== nextIndices.length) {
    return null;
  }

  const nextCursor =
    lastPickedOffscreen >= 0
      ? (lastPickedOffscreen + 1) % totalAlbums
      : (cursorStart + mutableSlots.length) % totalAlbums;

  return {
    nextIndices,
    slotDelays,
    nextCursor,
  };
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
  slides = EMPTY_STRINGS,
  stats,
  floatingAlbums = EMPTY_ALBUMS,
  heroFloatingImages = EMPTY_STRINGS,
}: CinematicHeroBannerProps) {
  const prefersReducedMotion = useReducedMotion();

  // 1. Danh sách đầy đủ toàn bộ Album thật từ PostgreSQL (KHÔNG cắt giới hạn 8)
  const resolvedFloatingAlbums: HeroFloatingAlbum[] = React.useMemo(() => {
    const seenKeys = new Set<string>();
    const fromAlbums: HeroFloatingAlbum[] = [];

    for (const album of floatingAlbums || EMPTY_ALBUMS) {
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
        (heroFloatingImages || EMPTY_STRINGS)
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

  const albumListSignature = React.useMemo(
    () => resolvedFloatingAlbums.map((a) => a.id).join('|'),
    [resolvedFloatingAlbums]
  );
  const albumCount = resolvedFloatingAlbums.length;

  // 2. Trạng thái 8 vị trí hiển thị + delay stagger (cập nhật nguyên tử theo từng nhịp 4 thẻ)
  const visibleSlotCount = Math.min(albumCount, MAX_VISIBLE_HERO_SLOTS);
  const [waveState, setWaveState] = useState<{ indices: number[]; delays: number[] }>(() => ({
    indices: Array.from({ length: visibleSlotCount }, (_, idx) => idx),
    delays: new Array<number>(visibleSlotCount).fill(0),
  }));

  // 3. Toàn bộ Refs dùng trong Timer — tách biệt hoàn toàn khỏi state để không bao giờ reset/treo interval
  const albumsRef = useRef<HeroFloatingAlbum[]>(resolvedFloatingAlbums);
  albumsRef.current = resolvedFloatingAlbums;

  const currentSlotsRef = useRef<number[]>(waveState.indices);
  currentSlotsRef.current = waveState.indices;

  const hoveredSlotRef = useRef<number | null>(null);
  const waveStepRef = useRef<number>(0);
  const nextAlbumCursorRef = useRef<number>(visibleSlotCount % Math.max(1, albumCount));
  const prefersReducedRef = useRef<boolean>(Boolean(prefersReducedMotion));
  prefersReducedRef.current = Boolean(prefersReducedMotion);

  // Chỉ reset slot ban đầu khi chuỗi ID album thực sự thay đổi
  const prevSignatureRef = useRef<string>(albumListSignature);
  useEffect(() => {
    if (prevSignatureRef.current === albumListSignature) return;
    prevSignatureRef.current = albumListSignature;

    const count = Math.min(albumsRef.current.length, MAX_VISIBLE_HERO_SLOTS);
    const initialIndices = Array.from({ length: count }, (_, idx) => idx);
    currentSlotsRef.current = initialIndices;
    waveStepRef.current = 0;
    nextAlbumCursorRef.current = count % Math.max(1, albumsRef.current.length);
    setWaveState({
      indices: initialIndices,
      delays: new Array<number>(count).fill(0),
    });
  }, [albumListSignature]);

  // 4. Effect ĐỘC LẬP: Preload toàn bộ ảnh bìa vào cache trình duyệt (0% nháy đen)
  useEffect(() => {
    albumsRef.current.forEach((album) => {
      preloadHeroImage(album.coverImage);
    });
  }, [albumListSignature]);

  // 5. Effect ĐỘC LẬP: Timer xoay vòng đồng loạt 4 tấm mỗi 3000ms (nhịp đầu sau 2500ms)
  useEffect(() => {
    if (albumCount < 4) return;

    const runWaveTick = () => {
      if (prefersReducedRef.current) return;
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }

      const latestAlbums = albumsRef.current;
      const latestSlots = currentSlotsRef.current;
      const visibleCount = latestSlots.length;
      if (visibleCount < 4 || latestAlbums.length < 4) return;

      const groups = getWaveGroupsForSlotCount(visibleCount);
      const targetSlots = groups[waveStepRef.current % groups.length];
      waveStepRef.current += 1;

      const plan = computeNextWaveAssignments(
        latestSlots,
        targetSlots,
        hoveredSlotRef.current,
        latestAlbums.length,
        nextAlbumCursorRef.current
      );

      if (!plan) return;

      nextAlbumCursorRef.current = plan.nextCursor;
      currentSlotsRef.current = plan.nextIndices;
      setWaveState({
        indices: plan.nextIndices,
        delays: plan.slotDelays,
      });
    };

    let intervalId: number | null = null;
    const firstWaveTimer = window.setTimeout(() => {
      runWaveTick();
      intervalId = window.setInterval(runWaveTick, WAVE_INTERVAL_MS);
    }, INITIAL_WAVE_DELAY_MS);

    return () => {
      window.clearTimeout(firstWaveTimer);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [albumCount]);

  const visibleSlotAlbums = waveState.indices
    .map((albumIdx) => resolvedFloatingAlbums[albumIdx])
    .filter((a): a is HeroFloatingAlbum => Boolean(a));

  // 6. ẢNH NỀN HERO BANNER SẮC NÉT (Z-0)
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
          1. CRISP CINEMATIC BACKGROUND LAYER (Z-0)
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
      <div className="absolute inset-0 bg-gradient-to-t from-[#14110E]/85 via-[#14110E]/35 to-[#0E0D0B]/55 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#14110E]/75 via-[#14110E]/35 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(212,185,150,0.12)_0%,_transparent_65%)] z-10 pointer-events-none" />

      {/* =========================================================================
          3A. DESKTOP FLOATING ALBUM CARDS — ĐỒNG BỘ 100% KHUNG DỌC 3:4
          - Safe Zone >= 104px dưới Header, đối xứng 4 trái – 4 phải
          - Xoay vòng đồng loạt 4 tấm mỗi 3 giây ([0,2,5,7] <-> [1,3,4,6], stagger 90ms)
      ========================================================================= */}
      {visibleSlotAlbums.length > 0 && (
        <div className="hidden md:block absolute inset-0 z-[18] pointer-events-none overflow-hidden">
          {visibleSlotAlbums.map((album, slotIdx) => {
            const slot = getFloatingSlot(slotIdx, visibleSlotAlbums.length);
            const entranceDelay = `${(0.1 + slotIdx * 0.08).toFixed(2)}s`;
            const albumHref = album.slug ? `/bo-suu-tap/${album.slug}` : '/bo-suu-tap';
            const displayLabel = album.coupleNames || album.title;
            const slotStaggerDelay = waveState.delays[slotIdx] ?? 0;

            return (
              <Link
                key={`float-slot-desk-${slotIdx}`}
                href={albumHref}
                aria-label={`Xem trọn bộ sưu tập ${album.title}`}
                title={`Xem bộ sưu tập: ${album.title}`}
                onMouseEnter={() => {
                  hoveredSlotRef.current = slotIdx;
                }}
                onMouseLeave={() => {
                  hoveredSlotRef.current = null;
                }}
                onFocus={() => {
                  hoveredSlotRef.current = slotIdx;
                }}
                onBlur={() => {
                  hoveredSlotRef.current = null;
                }}
                className={`hero-float-card group/card block absolute pointer-events-auto cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C585] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14110F] rounded-2xl hover:z-[30] focus-visible:z-[30] ${slot.positionClass} ${slot.sizeClass} ${slot.zIndex} ${slot.opacityClass || ''}`}
                style={{
                  animation: `heroEntrance 0.85s cubic-bezier(0.16, 1, 0.3, 1) ${entranceDelay} forwards`,
                  opacity: 0,
                }}
              >
                <div
                  className="hero-float-sway w-full h-full"
                  style={{
                    animation: `heroGentleSway${slotIdx % 8} ${slot.swayDuration} ease-in-out ${slot.swayDelay} infinite`,
                    transformOrigin: 'center center',
                  }}
                >
                  <div className="relative w-full h-full rounded-2xl p-1 sm:p-1.5 bg-white/10 backdrop-blur-md border border-[#C5A059]/40 group-hover/card:border-[#E5C585] group-focus-visible/card:border-[#E5C585] shadow-2xl group-hover/card:shadow-[0_18px_40px_rgba(197,160,89,0.42)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-105 group-focus-visible/card:scale-105 group-hover/card:brightness-[1.06] overflow-hidden">
                    <div className="relative w-full h-full rounded-xl overflow-hidden bg-[#1A1614]">
                      {/* Dual-Layer Crossfade (Exit 450ms / Enter 550ms + 90ms stagger) */}
                      <AnimatePresence mode="sync" initial={false} custom={slotStaggerDelay}>
                        <motion.div
                          key={`${slotIdx}-${album.id}`}
                          custom={slotStaggerDelay}
                          variants={prefersReducedMotion ? cardReducedVariants : cardSwapVariants}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          style={{ willChange: 'transform, opacity' }}
                          className="absolute inset-0"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={album.coverImage}
                            alt={`Bộ sưu tập cưới ${album.title} — PlusMoments`}
                            decoding="async"
                            draggable={false}
                            className="w-full h-full object-cover object-[50%_20%] select-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-[1.06]"
                          />
                        </motion.div>
                      </AnimatePresence>

                      {/* Lớp phủ tối mỏng tinh tế ở cạnh dưới để nổi bật tên Album khi hover */}
                      <div className="absolute inset-0 z-10 bg-gradient-to-t from-[#14110E]/90 via-[#14110E]/20 to-transparent opacity-45 group-hover/card:opacity-100 group-focus-visible/card:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none" />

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
          4. CENTER SOFT RADIAL BACKDROP (Z-[15])
      ========================================================================= */}
      <div className="hidden md:block absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(18,16,14,0.78)_0%,rgba(18,16,14,0.35)_55%,transparent_100%)] z-[15] pointer-events-none" />

      {/* =========================================================================
          5. CENTER CONTENT AREA (Z-[25])
      ========================================================================= */}
      <div className="relative z-[25] pointer-events-none max-w-2xl xl:max-w-[660px] mx-auto px-4 sm:px-5 text-center flex flex-col items-center my-auto w-full">
        {/* 1. Tagline Badge */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#C5A059]/40 bg-black/60 backdrop-blur-md mb-4 sm:mb-6 shadow-md">
          <span className="text-[10px] sm:text-[11px] font-sans tracking-[0.22em] text-[#E5C585] uppercase font-semibold">
            {heroBadge}
          </span>
        </div>

        {/* 2. Grand Editorial Display Serif Title */}
        <div className="min-h-[70px] sm:min-h-[140px] flex items-center justify-center mb-4 sm:mb-6">
          <h1 className="font-serif text-3xl sm:text-5xl lg:text-[54px] xl:text-6xl font-normal text-[#FAF7F2] tracking-tight leading-[1.12] drop-shadow-[0_4px_22px_rgba(20,17,14,0.75)]">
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

        {/* 5. Balanced Glassmorphic Social Proof Bar (DB-driven only) */}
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
            6. MOBILE UNIFORM 3:4 PORTRAIT ALBUM GRID (BLOCK MD:HIDDEN)
            - 100% thẳng tắp cùng tỷ lệ w-full aspect-[3/4] overflow-hidden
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

            <div className={`grid items-stretch gap-2.5 mx-auto ${getMobileGridCols(visibleSlotAlbums.length)}`}>
              {visibleSlotAlbums.map((album, slotIdx) => {
                const entranceDelay = `${(0.1 + slotIdx * 0.08).toFixed(2)}s`;
                const swayDuration = `${(5.0 + (slotIdx % 4) * 0.4).toFixed(1)}s`;
                const swayDelay = `${((slotIdx % 5) * 0.25).toFixed(2)}s`;
                const albumHref = album.slug ? `/bo-suu-tap/${album.slug}` : '/bo-suu-tap';
                const displayLabel = album.coupleNames || album.title;
                const slotStaggerDelay = waveState.delays[slotIdx] ?? 0;

                return (
                  <Link
                    key={`mobile-slot-${slotIdx}`}
                    href={albumHref}
                    aria-label={`Xem trọn bộ sưu tập ${album.title}`}
                    onTouchStart={() => {
                      hoveredSlotRef.current = slotIdx;
                    }}
                    onTouchEnd={() => {
                      hoveredSlotRef.current = null;
                    }}
                    onTouchCancel={() => {
                      hoveredSlotRef.current = null;
                    }}
                    className="hero-float-card group/mcard block relative w-full aspect-[3/4] overflow-hidden min-h-[44px] rounded-xl p-1 bg-white/10 backdrop-blur-sm border border-[#C5A059]/35 active:border-[#E5C585] shadow-lg cursor-pointer touch-manipulation"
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
                      <AnimatePresence mode="sync" initial={false} custom={slotStaggerDelay}>
                        <motion.div
                          key={`${slotIdx}-${album.id}`}
                          custom={slotStaggerDelay}
                          variants={prefersReducedMotion ? cardReducedVariants : cardSwapVariants}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          style={{ willChange: 'transform, opacity' }}
                          className="absolute inset-0"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={album.coverImage}
                            alt={`Bộ sưu tập cưới ${album.title}`}
                            decoding="async"
                            draggable={false}
                            className="w-full h-full object-cover object-[50%_20%] select-none transition-transform duration-500 group-active/mcard:scale-105"
                          />
                        </motion.div>
                      </AnimatePresence>
                      <div className="absolute inset-0 z-10 bg-gradient-to-t from-[#14110E]/85 via-[#14110E]/15 to-transparent pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-0 z-20 px-1.5 py-1.5 flex items-center justify-between gap-1 pointer-events-none">
                        <span className="font-serif text-[11px] text-[#FAF7F2] leading-tight truncate drop-shadow-sm">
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
