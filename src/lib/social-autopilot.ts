import { prisma } from '@/lib/prisma';
import {
  callGeminiPartsWithFallback,
  extractGeminiJson,
} from '@/lib/gemini-config';
import {
  buildChunkMatchProofForUrls,
  getHardExcludedMedia,
  markMediaFilesUsed,
  releaseMediaFilesUsed,
} from '@/lib/media-usage-guard';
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

export interface EditorialAngleSpec {
  id: 'ART_DIRECTOR' | 'WEDDING_DAY_TIP' | 'MICRO_STORY' | 'BEHIND_THE_SCENES' | 'MYTH_BUSTING';
  label: string;
  guide: string;
}

export const FIVE_EDITORIAL_ANGLES: EditorialAngleSpec[] = [
  {
    id: 'ART_DIRECTOR',
    label: 'Góc nhìn Art Director',
    guide:
      'Mở đầu bằng nhận định tinh tế của người chỉ đạo nghệ thuật về ánh sáng, nhịp cảm xúc hoặc sự tiết chế trong khung hình/nghi thức cưới.',
  },
  {
    id: 'WEDDING_DAY_TIP',
    label: 'Mẹo thực chiến ngày cưới',
    guide:
      'Mở đầu bằng một lời khuyên hữu ích, thực tế mà cô dâu chú rể hay bỏ sót khi chuẩn bị lịch trình, trang phục hoặc chọn góc chụp.',
  },
  {
    id: 'MICRO_STORY',
    label: 'Kể chuyện khoảnh khắc (Micro-Storytelling)',
    guide:
      'Mở đầu bằng một lát cắt nhỏ giàu hình ảnh và âm thanh (tiếng cười, ánh mắt, bàn tay nắm chặt, vạt áo dài khẽ bay) thay vì khái quát chung chung.',
  },
  {
    id: 'BEHIND_THE_SCENES',
    label: 'Hậu trường ekip (Behind The Scenes)',
    guide:
      'Mở đầu từ góc nhìn của nhiếp ảnh gia/ekip PlusMoments khi căn sáng, chờ đúng khoảnh khắc tự nhiên hoặc đồng hành cùng dâu rể.',
  },
  {
    id: 'MYTH_BUSTING',
    label: 'Giải đáp hiểu lầm (Myth-Busting / Q&A)',
    guide:
      'Mở đầu bằng một băn khoăn hoặc hiểu lầm phổ biến của các cặp đôi (VD: sợ đơ trước ống kính, sợ nắng gắt, sợ thiếu thời gian) rồi hóa giải nhẹ nhàng.',
  },
];

const HASHTAG_POOLS: string[][] = [
  ['#PlusMoments', '#PhongSuCuoi', '#ChupAnhCuoiTPHCM', '#WeddingStory'],
  ['#PlusMoments', '#AnhCuoiTuNhien', '#LeGiaTien', '#CuoiHoiVietNam'],
  ['#PlusMoments', '#PreWeddingSaigon', '#EditorialWedding', '#KhoanhKhacCuoi'],
  ['#PlusMoments', '#CamNangCuoi', '#ChuanBiDamCuoi', '#WeddingDay'],
  ['#PlusMoments', '#QuietLuxuryWedding', '#PhimCuoi', '#DauReSaigon'],
];

function pickDiverseHashtags(seed: string, extraTag?: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const basePool = [...HASHTAG_POOLS[hash % HASHTAG_POOLS.length]];
  if (extraTag) {
    const cleanExtra = extraTag.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanExtra.length >= 3 && cleanExtra.length <= 24) {
      basePool[3] = `#${cleanExtra}`;
    }
  }
  return basePool.slice(0, 4).join(' ');
}

function stripEditorialMarkdown(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`~>]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

/**
 * Normalizes accidental lowercase output from AI:
 * - Capitalizes the first character of the caption & paragraphs if lowercase
 * - Strips any mangled/lowercase footer & trailing hashtags
 * - Appends the canonical CamelCase PlusMoments brand footer + hashtags
 */
export function enforcePlusMomentsBrandFooter(
  rawCaption: string,
  address: string,
  hotline: string,
  hashtags: string
): string {
  const cleanedLines = String(rawCaption || '')
    .split('\n')
    .map((l) => l.trimEnd());

  // Strip trailing footer / hashtag lines at the bottom so we never duplicate or leave lowercase signatures
  while (cleanedLines.length > 0) {
    const last = cleanedLines[cleanedLines.length - 1].trim();
    if (
      !last ||
      /^#[^\s]+(?:\s+#[^\s]+)*$/i.test(last) ||
      /plusmoments\s*[—\-–]\s*wedding/i.test(last) ||
      (/zalo/i.test(last) && /cao thắng|hồ chí minh|tp\.hcm|0\d{8,}/i.test(last))
    ) {
      cleanedLines.pop();
    } else {
      break;
    }
  }

  let body = cleanedLines.join('\n').trim();
  // Fix accidental lowercase start of caption or paragraph
  body = body.replace(/(^|\n\n)([a-zà-ỹ])/gu, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);

  const safeTags = hashtags
    .split(/\s+/)
    .filter((t) => t.startsWith('#'))
    .slice(0, 4)
    .join(' ') || '#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM #HauteCoutureWedding';

  return `${body}\n\nPlusMoments — Wedding Pictures & Films\n${address} • Zalo/Hotline: ${hotline}\n${safeTags}`.trim();
}

/**
 * Album-Cohesive & Context-Matched Dynamic Photo Selection (3 to 8 photos):
 * 1. Scores all chunked WEBP MediaFiles for semantic relevance (0..1) + aestheticScore.
 * 2. Excludes folders/URLs used in Today's Queue and the last 10 ScheduledSocialPosts.
 * 3. Groups by same folderId / couple shoot (Album Cohesion First) and picks the highest-scoring folder.
 * 4. Dynamically selects 3–8 qualifying photos (relevanceScore >= 0.72 & aestheticScore >= 75)
 *    ordered as #1–#2 Hero shots + #3–#8 narrative progression (no hardcoded 4-photo limit).
 */
export async function matchContextImagesFromKnowledgeChunks(params: {
  title: string;
  category?: string;
  keywords?: string[];
  minPhotos?: number;
  maxPhotos?: number;
  excludeUrls?: string[];
  excludeSourceNames?: string[];
  excludePostId?: string;
}): Promise<{
  urls: string[];
  chunkNotes: string[];
  albumOrFolderName: string;
  folderId: string | null;
}> {
  const minPhotos = params.minPhotos ?? 3;
  const maxPhotos = params.maxPhotos ?? 8;

  const [recentPosts, hardExcluded] = await Promise.all([
    prisma.scheduledSocialPost
      .findMany({
        where: params.excludePostId ? { id: { not: params.excludePostId } } : undefined,
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { imageUrls: true, albumTitle: true, chunksUsed: true },
      })
      .catch(() => []),
    getHardExcludedMedia(),
  ]);

  const excludeIdSet = new Set<string>(hardExcluded.hardExcludedIds);
  const excludeUrlSet = new Set<string>([
    ...Array.from(hardExcluded.hardExcludedUrls),
    ...(params.excludeUrls || []).map((u) => u.trim()).filter(Boolean),
  ]);
  const excludeFolderNameSet = new Set<string>(
    (params.excludeSourceNames || []).map((n) => n.trim().toLowerCase()).filter(Boolean)
  );

  for (const rp of recentPosts) {
    for (const u of rp.imageUrls || []) {
      if (u) excludeUrlSet.add(u.trim());
    }
    const srcTag = (rp.chunksUsed || []).find((c) => c.startsWith('__ALBUM_SOURCE__:'));
    if (srcTag) {
      excludeFolderNameSet.add(srcTag.replace('__ALBUM_SOURCE__:', '').trim().toLowerCase());
    }
    if (rp.albumTitle) {
      excludeFolderNameSet.add(
        rp.albumTitle.replace(/^\[Blog SEO\]\s*/i, '').trim().toLowerCase()
      );
    }
  }

  const queryText = `${params.title} ${params.category || ''} ${(params.keywords || []).join(' ')}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const topicIsGiaTien =
    queryText.includes('gia tien') ||
    queryText.includes('ao dai') ||
    queryText.includes('be trap') ||
    queryText.includes('mam qua') ||
    queryText.includes('ruoc dau');

  const topicIsStudioOrDress =
    queryText.includes('studio') ||
    queryText.includes('phong tron') ||
    queryText.includes('vay cuoi') ||
    queryText.includes('vai') ||
    queryText.includes('phoi mau') ||
    queryText.includes('anh sang');

  const topicIsOutdoor =
    queryText.includes('ngoai canh') ||
    queryText.includes('da lat') ||
    queryText.includes('hoang hon') ||
    queryText.includes('bo canh') ||
    queryText.includes('pre-wedding');

  const topicTokens = Array.from(
    new Set(
      queryText
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !['cuoi', 'chup', 'anh', 'cach', 'cho', 'voi', 'cua'].includes(t))
    )
  );

  const candidates = await prisma.mediaFile
    .findMany({
      where: {
        format: 'WEBP',
        isChunked: true,
        NOT: [{ url: { contains: 'invitation-' } }],
      },
      orderBy: [
        { usedInPostCount: 'asc' },
        { isBestHero: 'desc' },
        { aestheticScore: 'desc' },
        { createdAt: 'desc' },
      ],
      take: 350,
      select: {
        id: true,
        url: true,
        width: true,
        height: true,
        folderId: true,
        folder: { select: { id: true, name: true } },
        chunkTitle: true,
        chunkGroup: true,
        chunkSummary: true,
        aiContext: true,
        aestheticScore: true,
        isBestHero: true,
        usedInPostCount: true,
        lastUsedInPostAt: true,
      },
    })
    .catch(() => []);

  interface ScoredMediaItem {
    url: string;
    folderId: string | null;
    folderName: string;
    note: string;
    relevanceScore: number;
    aestheticScore: number;
    isBestHero: boolean;
    heroSuitability: number;
    combinedScore: number;
  }

  const nonExcludedCandidates = candidates.filter(
    (item) => Boolean(item.url) && !excludeIdSet.has(item.id) && !excludeUrlSet.has(item.url)
  );
  const activePool =
    nonExcludedCandidates.length >= minPhotos
      ? nonExcludedCandidates
      : [...candidates]
          .filter((item) => Boolean(item.url))
          .sort((a, b) => {
            if (a.usedInPostCount !== b.usedInPostCount) {
              return a.usedInPostCount - b.usedInPostCount;
            }
            const ta = a.lastUsedInPostAt ? a.lastUsedInPostAt.getTime() : 0;
            const tb = b.lastUsedInPostAt ? b.lastUsedInPostAt.getTime() : 0;
            return ta - tb;
          });

  const scoredItems: ScoredMediaItem[] = activePool
    .map((item) => {
      const folderName = (
        item.folder?.name ||
        item.chunkGroup ||
        item.chunkTitle ||
        'PlusMoments Studio'
      ).trim();

      const metaRaw = `${folderName} ${item.chunkTitle || ''} ${item.chunkGroup || ''} ${
        item.chunkSummary || ''
      } ${item.aiContext || ''}`;
      const metaNorm = metaRaw
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      let relevance = 0.52;
      let tokenHits = 0;
      for (const tok of topicTokens) {
        if (metaNorm.includes(tok)) {
          tokenHits += 1;
        }
      }
      relevance += Math.min(0.28, tokenHits * 0.09);

      const imgIsGiaTien =
        metaNorm.includes('gia tien') ||
        metaNorm.includes('ao dai do') ||
        metaNorm.includes('be trap') ||
        metaNorm.includes('mam qua');
      const imgIsStudioOrDress =
        metaNorm.includes('studio') ||
        metaNorm.includes('vay cuoi') ||
        metaNorm.includes('phong tron') ||
        metaNorm.includes('soire') ||
        metaNorm.includes('vest');
      const imgIsOutdoor =
        metaNorm.includes('ngoai canh') ||
        metaNorm.includes('hoang hon') ||
        metaNorm.includes('nang') ||
        metaNorm.includes('san vuon');

      if (!topicIsGiaTien && imgIsGiaTien) {
        relevance -= 0.42;
      }
      if (topicIsStudioOrDress && imgIsStudioOrDress) {
        relevance += 0.24;
      }
      if (topicIsOutdoor && imgIsOutdoor) {
        relevance += 0.22;
      }
      if (topicIsGiaTien && imgIsGiaTien) {
        relevance += 0.24;
      }

      const clampedRelevance = Math.max(0.05, Math.min(1, relevance));
      const aesthetic = Number(item.aestheticScore || 68);
      const w = item.width || 0;
      const h = item.height || 0;
      const ratio = w > 0 && h > 0 ? w / h : 1;
      const heroSuitability =
        (item.isBestHero ? 30 : 0) +
        aesthetic * 0.4 +
        (ratio >= 1.15 && ratio <= 1.85 ? 20 : ratio >= 0.75 && ratio <= 1.15 ? 10 : 0);

      return {
        url: item.url,
        folderId: item.folderId || null,
        folderName,
        note: (item.chunkSummary || item.aiContext || item.chunkTitle || '').trim(),
        relevanceScore: clampedRelevance,
        aestheticScore: aesthetic,
        isBestHero: Boolean(item.isBestHero),
        heroSuitability,
        combinedScore: clampedRelevance * 70 + (aesthetic / 100) * 30 + (item.isBestHero ? 8 : 0),
      };
    });

  // Group by folderId (or normalized folderName) for Album Cohesion First
  const clusterMap = new Map<
    string,
    {
      clusterKey: string;
      folderId: string | null;
      folderName: string;
      items: ScoredMediaItem[];
      clusterScore: number;
    }
  >();

  for (const item of scoredItems) {
    const key = item.folderId || item.folderName.toLowerCase();
    const existingCluster = clusterMap.get(key);
    if (existingCluster) {
      existingCluster.items.push(item);
    } else {
      clusterMap.set(key, {
        clusterKey: key,
        folderId: item.folderId,
        folderName: item.folderName,
        items: [item],
        clusterScore: 0,
      });
    }
  }

  const allClusters = Array.from(clusterMap.values()).map((cluster) => {
    cluster.items.sort((a, b) => b.combinedScore - a.combinedScore);
    const topSlice = cluster.items.slice(0, maxPhotos);
    const avgRelevance =
      topSlice.reduce((s, it) => s + it.relevanceScore, 0) / Math.max(1, topSlice.length);
    const avgAesthetic =
      topSlice.reduce((s, it) => s + it.aestheticScore, 0) / Math.max(1, topSlice.length);
    const qualifyingCount = cluster.items.filter(
      (it) => it.relevanceScore >= 0.72 && it.aestheticScore >= 75
    ).length;
    const cohesionBonus = cluster.items.length >= minPhotos ? 18 : 0;
    const recentlyUsedPenalty = excludeFolderNameSet.has(cluster.folderName.toLowerCase())
      ? -40
      : 0;

    return {
      ...cluster,
      clusterScore:
        avgRelevance * 65 +
        (avgAesthetic / 100) * 25 +
        Math.min(12, qualifyingCount * 2) +
        cohesionBonus +
        recentlyUsedPenalty,
    };
  });

  allClusters.sort((a, b) => b.clusterScore - a.clusterScore);
  const winningCluster = allClusters[0];

  if (!winningCluster || winningCluster.items.length === 0) {
    return {
      urls: [],
      chunkNotes: [],
      albumOrFolderName: 'PlusMoments Editorial',
      folderId: null,
    };
  }

  // Dynamic 3–8 photo selection inside the winning cluster
  const strictQualifying = winningCluster.items.filter(
    (it) => it.relevanceScore >= 0.72 && it.aestheticScore >= 75
  );

  let selected: ScoredMediaItem[] = strictQualifying.slice(0, maxPhotos);

  // If fewer than minPhotos passed the strict threshold, top up from the SAME cluster first
  if (selected.length < minPhotos) {
    for (const item of winningCluster.items) {
      if (selected.length >= Math.min(maxPhotos, Math.max(minPhotos, Math.min(5, winningCluster.items.length)))) {
        break;
      }
      if (!selected.some((s) => s.url === item.url)) {
        selected.push(item);
      }
    }
  }

  // Only if the entire winning cluster had < 3 images total, supplement from next closest cluster
  if (selected.length < minPhotos) {
    for (const nextCluster of allClusters.slice(1)) {
      for (const item of nextCluster.items) {
        if (selected.length >= minPhotos) break;
        if (!selected.some((s) => s.url === item.url)) {
          selected.push(item);
        }
      }
      if (selected.length >= minPhotos) break;
    }
  }

  // Order #1–#2 Hero shots first, then #3–#8 narrative progression
  const heroSorted = [...selected].sort((a, b) => b.heroSuitability - a.heroSuitability);
  const topTwo = heroSorted.slice(0, 2);
  const rest = selected.filter((it) => !topTwo.some((t) => t.url === it.url));
  const orderedFinal = [...topTwo, ...rest].slice(0, maxPhotos);

  return {
    urls: orderedFinal.map((it) => it.url),
    chunkNotes: orderedFinal.map((it) => it.note).filter(Boolean),
    albumOrFolderName: winningCluster.folderName,
    folderId: winningCluster.folderId,
  };
}

export async function buildAntiRepetitionSocialContext(
  excludePostId?: string,
  scheduledFor?: Date
): Promise<{
  recentHooks: string[];
  recentClosings: string[];
  todaySiblingHooks: string[];
  promptBlock: string;
  nextAngleIndex: number;
}> {
  const dayBounds = scheduledFor ? getVietnamDayBounds(scheduledFor) : null;

  const [recent, todaySiblings] = await Promise.all([
    prisma.scheduledSocialPost
      .findMany({
        where: {
          status: { in: ['PUBLISHED', 'SCHEDULED', 'READY', 'DRAFT'] },
          ...(excludePostId ? { id: { not: excludePostId } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { caption: true, styleLabel: true },
      })
      .catch(() => []),
    dayBounds
      ? prisma.scheduledSocialPost
          .findMany({
            where: {
              scheduledFor: { gte: dayBounds.startUtc, lte: dayBounds.endUtc },
              ...(excludePostId ? { id: { not: excludePostId } } : {}),
            },
            orderBy: { slotIndex: 'asc' },
            select: { slotIndex: true, albumTitle: true, caption: true },
          })
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  const recentHooks: string[] = [];
  const recentClosings: string[] = [];
  const todaySiblingHooks: string[] = [];

  for (const sib of todaySiblings) {
    const firstLine = String(sib.caption || '')
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean);
    if (firstLine) {
      todaySiblingHooks.push(`Bài #${sib.slotIndex} (${sib.albumTitle || 'Social'}): "${firstLine.slice(0, 140)}"`);
    }
  }

  for (const item of recent) {
    const lines = String(item.caption || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0) {
      recentHooks.push(lines[0].slice(0, 140));
    }
    const questionLine = [...lines]
      .reverse()
      .find(
        (l) =>
          l.includes('?') &&
          !l.toLowerCase().includes('plusmoments') &&
          !l.startsWith('#')
      );
    if (questionLine) {
      recentClosings.push(questionLine.slice(0, 140));
    }
  }

  const promptBlock =
    todaySiblingHooks.length > 0 || recentHooks.length > 0 || recentClosings.length > 0
      ? `\n=== BỘ NHỚ CHỐNG LẶP (${recent.length} BÀI GẦN NHẤT & HÀNG ĐỢI TRONG NGÀY — BẮT BUỘC KHÁC BIỆT HOÀN TOÀN) ===\n` +
        (todaySiblingHooks.length > 0
          ? `Các bài KHÁC đang nằm trong Hàng Đợi Hôm Nay (CẤM trùng phong cách mở đầu, nhịp điệu hoặc câu hỏi kết bài):\n${todaySiblingHooks
              .map((s) => `  - ${s}`)
              .join('\n')}\n`
          : '') +
        (recentHooks.length > 0
          ? `Các câu mở đầu vừa dùng gần đây (CẤM dùng lại motif/từ mở đầu tương tự):\n${recentHooks
              .map((h) => `  - "${h}"`)
              .join('\n')}\n`
          : '') +
        (recentClosings.length > 0
          ? `Các câu hỏi kết bài vừa dùng gần đây (CẤM lặp lại kiểu câu tương tự):\n${recentClosings
              .map((c) => `  - "${c}"`)
              .join('\n')}\n`
          : '')
      : '';

  return {
    recentHooks,
    recentClosings,
    todaySiblingHooks,
    promptBlock,
    nextAngleIndex: (recent.length + todaySiblings.length) % FIVE_EDITORIAL_ANGLES.length,
  };
}

function buildVariedAlbumFallbackCaption(params: {
  coupleNames: string;
  title: string;
  location: string;
  concept: string;
  address: string;
  hotline: string;
  seed?: number;
}): string {
  const { coupleNames, title, location, concept, address, hotline, seed = 0 } = params;
  const tags = pickDiverseHashtags(`${title}-${concept}`, '');
  const footer = `PlusMoments — Wedding Pictures & Films\n${address} • Zalo tư vấn: ${hotline}\n${tags}`;

  const frameworks = [
    `Giữa nhịp chuyển động rất khẽ của ${location}, ${coupleNames} chỉ cần một cái nắm tay tự nhiên là đủ để giữ lại trọn vẹn tinh thần của "${title}".\n\nKhông gồng mình tạo dáng hay chạy theo kịch bản có sẵn, buổi chụp trôi qua nhẹ nhàng như chính cách hai bạn vẫn trò chuyện cùng nhau mỗi ngày.\n\nHai bạn thích một bộ ảnh mang sắc thái ${concept} tối giản hay rộn ràng cùng bạn bè thân thiết?\n\n${footer}`,
    `Một trong những điều ekip PlusMoments tâm đắc nhất khi thực hiện "${title}" chính là cách ánh sáng tự nhiên tại ${location} ôm trọn từng biểu cảm của ${coupleNames}.\n\nKhi không gian đủ thoải mái, mọi nụ cười hay cái nghiêng đầu đều trở nên rất thật — thứ cảm xúc mà càng xem lại sau nhiều năm càng thấy quý.\n\nBạn đã chọn được bối cảnh nào cho ngày kỷ niệm của riêng mình chưa?\n\n${footer}`,
    `Có những buổi chụp không cần quá nhiều đạo cụ cầu kỳ, chỉ cần ${coupleNames} bước chậm lại một nhịp giữa ${location}.\n\nTừng khung hình trong "${title}" được giữ ở tông màu ${concept} thanh lịch để tập trung hoàn toàn vào sự kết nối tự nhiên giữa hai người.\n\nNếu được chọn một từ khóa cho bộ ảnh cưới mơ ước, hai bạn sẽ chọn phong cách nào?\n\n${footer}`,
    `Nhiều cặp đôi trước khi bấm máy cùng PlusMoments đều lo lắng mình bị đơ trước ống kính, nhưng với ${coupleNames} tại ${location}, mọi thứ lại trôi chảy đến bất ngờ.\n\nBí quyết nằm ở việc giữ nhịp trò chuyện tự nhiên để máy ảnh chỉ đóng vai người quan sát lặng lẽ trong suốt bộ "${title}".\n\nBạn có thuộc team "ngại ống kính" nhưng vẫn muốn ảnh cưới thật tự nhiên không?\n\n${footer}`,
    `Ánh nắng cuối chiều tại ${location} luôn có một sức hút riêng, nhất là khi đồng hành cùng sự ăn ý của ${coupleNames}.\n\nBộ ảnh "${title}" theo tinh thần ${concept} ghi lại trọn vẹn sự dịu dàng lẫn nét rạng rỡ rất đời thường của cả hai.\n\nHai bạn dự định chụp vào khung giờ sáng sớm tinh khôi hay nắng xiên buổi chiều?\n\n${footer}`,
    `Sau mỗi buổi chụp như "${title}", điều làm ekip vui nhất không chỉ là những khung hình đẹp mắt mà là cảm giác nhẹ nhõm của ${coupleNames} khi nhìn lại từng khoảnh khắc ở ${location}.\n\nMỗi ánh nhìn đều mang đúng câu chuyện riêng của hai bạn, không trộn lẫn với bất kỳ khuôn mẫu nào.\n\nCòn câu chuyện của hai bạn sẽ bắt đầu từ địa điểm nào?\n\n${footer}`,
    `Với phong cách ${concept}, "${title}" không cố gắng sắp đặt quá nhiều chi tiết mà ưu tiên sự tinh giản và chiều sâu cảm xúc tại ${location}.\n\nChính sự tự nhiên của ${coupleNames} đã giúp từng khung hình tự cất lên tiếng nói riêng đầy ấm áp.\n\nBạn ấn tượng nhất với tông màu cổ điển hay hiện đại tối giản cho album cưới?\n\n${footer}`,
    `Góc máy của PlusMoments trong "${title}" chọn đứng đủ gần để bắt trọn nụ cười của ${coupleNames}, nhưng cũng đủ lùi lại để tôn trọn không gian ${location}.\n\nĐó là cách chúng mình lưu giữ ký ức ngày trọng đại một cách chân thành và bền vững nhất theo thời gian.\n\nHãy chia sẻ ý tưởng bộ ảnh bạn đang ấp ủ cùng chúng mình nhé!\n\n${footer}`,
  ];

  const idx = Math.abs(seed + title.length) % frameworks.length;
  return frameworks[idx];
}

export function buildVariedBlogFallbackCaption(params: {
  title: string;
  summary: string;
  category: string;
  address: string;
  hotline: string;
  seed?: number;
}): string {
  const { title, summary, category, address, hotline, seed = 0 } = params;
  const cleanSummary = stripEditorialMarkdown(summary).slice(0, 260);
  const tags = pickDiverseHashtags(`${title}-${category}`, '');
  const footer = `PlusMoments — Wedding Pictures & Films\n${address} • Zalo tư vấn: ${hotline}\n${tags}`;

  const frameworks = [
    `Chuẩn bị cho ngày trọng đại luôn có hàng trăm đầu việc nhỏ, nhưng chỉ cần nắm đúng nguyên tắc trong "${title}", hai bạn sẽ nhẹ gánh đi rất nhiều.\n\n${cleanSummary}\n\nHai bạn đang ở giai đoạn nào trong kế hoạch cưới rồi?\n\n${footer}`,
    `Từ kinh nghiệm đồng hành cùng hàng trăm lễ cưới tại Sài Gòn, PlusMoments đúc kết lại những lưu ý thực tế nhất xoay quanh chủ đề "${title}".\n\n${cleanSummary}\n\nBạn muốn ekip chia sẻ sâu hơn về phần nào trong quá trình chuẩn bị?\n\n${footer}`,
    `Đôi khi một chi tiết rất nhỏ lại quyết định trọn vẹn sự chỉn chu của cả buổi lễ — đó cũng là lý do bài viết "${title}" ra đời.\n\n${cleanSummary}\n\nLưu lại ngay ghi chú này để cùng người thương rà soát trước ngày vui nhé!\n\n${footer}`,
    `Thay vì loay hoay giữa quá nhiều thông tin trái chiều trên mạng, góc nhìn chuyên môn về "${title}" sẽ giúp dâu rể có thêm cơ sở lựa chọn rõ ràng hơn.\n\n${cleanSummary}\n\nBạn có kinh nghiệm hay băn khoăn nào muốn trao đổi thêm cùng ekip không?\n\n${footer}`,
    `Không ít cặp đôi chỉ nhận ra tầm quan trọng của "${title}" khi ngày cưới đã cận kề. Chuẩn bị sớm một bước luôn giúp tâm lý ngày vui thêm thảnh thơi.\n\n${cleanSummary}\n\nTag người thương vào đây để cùng thống nhất sớm cho lịch trình sắp tới nhé.\n\n${footer}`,
    `Trong chuyên mục ${category}, "${title}" là một trong những chủ đề được các cặp đôi hỏi PlusMoments nhiều nhất thời gian gần đây.\n\n${cleanSummary}\n\nHai bạn ưu tiên yếu tố nào nhất cho ngày trọng đại của mình?\n\n${footer}`,
    `Một buổi lễ đẹp không nằm ở sự cầu kỳ quá mức mà ở sự tính toán hợp lý ngay từ khâu chuẩn bị — gợi ý từ "${title}".\n\n${cleanSummary}\n\nNếu cần tư vấn lịch trình riêng cho ngày cưới, đừng ngần ngại nhắn cho PlusMoments nha.\n\n${footer}`,
    `Ghi chú nhanh từ Art Director của PlusMoments dành cho các cặp đôi đang tìm hiểu về "${title}".\n\n${cleanSummary}\n\nBạn đã lên danh sách những hạng mục ưu tiên cho ngày cưới chưa?\n\n${footer}`,
  ];

  const idx = Math.abs(seed + title.length) % frameworks.length;
  return frameworks[idx];
}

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

  const hardExcluded = await getHardExcludedMedia();
  const usedImageSet = new Set<string>(hardExcluded.hardExcludedUrls);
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

  const antiRepetition = await buildAntiRepetitionSocialContext(options?.existingPostId, scheduledFor);
  const rotatedAngle =
    FIVE_EDITORIAL_ANGLES[(antiRepetition.nextAngleIndex + slotIndex) % FIVE_EDITORIAL_ANGLES.length];
  const diverseTags = pickDiverseHashtags(`${selectedAlbum.slug}-${slotIndex}`, selectedAlbum.concept);

  const systemInstruction = `Bạn là Creative Copywriter chuyên nghiệp viết bài hằng ngày cho Fanpage Facebook của PlusMoments — Wedding Pictures & Films (${effectiveAddress} • Zalo tư vấn: ${effectiveHotline}).
Văn phong tự nhiên, tinh tế như một người kể chuyện tại Sài Gòn, chuẩn thuật toán tăng tương tác tự nhiên (3-Second Hook Architecture) — tuyệt đối không viết kiểu AI rập khuôn hay quảng cáo khô cứng.

QUY TẮC BẮT BUỘC:
1. QUAN SÁT TRỰC TIẾP ẢNH THẬT ĐÍNH KÈM: Mô tả chân thật đúng ánh mắt, cử chỉ, ánh sáng, không gian và trang phục thực tế nhìn thấy trong ảnh. Tuyệt đối không bịa sai chi tiết không có trong ảnh.
2. CẤM TUYỆT ĐỐI MẪU CŨ:
   - KHÔNG mở đầu bằng tiêu đề viết hoa toàn bộ (cấm "💌 TIÊU ĐỀ...", cấm "✨ TÊN ALBUM...").
   - KHÔNG dùng mở đầu khuôn mẫu "Gửi [Tên cô dâu] & [Tên chú rể], ngày hôm ấy...".
   - KHÔNG dùng câu mở đầu lặp lại kiểu "Nhiều cặp đôi hay băn khoăn trước ngày trọng đại..." hay kết bài kiểu "Còn hai bạn đang chuẩn bị cưới vào tháng mấy năm nay?...".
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

=== KHUNG GIỜ, GÓC TIẾP CẬN & CÔNG THỨC HOOK BẮT BUỘC ===
- Khung giờ: Bài #${slotIndex} — ${slotMood.label}
- Sắc thái khung giờ: ${slotMood.angle}
- Góc độ biên tập xoay vòng: ${rotatedAngle.label} — ${rotatedAngle.guide}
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
${antiRepetition.promptBlock}

=== BỐ CỤC CAPTION FACEBOOK CHUẨN VIRAL STORYTELLING (120 – 170 TỪ, ZERO-LINK) ===
1. Dòng Hook mở đầu (1–2 câu tự nhiên, viết chuẩn chính tả tiếng Việt, viết hoa đầu câu & tên riêng, theo đúng góc độ "${rotatedAngle.label}" và "${editorialStyle.shortName}" — chỉ KHÔNG viết hoa toàn bộ tiêu đề kiểu "TIÊU ĐỀ...").
2. 2–3 đoạn ngắn thoáng mắt (mỗi đoạn 2–3 câu) kể lại cảm xúc thật của ${selectedAlbum.coupleNames} hoặc không khí buổi chụp, tuyệt đối không viết gạch đầu dòng thông số.
3. Kết thân bài bằng đúng 1 câu hỏi mở nhẹ nhàng khơi gợi bình luận hoặc tag người thương / hội bạn thân (KHÁC HẲN các bài gần đây & các bài khác trong hôm nay).
4. Chân bài tối giản đúng 2 dòng + 3–4 hashtag viết CamelCase chuẩn (KHÔNG có "---", KHÔNG có URL):
PlusMoments — Wedding Pictures & Films
${effectiveAddress} • Zalo/Hotline: ${effectiveHotline}
${diverseTags}

CHỈ TRẢ VỀ JSON HỢP LỆ THEO ĐÚNG CẤU TRÚC SAU (KHÔNG BỌC MARKDOWN):
{
  "caption": "Nội dung bài đăng chính (Zero-Link)...",
  "firstCommentLead": "2–3 câu lời dẫn cảm xúc trọn ý (45–70 từ, kết thúc bằng dấu chấm câu rõ ràng, nối tiếp chi tiết đắt giá trong caption, KHÔNG chèn URL)"
}`;

  // 6. Call shared quota-safe Gemini Multimodal helper (temperature = 0.85)
  let generatedCaption = '';
  let generatedFirstComment = buildFacebookFirstComment({
    type: 'album',
    url: targetAlbumUrl,
    title: selectedAlbum.title,
    coupleNames: selectedAlbum.coupleNames,
    location: selectedAlbum.location,
    concept: selectedAlbum.concept,
    hotline: effectiveHotline,
  });

  try {
    const aiRes = await callGeminiPartsWithFallback({
      parts: [...visionParts, { text: userPrompt }],
      systemInstruction,
      temperature: 0.85,
      maxOutputTokens: 4096,
      responseMimeType: 'application/json',
      timeoutMs: 45000,
    });

    try {
      const parsed = extractGeminiJson(aiRes.text);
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
        }
      }
    } catch {
      const recovered = sanitizeSocialText(aiRes.text);
      if (recovered && !hasRawJsonLeak(recovered) && recovered.length >= 60) {
        generatedCaption = recovered;
      }
    }
  } catch (err: any) {
    console.warn(
      `[AUTOPILOT_GEMINI_WARN] Không thể gọi Gemini cho Album "${selectedAlbum.title}" (dùng mẫu dự phòng xoay vòng):`,
      err?.message || err
    );
  }

  if (!generatedCaption || hasRawJsonLeak(generatedCaption)) {
    console.warn(
      `[AUTOPILOT_FALLBACK_NOTICE] Đã kích hoạt mẫu caption dự phòng đa dạng cho Album "${selectedAlbum.title}".`
    );
    generatedCaption = buildVariedAlbumFallbackCaption({
      coupleNames: selectedAlbum.coupleNames,
      title: selectedAlbum.title,
      location: selectedAlbum.location,
      concept: selectedAlbum.concept,
      address: effectiveAddress,
      hotline: effectiveHotline,
      seed: slotIndex + antiRepetition.recentHooks.length,
    });
  }

  generatedCaption = enforcePlusMomentsBrandFooter(
    generatedCaption,
    effectiveAddress,
    effectiveHotline,
    diverseTags
  );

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

  const chunkMatchProof = await buildChunkMatchProofForUrls({
    urls: chosenImageUrls,
    contextTitle: selectedAlbum.title,
    contextBody: generatedCaption,
    keywords: [selectedAlbum.concept, selectedAlbum.location],
  });

  // 7. Save or Update ScheduledSocialPost in PostgreSQL + persist media usage tracking
  if (options?.existingPostId) {
    const prevPost = await prisma.scheduledSocialPost
      .findUnique({
        where: { id: options.existingPostId },
        select: { imageUrls: true },
      })
      .catch(() => null);
    if (prevPost?.imageUrls && !options?.keepExistingImages) {
      await releaseMediaFilesUsed(prevPost.imageUrls);
    }
    if (!options?.keepExistingImages) {
      await markMediaFilesUsed(chosenImageUrls);
    }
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
        chunkMatchProof: chunkMatchProof as any,
        styleLabel: editorialStyle.label,
        status: 'READY',
        errorMessage: null,
      },
    });
  }

  await markMediaFilesUsed(chosenImageUrls);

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
      chunkMatchProof: chunkMatchProof as any,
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

  try {
    const aiRes = await callGeminiPartsWithFallback({
      parts: [{ text: userPrompt }],
      systemInstruction,
      temperature: 0.75,
      maxOutputTokens: 2048,
      timeoutMs: 24000,
    });
    const out = aiRes.text.replace(/^["'“”]+|["'“”]+$/g, '').trim();
    if (out && !/\(\d{1,3}\)\s*\S+|\b\d{1,3}\)\s+[a-zA-ZÀ-ỹ]/u.test(out)) {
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
    console.warn('[FIRST_COMMENT_GEMINI_WARN] Fallback to context template:', err?.message || err);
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

/**
 * Generates an editorial, anti-repetitive Facebook caption + context-matched first comment
 * from full BlogPost content and associated MediaFile Knowledge Chunks.
 */
export async function generateBlogToSocialPostWithGemini(params: {
  title: string;
  summary?: string | null;
  content: string;
  category: string;
  keywords?: string[];
  url: string;
  imageUrls?: string[];
  slotIndex?: number;
  scheduledFor?: Date;
  excludePostId?: string;
  excludeImageUrls?: string[];
  excludeSourceNames?: string[];
  refreshPhotos?: boolean;
}): Promise<{
  caption: string;
  firstComment: string;
  usedFallback: boolean;
  angleLabel: string;
  imageUrls: string[];
  albumOrFolderName: string;
}> {
  const setting = await prisma.systemSetting.findUnique({ where: { id: 'default' } });
  const effectiveHotline =
    setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901 577 993';
  const effectiveAddress =
    setting?.studioAddress?.trim() ||
    setting?.address?.trim() ||
    '32/35 Cao Thắng, Phường Bàn Cờ, TP. Hồ Chí Minh';

  const antiRepetition = await buildAntiRepetitionSocialContext(
    params.excludePostId,
    params.scheduledFor
  );
  const slotIdx = params.slotIndex || 1;
  const slotMood = SLOT_THEMES[slotIdx] || SLOT_THEMES[1];
  const angle =
    FIVE_EDITORIAL_ANGLES[(antiRepetition.nextAngleIndex + slotIdx) % FIVE_EDITORIAL_ANGLES.length];
  const diverseTags = pickDiverseHashtags(`${params.title}-${params.category}-${slotIdx}`, params.category);

  const cleanBody = stripEditorialMarkdown(params.content || '');
  const bodyExcerpt = cleanBody.slice(0, 1800) || stripEditorialMarkdown(params.summary || '');

  let effectiveImageUrls = (params.imageUrls || []).filter(Boolean);
  let chunkNotes: string[] = [];
  let albumOrFolderName = 'PlusMoments Editorial';

  if (params.refreshPhotos || effectiveImageUrls.length === 0) {
    const matched = await matchContextImagesFromKnowledgeChunks({
      title: params.title,
      category: params.category,
      keywords: params.keywords,
      minPhotos: 3,
      maxPhotos: 8,
      excludeUrls: params.excludeImageUrls,
      excludeSourceNames: params.excludeSourceNames,
      excludePostId: params.excludePostId,
    });
    if (matched.urls.length > 0) {
      effectiveImageUrls = matched.urls;
      chunkNotes = matched.chunkNotes;
      albumOrFolderName = matched.albumOrFolderName;
    }
  }

  if (chunkNotes.length === 0 && effectiveImageUrls.length > 0) {
    const mediaChunks = await prisma.mediaFile
      .findMany({
        where: { url: { in: effectiveImageUrls } },
        select: {
          chunkSummary: true,
          aiContext: true,
          folder: { select: { name: true } },
        },
        take: 8,
      })
      .catch(() => []);
    chunkNotes = mediaChunks
      .map((m) => (m.chunkSummary || m.aiContext || '').trim())
      .filter(Boolean);
    const firstFolder = mediaChunks.find((m) => m.folder?.name)?.folder?.name;
    if (firstFolder) albumOrFolderName = firstFolder;
  }

  const systemInstruction = `Bạn là Creative Copywriter & Art Director của PlusMoments — Wedding Pictures & Films (${effectiveAddress} • Zalo/Hotline: ${effectiveHotline}).
Nhiệm vụ của bạn là chuyển thể một bài Cẩm Nang Cưới chuyên sâu trên website thành bài viết Fanpage Facebook tự nhiên, sâu sắc, thu hút tương tác thật (Zero-Link trong caption).

QUY TẮC CẤM TUYỆT ĐỐI:
1. CẤM TUYỆT ĐỐI mở đầu bằng "Nhiều cặp đôi hay băn khoăn trước ngày trọng đại..." hoặc kết bài bằng "Còn hai bạn đang chuẩn bị cưới vào tháng mấy năm nay? Để lại bình luận hoặc tag người thương vào đây cùng tham khảo nhé.".
2. KHÔNG dán nguyên văn đoạn tóm tắt (summary/excerpt) của Blog. Phải viết lại hoàn toàn bằng giọng kể chuyện / chia sẻ chuyên môn tự nhiên cho Facebook.
3. KHÔNG chèn bất kỳ đường link URL nào (https://..., plusmoments.vn/...) trong "caption" chính.
4. KHÔNG nêu giá tiền số (VNĐ, triệu đồng, % giảm giá), KHÔNG dùng dấu ngăn cách "---", KHÔNG gạch đầu dòng liệt kê khô cứng.
5. BLACKLIST SÁO NGỮ CẤM:
${AI_CLICHE_BLACKLIST.map((p) => `   - "${p}"`).join('\n')}`;

  const userPrompt = `=== KHUNG GIỜ & GÓC ĐỘ BIÊN TẬP XOAY VÒNG BẮT BUỘC ===
- Khung giờ: Bài #${slotIdx} — ${slotMood.label} (${slotMood.angle})
- Phong cách: ${angle.label}
- Hướng dẫn triển khai: ${angle.guide}

=== NỘI DUNG BÀI CẨM NANG CƯỚI GỐC ===
- Tiêu đề: "${params.title}"
- Chuyên mục: "${params.category}"
${params.keywords && params.keywords.length > 0 ? `- Từ khóa chính: ${params.keywords.slice(0, 5).join(', ')}` : ''}
- Nội dung chi tiết bài viết (đọc kỹ để rút ra 1–2 insight/mẹo đắt giá nhất):
${bodyExcerpt}

${
  chunkNotes.length > 0
    ? `=== GHI CHÚ HÌNH ẢNH ĐI KÈM (KNOWLEDGE CHUNKS) ===\n${chunkNotes.map((c, i) => `• Ảnh ${i + 1}: ${c}`).join('\n')}\n`
    : ''
}${antiRepetition.promptBlock}

=== BỐ CỤC CAPTION FACEBOOK CHUẨN (120 – 170 TỪ, ZERO-LINK) ===
1. Hook mở đầu (1–2 câu viết chuẩn chính tả tiếng Việt, viết hoa đầu câu & tên riêng, theo đúng góc độ "${angle.label}" — chỉ KHÔNG viết hoa toàn bộ tiêu đề kiểu "TIÊU ĐỀ...").
2. 2–3 đoạn ngắn thoáng mắt chia sẻ insight / mẹo thực chiến từ nội dung bài viết (viết tự nhiên, không copy y nguyên summary).
3. 1 câu hỏi mở hoặc lời gợi ý tương tác tự nhiên (KHÁC HẲN các bài gần đây & các bài khác trong hôm nay).
4. Chân bài đúng 2 dòng + 3–4 hashtag viết CamelCase chuẩn:
PlusMoments — Wedding Pictures & Films
${effectiveAddress} • Zalo/Hotline: ${effectiveHotline}
${diverseTags}

CHỈ TRẢ VỀ JSON HỢP LỆ (KHÔNG BỌC MARKDOWN):
{
  "caption": "Nội dung bài đăng chính (Zero-Link)...",
  "firstCommentLead": "2–3 câu lời dẫn cảm xúc trọn ý (45–70 từ, kết thúc bằng dấu chấm câu rõ ràng, tóm tắt 1 điểm đắt giá trong bài để dẫn về link đọc đầy đủ, KHÔNG chèn URL)"
}`;

  let caption = '';
  let firstComment = buildFacebookFirstComment({
    type: 'blog',
    url: params.url,
    title: params.title,
    hotline: effectiveHotline,
  });
  let usedFallback = false;

  try {
    const aiRes = await callGeminiPartsWithFallback({
      parts: [{ text: userPrompt }],
      systemInstruction,
      temperature: 0.85,
      maxOutputTokens: 3072,
      responseMimeType: 'application/json',
      timeoutMs: 40000,
    });

    try {
      const parsed = extractGeminiJson(aiRes.text);
      if (parsed && typeof parsed.caption === 'string' && parsed.caption.trim()) {
        const safeCap = stripLinksFromFacebookCaption(sanitizeSocialText(parsed.caption));
        if (!hasRawJsonLeak(safeCap) && safeCap.length >= 60) {
          caption = safeCap;
          const leadRaw =
            (typeof parsed.firstCommentLead === 'string' && parsed.firstCommentLead.trim()) ||
            (typeof parsed.firstComment === 'string' && parsed.firstComment.trim()) ||
            '';
          if (leadRaw && !/\(\d{1,3}\)|\b\d{1,3}\)\s+\S+/.test(leadRaw)) {
            const assembled = assembleFacebookFirstComment({
              leadText: leadRaw,
              url: params.url,
              type: 'blog',
              hotline: effectiveHotline,
            });
            if (!isCorruptedFirstComment(assembled)) {
              firstComment = assembled;
            }
          }
        }
      }
    } catch {
      const recovered = stripLinksFromFacebookCaption(sanitizeSocialText(aiRes.text));
      if (recovered && !hasRawJsonLeak(recovered) && recovered.length >= 60) {
        caption = recovered;
      }
    }
  } catch (err: any) {
    console.warn(
      `[BLOG_SOCIAL_AI_WARN] Không thể gọi Gemini cho bài Blog "${params.title}" (dùng mẫu dự phòng xoay vòng):`,
      err?.message || err
    );
  }

  if (!caption || hasRawJsonLeak(caption)) {
    usedFallback = true;
    console.warn(
      `[BLOG_SOCIAL_FALLBACK_NOTICE] Tất cả model/key Gemini đang quá tải hoặc lỗi — đã dùng mẫu dự phòng xoay vòng cho "${params.title}".`
    );
    caption = stripLinksFromFacebookCaption(
      buildVariedBlogFallbackCaption({
        title: params.title,
        summary: params.summary || bodyExcerpt,
        category: params.category,
        address: effectiveAddress,
        hotline: effectiveHotline,
        seed: slotIdx + antiRepetition.recentHooks.length,
      })
    );
  }

  caption = enforcePlusMomentsBrandFooter(
    caption,
    effectiveAddress,
    effectiveHotline,
    diverseTags
  );

  return {
    caption,
    firstComment,
    usedFallback,
    angleLabel: angle.label,
    imageUrls: effectiveImageUrls,
    albumOrFolderName,
  };
}

/**
 * Unified editorial generator entry point for Blog SEO Auto-Share, Album, and Media sources.
 */
export async function generateEditorialFanpagePost(params: {
  sourceType: 'BLOG';
  title: string;
  summary?: string | null;
  content: string;
  category: string;
  keywords?: string[];
  url: string;
  imageUrls?: string[];
  slotIndex?: number;
  scheduledFor?: Date;
  excludePostId?: string;
  excludeImageUrls?: string[];
  excludeSourceNames?: string[];
  refreshPhotos?: boolean;
}): Promise<{
  caption: string;
  firstComment: string;
  usedFallback: boolean;
  angleLabel: string;
  imageUrls: string[];
  albumOrFolderName: string;
}>;
export async function generateEditorialFanpagePost(params: {
  sourceType: 'ALBUM' | 'MEDIA';
  slotIndex: number;
  scheduledFor: Date;
  existingPostId?: string;
  forceAlbumId?: string | null;
  keepExistingImages?: string[];
  excludeChunks?: string[];
}): Promise<Awaited<ReturnType<typeof generateSingleAutoPost>>>;
export async function generateEditorialFanpagePost(params: any): Promise<any> {
  if (params.sourceType === 'BLOG') {
    return generateBlogToSocialPostWithGemini(params);
  }
  return generateSingleAutoPost(params.slotIndex, params.scheduledFor, {
    existingPostId: params.existingPostId,
    forceAlbumId: params.forceAlbumId,
    keepExistingImages: params.keepExistingImages,
    excludeChunks: params.excludeChunks,
  });
}

/**
 * Rewrites a single ScheduledSocialPost cleanly (supports BOTH Blog SEO Auto-Share and Album posts).
 */
export async function rewriteSingleSocialPostById(
  postId: string,
  options?: { refreshPhotos?: boolean; excludeImageUrls?: string[] }
) {
  const existing = await prisma.scheduledSocialPost.findUnique({ where: { id: postId } });
  if (!existing) {
    throw new Error('Không tìm thấy bài đăng.');
  }

  const isBlogPost =
    !existing.albumId ||
    (existing.albumTitle || '').startsWith('[Blog SEO]') ||
    (existing.styleLabel || '').includes('Blog SEO');

  if (!isBlogPost) {
    return generateSingleAutoPost(existing.slotIndex, existing.scheduledFor, {
      existingPostId: existing.id,
      forceAlbumId: options?.refreshPhotos ? null : existing.albumId,
      keepExistingImages: options?.refreshPhotos ? undefined : existing.imageUrls,
      excludeChunks: existing.chunksUsed || [],
    });
  }

  const setting = await prisma.systemSetting.findUnique({ where: { id: 'default' } });
  const baseUrl = getCanonicalBaseUrl(setting?.canonicalBaseUrl);
  const cleanTitle = (existing.albumTitle || '').replace(/^\[Blog SEO\]\s*/i, '').trim();

  const blog = cleanTitle
    ? await prisma.blogPost.findFirst({
        where: { title: cleanTitle },
        select: {
          title: true,
          slug: true,
          summary: true,
          content: true,
          category: true,
          keywords: true,
        },
      })
    : null;

  const blogUrl = blog ? `${baseUrl}/blog/${blog.slug}` : `${baseUrl}/blog`;
  const shouldRefreshPhotos =
    Boolean(options?.refreshPhotos) ||
    !existing.imageUrls ||
    existing.imageUrls.length === 0 ||
    (options?.excludeImageUrls &&
      options.excludeImageUrls.some((u) => existing.imageUrls.includes(u)));

  const prevSource = (existing.chunksUsed || [])
    .find((c) => c.startsWith('__ALBUM_SOURCE__:'))
    ?.replace('__ALBUM_SOURCE__:', '')
    .trim();

  const regenerated = await generateEditorialFanpagePost({
    sourceType: 'BLOG',
    title: blog?.title || cleanTitle || 'Cẩm Nang Cưới PlusMoments',
    summary: blog?.summary || '',
    content: blog?.content || existing.caption,
    category: blog?.category || 'Cẩm Nang Cưới',
    keywords: blog?.keywords || (existing.chunksUsed || []).filter((c) => !c.startsWith('__ALBUM_SOURCE__:')),
    url: blogUrl,
    imageUrls: shouldRefreshPhotos ? undefined : existing.imageUrls,
    slotIndex: existing.slotIndex,
    scheduledFor: existing.scheduledFor,
    excludePostId: existing.id,
    excludeImageUrls: options?.excludeImageUrls || (options?.refreshPhotos ? existing.imageUrls : undefined),
    excludeSourceNames: options?.refreshPhotos && prevSource ? [prevSource] : undefined,
    refreshPhotos: shouldRefreshPhotos,
  });

  const cleanTopicChunks = (existing.chunksUsed || [])
    .filter((c) => !c.startsWith('__ALBUM_SOURCE__:'))
    .slice(0, 3);
  const nextChunksUsed = [
    `__ALBUM_SOURCE__:${regenerated.albumOrFolderName}`,
    ...cleanTopicChunks,
  ];

  const nextImageUrls =
    regenerated.imageUrls.length > 0 ? regenerated.imageUrls : existing.imageUrls;

  if (shouldRefreshPhotos && regenerated.imageUrls.length > 0) {
    await releaseMediaFilesUsed(existing.imageUrls || []);
    await markMediaFilesUsed(nextImageUrls);
  }

  const chunkMatchProof = await buildChunkMatchProofForUrls({
    urls: nextImageUrls,
    contextTitle: blog?.title || cleanTitle || 'Cẩm Nang Cưới PlusMoments',
    contextBody: regenerated.caption,
    keywords: blog?.keywords || cleanTopicChunks,
  });

  return prisma.scheduledSocialPost.update({
    where: { id: existing.id },
    data: {
      caption: regenerated.caption,
      firstComment: regenerated.firstComment,
      imageUrls: nextImageUrls,
      chunksUsed: nextChunksUsed,
      chunkMatchProof: chunkMatchProof as any,
      styleLabel: `Blog SEO • ${regenerated.angleLabel}`,
    },
  });
}

/**
 * Rewrites all posts currently in Today's Queue (Vietnam timezone) sequentially,
 * ensuring distinct editorial angles, zero repetitive templates, and non-overlapping
 * context-matched photos across Blog SEO Auto-Share items.
 */
export async function rewriteTodaySocialPosts(): Promise<{
  totalFound: number;
  rewrittenCount: number;
  failedCount: number;
  posts: any[];
}> {
  const { startUtc, endUtc } = getVietnamDayBounds();
  const todayPosts = await prisma.scheduledSocialPost.findMany({
    where: {
      scheduledFor: { gte: startUtc, lte: endUtc },
    },
    orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }],
  });

  let rewrittenCount = 0;
  let failedCount = 0;
  const usedBlogImageUrls: string[] = [];

  for (const post of todayPosts) {
    if (post.status === 'PUBLISHED') continue;
    try {
      const isBlogPost =
        !post.albumId ||
        (post.albumTitle || '').startsWith('[Blog SEO]') ||
        (post.styleLabel || '').includes('Blog SEO');

      const updated = await rewriteSingleSocialPostById(post.id, {
        refreshPhotos: isBlogPost,
        excludeImageUrls: isBlogPost ? [...usedBlogImageUrls] : undefined,
      });

      if (isBlogPost && Array.isArray(updated.imageUrls)) {
        usedBlogImageUrls.push(...updated.imageUrls);
      }
      rewrittenCount += 1;
    } catch (err: any) {
      console.error(`[REWRITE_TODAY_ERR] Post ${post.id}:`, err?.message || err);
      failedCount += 1;
    }
  }

  const refreshedPosts = await prisma.scheduledSocialPost.findMany({
    where: {
      scheduledFor: { gte: startUtc, lte: endUtc },
    },
    orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }],
  });

  return {
    totalFound: todayPosts.length,
    rewrittenCount,
    failedCount,
    posts: refreshedPosts,
  };
}

/**
 * Rewrites all pending/queued social posts (READY, SCHEDULED, DRAFT) using Gemini AI
 * with 5-angle editorial rotation and anti-repetition memory against recent posts.
 */
export async function rewritePendingSocialPosts(): Promise<{
  totalFound: number;
  rewrittenCount: number;
  fallbackCount: number;
  failedCount: number;
}> {
  const [pendingPosts, setting] = await Promise.all([
    prisma.scheduledSocialPost.findMany({
      where: { status: { in: ['READY', 'SCHEDULED', 'DRAFT'] } },
      orderBy: [{ scheduledFor: 'asc' }, { slotIndex: 'asc' }],
    }),
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
  ]);

  const baseUrl = getCanonicalBaseUrl(setting?.canonicalBaseUrl);
  const effectiveHotline =
    setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901 577 993';
  const effectiveAddress =
    setting?.studioAddress?.trim() ||
    setting?.address?.trim() ||
    '32/35 Cao Thắng, Phường Bàn Cờ, TP. Hồ Chí Minh';

  let rewrittenCount = 0;
  let fallbackCount = 0;
  let failedCount = 0;

  for (const post of pendingPosts) {
    try {
      const isBlogPost =
        !post.albumId ||
        (post.albumTitle || '').startsWith('[Blog SEO]') ||
        post.styleLabel === 'Blog SEO Auto-Share';

      if (isBlogPost) {
        const cleanTitle = (post.albumTitle || '').replace(/^\[Blog SEO\]\s*/i, '').trim();
        const blog = await prisma.blogPost.findFirst({
          where: { title: cleanTitle },
          select: {
            title: true,
            slug: true,
            summary: true,
            content: true,
            category: true,
            keywords: true,
          },
        });

        const blogUrl = blog ? `${baseUrl}/blog/${blog.slug}` : `${baseUrl}/blog`;
        const regenerated = await generateBlogToSocialPostWithGemini({
          title: blog?.title || cleanTitle,
          summary: blog?.summary || '',
          content: blog?.content || post.caption,
          category: blog?.category || 'Cẩm Nang Cưới',
          keywords: blog?.keywords || post.chunksUsed || [],
          url: blogUrl,
          imageUrls: post.imageUrls || [],
          slotIndex: post.slotIndex,
          excludePostId: post.id,
        });

        if (regenerated.usedFallback) fallbackCount += 1;

        await prisma.scheduledSocialPost.update({
          where: { id: post.id },
          data: {
            caption: regenerated.caption,
            firstComment: regenerated.firstComment,
            styleLabel: `Blog SEO • ${regenerated.angleLabel}`,
          },
        });
        rewrittenCount += 1;
      } else if (post.albumId) {
        const album = await prisma.album.findUnique({
          where: { id: post.albumId },
          select: {
            id: true,
            title: true,
            slug: true,
            coupleNames: true,
            location: true,
            concept: true,
            description: true,
          },
        });

        if (!album) {
          failedCount += 1;
          continue;
        }

        const antiRepetition = await buildAntiRepetitionSocialContext(post.id);
        const angle =
          FIVE_EDITORIAL_ANGLES[
            (antiRepetition.nextAngleIndex + post.slotIndex) % FIVE_EDITORIAL_ANGLES.length
          ];
        const diverseTags = pickDiverseHashtags(`${album.slug}-${post.slotIndex}`, album.concept);
        const targetAlbumUrl = `${baseUrl}/bo-suu-tap/${album.slug}`;

        const systemInstruction = `Bạn là Creative Copywriter của PlusMoments — Wedding Pictures & Films (${effectiveAddress} • Zalo/Hotline: ${effectiveHotline}).
Viết lại caption Facebook mới hoàn toàn (Zero-Link, 120–170 từ), tuyệt đối không lặp lại văn phong cũ.
CẤM TUYỆT ĐỐI: "Nhiều cặp đôi hay băn khoăn...", "Còn hai bạn đang chuẩn bị cưới vào tháng mấy...", "---", nêu giá tiền số, hoặc chèn URL vào caption.
BLACKLIST SÁO NGỮ:\n${AI_CLICHE_BLACKLIST.map((p) => `- "${p}"`).join('\n')}`;

        const userPrompt = `Góc độ biên tập mới: ${angle.label} — ${angle.guide}
Bộ ảnh: "${album.title}" • Cặp đôi: ${album.coupleNames} • Concept: ${album.concept} • Địa điểm: ${album.location}
${album.description ? `Câu chuyện: ${album.description.slice(0, 220)}` : ''}
${antiRepetition.promptBlock}

Chân bài cố định 2 dòng + hashtag:
PlusMoments — Wedding Pictures & Films
${effectiveAddress} • Zalo/Hotline: ${effectiveHotline}
${diverseTags}

CHỈ TRẢ VỀ JSON:
{
  "caption": "Nội dung bài đăng mới (Zero-Link)...",
  "firstCommentLead": "2–3 câu lời dẫn cảm xúc (45–70 từ, KHÔNG chèn URL)"
}`;

        let newCaption = '';
        let newFirstComment = post.firstComment;
        try {
          const aiRes = await callGeminiPartsWithFallback({
            parts: [{ text: userPrompt }],
            systemInstruction,
            temperature: 0.88,
            maxOutputTokens: 3072,
            responseMimeType: 'application/json',
            timeoutMs: 40000,
          });
          const parsed = extractGeminiJson(aiRes.text);
          if (parsed?.caption) {
            const safeCap = stripLinksFromFacebookCaption(sanitizeSocialText(parsed.caption));
            if (!hasRawJsonLeak(safeCap) && safeCap.length >= 60) {
              newCaption = safeCap;
            }
          }
          if (parsed?.firstCommentLead) {
            const assembled = assembleFacebookFirstComment({
              leadText: String(parsed.firstCommentLead),
              url: targetAlbumUrl,
              type: 'album',
              hotline: effectiveHotline,
            });
            if (!isCorruptedFirstComment(assembled)) {
              newFirstComment = assembled;
            }
          }
        } catch (err: any) {
          console.warn(
            `[REWRITE_PENDING_WARN] Gemini fallback cho bài "${post.albumTitle}":`,
            err?.message || err
          );
          fallbackCount += 1;
          newCaption = buildVariedAlbumFallbackCaption({
            coupleNames: album.coupleNames,
            title: album.title,
            location: album.location,
            concept: album.concept,
            address: effectiveAddress,
            hotline: effectiveHotline,
            seed: post.slotIndex + rewrittenCount,
          });
        }

        if (!newCaption) {
          fallbackCount += 1;
          newCaption = buildVariedAlbumFallbackCaption({
            coupleNames: album.coupleNames,
            title: album.title,
            location: album.location,
            concept: album.concept,
            address: effectiveAddress,
            hotline: effectiveHotline,
            seed: post.slotIndex + rewrittenCount,
          });
        }

        await prisma.scheduledSocialPost.update({
          where: { id: post.id },
          data: {
            caption: newCaption,
            firstComment: newFirstComment,
            styleLabel: angle.label,
          },
        });
        rewrittenCount += 1;
      }
    } catch (err: any) {
      console.error(`[REWRITE_PENDING_ERR] Post ${post.id}:`, err?.message || err);
      failedCount += 1;
    }
  }

  return {
    totalFound: pendingPosts.length,
    rewrittenCount,
    fallbackCount,
    failedCount,
  };
}
