import fs from 'fs';
import path from 'path';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { loadClusterVisionParts } from '@/lib/facebook-editorial-engine';
import { getHardExcludedMedia } from '@/lib/media-usage-guard';
import { curateSingleAlbumMedia } from '@/lib/media-curator';

export interface StudioImageCandidate {
  url: string;
  alt: string;
  caption: string;
  visualSummary?: string;
  recommendedTopic?: string;
  albumId: string | null;
  albumTitle: string;
  albumSlug: string;
  coupleNames: string;
  concept: string;
  location: string;
  width: number | null;
  height: number | null;
  source: 'album' | 'media';
}

/**
 * Strips robotic/boilerplate caption prefixes ("Chú thích ánh sáng & cảm xúc —",
 * "Hình ảnh minh họa cho...", "Ảnh trích từ...", etc.) to guarantee bespoke magazine captions.
 */
export function sanitizeEditorialCaption(
  rawCaption: string | null | undefined,
  albumTitle?: string | null
): string {
  if (!rawCaption || typeof rawCaption !== 'string') return '';
  let out = rawCaption
    .trim()
    .replace(/^\*+|\*+$/g, '')
    .replace(
      /^(?:chú thích ánh sáng\s*(?:&|và)\s*cảm xúc|chú thích ảnh|chú thích|hình ảnh minh họa cho|ảnh minh họa|hình minh họa|ảnh trích từ|caption)\s*[:\-—–]?\s*/i,
      ''
    )
    .replace(/\s*[—–-]\s*trích từ bộ sưu tập\s*["“]?([^"”().]+)["”]?\s*\(plusmoments\)\.?$/i, ' ($1).')
    .replace(/\s*[—–-]\s*trích từ bộ sưu tập\s*["“]?([^"”().]+)["”]?\.?$/i, ' ($1).')
    .replace(/\s+/g, ' ')
    .trim();

  if (!out) return '';
  out = out.charAt(0).toUpperCase() + out.slice(1);

  if (
    albumTitle &&
    albumTitle.trim() &&
    !out.toLowerCase().includes(albumTitle.trim().toLowerCase())
  ) {
    out = out.replace(/\.$/, '') + ` (${albumTitle.trim()}).`;
  }

  return out;
}

/**
 * Strips robotic caption prefixes inside an entire Markdown/HTML article body
 */
export function sanitizeRoboticCaptionsInMarkdown(markdown: string): string {
  if (!markdown) return '';
  return markdown.replace(
    /(!\[[^\]]*\]\([^)]+\)\s*\n\s*)\*([^*\n]+)\*/g,
    (_full, imgPart: string, captionText: string) => {
      const cleaned = sanitizeEditorialCaption(captionText);
      return cleaned ? `${imgPart}*${cleaned}*` : imgPart.trimEnd();
    }
  );
}

export interface SelectUniqueBlogMediaOptions {
  title?: string;
  category?: string;
  keywords?: string[];
  inlineCount?: number;
  preferredAlbumIds?: string[];
}

export interface SelectedUniqueBlogMedia {
  coverPhoto: StudioImageCandidate;
  inlinePhotos: StudioImageCandidate[];
  relatedAlbumIds: string[];
  featuredAlbum: { title: string; slug: string } | null;
  stats: {
    totalPoolSize: number;
    unusedPoolSize: number;
    usedFallbackRoundRobin: boolean;
  };
}

export function normalizeMediaUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  const cleaned = url.trim().split('?')[0].split('#')[0];
  if (!cleaned) return '';
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) return cleaned;
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

function isExcludedMediaUrl(url: string): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();

  // Strictly exclude customer wedding invitation assets
  if (lower.includes('/uploads/invitations/') || lower.includes('invitation-')) {
    return true;
  }

  // Exclude resized thumbnail variants & system/hidden files
  if (
    lower.endsWith('-sm.webp') ||
    lower.endsWith('-md.webp') ||
    lower.endsWith('.svg') ||
    lower.includes('.ds_store') ||
    lower.includes('/._') ||
    lower.includes('vietqr') ||
    lower.includes('/images/logo')
  ) {
    return true;
  }

  // Verify local /uploads/ files exist on disk when public/uploads directory is present
  if (url.startsWith('/uploads/')) {
    const uploadsRoot = path.join(process.cwd(), 'public', 'uploads');
    if (fs.existsSync(uploadsRoot)) {
      const absPath = path.join(process.cwd(), 'public', url.slice(1));
      if (!fs.existsSync(absPath)) {
        return true;
      }
    }
  }

  return false;
}

function extractImageUrlsFromContent(content: string | null | undefined): string[] {
  if (!content) return [];
  const urls: string[] = [];

  // Markdown images: ![alt](url)
  const mdRegex = /!\[[^\]]*\]\(([^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = mdRegex.exec(content)) !== null) {
    const u = normalizeMediaUrl(match[1]);
    if (u) urls.push(u);
  }

  // HTML images: <img ... src="url" ...>
  const htmlRegex = /<img[^>]+src=["']([^"']+)["']/gi;
  while ((match = htmlRegex.exec(content)) !== null) {
    const u = normalizeMediaUrl(match[1]);
    if (u) urls.push(u);
  }

  return urls;
}

const TOPIC_GROUPS: Array<{ topicTerms: string[]; photoTerms: string[] }> = [
  {
    topicTerms: ['gia tien', 'ao dai', 'vu quy', 'tan hon', 'dam hoi', 'trap cuoi', 'truyen thong'],
    photoTerms: ['gia tien', 'ao dai', 'vu quy', 'tan hon', 'dam hoi', 'truyen thong', 'le cuoi'],
  },
  {
    topicTerms: ['studio', 'han quoc', 'minimalist', 'toi gian', 'indoor', 'trong nha'],
    photoTerms: ['studio', 'han quoc', 'minimal', 'editorial', 'indoor', 'toi gian'],
  },
  {
    topicTerms: ['ngoai canh', 'pre-wedding', 'prewedding', 'da lat', 'bien', 'phim truong', 'hoang hon', 'tphcm', 'sai gon'],
    photoTerms: ['pre-wedding', 'prewedding', 'outdoor', 'ngoai canh', 'da lat', 'phu quoc', 'sai gon', 'ho chi minh', 'phim truong'],
  },
  {
    topicTerms: ['phong su', 'tiec cuoi', 'tiec toi', 'sanh tiec', 'vay cuoi', 'first dance', 'ngay cuoi'],
    photoTerms: ['phong su', 'tiec', 'reception', 'documentary', 'wedding day', 'vay cuoi', 'san khau'],
  },
];

function stripVietnameseTones(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd');
}

function computeTopicScore(candidate: StudioImageCandidate, queryText: string): number {
  if (!queryText.trim()) return 0;
  const qNorm = stripVietnameseTones(queryText);
  const cNorm = stripVietnameseTones(
    `${candidate.albumTitle} ${candidate.concept} ${candidate.location} ${candidate.alt} ${candidate.caption}`
  );

  let score = 0;
  for (const group of TOPIC_GROUPS) {
    const topicHit = group.topicTerms.some((term) => qNorm.includes(term));
    if (topicHit) {
      const photoHit = group.photoTerms.some((term) => cNorm.includes(term));
      if (photoHit) {
        score += 40;
      }
    }
  }

  // Bonus for album photos over generic studio media
  if (candidate.source === 'album') {
    score += 10;
  }

  return score;
}

function computeCoverAspectScore(candidate: StudioImageCandidate): number {
  const w = candidate.width;
  const h = candidate.height;
  if (!w || !h || w <= 0 || h <= 0) return 0;

  const ratio = w / h;
  if (ratio >= 1.2 && ratio <= 1.95) return 35; // Ideal for aspect-[16/10]
  if (ratio >= 1.0) return 20; // Landscape / square
  if (ratio >= 0.8) return 5; // Mild portrait
  return -25; // Steep portrait -> better suited for inline body
}

function pickWeightedFromTop<T extends { score: number }>(scored: T[], topK = 6): T | null {
  if (scored.length === 0) return null;
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const slice = sorted.slice(0, Math.min(topK, sorted.length));
  const bestScore = slice[0].score;

  // Keep candidates close to the top tier so topic/aspect quality stays high while adding variety
  const nearTop = slice.filter((item) => item.score >= bestScore - 15);
  const pool = nearTop.length > 0 ? nearTop : slice;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Builds the unified real-image pool from ALL published Albums (coverImage + every AlbumMedia child image)
 * plus valid Studio MediaFile images, strictly excluding customer invitations and variants.
 */
export async function buildRealStudioImagePool(
  primaryKeyword = 'chụp ảnh cưới cao cấp'
): Promise<StudioImageCandidate[]> {
  const [publishedAlbums, studioMediaFiles] = await Promise.all([
    prisma.album.findMany({
      where: { published: true },
      orderBy: [{ orderIndex: 'asc' }, { createdAt: 'desc' }],
      include: {
        media: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    }),
    prisma.mediaFile.findMany({
      where: {
        AND: [
          { url: { startsWith: '/uploads/folders/' } },
          { url: { not: { endsWith: '-sm.webp' } } },
          { url: { not: { endsWith: '-md.webp' } } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
      select: {
        url: true,
        name: true,
        width: true,
        height: true,
        chunkTitle: true,
        aiContext: true,
      },
    }),
  ]);

  const mediaMetaMap = new Map(
    studioMediaFiles.map((m) => [normalizeMediaUrl(m.url), m])
  );

  // Also fetch MediaFile metadata for album URLs that might not be in the top 300
  const albumUrlsRaw = publishedAlbums.flatMap((a) => [
    ...(a.coverImage ? [a.coverImage] : []),
    ...(a.media || []).map((m) => m.url),
  ]);
  const missingMetaUrls = Array.from(
    new Set(
      albumUrlsRaw
        .map((u) => normalizeMediaUrl(u))
        .filter((u) => u && !mediaMetaMap.has(u))
    )
  );
  if (missingMetaUrls.length > 0) {
    const extraMeta = await prisma.mediaFile.findMany({
      where: { url: { in: missingMetaUrls } },
      select: {
        url: true,
        name: true,
        width: true,
        height: true,
        chunkTitle: true,
        aiContext: true,
      },
    });
    for (const m of extraMeta) {
      mediaMetaMap.set(normalizeMediaUrl(m.url), m);
    }
  }

  const candidates: StudioImageCandidate[] = [];
  const seenUrl = new Set<string>();

  // 1. All published Albums: coverImage + EVERY child photo in album.media
  for (const album of publishedAlbums) {
    const albumItems: Array<{
      url: string;
      alt: string;
      caption: string | null;
      width: number | null;
      height: number | null;
    }> = [
      ...(album.coverImage
        ? [
            {
              url: album.coverImage,
              alt: album.title,
              caption: album.subtitle || null,
              width: null,
              height: null,
            },
          ]
        : []),
      ...(album.media || []).map((m) => ({
        url: m.url,
        alt: m.altText || album.title,
        caption: m.caption || null,
        width: m.width ?? null,
        height: m.height ?? null,
      })),
    ];

    for (const item of albumItems) {
      const normalized = normalizeMediaUrl(item.url);
      if (!normalized || seenUrl.has(normalized) || isExcludedMediaUrl(normalized)) {
        continue;
      }
      seenUrl.add(normalized);

      const meta = mediaMetaMap.get(normalized);
      const seoAlt =
        meta?.chunkTitle ||
        item.alt ||
        `${primaryKeyword} - ${album.coupleNames} (${album.concept} tại ${album.location})`;
      const baseContext = (meta?.aiContext?.slice(0, 110) || item.caption || '').trim();
      const magazineCaption = baseContext
        ? sanitizeEditorialCaption(baseContext, album.title)
        : `Ánh sáng tự nhiên tôn lên khoảnh khắc tinh tế của ${album.coupleNames} tại ${album.location} (${album.title}).`;

      candidates.push({
        url: normalized,
        alt: seoAlt,
        caption: magazineCaption,
        albumId: album.id,
        albumTitle: album.title,
        albumSlug: album.slug,
        coupleNames: album.coupleNames,
        concept: album.concept,
        location: album.location,
        width: meta?.width ?? item.width ?? null,
        height: meta?.height ?? item.height ?? null,
        source: 'album',
      });
    }
  }

  // 2. Supplementary Studio Media Library images (excluding invitations & variants)
  for (const m of studioMediaFiles) {
    const normalized = normalizeMediaUrl(m.url);
    if (!normalized || seenUrl.has(normalized) || isExcludedMediaUrl(normalized)) {
      continue;
    }
    seenUrl.add(normalized);

    candidates.push({
      url: normalized,
      alt: m.chunkTitle || m.name || `${primaryKeyword} - PlusMoments Studio`,
      caption:
        m.aiContext?.slice(0, 140) ||
        'Khung hình cưới tinh tế thực hiện bởi PlusMoments Wedding Studio.',
      albumId: null,
      albumTitle: 'Bộ Sưu Tập PlusMoments',
      albumSlug: '',
      coupleNames: 'Cặp đôi PlusMoments',
      concept: m.chunkTitle || 'Editorial & Phóng sự cưới',
      location: 'TP. Hồ Chí Minh',
      width: m.width ?? null,
      height: m.height ?? null,
      source: 'media',
    });
  }

  return candidates;
}

/**
 * Audits ALL existing BlogPost records to compute exact usage counts per URL
 * and the set of images appearing in the 15 most recent posts.
 */
export async function auditExistingBlogImageUsage(): Promise<{
  coverUsageMap: Map<string, number>;
  totalUsageMap: Map<string, number>;
  recent15ImageSet: Set<string>;
}> {
  const [allPosts, hardExcluded] = await Promise.all([
    prisma.blogPost.findMany({
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        coverImage: true,
        content: true,
        galleryImages: true,
        images: {
          select: { url: true },
        },
      },
    }),
    getHardExcludedMedia(),
  ]);

  const coverUsageMap = new Map<string, number>();
  const totalUsageMap = new Map<string, number>();
  const recent15ImageSet = new Set<string>(hardExcluded.hardExcludedUrls);

  const inc = (map: Map<string, number>, url: string) => {
    if (!url) return;
    map.set(url, (map.get(url) || 0) + 1);
  };

  allPosts.forEach((post, index) => {
    const isRecent15 = index < 15;
    const postUrls = new Set<string>();

    const cover = normalizeMediaUrl(post.coverImage);
    if (cover) {
      inc(coverUsageMap, cover);
      postUrls.add(cover);
    }

    if (Array.isArray(post.images)) {
      for (const img of post.images) {
        const u = normalizeMediaUrl(img.url);
        if (u) postUrls.add(u);
      }
    }

    if (Array.isArray(post.galleryImages)) {
      for (const g of post.galleryImages as any[]) {
        const raw = typeof g === 'string' ? g : g?.url;
        const u = normalizeMediaUrl(raw);
        if (u) postUrls.add(u);
      }
    }

    for (const u of extractImageUrlsFromContent(post.content)) {
      postUrls.add(u);
    }

    for (const u of postUrls) {
      inc(totalUsageMap, u);
      if (isRecent15) {
        recent15ImageSet.add(u);
      }
    }
  });

  return { coverUsageMap, totalUsageMap, recent15ImageSet };
}

/**
 * Selects 1 unique Cover Image + N unique Inline Content Images following
 * the blog-unique-media-selector skill rules:
 *  - Priority 1: usageCount === 0 (topic-matched + landscape preferred for cover)
 *  - Priority 2: least-used overall, strictly excluding the 15 most recent BlogPosts
 *  - Cover and inline images never duplicate each other.
 */
export async function selectUniqueBlogMedia(
  options: SelectUniqueBlogMediaOptions = {}
): Promise<SelectedUniqueBlogMedia> {
  const inlineCount = Math.max(1, Math.min(4, options.inlineCount ?? 3));
  const primaryKeyword = options.keywords?.[0] || 'chụp ảnh cưới cao cấp';
  const queryText = [
    options.title || '',
    options.category || '',
    ...(options.keywords || []),
  ].join(' ');

  // Priority 0: Unified Same-Album Lock via `curateSingleAlbumMedia` (14-day cooldown + anti-burst)
  const usage = await auditExistingBlogImageUsage();
  const singleAlbum = await curateSingleAlbumMedia({
    queryText,
    minPhotos: inlineCount + 1,
    maxPhotos: inlineCount + 1,
    requireAdWorthy: false,
    enforceFourRoles: false,
    excludeUrls: Array.from(usage.recent15ImageSet),
  });

  if (singleAlbum.ok && singleAlbum.photos.length >= inlineCount + 1) {
    // Pick best landscape photo from this single album as cover, rest as inline
    const sortedForCover = [...singleAlbum.photos].sort((a, b) => {
      const ratioA = a.width && a.height ? a.width / a.height : 1;
      const ratioB = b.width && b.height ? b.width / b.height : 1;
      const scoreA = (ratioA >= 1.2 && ratioA <= 1.95 ? 30 : 0) + a.aestheticScore;
      const scoreB = (ratioB >= 1.2 && ratioB <= 1.95 ? 30 : 0) + b.aestheticScore;
      return scoreB - scoreA;
    });
    const toCandidate = (p: (typeof singleAlbum.photos)[number]): StudioImageCandidate => ({
      url: normalizeMediaUrl(p.url),
      alt: `${p.chunkTitle} - ${p.albumName}`,
      caption: sanitizeEditorialCaption(p.exactDescription, p.albumName),
      visualSummary: p.exactDescription,
      recommendedTopic: p.contextCategory || p.chunkTitle,
      albumId: null,
      albumTitle: p.albumName,
      albumSlug: '',
      coupleNames: p.albumName,
      concept: p.chunkTitle,
      location: 'TP. Hồ Chí Minh',
      width: p.width,
      height: p.height,
      source: 'media',
    });

    const coverPhoto = toCandidate(sortedForCover[0]);
    const inlinePhotos = sortedForCover.slice(1, inlineCount + 1).map(toCandidate);
    return {
      coverPhoto,
      inlinePhotos,
      relatedAlbumIds: [],
      featuredAlbum: null,
      stats: {
        totalPoolSize: singleAlbum.totalChunkedPool,
        unusedPoolSize: singleAlbum.allAlbumCandidates.length,
        usedFallbackRoundRobin: false,
      },
    };
  }

  const pool = await buildRealStudioImagePool(primaryKeyword);

  const { coverUsageMap, totalUsageMap, recent15ImageSet } = usage;

  // Fallback safeguard if DB has zero real images
  if (pool.length === 0) {
    const fallback: StudioImageCandidate = {
      url: '/images/hero-wedding.jpg',
      alt: `${primaryKeyword} - PlusMoments`,
      caption: 'Nghệ thuật kể chuyện bằng ánh sáng tại PlusMoments Wedding Studio.',
      albumId: null,
      albumTitle: 'PlusMoments Editorial',
      albumSlug: '',
      coupleNames: 'PlusMoments',
      concept: 'Fine-Art Wedding',
      location: 'TP. Hồ Chí Minh',
      width: 1920,
      height: 1280,
      source: 'media',
    };
    return {
      coverPhoto: fallback,
      inlinePhotos: [],
      relatedAlbumIds: [],
      featuredAlbum: null,
      stats: { totalPoolSize: 0, unusedPoolSize: 0, usedFallbackRoundRobin: true },
    };
  }

  const completelyUnused = pool.filter((c) => (totalUsageMap.get(c.url) || 0) === 0);
  const neverUsedAsCover = pool.filter((c) => (coverUsageMap.get(c.url) || 0) === 0);

  let usedFallbackRoundRobin = false;
  let coverPool: StudioImageCandidate[];

  if (completelyUnused.length > 0) {
    coverPool = completelyUnused;
  } else if (neverUsedAsCover.length > 0) {
    coverPool = neverUsedAsCover;
  } else {
    usedFallbackRoundRobin = true;
    const outsideRecent15 = pool.filter((c) => !recent15ImageSet.has(c.url));
    const roundRobinBase = outsideRecent15.length > 0 ? outsideRecent15 : pool;
    const minUsage = Math.min(...roundRobinBase.map((c) => totalUsageMap.get(c.url) || 0));
    coverPool = roundRobinBase.filter((c) => (totalUsageMap.get(c.url) || 0) <= minUsage + 1);
  }

  const scoredCovers = coverPool.map((candidate) => ({
    candidate,
    score:
      computeTopicScore(candidate, queryText) +
      computeCoverAspectScore(candidate) -
      (totalUsageMap.get(candidate.url) || 0) * 20,
  }));

  const pickedCover = pickWeightedFromTop(scoredCovers, 8)?.candidate || coverPool[0];

  // Immediately mark cover as used in-memory so inline photos never duplicate it
  const chosenUrls = new Set<string>([pickedCover.url]);
  coverUsageMap.set(pickedCover.url, (coverUsageMap.get(pickedCover.url) || 0) + 1);
  totalUsageMap.set(pickedCover.url, (totalUsageMap.get(pickedCover.url) || 0) + 1);

  // Pick N unique inline images (preferring completely unused & topic-matched)
  const inlinePhotos: StudioImageCandidate[] = [];
  for (let i = 0; i < inlineCount; i++) {
    const remaining = pool.filter((c) => !chosenUrls.has(c.url));
    if (remaining.length === 0) break;

    const unusedRemaining = remaining.filter((c) => (totalUsageMap.get(c.url) || 0) === 0);
    let inlinePool: StudioImageCandidate[];
    if (unusedRemaining.length > 0) {
      inlinePool = unusedRemaining;
    } else {
      const outsideRecent = remaining.filter((c) => !recent15ImageSet.has(c.url));
      const base = outsideRecent.length > 0 ? outsideRecent : remaining;
      const minUse = Math.min(...base.map((c) => totalUsageMap.get(c.url) || 0));
      inlinePool = base.filter((c) => (totalUsageMap.get(c.url) || 0) <= minUse + 1);
    }

    const scoredInline = inlinePool.map((candidate) => ({
      candidate,
      score:
        computeTopicScore(candidate, queryText) +
        Math.round(computeCoverAspectScore(candidate) * 0.45) +
        (candidate.albumId && candidate.albumId === pickedCover.albumId ? 8 : 0) -
        (totalUsageMap.get(candidate.url) || 0) * 20,
    }));

    const picked = pickWeightedFromTop(scoredInline, 8)?.candidate || inlinePool[0];
    if (!picked) break;

    chosenUrls.add(picked.url);
    totalUsageMap.set(picked.url, (totalUsageMap.get(picked.url) || 0) + 1);
    inlinePhotos.push(picked);
  }

  const relatedAlbumIds = Array.from(
    new Set(
      [pickedCover, ...inlinePhotos]
        .map((p) => p.albumId)
        .filter((id): id is string => Boolean(id))
    )
  );

  const featuredSource = [pickedCover, ...inlinePhotos].find((p) => p.albumSlug);
  const featuredAlbum = featuredSource
    ? { title: featuredSource.albumTitle, slug: featuredSource.albumSlug }
    : null;

  return {
    coverPhoto: pickedCover,
    inlinePhotos,
    relatedAlbumIds,
    featuredAlbum,
    stats: {
      totalPoolSize: pool.length,
      unusedPoolSize: completelyUnused.length,
      usedFallbackRoundRobin,
    },
  };
}

export interface DeduplicateBlogCoversResult {
  checkedPosts: number;
  updatedCount: number;
  updatedPosts: Array<{
    id: string;
    slug: string;
    title: string;
    oldCoverImage: string;
    newCoverImage: string;
  }>;
}

/**
 * Scans all BlogPost records from oldest to newest.
 * Keeps the first post's coverImage; for any subsequent post with a duplicate (or empty) coverImage,
 * assigns a fresh unused real image from published Albums / Studio media pool,
 * then revalidates /blog and / immediately.
 */
export async function deduplicateExistingBlogCovers(): Promise<DeduplicateBlogCoversResult> {
  const [allPosts, pool] = await Promise.all([
    prisma.blogPost.findMany({
      orderBy: [{ publishedAt: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        keywords: true,
        coverImage: true,
      },
    }),
    buildRealStudioImagePool(),
  ]);

  if (allPosts.length <= 1 || pool.length === 0) {
    return { checkedPosts: allPosts.length, updatedCount: 0, updatedPosts: [] };
  }

  const seenCovers = new Set<string>();
  const postsNeedingReplacement: typeof allPosts = [];

  for (const post of allPosts) {
    const normalized = normalizeMediaUrl(post.coverImage);
    if (!normalized || seenCovers.has(normalized)) {
      postsNeedingReplacement.push(post);
    } else {
      seenCovers.add(normalized);
    }
  }

  if (postsNeedingReplacement.length === 0) {
    return { checkedPosts: allPosts.length, updatedCount: 0, updatedPosts: [] };
  }

  const updatedPosts: DeduplicateBlogCoversResult['updatedPosts'] = [];

  for (const post of postsNeedingReplacement) {
    const queryText = [post.title, post.category, ...(post.keywords || [])].join(' ');
    const unusedCandidates = pool.filter((c) => !seenCovers.has(c.url));
    if (unusedCandidates.length === 0) {
      break; // Pool exhausted
    }

    const scored = unusedCandidates.map((candidate) => ({
      candidate,
      score: computeTopicScore(candidate, queryText) + computeCoverAspectScore(candidate),
    }));
    const picked = pickWeightedFromTop(scored, 5)?.candidate || unusedCandidates[0];
    if (!picked) continue;

    await prisma.blogPost.update({
      where: { id: post.id },
      data: { coverImage: picked.url },
    });

    seenCovers.add(picked.url);
    updatedPosts.push({
      id: post.id,
      slug: post.slug,
      title: post.title,
      oldCoverImage: post.coverImage,
      newCoverImage: picked.url,
    });
  }

  if (updatedPosts.length > 0) {
    try {
      revalidateTag('blogs');
      revalidatePath('/blog');
      revalidatePath('/');
      revalidatePath('/admin/blog');
    } catch {}
  }

  return {
    checkedPosts: allPosts.length,
    updatedCount: updatedPosts.length,
    updatedPosts,
  };
}

let hasRunStartupBlogDedup = false;

/**
 * Safe one-time per-process deduplication guard: runs automatically once on first
 * blog listing / autopilot tick to heal any pre-existing duplicate blog covers on VPS.
 */
export async function ensureBlogCoversDeduplicatedOnce(): Promise<void> {
  if (hasRunStartupBlogDedup) return;
  hasRunStartupBlogDedup = true;
  try {
    const res = await deduplicateExistingBlogCovers();
    if (res.updatedCount > 0) {
      console.log(
        `[BLOG_MEDIA_DEDUP] Automatically reassigned ${res.updatedCount} duplicate blog cover(s).`
      );
    }
  } catch (err) {
    console.warn('[BLOG_MEDIA_DEDUP_WARN]:', err);
  }
}

/**
 * Analyzes each selected inline photo with Gemini Multimodal Vision so the article writer
 * knows the EXACT real subjects, attire, lighting, framing, and emotion in every frame,
 * and generates a bespoke 15–28 word magazine caption for each photo.
 */
export async function analyzeInlinePhotosWithGeminiVision(
  photos: StudioImageCandidate[],
  options: { apiKey?: string | null; preferredModel?: string | null } = {}
): Promise<StudioImageCandidate[]> {
  if (!photos || photos.length === 0) return [];
  const apiKey = options.apiKey?.trim() || process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    return photos.map((p) => ({
      ...p,
      caption: sanitizeEditorialCaption(p.caption, p.albumTitle),
    }));
  }

  const preferredModel = (options.preferredModel || 'gemini-3.1-flash-lite')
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

  const analyzed = await Promise.all(
    photos.map(async (photo): Promise<StudioImageCandidate> => {
      try {
        const visionParts = await loadClusterVisionParts([photo.url], 1);
        if (visionParts.length === 0) {
          return {
            ...photo,
            caption: sanitizeEditorialCaption(photo.caption, photo.albumTitle),
          };
        }

        const prompt = `Bạn là Nhiếp ảnh gia trưởng của PlusMoments Wedding Studio. Hãy quan sát thật kỹ bức ảnh cưới đính kèm (thuộc bộ sưu tập "${photo.albumTitle}" — cặp đôi: ${photo.coupleNames}, bối cảnh: ${photo.location}) và trả về JSON thuần:
{
  "visualSummary": "Mô tả chính xác 1–2 câu những gì ĐANG THỰC SỰ CÓ TRONG ẢNH: ai xuất hiện (chỉ cô dâu / chỉ chú rể / cặp đôi / gia đình hai họ / hội bạn), trang phục gì (áo dài / váy cưới / suit / khăn voan), góc chụp (cận / trung / toàn), ánh sáng và cảm xúc thật.",
  "recommendedTopic": "Gợi ý chủ đề mục H2 / đoạn văn phù hợp nhất để chèn ảnh này (VD: nghệ thuật ánh sáng tôn làn da cô dâu, khoảnh khắc nắm tay tự nhiên trong lễ cưới, nghi thức lễ gia tiên...).",
  "editorialCaption": "Đúng 1 câu chú thích ảnh tạp chí tinh tế (15–28 từ) miêu tả đúng khoảnh khắc + chất liệu ánh sáng trong ảnh, kết thúc bằng (${photo.albumTitle}). CẤM tuyệt đối tiền tố máy móc như 'Chú thích ánh sáng & cảm xúc —', 'Hình ảnh minh họa cho...', 'Ảnh trích từ...'.",
  "seoAlt": "Thẻ alt tiếng Việt mô tả chính xác ảnh (8–15 từ)."
}
Chỉ trả về JSON hợp lệ.`;

        for (const modelName of candidateModels) {
          try {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
              modelName
            )}:generateContent?key=${encodeURIComponent(apiKey)}`;

            const res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [...visionParts, { text: prompt }] }],
                generationConfig: {
                  temperature: 0.45,
                  maxOutputTokens: 512,
                  responseMimeType: 'application/json',
                },
              }),
              signal: AbortSignal.timeout(25000),
            });

            const raw = await res.json().catch(() => null);
            const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
            if (res.ok && textOut) {
              const cleanedJson = textOut
                .replace(/^```(?:json)?\s*/i, '')
                .replace(/\s*```$/i, '')
                .trim();
              const parsed = JSON.parse(cleanedJson);
              if (parsed && typeof parsed.editorialCaption === 'string') {
                return {
                  ...photo,
                  visualSummary: String(parsed.visualSummary || '').trim() || undefined,
                  recommendedTopic: String(parsed.recommendedTopic || '').trim() || undefined,
                  caption: sanitizeEditorialCaption(parsed.editorialCaption, photo.albumTitle),
                  alt: String(parsed.seoAlt || photo.alt).trim(),
                };
              }
            }
          } catch {
            // Try next model
          }
        }
      } catch (err) {
        console.warn('[BLOG_VISION_ANALYZE_WARN]:', photo.url, err);
      }

      return {
        ...photo,
        caption: sanitizeEditorialCaption(photo.caption, photo.albumTitle),
      };
    })
  );

  return analyzed;
}
