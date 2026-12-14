import { prisma } from '@/lib/prisma';
import {
  AI_CLICHE_BLACKLIST,
  assembleFacebookFirstComment,
  buildFacebookFirstComment,
  EDITORIAL_STYLES,
  hasRawJsonLeak,
  isCorruptedFirstComment,
  loadClusterVisionParts,
  pickEditorialStyle,
  sanitizeSocialText,
  stripLinksFromFacebookCaption,
  weightedSampleChunks,
  WeightedChunkItem,
} from '@/lib/facebook-editorial-engine';

const GRAPH_API_VERSION = 'v24.0';
const DEFAULT_BASE_URL = 'https://plusmoments.vn';

export const SLOT_THEMES: Record<number, { label: string; angle: string }> = {
  1: {
    label: 'Khung Sáng • Cảm Hứng & Nghệ Thuật Ánh Sáng',
    angle:
      'Mở đầu ngày mới nhẹ nhàng, tập trung vào nguồn sáng tự nhiên, bố cục tinh tế và cảm giác tươi mới tràn đầy năng lượng hạnh phúc.',
  },
  2: {
    label: 'Khung Trưa • Câu Chuyện Bộ Ảnh & Khoảnh Khắc Tự Nhiên',
    angle:
      'Kể một lát cắt đời thật về cảm xúc tương tác, nụ cười tự nhiên và sự gắn kết tự nhiên của cặp đôi trong bộ ảnh.',
  },
  3: {
    label: 'Khung Tối • Dấu Ấn Thương Hiệu & Tư Vấn Concept Riêng',
    angle:
      'Lắng đọng sâu sắc buổi tối, tôn vinh dấu ấn thẩm mỹ của PlusMoments và mời các cặp đôi nhắn tin trò chuyện để thiết kế concept cưới riêng.',
  },
};

function getCanonicalBaseUrl(customBase?: string | null): string {
  return (customBase || process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function toAbsolutePhotoUrl(url: string, baseUrl: string): string {
  const trimmed = (url || '').trim();
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `${baseUrl}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

/**
 * Get current date string (YYYY-MM-DD) and UTC day boundaries for Asia/Ho_Chi_Minh (+07:00)
 */
export function getVietnamDayBounds(referenceDate: Date = new Date()): {
  dateStr: string;
  startUtc: Date;
  endUtc: Date;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const dateStr = formatter.format(referenceDate); // e.g., "2026-12-04"
  const startUtc = new Date(`${dateStr}T00:00:00+07:00`);
  const endUtc = new Date(`${dateStr}T23:59:59.999+07:00`);
  return { dateStr, startUtc, endUtc };
}

/**
 * Convert HH:MM (Vietnam time) on a given YYYY-MM-DD into a Date object
 */
export function buildVietnamScheduledDate(timeHHMM: string, dateStr?: string): Date {
  const effectiveDate = dateStr || getVietnamDayBounds().dateStr;
  const cleanTime = /^\d{2}:\d{2}$/.test(timeHHMM.trim()) ? timeHHMM.trim() : '08:30';
  const parsed = new Date(`${effectiveDate}T${cleanTime}:00+07:00`);
  return isNaN(parsed.getTime()) ? new Date(`${effectiveDate}T08:30:00+07:00`) : parsed;
}

export const DEFAULT_SOCIAL_SCHEDULE_TIMES = [
  '08:30',
  '13:30',
  '20:00',
  '10:30',
  '16:30',
  '21:00',
];

/**
 * Single Source of Truth for active daily post limit & configured time slots.
 * Always slices `scheduleTimes` to exact `postsPerDay` (1..6).
 */
export function getActiveSocialSlots(config?: {
  postsPerDay?: number | null;
  scheduleTimes?: string[] | null;
} | null): { postsPerDay: number; activeSlots: string[] } {
  const postsPerDay = Math.min(6, Math.max(1, Number(config?.postsPerDay) || 3));
  const rawTimes = Array.isArray(config?.scheduleTimes)
    ? config!.scheduleTimes
        .map((t) => String(t || '').trim())
        .filter((t) => /^\d{2}:\d{2}$/.test(t))
    : [];

  const activeSlots: string[] = [];
  for (let i = 0; i < postsPerDay; i++) {
    activeSlots.push(
      rawTimes[i] || DEFAULT_SOCIAL_SCHEDULE_TIMES[i % DEFAULT_SOCIAL_SCHEDULE_TIMES.length]
    );
  }
  return { postsPerDay, activeSlots };
}

/**
 * Offset a YYYY-MM-DD Vietnam date string by `offsetDays` days.
 */
export function addVietnamDays(dateStr: string, offsetDays: number): string {
  const anchor = new Date(`${dateStr}T12:00:00+07:00`);
  const shifted = new Date(anchor.getTime() + offsetDays * 24 * 60 * 60 * 1000);
  return getVietnamDayBounds(shifted).dateStr;
}

/**
 * Find the next available configured slot that strictly respects `postsPerDay`
 * and `activeSlots` across BOTH normal Social Auto-Pilot posts and Blog SEO Auto-Share.
 * If today is full (or no future slot remains today), automatically rolls over to the next day.
 */
export async function findNextAvailableSocialSlot(options?: {
  startDate?: Date;
  preferFutureOnStartDay?: boolean;
  maxDaysAhead?: number;
}): Promise<{
  slotIndex: number;
  scheduledFor: Date;
  dateStr: string;
  slotTime: string;
  postsPerDay: number;
  activeSlots: string[];
}> {
  const config = await getOrCreateSocialAutoConfig();
  const { postsPerDay, activeSlots } = getActiveSocialSlots(config);
  const now = new Date();
  const baseDate = options?.startDate || now;
  const baseBounds = getVietnamDayBounds(baseDate);
  const preferFuture = options?.preferFutureOnStartDay !== false;
  const maxDaysAhead = options?.maxDaysAhead ?? 14;

  for (let dayOffset = 0; dayOffset <= maxDaysAhead; dayOffset++) {
    const targetDateStr =
      dayOffset === 0 ? baseBounds.dateStr : addVietnamDays(baseBounds.dateStr, dayOffset);
    const dayStart = new Date(`${targetDateStr}T00:00:00+07:00`);
    const dayEnd = new Date(`${targetDateStr}T23:59:59.999+07:00`);

    const activeDayPosts = await prisma.scheduledSocialPost.findMany({
      where: {
        scheduledFor: { gte: dayStart, lte: dayEnd },
        status: { in: ['READY', 'PUBLISHED'] },
      },
      select: { id: true, slotIndex: true, scheduledFor: true },
    });

    // Strict daily cap: never exceed postsPerDay on any single day
    if (activeDayPosts.length >= postsPerDay) {
      continue;
    }

    const occupiedSlots = new Set(
      activeDayPosts
        .map((p) => p.slotIndex)
        .filter((s) => Number.isInteger(s) && s >= 1 && s <= postsPerDay)
    );

    const freeSlots: number[] = [];
    for (let slot = 1; slot <= postsPerDay; slot++) {
      if (!occupiedSlots.has(slot)) {
        freeSlots.push(slot);
      }
    }

    if (freeSlots.length === 0) {
      continue;
    }

    // On day 0, prefer the earliest free slot that is still in the future
    if (dayOffset === 0 && preferFuture) {
      for (const slot of freeSlots) {
        const slotTime = activeSlots[slot - 1];
        const candidateDate = buildVietnamScheduledDate(slotTime, targetDateStr);
        if (candidateDate.getTime() > now.getTime()) {
          return {
            slotIndex: slot,
            scheduledFor: candidateDate,
            dateStr: targetDateStr,
            slotTime,
            postsPerDay,
            activeSlots,
          };
        }
      }
      // All free slots today have already passed -> roll over to tomorrow's first slot
      continue;
    }

    const chosenSlot = freeSlots[0];
    const slotTime = activeSlots[chosenSlot - 1];
    return {
      slotIndex: chosenSlot,
      scheduledFor: buildVietnamScheduledDate(slotTime, targetDateStr),
      dateStr: targetDateStr,
      slotTime,
      postsPerDay,
      activeSlots,
    };
  }

  // Fallback beyond horizon
  const fallbackDateStr = addVietnamDays(baseBounds.dateStr, maxDaysAhead + 1);
  const fallbackTime = activeSlots[0] || '08:30';
  return {
    slotIndex: 1,
    scheduledFor: buildVietnamScheduledDate(fallbackTime, fallbackDateStr),
    dateStr: fallbackDateStr,
    slotTime: fallbackTime,
    postsPerDay,
    activeSlots,
  };
}

/**
 * Rebalance today's un-published (READY) posts to strictly match `postsPerDay` & `activeSlots`:
 * - Keeps all PUBLISHED posts intact.
 * - Re-maps remaining READY posts into today's free configured slots (1..postsPerDay).
 * - Moves any excess READY posts beyond `postsPerDay` to the next available configured slots on subsequent days.
 */
export async function rebalanceTodaySocialSchedule(): Promise<{
  vietnamDate: string;
  postsPerDay: number;
  activeSlots: string[];
  publishedCount: number;
  updatedCount: number;
  movedToNextDayCount: number;
}> {
  const config = await getOrCreateSocialAutoConfig();
  const { postsPerDay, activeSlots } = getActiveSocialSlots(config);
  const { dateStr, startUtc, endUtc } = getVietnamDayBounds();

  const todayActive = await prisma.scheduledSocialPost.findMany({
    where: {
      scheduledFor: { gte: startUtc, lte: endUtc },
      status: { in: ['READY', 'PUBLISHED'] },
    },
    orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }, { createdAt: 'asc' }],
  });

  const publishedPosts = todayActive.filter((p) => p.status === 'PUBLISHED');
  const readyPosts = todayActive.filter((p) => p.status === 'READY');

  const occupiedByPublished = new Set<number>();
  for (const p of publishedPosts) {
    if (p.slotIndex >= 1 && p.slotIndex <= postsPerDay) {
      occupiedByPublished.add(p.slotIndex);
    }
  }

  const freeSlotsToday: number[] = [];
  for (let slot = 1; slot <= postsPerDay; slot++) {
    if (!occupiedByPublished.has(slot)) {
      freeSlotsToday.push(slot);
    }
  }

  const maxReadyToday = Math.max(0, Math.min(postsPerDay - publishedPosts.length, freeSlotsToday.length));
  const keepToday = readyPosts.slice(0, maxReadyToday);
  const overflowPosts = readyPosts.slice(maxReadyToday);

  let updatedCount = 0;
  let movedToNextDayCount = 0;

  // 1. Align today's kept READY posts to exact configured slotIndex & scheduledFor
  for (let i = 0; i < keepToday.length; i++) {
    const post = keepToday[i];
    const targetSlot = freeSlotsToday[i];
    const targetTime = activeSlots[targetSlot - 1];
    const targetScheduledFor = buildVietnamScheduledDate(targetTime, dateStr);

    if (
      post.slotIndex !== targetSlot ||
      post.scheduledFor.getTime() !== targetScheduledFor.getTime()
    ) {
      await prisma.scheduledSocialPost.update({
        where: { id: post.id },
        data: {
          slotIndex: targetSlot,
          scheduledFor: targetScheduledFor,
        },
      });
      updatedCount += 1;
    }
  }

  // 2. Move overflow READY posts to the next available configured slots starting tomorrow
  if (overflowPosts.length > 0) {
    const tomorrowStart = new Date(`${addVietnamDays(dateStr, 1)}T00:00:00+07:00`);
    for (const post of overflowPosts) {
      const nextSlot = await findNextAvailableSocialSlot({
        startDate: tomorrowStart,
        preferFutureOnStartDay: false,
      });
      await prisma.scheduledSocialPost.update({
        where: { id: post.id },
        data: {
          slotIndex: nextSlot.slotIndex,
          scheduledFor: nextSlot.scheduledFor,
        },
      });
      movedToNextDayCount += 1;
    }
  }

  return {
    vietnamDate: dateStr,
    postsPerDay,
    activeSlots,
    publishedCount: publishedPosts.length,
    updatedCount,
    movedToNextDayCount,
  };
}

export async function getOrCreateSocialAutoConfig() {
  let config = await prisma.socialAutoConfig.findUnique({
    where: { id: 'default' },
  });
  if (!config) {
    config = await prisma.socialAutoConfig.create({
      data: {
        id: 'default',
        isEnabled: true,
        postsPerDay: 3,
        scheduleTimes: ['08:30', '13:30', '20:00'],
        autoPublishToFb: false,
      },
    });
  }
  return config;
}

export function resolveFacebookCredentials(config?: {
  fbPageId?: string | null;
  fbAccessToken?: string | null;
} | null): { pageId: string; accessToken: string; source: 'config' | 'env' | 'none' } {
  // Always prioritize CMS database values (SocialAutoConfig) over .env fallback
  const dbPageId = config?.fbPageId?.trim() || '';
  const dbAccessToken = config?.fbAccessToken?.trim() || '';
  const envPageId = process.env.FB_PAGE_ID?.trim() || '';
  const envAccessToken =
    process.env.FB_ACCESS_TOKEN?.trim() ||
    process.env.FB_PAGE_ACCESS_TOKEN?.trim() ||
    '';

  const pageId = dbPageId || envPageId;
  const accessToken = dbAccessToken || envAccessToken;

  if (!pageId || !accessToken) {
    return { pageId, accessToken, source: 'none' };
  }
  return {
    pageId,
    accessToken,
    source: dbAccessToken ? 'config' : 'env',
  };
}

/**
 * Inspect `rawToken` via `GET /me?fields=id,name` first:
 * - If `me.id === pageId`: `rawToken` is ALREADY a direct Page Access Token -> use it directly
 *   without calling the redundant `GET /{pageId}?fields=access_token` exchange step.
 * - Otherwise (`rawToken` is a User Access Token): auto-exchange via `GET /{pageId}?fields=access_token,name`
 *   to obtain the Page's own `access_token` so unpublished photo uploads act as the Page itself.
 */
export async function resolvePageAccessToken(
  pageId: string,
  rawToken: string
): Promise<{
  ok: boolean;
  effectiveToken?: string;
  pageId?: string;
  pageName?: string;
  exchanged?: boolean;
  isDirectPageToken?: boolean;
  hasPageTokenField?: boolean;
  error?: string;
}> {
  const cleanPageId = pageId.trim();
  const cleanRawToken = rawToken.trim();
  if (!cleanPageId || !cleanRawToken) {
    return {
      ok: false,
      error: 'Vui lòng nhập đầy đủ Facebook Page ID và Access Token.',
    };
  }

  try {
    // Step 1: Check token identity directly via GET /v24.0/me?fields=id,name
    const meUrl = `https://graph.facebook.com/${GRAPH_API_VERSION}/me?fields=id,name&access_token=${encodeURIComponent(
      cleanRawToken
    )}`;
    const meRes = await fetch(meUrl, { signal: AbortSignal.timeout(12000) });
    const meData = await meRes.json().catch(() => ({}));

    if (!meRes.ok || meData.error) {
      return {
        ok: false,
        error: meData?.error?.message || `Graph API /me trả về HTTP ${meRes.status}`,
      };
    }

    // If me.id matches fbPageId -> already a direct Page Access Token! Skip exchange step.
    if (meData.id && String(meData.id) === cleanPageId) {
      return {
        ok: true,
        effectiveToken: cleanRawToken,
        pageId: String(meData.id),
        pageName: meData.name || cleanPageId,
        exchanged: false,
        isDirectPageToken: true,
        hasPageTokenField: true,
      };
    }

    // Step 2: Token is a User Access Token -> auto-exchange for Page Access Token
    const exchangeUrl = `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
      cleanPageId
    )}?fields=access_token,name&access_token=${encodeURIComponent(cleanRawToken)}`;

    const res = await fetch(exchangeUrl, { signal: AbortSignal.timeout(12000) });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || data.error) {
      return {
        ok: false,
        error: data?.error?.message || `Graph API trả về HTTP ${res.status}`,
      };
    }

    const returnedPageToken =
      typeof data.access_token === 'string' && data.access_token.trim()
        ? data.access_token.trim()
        : '';

    const effectiveToken = returnedPageToken || cleanRawToken;
    const exchanged = Boolean(returnedPageToken && returnedPageToken !== cleanRawToken);

    return {
      ok: true,
      effectiveToken,
      pageId: data.id ? String(data.id) : cleanPageId,
      pageName: data.name || cleanPageId,
      exchanged,
      isDirectPageToken: false,
      hasPageTokenField: Boolean(returnedPageToken),
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Lỗi kết nối tới Facebook Graph API.',
    };
  }
}

/**
 * Test Facebook Graph API Page ID & Access Token connectivity:
 * - Uses direct Page Access Token immediately when `/me` matches `pageId`.
 * - Auto-exchanges User Access Token -> Page Access Token when needed and checks `pages_manage_posts`.
 */
export async function testFacebookConnection(pageId: string, accessToken: string): Promise<{
  ok: boolean;
  pageName?: string;
  pageId?: string;
  tokenExchanged?: boolean;
  error?: string;
}> {
  const resolved = await resolvePageAccessToken(pageId, accessToken);
  if (!resolved.ok || !resolved.effectiveToken || !resolved.pageId) {
    return {
      ok: false,
      error: resolved.error || 'Kết nối Facebook Graph API thất bại.',
    };
  }

  try {
    // 1. If not already verified as a direct Page Access Token, verify exchanged effectiveToken acts as the Page
    if (!resolved.isDirectPageToken) {
      const meRes = await fetch(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/me?fields=id,name&access_token=${encodeURIComponent(
          resolved.effectiveToken
        )}`,
        { signal: AbortSignal.timeout(10000) }
      );
      const meData = await meRes.json().catch(() => ({}));

      if (!meRes.ok || meData.error) {
        return {
          ok: false,
          error:
            meData?.error?.message ||
            `Không thể xác thực Page Access Token (HTTP ${meRes.status}).`,
        };
      }

      if (meData.id && String(meData.id) !== String(resolved.pageId)) {
        return {
          ok: false,
          error: `Token hiện tại đang đại diện cho tài khoản cá nhân (ID: ${meData.id}) thay vì Fanpage (ID: ${resolved.pageId}). Không thể lấy Page Access Token tự động — hãy kiểm tra quyền quản trị Page và quyền pages_manage_posts / pages_show_list.`,
        };
      }
    }

    // 2. If user supplied a User Access Token that was exchanged, check pages_manage_posts permission explicitly
    if (resolved.exchanged) {
      try {
        const permRes = await fetch(
          `https://graph.facebook.com/${GRAPH_API_VERSION}/me/permissions?access_token=${encodeURIComponent(
            accessToken.trim()
          )}`,
          { signal: AbortSignal.timeout(8000) }
        );
        const permData = await permRes.json().catch(() => ({}));
        if (permRes.ok && Array.isArray(permData?.data)) {
          const managePosts = permData.data.find(
            (p: any) => p?.permission === 'pages_manage_posts' && p?.status === 'granted'
          );
          if (!managePosts) {
            return {
              ok: false,
              error:
                'Token đã kết nối được Fanpage nhưng thiếu quyền "pages_manage_posts". Vui lòng cấp quyền pages_manage_posts & pages_read_engagement rồi thử lại.',
            };
          }
        }
      } catch {
        // Non-fatal if /me/permissions is restricted for this token type
      }
    }

    // 3. Verify the Page Access Token can access the Page feed endpoint (validates pages_read_engagement / pages_manage_posts)
    const feedCheckRes = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(
        resolved.pageId
      )}/feed?limit=1&access_token=${encodeURIComponent(resolved.effectiveToken)}`,
      { signal: AbortSignal.timeout(10000) }
    );
    const feedCheckData = await feedCheckRes.json().catch(() => ({}));
    if (!feedCheckRes.ok || feedCheckData.error) {
      const errCode = feedCheckData?.error?.code;
      const errMsg = feedCheckData?.error?.message || `HTTP ${feedCheckRes.status}`;
      return {
        ok: false,
        error: `Page Token không đủ quyền thao tác bài viết trên Fanpage (${errCode ? `#${errCode}: ` : ''}${errMsg}). Vui lòng kiểm tra quyền pages_manage_posts & pages_read_engagement.`,
      };
    }

    return {
      ok: true,
      pageId: resolved.pageId,
      pageName: resolved.pageName || resolved.pageId,
      tokenExchanged: Boolean(resolved.exchanged),
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Lỗi xác thực quyền đăng bài Fanpage trên Facebook Graph API.',
    };
  }
}

/**
 * Select 5–8 cohesive photos from an album's candidate pool & optimize first 5 for Facebook Grid
 */
function selectAndOrderAutopilotPhotos(
  candidates: Array<{
    url: string;
    width?: number | null;
    height?: number | null;
    chunkTitle?: string | null;
    aiContext?: string | null;
    orderIndex: number;
  }>,
  preferredCount?: number
): string[] {
  if (candidates.length <= 5) {
    return candidates.map((c) => c.url);
  }

  // Random variable count in [5, 6, 7, 8]
  const possibleCounts = [5, 6, 7, 8].filter((n) => n <= candidates.length);
  const targetCount =
    preferredCount && preferredCount >= 5 && preferredCount <= 8 && preferredCount <= candidates.length
      ? preferredCount
      : possibleCounts[Math.floor(Math.random() * possibleCounts.length)] || Math.min(6, candidates.length);

  // Pick a random contiguous narrative window so photos share the same scene/emotional arc
  const maxStart = Math.max(0, candidates.length - targetCount);
  const startIdx = Math.floor(Math.random() * (maxStart + 1));
  const slice = candidates.slice(startIdx, startIdx + targetCount);

  // Optimize first 5 for Facebook 5-Photo Grid (#1, #2 top wide/hero; #3, #4, #5 square/close-up)
  const scoreTop = (item: (typeof slice)[0]) => {
    let score = 0;
    const w = item.width || 0;
    const h = item.height || 0;
    if (w > 0 && h > 0) {
      const ratio = w / h;
      if (ratio >= 1.15 && ratio <= 1.85) score += 20;
      else if (ratio >= 0.72 && ratio <= 1.15) score += 10;
    }
    const txt = `${item.chunkTitle || ''} ${item.aiContext || ''}`.toLowerCase();
    if (txt.includes('toàn cảnh') || txt.includes('cô dâu chú rể') || txt.includes('cinematic')) {
      score += 15;
    }
    return score;
  };

  const scoreSquare = (item: (typeof slice)[0]) => {
    let score = 0;
    const txt = `${item.chunkTitle || ''} ${item.aiContext || ''}`.toLowerCase();
    if (
      txt.includes('cận cảnh') ||
      txt.includes('ánh mắt') ||
      txt.includes('nụ cười') ||
      txt.includes('cảm xúc') ||
      txt.includes('chi tiết')
    ) {
      score += 20;
    }
    return score;
  };

  const pool = [...slice];
  pool.sort((a, b) => scoreTop(b) - scoreTop(a) || a.orderIndex - b.orderIndex);
  const top2 = pool.splice(0, 2);
  pool.sort((a, b) => scoreSquare(b) - scoreSquare(a) || a.orderIndex - b.orderIndex);
  const grid3 = pool.splice(0, Math.min(3, pool.length));
  pool.sort((a, b) => a.orderIndex - b.orderIndex);

  return [...top2, ...grid3, ...pool].map((i) => i.url);
}

/**
 * Generate a single high-quality, anti-repeat, chunk-aware Facebook post using Multimodal Vision
 */
export async function generateSingleAutoPost(
  slotIndex: number,
  scheduledFor: Date,
  options?: {
    excludeChunks?: string[];
    excludeAlbumIds?: string[];
    existingPostId?: string;
    keepExistingImages?: string[];
    forceAlbumId?: string | null;
    excludeStyleId?: string | null;
  }
) {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  // 1. Query recent 30-day ScheduledSocialPost to prevent repeating recently posted images
  const [recentPosts, publishedAlbums, setting, generalDbChunks, testimonials] = await Promise.all([
    prisma.scheduledSocialPost.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { id: true, imageUrls: true, albumId: true },
    }),
    prisma.album.findMany({
      where: { published: true },
      include: {
        media: { orderBy: { orderIndex: 'asc' } },
      },
    }),
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    prisma.mediaFile.findMany({
      where: { chunkStatus: 'CHUNKED', aiContext: { not: null } },
      select: { url: true, chunkTitle: true, chunkGroup: true, aiContext: true },
      take: 40,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.testimonial.findMany({
      where: { published: true },
      select: { coupleNames: true, quote: true },
      take: 10,
    }),
  ]);

  if (publishedAlbums.length === 0) {
    throw new Error('Chưa có Album nào được xuất bản trong hệ thống để tạo bài tự động.');
  }

  const usedImageSet = new Set<string>();
  recentPosts.forEach((p) => {
    if (options?.existingPostId && p.id === options.existingPostId) return;
    (p.imageUrls || []).forEach((u) => usedImageSet.add(u));
  });

  // 2. Choose an eligible album (preferring albums not used in today's other slots & with >= 5 unused photos)
  const excludeAlbumSet = new Set(options?.excludeAlbumIds || []);
  let selectedAlbum: (typeof publishedAlbums)[0] | null = null;
  let chosenImageUrls: string[] = [];

  if (options?.forceAlbumId) {
    selectedAlbum = publishedAlbums.find((a) => a.id === options.forceAlbumId) || null;
  }

  if (options?.keepExistingImages && options.keepExistingImages.length > 0 && selectedAlbum) {
    chosenImageUrls = options.keepExistingImages;
  } else {
    // Rank albums by having >= 5 unused photos and not used earlier today
    const albumWithUnused = publishedAlbums.map((album) => {
      const allAlbumUrls: Array<{ url: string; orderIndex: number }> = [];
      const seen = new Set<string>();
      if (album.coverImage && album.coverImage.trim()) {
        seen.add(album.coverImage.trim());
        allAlbumUrls.push({ url: album.coverImage.trim(), orderIndex: 0 });
      }
      (album.media || []).forEach((m, idx) => {
        if (m.url && m.url.trim() && !seen.has(m.url.trim())) {
          seen.add(m.url.trim());
          allAlbumUrls.push({ url: m.url.trim(), orderIndex: idx + 1 });
        }
      });

      const unused = allAlbumUrls.filter((item) => !usedImageSet.has(item.url));
      return {
        album,
        allAlbumUrls,
        unused,
        notUsedToday: !excludeAlbumSet.has(album.id),
      };
    });

    const tier1 = albumWithUnused.filter((a) => a.notUsedToday && a.unused.length >= 5);
    const tier2 = albumWithUnused.filter((a) => a.unused.length >= 5);
    const tier3 = albumWithUnused.filter((a) => a.notUsedToday && a.allAlbumUrls.length >= 5);
    const tier4 = albumWithUnused.filter((a) => a.allAlbumUrls.length > 0);

    const pickPool =
      tier1.length > 0 ? tier1 : tier2.length > 0 ? tier2 : tier3.length > 0 ? tier3 : tier4;

    const picked = selectedAlbum
      ? albumWithUnused.find((a) => a.album.id === selectedAlbum!.id) || pickPool[0]
      : pickPool[Math.floor(Math.random() * pickPool.length)];

    selectedAlbum = picked.album;
    const candidateSource = picked.unused.length >= 5 ? picked.unused : picked.allAlbumUrls;

    // Fetch MediaFile chunks/dimensions & Hero aesthetic scores for candidate images
    const mediaMetaRows = await prisma.mediaFile.findMany({
      where: { url: { in: candidateSource.map((c) => c.url) } },
      select: {
        url: true,
        width: true,
        height: true,
        chunkTitle: true,
        aiContext: true,
        isBestHero: true,
        aestheticScore: true,
      },
    });
    const metaMap = new Map(mediaMetaRows.map((m) => [m.url, m]));

    const enrichedCandidates = candidateSource
      .map((c) => {
        const m = metaMap.get(c.url);
        return {
          url: c.url,
          orderIndex: c.orderIndex,
          width: m?.width ?? null,
          height: m?.height ?? null,
          chunkTitle: m?.chunkTitle ?? null,
          aiContext: m?.aiContext ?? null,
          isBestHero: Boolean(m?.isBestHero),
          aestheticScore: Number(m?.aestheticScore || 0),
        };
      })
      .sort((a, b) => {
        if (a.isBestHero !== b.isBestHero) return a.isBestHero ? -1 : 1;
        if (b.aestheticScore !== a.aestheticScore) return b.aestheticScore - a.aestheticScore;
        return (a.orderIndex ?? 0) - (b.orderIndex ?? 0);
      });

    chosenImageUrls = selectAndOrderAutopilotPhotos(enrichedCandidates);
  }

  if (!selectedAlbum || chosenImageUrls.length === 0) {
    throw new Error('Không tìm thấy ảnh hợp lệ từ các Album để tạo bài tự động.');
  }

  // 3. Weighted random sampling of 3–5 Knowledge Chunks (non-overlapping with earlier slots today)
  const excludeChunkSet = new Set((options?.excludeChunks || []).map((c) => c.toLowerCase()));
  const selectedPhotoChunks = await prisma.mediaFile.findMany({
    where: { url: { in: chosenImageUrls } },
    select: { url: true, chunkTitle: true, aiContext: true, aiContextChunk: true },
  });

  const chunkPool: WeightedChunkItem[] = [];
  selectedPhotoChunks.forEach((m) => {
    const obj = (m.aiContextChunk || {}) as any;
    const text = [m.chunkTitle, m.aiContext || obj?.visualDescription].filter(Boolean).join(' — ').trim();
    if (text && !excludeChunkSet.has(text.toLowerCase())) {
      chunkPool.push({ text, weight: 10 });
    }
  });

  if (setting?.brandBio && !excludeChunkSet.has(`triết lý plusmoments: ${setting.brandBio}`.toLowerCase())) {
    chunkPool.push({ text: `Triết lý PlusMoments: ${setting.brandBio}`, weight: 4.5 });
  }
  if (selectedAlbum.seoArticle) {
    const paras = selectedAlbum.seoArticle
      .split(/\n+/)
      .map((p) => p.replace(/^#+\s*/, '').trim())
      .filter((p) => p.length > 45 && !excludeChunkSet.has(p.slice(0, 220).toLowerCase()));
    paras.slice(0, 5).forEach((p) => {
      chunkPool.push({ text: p.slice(0, 220), weight: 4 });
    });
  }
  testimonials.forEach((t) => {
    if (!t.quote) return;
    const txt = `Trải nghiệm cặp đôi ${t.coupleNames || ''}: "${t.quote.trim().slice(0, 150)}"`;
    if (!excludeChunkSet.has(txt.toLowerCase())) {
      chunkPool.push({ text: txt, weight: 3 });
    }
  });
  generalDbChunks.forEach((gc) => {
    const txt = [gc.chunkTitle || gc.chunkGroup, gc.aiContext].filter(Boolean).join(' — ').trim();
    if (txt && !excludeChunkSet.has(txt.toLowerCase())) {
      chunkPool.push({ text: txt.slice(0, 200), weight: 2 });
    }
  });

  const sampledChunks = weightedSampleChunks(chunkPool, 3, 5);

  // 4. Pick Slot Mood + Distinct Editorial Style
  const slotMood = SLOT_THEMES[((slotIndex - 1) % 3) + 1] || SLOT_THEMES[1];
  const editorialStyle = pickEditorialStyle(
    slotIndex + Math.floor(Math.random() * EDITORIAL_STYLES.length),
    options?.excludeStyleId || null
  );

  // 5. Load up to 5 real images into Gemini Multimodal Vision
  const visionParts = await loadClusterVisionParts(chosenImageUrls, 5);

  const baseUrl = getCanonicalBaseUrl(setting?.canonicalBaseUrl);
  const targetAlbumUrl = selectedAlbum.slug
    ? `${baseUrl}/bo-suu-tap/${selectedAlbum.slug}`
    : `${baseUrl}/bo-suu-tap`;
  const effectiveHotline = setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901 577 993';
  const effectiveAddress =
    setting?.studioAddress?.trim() || setting?.address?.trim() || '32/35 Cao Thắng, Q.3, TP.HCM';

  const systemInstruction = `Bạn là Creative Copywriter chuyên nghiệp viết bài hằng ngày cho Fanpage Facebook của PlusMoments — Wedding Pictures & Films (${effectiveAddress} • Zalo tư vấn: ${effectiveHotline}).
Văn phong tự nhiên, tinh tế như một người kể chuyện tại Sài Gòn, chuẩn thuật toán tăng tương tác tự nhiên (3-Second Hook Architecture) — tuyệt đối không viết kiểu AI rập khuôn hay quảng cáo khô cứng.

QUY TẮC BẮT BUỘC:
1. QUAN SÁT TRỰC TIẾP ẢNH THẬT ĐÍNH KÈM: Mô tả chân thật đúng ánh mắt, cử chỉ, ánh sáng, không gian và trang phục thực tế nhìn thấy trong ảnh. Tuyệt đối không bịa sai chi tiết không có trong ảnh.
2. CẤM TUYỆT ĐỐI MẪU CŨ:
   - KHÔNG mở đầu bằng tiêu đề viết hoa toàn bộ (cấm "💌 TIÊU ĐỀ...", cấm "✨ TÊN ALBUM...").
   - KHÔNG dùng mở đầu khuôn mẫu "Gửi [Tên cô dâu] & [Tên chú rể], ngày hôm ấy...".
   - KHÔNG liệt kê gạch đầu dòng khô cứng ("• Cặp đôi: ... • Concept: ... • Địa điểm: ...").
   - KHÔNG dùng dấu ngăn cách "---".
   - KHÔNG chèn bất kỳ đường link URL nào (https://..., plusmoments.vn/...) vào "caption" chính để tránh bị Facebook bóp reach (link chỉ đặt trong "firstComment").
   - KHÔNG nêu giá tiền số (VNĐ, triệu đồng, % giảm giá).
3. QUY TẮC "NỐI MẠCH CẢM XÚC" CHO "firstCommentLead" (45 – 70 TỪ, CHỈ VIẾT LỜI DẪN — KHÔNG GÕ URL):
   - CẤM TUYỆT ĐỐI câu rập khuôn kiểu "✨ Xem trọn vẹn bộ ảnh chất lượng cao của hai bạn tại website PlusMoments nhé...".
   - Viết 2–3 câu hoàn chỉnh, trọn ý, kết thúc bằng dấu chấm câu rõ ràng (.), nối tiếp trực tiếp 1 chi tiết đắt giá vừa nhắc trong "caption" (tên cặp đôi, ánh sáng lễ đường/nắng chiều, trang phục áo dài/váy cưới, khoảnh khắc gia đình...).
   - KHÔNG tự gõ lại đường link URL hay số Zalo (hệ thống sẽ tự động nối đường link đích sạch xuống dòng mới ở cuối).
4. BLACKLIST SÁO NGỮ CẤM TUYỆT ĐỐI:
${AI_CLICHE_BLACKLIST.map((p) => `   - "${p}"`).join('\n')}`;

  const userPrompt = `${
    visionParts.length > 0
      ? `Quan sát kỹ ${visionParts.length} tấm ảnh thật đính kèm rồi mới viết bài để từng câu chữ khớp 100% với cảm xúc & bối cảnh thực tế.`
      : 'Dựa vào thông tin bộ ảnh và các chất liệu bên dưới để viết bài giàu cảm xúc tự nhiên.'
  }

=== KHUNG GIỜ & CÔNG THỨC HOOK BẮT BUỘC ===
- Khung giờ: Bài #${slotIndex} — ${slotMood.label}
- Sắc thái khung giờ: ${slotMood.angle}
- Công thức Hook bắt buộc: ${editorialStyle.label} (${editorialStyle.shortName}) — ${editorialStyle.promptGuide}

=== NGỮ CẢNH BỘ ẢNH (LỒNG GHÉP TỰ NHIÊN, KHÔNG LIỆT KÊ KHÔ CỨNG) ===
- Tên bộ sưu tập: "${selectedAlbum.title}"
- Cặp đôi: "${selectedAlbum.coupleNames}"
- Phong cách: "${selectedAlbum.concept}"
- Bối cảnh: "${selectedAlbum.location}"
- Đường link đích cho firstComment: ${targetAlbumUrl}
${selectedAlbum.description ? `- Câu chuyện: "${selectedAlbum.description.slice(0, 220)}"` : ''}

=== KNOWLEDGE CHUNKS NGẪU NHIÊN (${sampledChunks.length} CHUNKS — LÀM CẢM HỨNG CÂU CHỮ) ===
${sampledChunks.length > 0 ? sampledChunks.map((c, i) => `• ${i + 1}. ${c}`).join('\n') : '• Viết trực tiếp theo cảm nhận thị giác từ ảnh thực tế.'}

=== BỐ CỤC CAPTION FACEBOOK CHUẨN VIRAL STORYTELLING (120 – 170 TỪ, ZERO-LINK) ===
1. Dòng Hook mở đầu (1–2 câu tự nhiên, viết chữ thường tinh tế theo đúng công thức "${editorialStyle.shortName}" để người xem bấm "Xem thêm").
2. 2–3 đoạn ngắn thoáng mắt (mỗi đoạn 2–3 câu) kể lại cảm xúc thật của ${selectedAlbum.coupleNames} hoặc không khí buổi chụp, tuyệt đối không viết gạch đầu dòng thông số.
3. Kết thân bài bằng đúng 1 câu hỏi mở nhẹ nhàng khơi gợi bình luận hoặc tag người thương / hội bạn thân.
4. Chân bài tối giản đúng 2 dòng + 3–4 hashtag gọn gàng (KHÔNG có "---", KHÔNG có URL):
PlusMoments — Wedding Pictures & Films
${effectiveAddress} • Zalo tư vấn: ${effectiveHotline}
#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM

CHỈ TRẢ VỀ JSON HỢP LỆ THEO ĐÚNG CẤU TRÚC SAU (KHÔNG BỌC MARKDOWN):
{
  "caption": "Nội dung bài đăng chính (Zero-Link)...",
  "firstCommentLead": "2–3 câu lời dẫn cảm xúc trọn ý (45–70 từ, kết thúc bằng dấu chấm câu rõ ràng, nối tiếp chi tiết đắt giá trong caption, KHÔNG chèn URL)"
}`;

  // 6. Call Gemini Multimodal API (temperature = 0.85, structured JSON)
  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();
  const candidateModels = [
    preferredModel,
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
  ].filter(
    (m, idx, arr) =>
      m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx
  );

  let generatedCaption = '';
  let generatedFirstComment = '';
  const requestParts: any[] = [...visionParts, { text: userPrompt }];

  if (apiKey) {
    const jsonSchema = {
      type: 'OBJECT',
      properties: {
        caption: { type: 'STRING' },
        firstCommentLead: { type: 'STRING' },
      },
      required: ['caption', 'firstCommentLead'],
    };

    for (const modelName of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const callModel = async (includeThinkingZero: boolean) => {
          const generationConfig: Record<string, any> = {
            temperature: 0.85,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
            responseSchema: jsonSchema,
          };
          if (includeThinkingZero) {
            generationConfig.thinkingConfig = { thinkingBudget: 0 };
          }
          const r = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: 'user', parts: requestParts }],
              generationConfig,
            }),
            signal: AbortSignal.timeout(26000),
          });
          const payload = await r.json().catch(() => null);
          return { res: r, raw: payload };
        };

        let { res, raw } = await callModel(true);
        if (
          !res.ok &&
          res.status === 400 &&
          JSON.stringify(raw || '').toLowerCase().includes('thinking')
        ) {
          ({ res, raw } = await callModel(false));
        }

        const parts: any[] = raw?.candidates?.[0]?.content?.parts || [];
        const textOut = parts
          .filter((p) => !p?.thought && typeof p?.text === 'string')
          .map((p) => p.text)
          .join('\n')
          .trim();

        if (res.ok && textOut) {
          const cleaned = textOut
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '')
            .trim();
          try {
            const parsed = JSON.parse(cleaned);
            if (parsed && typeof parsed.caption === 'string' && parsed.caption.trim()) {
              const safeCap = sanitizeSocialText(parsed.caption);
              if (!hasRawJsonLeak(safeCap)) {
                generatedCaption = safeCap;
                const leadRaw =
                  (typeof parsed.firstCommentLead === 'string' && parsed.firstCommentLead.trim()) ||
                  (typeof parsed.firstComment === 'string' && parsed.firstComment.trim()) ||
                  '';
                if (leadRaw && !/\(\d{1,3}\)|\b\d{1,3}\)\s+\S+/.test(leadRaw)) {
                  const assembled = assembleFacebookFirstComment({
                    leadText: leadRaw,
                    url: targetAlbumUrl,
                    type: 'album',
                    hotline: effectiveHotline,
                  });
                  if (!isCorruptedFirstComment(assembled)) {
                    generatedFirstComment = assembled;
                  }
                }
                break;
              }
            }
          } catch {
            // Safe recovery from truncated JSON: extract clean caption text & trim cutoffs; never leak raw JSON
            const recovered = sanitizeSocialText(cleaned);
            if (recovered && !hasRawJsonLeak(recovered) && recovered.length >= 60) {
              generatedCaption = recovered;
              break;
            }
            console.warn(
              `[AUTOPILOT_GEMINI] Model ${modelName} returned truncated/invalid JSON, trying next model.`
            );
          }
        }
      } catch (err: any) {
        console.warn(`[AUTOPILOT_GEMINI] Model ${modelName} failed:`, err?.message);
      }
    }
  }

  if (!generatedCaption || hasRawJsonLeak(generatedCaption)) {
    generatedCaption = `Có những khoảnh khắc trong buổi chụp cùng ${selectedAlbum.coupleNames} mà cả ekip bấm máy cũng phải lặng đi vài giây để giữ trọn cảm xúc thật nhất.

Không cần những tư thế tạo dáng cầu kỳ hay kịch bản gò bó, chính nụ cười tự nhiên và ánh mắt hai bạn dành cho nhau giữa bối cảnh ${selectedAlbum.location} đã tạo nên tinh thần rất riêng cho bộ ảnh "${selectedAlbum.title}".

Còn bạn, bạn thích bộ ảnh cưới của mình mang không khí rộn ràng bên hội bạn thân hay nhẹ nhàng, riêng tư chỉ có hai người?

PlusMoments — Wedding Pictures & Films
${effectiveAddress} • Zalo tư vấn: ${effectiveHotline}
#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM`;
  }

  // Strictly sanitize JSON fragments, truncated endings & enforce Zero-Link In Caption
  generatedCaption = sanitizeSocialText(generatedCaption);

  if (!generatedFirstComment) {
    generatedFirstComment = buildFacebookFirstComment({
      type: 'album',
      url: targetAlbumUrl,
      title: selectedAlbum.title,
      coupleNames: selectedAlbum.coupleNames,
      location: selectedAlbum.location,
      concept: selectedAlbum.concept,
      hotline: effectiveHotline,
    });
  } else if (!generatedFirstComment.includes(targetAlbumUrl)) {
    generatedFirstComment = `${generatedFirstComment.trim()}\n${targetAlbumUrl}`;
  }

  // 7. Save or Update ScheduledSocialPost in PostgreSQL
  if (options?.existingPostId) {
    return await prisma.scheduledSocialPost.update({
      where: { id: options.existingPostId },
      data: {
        albumId: selectedAlbum.id,
        albumTitle: selectedAlbum.title,
        albumSlug: selectedAlbum.slug,
        caption: generatedCaption,
        firstComment: generatedFirstComment,
        imageUrls: chosenImageUrls,
        chunksUsed: sampledChunks,
        styleLabel: editorialStyle.label,
        status: 'READY',
        errorMessage: null,
      },
    });
  }

  return await prisma.scheduledSocialPost.create({
    data: {
      albumId: selectedAlbum.id,
      albumTitle: selectedAlbum.title,
      albumSlug: selectedAlbum.slug,
      slotIndex,
      scheduledFor,
      caption: generatedCaption,
      firstComment: generatedFirstComment,
      imageUrls: chosenImageUrls,
      chunksUsed: sampledChunks,
      styleLabel: editorialStyle.label,
      status: 'READY',
    },
  });
}

/**
 * Generates a bespoke, context-matched Auto First Comment (45–75 words, Zero-Template)
 * directly aligned with a post's caption, album/blog context, and destination URL.
 */
export async function generateContextFirstCommentWithGemini(params: {
  caption: string;
  url: string;
  type?: 'album' | 'blog';
  title?: string | null;
  coupleNames?: string | null;
  location?: string | null;
  concept?: string | null;
  previousComment?: string | null;
}): Promise<string> {
  const setting = await prisma.systemSetting.findUnique({ where: { id: 'default' } });
  const effectiveHotline =
    setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901 577 993';
  const cleanUrl = (params.url || 'https://plusmoments.vn/bo-suu-tap').trim();
  const type = params.type || (cleanUrl.includes('/blog/') ? 'blog' : 'album');

  const fallback = buildFacebookFirstComment({
    type,
    url: cleanUrl,
    title: params.title,
    coupleNames: params.coupleNames,
    location: params.location,
    concept: params.concept,
    hotline: effectiveHotline,
  });

  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
  if (!apiKey) return fallback;

  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();
  const candidateModels = [
    preferredModel,
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
  ].filter(
    (m, idx, arr) =>
      m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx
  );

  const systemInstruction = `Bạn là Creative Copywriter của PlusMoments — Wedding Pictures & Films (plusmoments.vn).
Hãy viết 1 đoạn bình luận tự nhiên dài 2–3 câu hoàn chỉnh (khoảng 45–65 từ) nối tiếp cảm xúc từ Caption bài viết:

QUY TẮC BẮT BUỘC:
1. Viết trực tiếp 2–3 câu văn xuôi tự nhiên, trọn ý, kết thúc bằng dấu chấm câu rõ ràng (.).
2. TUYỆT ĐỐI KHÔNG đánh số từ, KHÔNG dùng ngoặc đơn đếm từ kiểu (1) (2)..., KHÔNG markdown, KHÔNG tự chèn URL hay số Zalo (hệ thống sẽ tự động nối đường link đích sạch xuống dưới).
3. CẤM TUYỆT ĐỐI câu khuôn mẫu cũ kiểu "✨ Xem trọn vẹn bộ ảnh chất lượng cao của hai bạn tại website PlusMoments nhé..." và cấm dùng emoji rườm rà.
4. BẮT BUỘC KHỚP 100% NGỮ CẢNH BÀI VIẾT:
   - Nếu là bài Bộ Sưu Tập (Album): Nối tiếp 1 chi tiết đắt giá nhất ngay trong Caption vừa đăng (tên cặp đôi, ánh sáng, trang phục, bối cảnh địa điểm, khoảnh khắc gia đình/bạn thân...) và mời dâu rể cảm nhận trọn vẹn câu chuyện bộ ảnh (không nêu giá số).
   - Nếu là bài Cẩm Nang Cưới (Blog): Tóm tắt 1 mẹo thực chiến đắt giá nhất trong bài viết như lời nhắn nhủ chân thành cho các cặp đôi sắp cưới.
5. Chỉ trả về đúng đoạn lời dẫn hoàn chỉnh (plain text), không thêm giải thích hay dấu ngoặc kép.`;

  const userPrompt = `=== LOẠI BÀI ĐĂNG ===
${type === 'blog' ? 'Bài chia sẻ Cẩm Nang Cưới (BlogPost)' : 'Bài chia sẻ Bộ Sưu Tập Ảnh Cưới (Album)'}
${params.title ? `- Tiêu đề: "${params.title}"` : ''}
${params.coupleNames ? `- Cặp đôi: "${params.coupleNames}"` : ''}
${params.location ? `- Bối cảnh / Địa điểm: "${params.location}"` : ''}
${params.concept ? `- Phong cách / Concept: "${params.concept}"` : ''}

=== CAPTION BÀI ĐĂNG HIỆN TẠI ===
${params.caption}
${params.previousComment && !isCorruptedFirstComment(params.previousComment) ? `\n=== LỜI DẪN CŨ (VIẾT KHÁC HẲN CÁCH MỞ ĐẦU CÂU NÀY) ===\n${params.previousComment}` : ''}`;

  for (const modelName of candidateModels) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.75,
            maxOutputTokens: 2048,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
        signal: AbortSignal.timeout(24000),
      });

      const data = await res.json().catch(() => null);
      const parts: any[] = data?.candidates?.[0]?.content?.parts || [];
      const out = parts
        .filter((p) => !p?.thought && typeof p?.text === 'string')
        .map((p) => p.text)
        .join('\n')
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .trim();

      if (res.ok && out) {
        // Reject if model leaked word-numbering or stopped mid-sentence
        if (/\(\d{1,3}\)\s*\S+|\b\d{1,3}\)\s+[a-zA-ZÀ-ỹ]/u.test(out)) {
          console.warn(`[FIRST_COMMENT_GEMINI] Model ${modelName} leaked word numbering, trying next.`);
          continue;
        }
        const assembled = assembleFacebookFirstComment({
          leadText: out,
          url: cleanUrl,
          type,
          hotline: effectiveHotline,
        });
        if (!isCorruptedFirstComment(assembled)) {
          return assembled;
        }
      }
    } catch (err: any) {
      console.warn(`[FIRST_COMMENT_GEMINI] Model ${modelName} failed:`, err?.message);
    }
  }

  return fallback;
}

/**
 * Regenerates the context-matched Auto First Comment for an existing ScheduledSocialPost
 * based on its current (or newly edited) caption and saves it to PostgreSQL.
 */
export async function regenerateFirstCommentForPost(postId: string, customCaption?: string) {
  const [post, setting] = await Promise.all([
    prisma.scheduledSocialPost.findUnique({ where: { id: postId } }),
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
  ]);

  if (!post) {
    throw new Error('Không tìm thấy bài đăng trong hàng đợi.');
  }

  const album = post.albumId
    ? await prisma.album.findUnique({
        where: { id: post.albumId },
        select: { title: true, slug: true, coupleNames: true, location: true, concept: true },
      })
    : null;

  const baseUrl = getCanonicalBaseUrl(setting?.canonicalBaseUrl);
  const slug = album?.slug || post.albumSlug;
  const targetUrl = slug ? `${baseUrl}/bo-suu-tap/${slug}` : `${baseUrl}/bo-suu-tap`;
  const effectiveCaption =
    typeof customCaption === 'string' && customCaption.trim()
      ? stripLinksFromFacebookCaption(customCaption)
      : post.caption;

  const newFirstComment = await generateContextFirstCommentWithGemini({
    caption: effectiveCaption,
    url: targetUrl,
    type: 'album',
    title: album?.title || post.albumTitle,
    coupleNames: album?.coupleNames,
    location: album?.location,
    concept: album?.concept,
    previousComment: post.firstComment,
  });

  const updated = await prisma.scheduledSocialPost.update({
    where: { id: post.id },
    data: {
      caption: effectiveCaption,
      firstComment: newFirstComment,
    },
  });

  return updated;
}

/**
 * Publish a ScheduledSocialPost directly to Facebook Page via Graph API
 * Step 1: Upload each photo unpublished (/{page-id}/photos with published=false)
 * Step 2: Publish multi-photo post (/{page-id}/feed with attached_media) with ZERO-LINK caption
 * Step 3: Auto First-Comment via POST /v21.0/{postId}/comments carrying the website link
 */
export async function publishPostToFacebookGraphAPI(
  post: {
    id: string;
    caption: string;
    firstComment?: string | null;
    imageUrls: string[];
    albumTitle?: string | null;
    albumSlug?: string | null;
    firstCommentUrl?: string | null;
    contentType?: 'album' | 'blog';
  },
  configOverride?: { fbPageId?: string | null; fbAccessToken?: string | null } | null,
  triggerSource: 'CRON' | 'MANUAL' = 'CRON'
): Promise<{
  ok: boolean;
  fbPostId?: string;
  firstCommentId?: string | null;
  firstCommentText?: string | null;
  error?: string;
  updatedPost: any;
}> {
  const [dbConfig, setting] = await Promise.all([
    getOrCreateSocialAutoConfig(),
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
  ]);

  const mergedConfig = {
    fbPageId: configOverride?.fbPageId?.trim() || dbConfig.fbPageId,
    fbAccessToken: configOverride?.fbAccessToken?.trim() || dbConfig.fbAccessToken,
  };

  const { pageId, accessToken } = resolveFacebookCredentials(mergedConfig);

  if (!pageId || !accessToken) {
    const errMsg =
      'Chưa cấu hình Facebook Page ID hoặc Page Access Token (trong Cấu Hình Auto-Post hoặc biến môi trường FB_PAGE_ID / FB_ACCESS_TOKEN).';
    const updatedPost = await prisma.scheduledSocialPost.update({
      where: { id: post.id },
      data: { status: 'FAILED', errorMessage: errMsg, triggerSource },
    });
    return { ok: false, error: errMsg, updatedPost };
  }

  const baseUrl = getCanonicalBaseUrl(setting?.canonicalBaseUrl);

  try {
    // Step 0: Auto-resolve Page Access Token from rawToken via GET /{pageId}?fields=access_token,name
    // Prevents (#200) "Unpublished posts must be posted to a page as the page itself" when a User Access Token is stored.
    const tokenResolution = await resolvePageAccessToken(pageId, accessToken);
    if (!tokenResolution.ok || !tokenResolution.effectiveToken) {
      throw new Error(
        `Không thể lấy Page Access Token cho Fanpage ${pageId}: ${
          tokenResolution.error || 'Token không hợp lệ hoặc thiếu quyền quản trị Page.'
        }`
      );
    }
    const effectiveToken = tokenResolution.effectiveToken;

    // Step 0.5: Final Safety Gate — sanitize caption & refuse to publish raw JSON leaks or empty text
    const sanitizedCaption = sanitizeSocialText(post.caption);
    if (!sanitizedCaption || hasRawJsonLeak(sanitizedCaption)) {
      throw new Error(
        'Từ chối đăng lên Facebook: Caption đang chứa chuỗi JSON thô bị cắt cụt hoặc rỗng. Vui lòng bấm "AI Viết Lại Bài Này" hoặc chỉnh sửa caption sạch trước khi đăng.'
      );
    }

    // Step 1: Sequentially upload each image unpublished to preserve exact 5-photo grid order
    const mediaFbIds: string[] = [];

    for (const rawUrl of post.imageUrls || []) {
      const absoluteUrl = toAbsolutePhotoUrl(rawUrl, baseUrl);
      const photoRes = await fetch(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(pageId)}/photos`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: absoluteUrl,
            published: false,
            access_token: effectiveToken,
          }),
          signal: AbortSignal.timeout(20000),
        }
      );

      const photoData = await photoRes.json().catch(() => ({}));
      if (!photoRes.ok || !photoData.id) {
        const fbCode = photoData?.error?.code ? `(#${photoData.error.code}${photoData?.error?.error_subcode ? `/${photoData.error.error_subcode}` : ''}) ` : '';
        const apiErr = photoData?.error?.message || `Upload ảnh thất bại (HTTP ${photoRes.status})`;
        throw new Error(`Lỗi upload ảnh lên Facebook: ${fbCode}${apiErr}`);
      }
      mediaFbIds.push(String(photoData.id));
    }

    // Step 2: Publish multi-photo feed post with attached_media (strictly sanitized & Zero-Link in Caption)
    const feedPayload: Record<string, any> = {
      message: sanitizedCaption,
      access_token: effectiveToken,
    };
    if (mediaFbIds.length > 0) {
      feedPayload.attached_media = mediaFbIds.map((id) => ({ media_fbid: id }));
    }

    const feedRes = await fetch(
      `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(pageId)}/feed`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(feedPayload),
        signal: AbortSignal.timeout(20000),
      }
    );

    const feedData = await feedRes.json().catch(() => ({}));
    if (!feedRes.ok || (!feedData.id && !feedData.post_id)) {
      const fbCode = feedData?.error?.code ? `(#${feedData.error.code}${feedData?.error?.error_subcode ? `/${feedData.error.error_subcode}` : ''}) ` : '';
      const apiErr = feedData?.error?.message || `Đăng bài thất bại (HTTP ${feedRes.status})`;
      throw new Error(`Lỗi đăng bài lên Fanpage: ${fbCode}${apiErr}`);
    }

    const fbPostId = String(feedData.post_id || feedData.id);

    // Step 3: Auto First-Comment with Website URL (safe try/catch so main post stays PUBLISHED even if comment fails)
    let firstCommentId: string | null = null;
    let firstCommentText: string | null = null;
    const targetUrl =
      post.firstCommentUrl?.trim() ||
      (post.albumSlug ? `${baseUrl}/bo-suu-tap/${post.albumSlug}` : `${baseUrl}/bo-suu-tap`);

    if (targetUrl) {
      firstCommentText =
        post.firstComment && !isCorruptedFirstComment(post.firstComment)
          ? post.firstComment.trim()
          : await generateContextFirstCommentWithGemini({
              caption: sanitizedCaption,
              url: targetUrl,
              type: post.contentType || 'album',
              title: post.albumTitle,
            });

      try {
        const commentRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(fbPostId)}/comments`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: firstCommentText,
              access_token: effectiveToken,
            }),
            signal: AbortSignal.timeout(15000),
          }
        );
        const commentData = await commentRes.json().catch(() => ({}));
        if (commentRes.ok && commentData?.id) {
          firstCommentId = String(commentData.id);
          console.log(`[FB_FIRST_COMMENT_OK] Post ${fbPostId} -> Comment ${firstCommentId}`);
        } else {
          console.warn(
            `[FB_FIRST_COMMENT_WARN] Post ${fbPostId} published, but first comment returned:`,
            commentData?.error?.message || `HTTP ${commentRes.status}`
          );
        }
      } catch (commentErr: any) {
        console.warn(
          `[FB_FIRST_COMMENT_WARN] Post ${fbPostId} published, but first comment failed:`,
          commentErr?.message || commentErr
        );
      }
    }

    const updatedPost = await prisma.scheduledSocialPost.update({
      where: { id: post.id },
      data: {
        status: 'PUBLISHED',
        caption: sanitizedCaption,
        ...(firstCommentText ? { firstComment: firstCommentText } : {}),
        fbPostId,
        publishedAt: new Date(),
        triggerSource,
        errorMessage: null,
      },
    });

    return { ok: true, fbPostId, firstCommentId, firstCommentText, updatedPost };
  } catch (err: any) {
    const errorMessage = err?.message || 'Lỗi không xác định khi gọi Facebook Graph API.';
    const updatedPost = await prisma.scheduledSocialPost.update({
      where: { id: post.id },
      data: {
        status: 'FAILED',
        triggerSource,
        errorMessage,
      },
    });
    return { ok: false, error: errorMessage, updatedPost };
  }
}

/**
 * Scan and automatically sanitize any queued (READY / FAILED) posts in PostgreSQL
 * whose captions contain raw JSON wrappers (`{"caption":...`) or literal `\\n\\n`.
 */
export async function sanitizeCorruptedQueuedSocialPosts(): Promise<{
  scannedCount: number;
  cleanedCount: number;
}> {
  const candidates = await prisma.scheduledSocialPost.findMany({
    where: {
      status: { in: ['READY', 'FAILED'] },
      OR: [
        { caption: { contains: '"caption"' } },
        { caption: { contains: '{"caption"' } },
        { caption: { contains: '\\n\\n' } },
      ],
    },
    select: { id: true, caption: true },
  });

  let cleanedCount = 0;
  for (const row of candidates) {
    const cleaned = sanitizeSocialText(row.caption);
    if (cleaned && !hasRawJsonLeak(cleaned) && cleaned !== row.caption) {
      await prisma.scheduledSocialPost.update({
        where: { id: row.id },
        data: { caption: cleaned },
      });
      cleanedCount += 1;
    }
  }

  return { scannedCount: candidates.length, cleanedCount };
}

/**
 * Update the caption (`message`) of an already-published Facebook post in-place
 * via POST https://graph.facebook.com/v21.0/{fbPostId} without losing photos or engagement.
 */
export async function updatePublishedFacebookPostCaption(
  postId: string,
  customCaption?: string
): Promise<{ ok: boolean; error?: string; updatedPost?: any }> {
  const [post, dbConfig] = await Promise.all([
    prisma.scheduledSocialPost.findUnique({ where: { id: postId } }),
    getOrCreateSocialAutoConfig(),
  ]);

  if (!post) {
    return { ok: false, error: 'Không tìm thấy bài đăng.' };
  }
  if (!post.fbPostId) {
    return {
      ok: false,
      error: 'Bài viết này chưa có Facebook Post ID nên không thể cập nhật trực tiếp trên Facebook.',
    };
  }

  const cleanCaption = sanitizeSocialText(
    typeof customCaption === 'string' && customCaption.trim() ? customCaption : post.caption
  );
  if (!cleanCaption || hasRawJsonLeak(cleanCaption)) {
    return {
      ok: false,
      error:
        'Caption sau khi làm sạch vẫn chứa chuỗi JSON thô hoặc rỗng. Vui lòng chỉnh sửa nội dung sạch trước khi cập nhật lên Facebook.',
    };
  }

  const { pageId, accessToken } = resolveFacebookCredentials(dbConfig);
  if (!pageId || !accessToken) {
    return {
      ok: false,
      error: 'Chưa cấu hình Facebook Page ID hoặc Page Access Token.',
    };
  }

  const tokenResolution = await resolvePageAccessToken(pageId, accessToken);
  if (!tokenResolution.ok || !tokenResolution.effectiveToken) {
    return {
      ok: false,
      error: `Không thể lấy Page Access Token: ${tokenResolution.error || 'Token không hợp lệ.'}`,
    };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(post.fbPostId)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: cleanCaption,
          access_token: tokenResolution.effectiveToken,
        }),
        signal: AbortSignal.timeout(20000),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      const fbCode = data?.error?.code ? `(#${data.error.code}) ` : '';
      const apiErr = data?.error?.message || `Cập nhật Facebook thất bại (HTTP ${res.status})`;
      return { ok: false, error: `Lỗi cập nhật caption trên Facebook: ${fbCode}${apiErr}` };
    }

    const updatedPost = await prisma.scheduledSocialPost.update({
      where: { id: post.id },
      data: {
        caption: cleanCaption,
        errorMessage: null,
      },
    });

    return { ok: true, updatedPost };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Lỗi mạng khi cập nhật caption lên Facebook Graph API.',
    };
  }
}

/**
 * Main daily autopilot runner:
 * 1. Ensures today (Asia/Ho_Chi_Minh) has `postsPerDay` (default 3) scheduled posts
 * 2. If `autoPublishToFb` is true, publishes any READY post whose `scheduledFor <= now`
 */
export async function runDailyAutopilotTick(options?: {
  forceGenerateOnly?: boolean;
  ignoreEnabledFlag?: boolean;
}) {
  const config = await getOrCreateSocialAutoConfig();
  const { dateStr, startUtc, endUtc } = getVietnamDayBounds();

  // Auto-clean any previously corrupted queued captions before generating or publishing
  await sanitizeCorruptedQueuedSocialPosts().catch((err) =>
    console.warn('[AUTOPILOT_SANITIZE_WARN]:', err?.message || err)
  );

  if (!config.isEnabled && !options?.ignoreEnabledFlag) {
    return {
      skipped: true,
      reason: 'Auto-Post đang tắt trong cấu hình.',
      vietnamDate: dateStr,
      generatedCount: 0,
      publishedCount: 0,
      failedCount: 0,
      posts: [],
    };
  }

  const { postsPerDay, activeSlots } = getActiveSocialSlots(config);

  // 1. Check existing posts for today (Asia/Ho_Chi_Minh) across ALL sources (normal + Blog SEO Auto-Share)
  const existingToday = await prisma.scheduledSocialPost.findMany({
    where: {
      scheduledFor: { gte: startUtc, lte: endUtc },
    },
    orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }],
  });

  // Count active (non-FAILED/non-CANCELLED) posts today to strictly enforce postsPerDay
  const activeToday = existingToday.filter(
    (p) => p.status === 'READY' || p.status === 'PUBLISHED'
  );
  const activeSlotSet = new Set(activeToday.map((p) => p.slotIndex));
  let activeCount = activeToday.length;

  const usedChunksToday: string[] = existingToday.flatMap((p) => p.chunksUsed || []);
  const usedAlbumsToday: string[] = existingToday
    .map((p) => p.albumId)
    .filter((id): id is string => Boolean(id));

  let generatedCount = 0;

  for (let slot = 1; slot <= postsPerDay; slot++) {
    // Hard cap: never exceed postsPerDay total active posts in a day
    if (activeCount >= postsPerDay) break;
    if (activeSlotSet.has(slot)) continue;

    const slotTime = activeSlots[slot - 1];
    const scheduledFor = buildVietnamScheduledDate(slotTime, dateStr);

    const created = await generateSingleAutoPost(slot, scheduledFor, {
      excludeChunks: usedChunksToday,
      excludeAlbumIds: usedAlbumsToday,
    });
    generatedCount += 1;
    activeCount += 1;
    activeSlotSet.add(slot);
    if (created.albumId) usedAlbumsToday.push(created.albumId);
    if (Array.isArray(created.chunksUsed)) usedChunksToday.push(...created.chunksUsed);
  }

  // Reload today's full queue
  let todayPosts = await prisma.scheduledSocialPost.findMany({
    where: {
      scheduledFor: { gte: startUtc, lte: endUtc },
    },
    orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }],
  });

  // 2. If autoPublishToFb is enabled (and not generate-only), publish due READY posts
  let publishedCount = 0;
  let failedCount = 0;
  const now = new Date();

  if (config.autoPublishToFb && !options?.forceGenerateOnly) {
    const duePosts = todayPosts.filter(
      (p) => p.status === 'READY' && p.scheduledFor.getTime() <= now.getTime()
    );

    for (const post of duePosts) {
      const res = await publishPostToFacebookGraphAPI(post, config, 'CRON');
      if (res.ok) publishedCount += 1;
      else failedCount += 1;
    }

    if (duePosts.length > 0) {
      todayPosts = await prisma.scheduledSocialPost.findMany({
        where: {
          scheduledFor: { gte: startUtc, lte: endUtc },
        },
        orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }],
      });
    }
  }

  return {
    skipped: false,
    vietnamDate: dateStr,
    generatedCount,
    publishedCount,
    failedCount,
    posts: todayPosts,
  };
}
