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

// 8 vị trí lơ lửng cân xứng 4 trái + 4 phải, bảo đảm Safe Zone >= 104px dưới Header
const SLOTS_8_PLUS: FloatingSlotConfig[] = [
  // 0. Cánh trái: Góc trên ngoài
  {
    desktop: 'top-[104px] lg:top-[108px] left-[1.5%] lg:left-[2.2%] xl:left-[2.5%] w-32 lg:w-40 xl:w-48',
    baseRotation: -4.5,
    swayDuration: '5.4s',
    swayDelay: '0s',
    aspectRatio: 'aspect-[3/4]',
    zIndex: 'z-[12]',
  },
  // 1. Cánh trái: Trên trong (so le)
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
  // 4. Cánh phải: Góc trên ngoài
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
const WAVE_INTERVAL_MS = 3000; // Chu kỳ nhanh 3 giây / nhịp
const WAVE_STAGGER_SEC = 0.09; // Độ trễ nối tiếp 90ms (0ms, 90ms, 180ms, 270ms)
const PRELOAD_TIMEOUT_MS = 2200;

// 2 nhóm đan xen trái–phải cân đối bao phủ trọn 8 vị trí:
// - Nhịp chẵn (Nhóm A): [0, 2, 5, 7]
// - Nhịp lẻ  (Nhóm B): [1, 3, 4, 6]
const WAVE_SLOT_GROUPS: readonly (readonly number[])[] = [
  [0, 2, 5, 7],
  [1, 3, 4, 6],
];

// Variants chuyển cảnh 2 lớp chồng nhau (Exit 450ms / Enter 550ms, hỗ trợ custom stagger delay)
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

// Cache preload ảnh cấp module để tải sẵn ảnh bìa vào GPU browser 0% nháy đen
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

/**
 * Tìm phép gán derangement (không ô nào nhận lại đúng album nó vừa hiển thị ở nhịp trước)
 * trên tối đa 4 ô mục tiêu. Độ phức tạp <= 4! = 24 bước (< 0.01ms).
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
 * Tính toán bộ gán mới cho 4 vị trí mục tiêu (hoặc ít hơn nếu đang hover 1 vị trí):
 * 1. Giữ nguyên tuyệt đối 4 vị trí fixedSlots + bất kỳ vị trí nào khách đang hover.
 * 2. Ưu tiên tối đa các Album off-screen (đang không xuất hiện trên 8 vị trí) xoay vòng theo cursor công bằng.
 * 3. Nếu off-screen < số vị trí cần đổi (VD tổng chỉ có 8, 9, 10, 11 Album), bổ sung từ các Album vừa rời
 *    targetSlots và áp dụng derangement sao cho:
 *    - 100% vị trí trong cụm đều đổi sang ảnh mới (không ô nào lặp lại chính ảnh cũ).
 *    - Tuyệt đối không có 2 vị trí nào trong 8 ô hiển thị trùng Album cùng lúc.
 */
function computeNextWaveAssignments(
  currentSlots: number[],
  targetSlots: readonly number[],
  hoveredSlots: Set<number>,
  totalAlbums: number,
  cursorStart: number
): {
  nextIndices: number[];
  slotDelays: number[];
  changedAlbumIndices: number[];
  nextCursor: number;
} | null {
  if (currentSlots.length < MAX_VISIBLE_HERO_SLOTS || totalAlbums < MAX_VISIBLE_HERO_SLOTS) {
    return null;
  }

  // Các vị trí được phép đổi trong nhịp này (bỏ qua vị trí khách đang rê chuột)
  const mutableSlots = targetSlots.filter((slotIdx) => !hoveredSlots.has(slotIdx));
  if (mutableSlots.length === 0) return null;

  const mutableSet = new Set<number>(mutableSlots);
  const fixedAlbumSet = new Set<number>();
  const currentOnScreenSet = new Set<number>(currentSlots);

  for (let s = 0; s < currentSlots.length; s++) {
    if (!mutableSet.has(s)) {
      fixedAlbumSet.add(currentSlots[s]);
    }
  }

  // Bước 1: Lấy danh sách Album off-screen (ưu tiên hàng đầu), bắt đầu từ cursorStart để chia đều lượt
  const offscreenCandidates: number[] = [];
  for (let step = 0; step < totalAlbums; step++) {
    const idx = (cursorStart + step) % totalAlbums;
    if (!currentOnScreenSet.has(idx) && !fixedAlbumSet.has(idx)) {
      offscreenCandidates.push(idx);
    }
  }

  // Bước 2: Tập Album rời khỏi mutableSlots (dùng bổ sung nếu số lượng off-screen < mutableSlots.length)
  const leavingCandidates = mutableSlots
    .map((slotIdx) => currentSlots[slotIdx])
    .filter((albumIdx) => !fixedAlbumSet.has(albumIdx));

  // Nếu chỉ còn 1 ô được đổi mà không có ảnh off-screen (trường hợp hiếm total === 8 và hover 3 ô) -> bỏ qua
  if (mutableSlots.length === 1 && offscreenCandidates.length === 0) {
    return null;
  }

  // Xây dựng pool gồm đúng mutableSlots.length Album khác nhau 100%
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

  // Xoay vòng danh sách leavingCandidates để tăng tính ngẫu nhiên/đa dạng khi tổng số Album từ 8–11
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

  // Bước 3: Áp dụng derangement đảm bảo không ô nào nhận lại chính ảnh cũ của nó
  const oldAlbumsPerSlot = mutableSlots.map((slotIdx) => currentSlots[slotIdx]);
  const assigned = findDerangement(chosenPool, oldAlbumsPerSlot);
  if (!assigned) return null;

  const nextIndices = [...currentSlots];
  const slotDelays = new Array<number>(currentSlots.length).fill(0);
  const changedAlbumIndices: number[] = [];

  mutableSlots.forEach((slotIdx, orderIdx) => {
    nextIndices[slotIdx] = assigned[orderIdx];
    slotDelays[slotIdx] = Number((orderIdx * WAVE_STAGGER_SEC).toFixed(2));
    changedAlbumIndices.push(assigned[orderIdx]);
  });

  // Kiểm tra bảo vệ cuối: tuyệt đối 8 vị trí phải có 8 Album hoàn toàn khác nhau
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
    changedAlbumIndices,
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

  // 1B. Quản lý đồng bộ 8 vị trí + stagger delay theo từng sóng (Atomic State -> 0% trùng ảnh)
  const visibleSlotCount = Math.min(resolvedFloatingAlbums.length, MAX_VISIBLE_HERO_SLOTS);
  const [waveState, setWaveState] = useState<{ indices: number[]; delays: number[] }>(() => ({
    indices: Array.from({ length: visibleSlotCount }, (_, idx) => idx),
    delays: new Array<number>(visibleSlotCount).fill(0),
  }));

  const waveIndicesRef = useRef<number[]>(waveState.indices);
  waveIndicesRef.current = waveState.indices;

  // Khóa riêng từng thẻ khách đang rê chuột hoặc focus để không bị đổi giữa chừng
  const hoveredSlotsRef = useRef<Set<number>>(new Set());
  const waveTurnRef = useRef(0);
  const nextAlbumCursorRef = useRef(MAX_VISIBLE_HERO_SLOTS);

  const albumListSignature = resolvedFloatingAlbums.map((a) => a.id).join('|');
  useEffect(() => {
    const count = Math.min(resolvedFloatingAlbums.length, MAX_VISIBLE_HERO_SLOTS);
    const initialIndices = Array.from({ length: count }, (_, idx) => idx);
    setWaveState({
      indices: initialIndices,
      delays: new Array<number>(count).fill(0),
    });
    waveIndicesRef.current = initialIndices;
    waveTurnRef.current = 0;
    nextAlbumCursorRef.current = count % Math.max(1, resolvedFloatingAlbums.length);
  }, [albumListSignature, resolvedFloatingAlbums.length]);

  // Preload toàn bộ ảnh bìa Album ngay khi mount để mọi nhịp chuyển 3s đạt 0ms không nháy đen
  useEffect(() => {
    if (resolvedFloatingAlbums.length <= 1) return;
    resolvedFloatingAlbums.forEach((album) => {
      void preloadHeroImage(album.coverImage);
    });
  }, [albumListSignature, resolvedFloatingAlbums]);

  // Chu kỳ Alternating 4-Card Wave nhanh 3000ms: [0, 2, 5, 7] <-> [1, 3, 4, 6], stagger 90ms
  useEffect(() => {
    const total = resolvedFloatingAlbums.length;
    if (total < MAX_VISIBLE_HERO_SLOTS) return;
    if (prefersReducedMotion) return;

    const mediaReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (mediaReduced) return;

    let cancelled = false;
    let inFlight = false;

    const triggerWave = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;

      try {
        const targetSlots = WAVE_SLOT_GROUPS[waveTurnRef.current % WAVE_SLOT_GROUPS.length];
        waveTurnRef.current += 1;

        const plan = computeNextWaveAssignments(
          waveIndicesRef.current,
          targetSlots,
          hoveredSlotsRef.current,
          total,
          nextAlbumCursorRef.current
        );

        if (!plan) return;

        // Preload / decode đảm bảo toàn bộ 4 ảnh sắp vào đã sẵn sàng trong GPU cache
        await Promise.all(
          plan.changedAlbumIndices.map((albumIdx) =>
            preloadHeroImage(resolvedFloatingAlbums[albumIdx]?.coverImage || '')
          )
        );

        if (cancelled) return;

        // Kiểm tra lại hover ngay trước khi commit (nếu khách vừa đưa chuột vào 1 ô trong lúc preload)
        const anyNewlyHovered = targetSlots.some(
          (slotIdx) =>
            hoveredSlotsRef.current.has(slotIdx) &&
            plan.nextIndices[slotIdx] !== waveIndicesRef.current[slotIdx]
        );

        const finalPlan = anyNewlyHovered
          ? computeNextWaveAssignments(
              waveIndicesRef.current,
              targetSlots,
              hoveredSlotsRef.current,
              total,
              nextAlbumCursorRef.current
            )
          : plan;

        if (!finalPlan || cancelled) return;

        nextAlbumCursorRef.current = finalPlan.nextCursor;
        waveIndicesRef.current = finalPlan.nextIndices;
        setWaveState({
          indices: finalPlan.nextIndices,
          delays: finalPlan.slotDelays,
        });
      } finally {
        inFlight = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void triggerWave();
    }, WAVE_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [resolvedFloatingAlbums, albumListSignature, prefersReducedMotion]);

  const visibleSlotAlbums = waveState.indices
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
      <div className="absolute inset-0 bg-gradient-to-t from-[#14110E]/85 via-[#14110E]/35 to-[#0E0D0B]/55 z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#14110E]/75 via-[#14110E]/35 to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(212,185,150,0.12)_0%,_transparent_65%)] z-10 pointer-events-none" />

      {/* =========================================================================
          3A. DESKTOP FLOATING & SWAYING ALBUM CARDS (HIDDEN ON MOBILE, MD+ ONLY)
          - Header Safe Zone (top >= 104px)
          - Fast 4-Card Alternating Wave (3000ms, [0,2,5,7] <-> [1,3,4,6], stagger 90ms)
          - 100% Zero Duplicates + Derangement + Per-Card Hover Lock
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
                <div
                  className="hero-float-sway w-full h-full"
                  style={{
                    animation: `heroGentleSway${slotIdx % 8} ${slot.swayDuration} ease-in-out ${slot.swayDelay} infinite`,
                    transformOrigin: 'center center',
                  }}
                >
                  <div className="relative w-full h-full rounded-2xl p-1 sm:p-1.5 bg-white/10 backdrop-blur-md border border-[#C5A059]/40 group-hover/card:border-[#E5C585] group-focus-visible/card:border-[#E5C585] shadow-2xl group-hover/card:shadow-[0_18px_40px_rgba(197,160,89,0.42)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-105 group-focus-visible/card:scale-105 group-hover/card:brightness-[1.06] overflow-hidden">
                    <div className="relative w-full h-full rounded-xl overflow-hidden bg-[#1A1614]">
                      {/* Preloaded Dual-Layer Crossfade (Exit 450ms / Enter 550ms + 90ms stagger) */}
                      <AnimatePresence mode="sync" initial={false} custom={slotStaggerDelay}>
                        <motion.div
                          key={album.id}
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
                            className="w-full h-full object-cover object-[50%_18%] select-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:scale-[1.06]"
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
                const slotStaggerDelay = waveState.delays[slotIdx] ?? 0;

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
                      <AnimatePresence mode="sync" initial={false} custom={slotStaggerDelay}>
                        <motion.div
                          key={album.id}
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
