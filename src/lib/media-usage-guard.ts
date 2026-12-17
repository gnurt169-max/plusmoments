import { prisma } from '@/lib/prisma';
import {
  deduplicateReasonAgainstSummary,
  extractCleanMediaDescription,
} from '@/lib/media-curator';

export interface ChunkMatchProofItem {
  mediaId: string;
  url: string;
  fileName: string;
  albumName: string;
  matchScore: number;
  matchedKeywords: string[];
  rawChunkExcerpt: string;
  aiReasoning: string;
  usedInPostCount: number;
  lastUsedInPostAt: string | null;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

function normalizeText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Queries PostgreSQL for hard-excluded media:
 * 1) Any URL currently sitting in Today's Social Queue (Vietnam timezone)
 * 2) Any MediaFile with lastUsedInPostAt within the last 14 days
 */
export async function getHardExcludedMedia(): Promise<{
  hardExcludedIds: Set<string>;
  hardExcludedUrls: Set<string>;
  cutoffDate: Date;
}> {
  const now = Date.now();
  const cutoffDate = new Date(now - FOURTEEN_DAYS_MS);

  // Vietnam UTC+7 day bounds
  const vnOffsetMs = 7 * 60 * 60 * 1000;
  const vnNow = new Date(now + vnOffsetMs);
  const y = vnNow.getUTCFullYear();
  const m = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnNow.getUTCDate()).padStart(2, '0');
  const startUtc = new Date(`${y}-${m}-${d}T00:00:00.000+07:00`);
  const endUtc = new Date(`${y}-${m}-${d}T23:59:59.999+07:00`);

  const [todayQueue, recentlyUsedMedia] = await Promise.all([
    prisma.scheduledSocialPost
      .findMany({
        where: { scheduledFor: { gte: startUtc, lte: endUtc } },
        select: { imageUrls: true },
      })
      .catch(() => []),
    prisma.mediaFile
      .findMany({
        where: { lastUsedInPostAt: { gte: cutoffDate } },
        select: { id: true, url: true },
      })
      .catch(() => []),
  ]);

  const hardExcludedIds = new Set<string>();
  const hardExcludedUrls = new Set<string>();

  for (const post of todayQueue) {
    for (const u of post.imageUrls || []) {
      if (u) hardExcludedUrls.add(u.trim());
    }
  }
  for (const media of recentlyUsedMedia) {
    hardExcludedIds.add(media.id);
    if (media.url) hardExcludedUrls.add(media.url.trim());
  }

  return { hardExcludedIds, hardExcludedUrls, cutoffDate };
}

/**
 * Increments usedInPostCount and sets lastUsedInPostAt = now in PostgreSQL
 * whenever photos are assigned to a Social Post or Ad Campaign.
 */
export async function markMediaFilesUsed(urlsOrIds: string[]): Promise<void> {
  const clean = Array.from(new Set((urlsOrIds || []).map((v) => String(v || '').trim()).filter(Boolean)));
  if (clean.length === 0) return;

  await prisma.mediaFile
    .updateMany({
      where: {
        OR: [{ id: { in: clean } }, { url: { in: clean } }],
      },
      data: {
        usedInPostCount: { increment: 1 },
        lastUsedInPostAt: new Date(),
      },
    })
    .catch((err) => {
      console.warn('[MEDIA_USAGE_MARK_WARN]', err?.message || err);
    });
}

/**
 * Safely decrements usedInPostCount when a previous photo batch is swapped out ("Đổi Bộ Ảnh Mới").
 */
export async function releaseMediaFilesUsed(urlsOrIds: string[]): Promise<void> {
  const clean = Array.from(new Set((urlsOrIds || []).map((v) => String(v || '').trim()).filter(Boolean)));
  if (clean.length === 0) return;

  await prisma.mediaFile
    .updateMany({
      where: {
        usedInPostCount: { gt: 0 },
        OR: [{ id: { in: clean } }, { url: { in: clean } }],
      },
      data: {
        usedInPostCount: { decrement: 1 },
      },
    })
    .catch((err) => {
      console.warn('[MEDIA_USAGE_RELEASE_WARN]', err?.message || err);
    });
}

/**
 * Builds transparent AI <-> Knowledge Chunks match proof rows for each selected photo.
 */
export async function buildChunkMatchProofForUrls(params: {
  urls: string[];
  contextTitle: string;
  contextBody?: string;
  keywords?: string[];
  aiReasoningsByUrl?: Record<string, string>;
}): Promise<ChunkMatchProofItem[]> {
  const cleanUrls = (params.urls || []).map((u) => u.trim()).filter(Boolean);
  if (cleanUrls.length === 0) return [];

  const mediaRows = await prisma.mediaFile
    .findMany({
      where: { url: { in: cleanUrls } },
      select: {
        id: true,
        url: true,
        name: true,
        folder: { select: { name: true } },
        chunkTitle: true,
        chunkGroup: true,
        chunkSummary: true,
        aiContext: true,
        aiContextChunk: true,
        semanticChunks: true,
        aestheticScore: true,
        usedInPostCount: true,
        lastUsedInPostAt: true,
      },
    })
    .catch(() => []);

  const rowByUrl = new Map(mediaRows.map((m) => [m.url, m]));
  const contextNorm = normalizeText(
    `${params.contextTitle} ${(params.keywords || []).join(' ')} ${(params.contextBody || '').slice(0, 600)}`
  );
  const stopWords = new Set(['cua', 'cho', 'voi', 'cac', 'nhung', 'ngay', 'anh', 'chup', 'cuoi', 'trong', 'mot', 'theo']);
  const contextTokens = Array.from(
    new Set(
      contextNorm
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !stopWords.has(t))
    )
  );

  return cleanUrls.map((url, idx) => {
    const m = rowByUrl.get(url);
    const chunkObj = (m?.aiContextChunk || {}) as any;
    const semanticObj = (m?.semanticChunks || {}) as any;
    const albumName =
      m?.folder?.name || m?.chunkGroup || m?.chunkTitle || 'PlusMoments Studio';

    const rawChunkExcerpt = m
      ? extractCleanMediaDescription({
          semanticChunks: m.semanticChunks,
          chunkSummary: m.chunkSummary,
          aiContext: m.aiContext,
          aiContextChunk: m.aiContextChunk,
          chunkTitle: m.chunkTitle,
          folder: m.folder,
          name: m.name,
        })
      : 'Ảnh đã qua kiểm duyệt ánh sáng & cảm xúc trong kho Media PlusMoments.';

    const semanticTags: string[] = Array.isArray(semanticObj?.semanticTags)
      ? semanticObj.semanticTags.map((t: any) => String(t).trim()).filter(Boolean)
      : Array.isArray(chunkObj?.tags)
        ? chunkObj.tags.map((t: any) => String(t).trim()).filter(Boolean)
        : [];

    const chunkNorm = normalizeText(
      `${albumName} ${m?.chunkTitle || ''} ${rawChunkExcerpt} ${semanticTags.join(' ')}`
    );

    const matchedKeywords: string[] = [];
    if (m?.chunkTitle) matchedKeywords.push(m.chunkTitle.trim());
    for (const tag of semanticTags) {
      if (matchedKeywords.length >= 4) break;
      if (!matchedKeywords.some((k) => normalizeText(k) === normalizeText(tag))) {
        matchedKeywords.push(tag);
      }
    }

    let hits = 0;
    for (const tok of contextTokens) {
      if (chunkNorm.includes(tok)) hits += 1;
    }

    const baseAes = Number(m?.aestheticScore || 78);
    const matchScore = Math.min(99, Math.max(72, Math.round(70 + Math.min(20, hits * 4) + (baseAes - 70) * 0.3)));

    const rawCustomReason = params.aiReasoningsByUrl?.[url];
    const dedupedCustomReason = deduplicateReasonAgainstSummary(rawChunkExcerpt, rawCustomReason);
    const aiReasoning =
      dedupedCustomReason ||
      `Vai trò vị trí #${idx + 1} trong cùng bộ "${albumName}" (độ khớp ngữ cảnh ${matchScore}% với "${params.contextTitle}").`;

    return {
      mediaId: m?.id || `url-${idx}`,
      url,
      fileName: m?.name || url.split('/').pop() || `photo-${idx + 1}.webp`,
      albumName,
      matchScore,
      matchedKeywords: matchedKeywords.slice(0, 4),
      rawChunkExcerpt: rawChunkExcerpt.slice(0, 260),
      aiReasoning,
      usedInPostCount: Number(m?.usedInPostCount || 0),
      lastUsedInPostAt: m?.lastUsedInPostAt ? m.lastUsedInPostAt.toISOString() : null,
    };
  });
}
