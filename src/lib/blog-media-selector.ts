import fs from 'fs';
import path from 'path';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { loadClusterVisionParts } from '@/lib/facebook-editorial-engine';
import { getHardExcludedMedia } from '@/lib/media-usage-guard';
import { curateSingleAlbumMedia, normalizeVietnameseText } from '@/lib/media-curator';
import { callGeminiPartsWithFallback, extractGeminiJson } from '@/lib/gemini-config';

export interface StudioImageCandidate {
  url: string;
  alt: string;
  caption: string;
  visualSummary?: string;
  lightingNote?: string;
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

function extractFolderSlugFromUrl(url: string | null | undefined): string {
  if (!url) return '';
  const m = String(url).match(/\/uploads\/folders\/([^/?#]+)\//i);
  return m && m[1] ? m[1].trim().toLowerCase() : '';
}

/**
 * Audits ALL existing BlogPost records to compute exact usage counts per URL,
 * the set of images appearing in the 15 most recent posts,
 * AND the folder slugs / album IDs used in the 5 most recent posts (to force fresh album rotation!).
 */
export async function auditExistingBlogImageUsage(): Promise<{
  coverUsageMap: Map<string, number>;
  totalUsageMap: Map<string, number>;
  recent15ImageSet: Set<string>;
  recentFolderSlugs: Set<string>;
  recentAlbumIds: Set<string>;
}> {
  const [allPosts, hardExcluded] = await Promise.all([
    prisma.blogPost.findMany({
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        coverImage: true,
        content: true,
        galleryImages: true,
        relatedAlbumIds: true,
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
  const recentFolderSlugs = new Set<string>();
  const recentAlbumIds = new Set<string>();

  const inc = (map: Map<string, number>, url: string) => {
    if (!url) return;
    map.set(url, (map.get(url) || 0) + 1);
  };

  allPosts.forEach((post, index) => {
    const isRecent15 = index < 15;
    const isRecent5 = index < 5;
    const postUrls = new Set<string>();

    const cover = normalizeMediaUrl(post.coverImage);
    if (cover) {
      inc(coverUsageMap, cover);
      postUrls.add(cover);
      if (isRecent5) {
        const folderSlug = extractFolderSlugFromUrl(cover);
        if (folderSlug) recentFolderSlugs.add(folderSlug);
      }
    }

    if (isRecent5 && Array.isArray(post.relatedAlbumIds)) {
      for (const aid of post.relatedAlbumIds) {
        if (aid) recentAlbumIds.add(String(aid));
      }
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

  return {
    coverUsageMap,
    totalUsageMap,
    recent15ImageSet,
    recentFolderSlugs,
    recentAlbumIds,
  };
}

/**
 * Selects 1 unique Cover Image + N unique Inline Content Images (default 6 -> 7 photos total)
 * following the blog-unique-media-selector + anti-repetition rules:
 *  - Rotates away from folders/albums used in the latest 5 BlogPosts (zero consecutive same-couple covers!)
 *  - Maps selected MediaFolder photos back to real published Album metadata (relatedAlbumIds & featuredAlbum)
 *  - Supplements cleanly from topic-matched published Albums if primary album has fewer than N+1 unused shots
 *  - Cover and inline images never duplicate each other.
 */
export async function selectUniqueBlogMedia(
  options: SelectUniqueBlogMediaOptions = {}
): Promise<SelectedUniqueBlogMedia> {
  const inlineCount = Math.max(3, Math.min(8, options.inlineCount ?? 6));
  const primaryKeyword = options.keywords?.[0] || 'chụp ảnh cưới cao cấp';
  const queryText = [
    options.title || '',
    options.category || '',
    ...(options.keywords || []),
  ].join(' ');

  const [usage, publishedAlbums] = await Promise.all([
    auditExistingBlogImageUsage(),
    prisma.album.findMany({
      where: { published: true },
      select: {
        id: true,
        title: true,
        slug: true,
        coupleNames: true,
        concept: true,
        location: true,
        coverImage: true,
        media: { select: { url: true }, take: 200 },
      },
    }),
  ]);

  // Build lookup map from normalized image URL & folder slug -> real published Album
  const urlToAlbum = new Map<string, (typeof publishedAlbums)[number]>();
  const folderSlugToAlbum = new Map<string, (typeof publishedAlbums)[number]>();
  for (const album of publishedAlbums) {
    const coverNorm = normalizeMediaUrl(album.coverImage);
    if (coverNorm) {
      urlToAlbum.set(coverNorm, album);
      const fsSlug = extractFolderSlugFromUrl(coverNorm);
      if (fsSlug && !folderSlugToAlbum.has(fsSlug)) folderSlugToAlbum.set(fsSlug, album);
    }
    for (const m of album.media || []) {
      const mNorm = normalizeMediaUrl(m.url);
      if (mNorm) {
        urlToAlbum.set(mNorm, album);
        const fsSlug = extractFolderSlugFromUrl(mNorm);
        if (fsSlug && !folderSlugToAlbum.has(fsSlug)) folderSlugToAlbum.set(fsSlug, album);
      }
    }
  }

  const resolveAlbumForPhoto = (url: string, fallbackName: string) => {
    const norm = normalizeMediaUrl(url);
    const byUrl = urlToAlbum.get(norm);
    if (byUrl) return byUrl;
    const fSlug = extractFolderSlugFromUrl(norm);
    if (fSlug && folderSlugToAlbum.has(fSlug)) return folderSlugToAlbum.get(fSlug)!;
    const normName = normalizeVietnameseText(fallbackName);
    if (normName.length >= 3) {
      const byName = publishedAlbums.find(
        (a) =>
          normalizeVietnameseText(a.coupleNames).includes(normName) ||
          normalizeVietnameseText(a.title).includes(normName)
      );
      if (byName) return byName;
    }
    return null;
  };

  // Priority 0: Fresh Single-Album Lock rotating strictly AWAY from the latest 5 posts' folders
  const excludeAlbumKeys = Array.from(usage.recentFolderSlugs);
  let singleAlbum = await curateSingleAlbumMedia({
    queryText,
    minPhotos: Math.min(4, inlineCount + 1),
    maxPhotos: inlineCount + 1,
    requireAdWorthy: false,
    enforceFourRoles: false,
    excludeUrls: Array.from(usage.recent15ImageSet),
    excludeAlbumKeys,
  });

  // If excluding all 5 recent folders leaves no bucket with >= 4 shots, relax to excluding only latest 2 folders
  if (!singleAlbum.ok && excludeAlbumKeys.length > 2) {
    singleAlbum = await curateSingleAlbumMedia({
      queryText,
      minPhotos: Math.min(4, inlineCount + 1),
      maxPhotos: inlineCount + 1,
      requireAdWorthy: false,
      enforceFourRoles: false,
      excludeUrls: Array.from(usage.recent15ImageSet),
      excludeAlbumKeys: excludeAlbumKeys.slice(0, 2),
    });
  }

  if (singleAlbum.ok && singleAlbum.photos.length >= 4) {
    // Pick best landscape photo from this album as cover, rest as inline
    const sortedForCover = [...singleAlbum.photos].sort((a, b) => {
      const ratioA = a.width && a.height ? a.width / a.height : 1;
      const ratioB = b.width && b.height ? b.width / b.height : 1;
      const scoreA = (ratioA >= 1.2 && ratioA <= 1.95 ? 35 : ratioA >= 1.0 ? 15 : -10) + a.aestheticScore;
      const scoreB = (ratioB >= 1.2 && ratioB <= 1.95 ? 35 : ratioB >= 1.0 ? 15 : -10) + b.aestheticScore;
      return scoreB - scoreA;
    });

    const toCandidate = (p: (typeof singleAlbum.photos)[number]): StudioImageCandidate => {
      const normUrl = normalizeMediaUrl(p.url);
      const matchedAlbum = resolveAlbumForPhoto(normUrl, p.albumName);
      const displayAlbumTitle = matchedAlbum?.title || p.albumName;
      return {
        url: normUrl,
        alt: `${p.chunkTitle} - ${displayAlbumTitle}`,
        caption: sanitizeEditorialCaption(p.exactDescription, displayAlbumTitle),
        visualSummary: p.exactDescription,
        recommendedTopic: p.contextCategory || p.chunkTitle,
        albumId: matchedAlbum?.id || null,
        albumTitle: displayAlbumTitle,
        albumSlug: matchedAlbum?.slug || '',
        coupleNames: matchedAlbum?.coupleNames || p.albumName,
        concept: matchedAlbum?.concept || p.chunkTitle,
        location: matchedAlbum?.location || 'TP. Hồ Chí Minh',
        width: p.width,
        height: p.height,
        source: matchedAlbum ? 'album' : 'media',
      };
    };

    const coverPhoto = toCandidate(sortedForCover[0]);
    const inlinePhotos = sortedForCover.slice(1, inlineCount + 1).map(toCandidate);
    const chosenSet = new Set<string>([coverPhoto.url, ...inlinePhotos.map((p) => p.url)]);

    // Top up to full `inlineCount` (6 photos) from a second topic-matched album if primary had fewer unused shots
    if (inlinePhotos.length < inlineCount) {
      const fullPool = await buildRealStudioImagePool(primaryKeyword);
      const supplemental = fullPool
        .filter((c) => !chosenSet.has(c.url) && !usage.recent15ImageSet.has(c.url))
        .map((c) => ({
          candidate: c,
          score:
            computeTopicScore(c, queryText) +
            Math.round(computeCoverAspectScore(c) * 0.4) -
            (usage.totalUsageMap.get(c.url) || 0) * 25 -
            (usage.recentFolderSlugs.has(extractFolderSlugFromUrl(c.url)) ? 45 : 0),
        }))
        .sort((a, b) => b.score - a.score);

      for (const item of supplemental) {
        if (inlinePhotos.length >= inlineCount) break;
        if (chosenSet.has(item.candidate.url)) continue;
        chosenSet.add(item.candidate.url);
        inlinePhotos.push(item.candidate);
      }
    }

    const relatedAlbumIds = Array.from(
      new Set(
        [coverPhoto, ...inlinePhotos]
          .map((p) => p.albumId)
          .filter((id): id is string => Boolean(id))
      )
    );
    const featuredSource = [coverPhoto, ...inlinePhotos].find((p) => p.albumSlug);
    const featuredAlbum = featuredSource
      ? { title: featuredSource.albumTitle, slug: featuredSource.albumSlug }
      : null;

    return {
      coverPhoto,
      inlinePhotos,
      relatedAlbumIds,
      featuredAlbum,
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

  const scoredCovers = coverPool.map((candidate) => {
    const fSlug = extractFolderSlugFromUrl(candidate.url);
    const recentFolderPenalty =
      (fSlug && usage.recentFolderSlugs.has(fSlug)) ||
      (candidate.albumId && usage.recentAlbumIds.has(candidate.albumId))
        ? 60
        : 0;
    return {
      candidate,
      score:
        computeTopicScore(candidate, queryText) +
        computeCoverAspectScore(candidate) -
        (totalUsageMap.get(candidate.url) || 0) * 20 -
        recentFolderPenalty,
    };
  });

  const pickedCover = pickWeightedFromTop(scoredCovers, 8)?.candidate || coverPool[0];

  // Immediately mark cover as used in-memory so inline photos never duplicate it
  const chosenUrls = new Set<string>([pickedCover.url]);
  coverUsageMap.set(pickedCover.url, (coverUsageMap.get(pickedCover.url) || 0) + 1);
  totalUsageMap.set(pickedCover.url, (totalUsageMap.get(pickedCover.url) || 0) + 1);

  // Pick N unique inline images (preferring same album for cohesion, then topic-matched diverse shots)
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

    const scoredInline = inlinePool.map((candidate) => {
      const sameAlbumBonus =
        candidate.albumId && candidate.albumId === pickedCover.albumId ? 22 : 0;
      return {
        candidate,
        score:
          computeTopicScore(candidate, queryText) +
          Math.round(computeCoverAspectScore(candidate) * 0.45) +
          sameAlbumBonus -
          (totalUsageMap.get(candidate.url) || 0) * 20,
      };
    });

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
 * Analyzes selected inline photos with Gemini Multimodal Vision THROUGH THE UNIFIED MULTI-KEY POOL
 * (`callGeminiPartsWithFallback`) in compact batches of 3 photos per call.
 *
 * This replaces the legacy single-key raw fetch (which broke when 10 newline-separated keys were stored)
 * and ensures every single photo gets a distinct, pixel-accurate photographer caption & lighting note
 * that never duplicates sibling photos in the same article.
 */
export async function analyzeInlinePhotosWithGeminiVision(
  photos: StudioImageCandidate[],
  options: {
    apiKey?: string | null;
    preferredModel?: string | null;
    articleContext?: string;
    executionMode?: 'interactive' | 'background';
  } = {}
): Promise<StudioImageCandidate[]> {
  if (!photos || photos.length === 0) return [];

  const resultMap = new Map<string, StudioImageCandidate>();
  const batchSize = 3;
  const executionMode = options.executionMode || 'background';

  for (let start = 0; start < photos.length; start += batchSize) {
    const batch = photos.slice(start, start + batchSize);
    const loadedItems: Array<{ photo: StudioImageCandidate; parts: any[] }> = [];

    for (const photo of batch) {
      try {
        const visionParts = await loadClusterVisionParts([photo.url], 1);
        if (visionParts.length > 0) {
          loadedItems.push({ photo, parts: visionParts });
        } else {
          resultMap.set(photo.url, {
            ...photo,
            caption: sanitizeEditorialCaption(photo.caption, photo.albumTitle),
          });
        }
      } catch {
        resultMap.set(photo.url, {
          ...photo,
          caption: sanitizeEditorialCaption(photo.caption, photo.albumTitle),
        });
      }
    }

    if (loadedItems.length === 0) continue;

    const multimodalParts: any[] = [];
    loadedItems.forEach((item, idx) => {
      multimodalParts.push({
        text: `[ẢNH #${idx + 1} — Album: "${item.photo.albumTitle}" | Cặp đôi: ${item.photo.coupleNames} | Bối cảnh: ${item.photo.location}]`,
      });
      multimodalParts.push(...item.parts);
    });

    const batchPrompt = `Bạn là Nhiếp ảnh gia trưởng kiêm Biên tập viên hình ảnh của tạp chí cưới PlusMoments.
Hãy quan sát thật kỹ từng bức ảnh cưới đính kèm ở trên (theo đúng thứ tự ẢNH #1 đến ẢNH #${loadedItems.length})${
      options.articleContext ? ` phục vụ bài viết chủ đề: "${options.articleContext}"` : ''
    }.

YÊU CẦU BẮT BUỘC:
- Mô tả CHÍNH XÁC 100% những gì thực sự nhìn thấy trong từng khung hình (ai xuất hiện, trang phục, ánh sáng, bố cục, cảm xúc thật).
- Chú thích tạp chí (\`editorialCaption\`) cho từng ảnh phải KHÁC BIỆT HOÀN TOÀN về cấu trúc câu (không lặp mở đầu giống nhau giữa các ảnh), đúng 1 câu súc tích **15–28 từ**, giọng nhiếp ảnh gia tinh tế, miêu tả khoảnh khắc + chất liệu ánh sáng, kết thúc bằng \`(Tên Album)\`.
- CẤM tuyệt đối tiền tố máy móc: "Chú thích ánh sáng & cảm xúc —", "Hình ảnh minh họa cho...", "Ảnh trích từ...", "Chú thích ảnh:".

Trả về JSON thuần theo đúng cấu trúc:
{
  "photos": [
    {
      "index": 1,
      "visualSummary": "Mô tả chính xác 1–2 câu nhân vật, trang phục, hành động và không gian thực tế trong ảnh.",
      "lightingNote": "Nhận xét kỹ thuật ánh sáng & góc máy ngắn gọn (VD: nắng xiên giờ vàng, đèn ấm sảnh tiệc, ánh sáng cửa sổ khuếch tán).",
      "recommendedTopic": "Chủ đề mục H2 / đoạn văn phù hợp nhất để đặt ảnh này.",
      "editorialCaption": "1 câu chú thích tạp chí 15–28 từ kết thúc bằng (Tên Album).",
      "seoAlt": "Thẻ alt tiếng Việt giàu ngữ cảnh Google Image SEO (10–18 từ)."
    }
  ]
}`;

    multimodalParts.push({ text: batchPrompt });

    try {
      const aiRes = await callGeminiPartsWithFallback({
        parts: multimodalParts,
        temperature: 0.45,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json',
        timeoutMs: 45000,
        priority: executionMode === 'interactive' ? 'high' : 'normal',
        executionMode,
      });

      const parsed = extractGeminiJson(aiRes.text);
      const parsedPhotos: any[] = Array.isArray(parsed?.photos)
        ? parsed.photos
        : Array.isArray(parsed)
          ? parsed
          : [];

      loadedItems.forEach((item, idx) => {
        const matched =
          parsedPhotos.find((p) => Number(p?.index) === idx + 1) || parsedPhotos[idx];
        if (matched && typeof matched.editorialCaption === 'string') {
          resultMap.set(item.photo.url, {
            ...item.photo,
            visualSummary: String(matched.visualSummary || item.photo.visualSummary || '').trim() || undefined,
            lightingNote: String(matched.lightingNote || '').trim() || undefined,
            recommendedTopic:
              String(matched.recommendedTopic || item.photo.recommendedTopic || '').trim() || undefined,
            caption: sanitizeEditorialCaption(matched.editorialCaption, item.photo.albumTitle),
            alt: String(matched.seoAlt || item.photo.alt).trim(),
          });
        } else {
          resultMap.set(item.photo.url, {
            ...item.photo,
            caption: sanitizeEditorialCaption(item.photo.caption, item.photo.albumTitle),
          });
        }
      });
    } catch (err) {
      console.warn('[BLOG_VISION_BATCH_WARN]:', err instanceof Error ? err.message : err);
      for (const item of loadedItems) {
        resultMap.set(item.photo.url, {
          ...item.photo,
          caption: sanitizeEditorialCaption(item.photo.caption, item.photo.albumTitle),
        });
      }
    }
  }

  return photos.map(
    (p) =>
      resultMap.get(p.url) || {
        ...p,
        caption: sanitizeEditorialCaption(p.caption, p.albumTitle),
      }
  );
}
