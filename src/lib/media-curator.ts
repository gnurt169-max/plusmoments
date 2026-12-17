import { prisma } from '@/lib/prisma';
import { getHardExcludedMedia } from '@/lib/media-usage-guard';

export type ContextCategoryKey =
  | 'LE_GIA_TIEN'
  | 'TIEC_CUOI'
  | 'PRE_WEDDING_STUDIO'
  | 'PRE_WEDDING_OUTDOOR'
  | 'ANY';

export type ShotRoleKey =
  | 'HERO_PORTRAIT'
  | 'EMOTIONAL_MOMENT'
  | 'CLOSEUP_DETAIL'
  | 'WIDE_ATMOSPHERE';

export const FOUR_AD_ROLES: ShotRoleKey[] = [
  'HERO_PORTRAIT',
  'EMOTIONAL_MOMENT',
  'CLOSEUP_DETAIL',
  'WIDE_ATMOSPHERE',
];

export interface CuratedAlbumPhoto {
  id: string;
  url: string;
  name: string;
  folderId: string | null;
  albumKey: string;
  albumName: string;
  contextCategory: string | null;
  shotRole: string | null;
  mainSubjects: string | null;
  aestheticScore: number;
  isAdWorthy: boolean;
  isBestHero: boolean;
  chunkTitle: string;
  exactDescription: string;
  semanticTags: string[];
  width: number | null;
  height: number | null;
  usedInPostCount: number;
  lastUsedInPostAt: string | null;
}

export interface CuratedAlbumResult {
  ok: boolean;
  error?: string;
  albumKey: string;
  albumName: string;
  folderId: string | null;
  contextCategory: ContextCategoryKey;
  photos: CuratedAlbumPhoto[];
  allAlbumCandidates: CuratedAlbumPhoto[];
  totalChunkedPool: number;
  matchedAlbumCount: number;
}

export function normalizeVietnameseText(raw: string | null | undefined): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

/**
 * Computes word-level Jaccard similarity (0..1) between two Vietnamese texts
 * to detect duplicate/redundant descriptions and prevent printing the same sentence twice.
 */
export function computeTextOverlapRatio(a: string | null | undefined, b: string | null | undefined): number {
  const normA = normalizeVietnameseText(a);
  const normB = normalizeVietnameseText(b);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.includes(normB) || normB.includes(normA)) {
    const minLen = Math.min(normA.length, normB.length);
    const maxLen = Math.max(normA.length, normB.length);
    if (minLen >= 20 && minLen / maxLen >= 0.6) return 0.9;
  }

  const tokensA = new Set(normA.split(/[^a-z0-9]+/).filter((t) => t.length >= 2));
  const tokensB = new Set(normB.split(/[^a-z0-9]+/).filter((t) => t.length >= 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Returns secondary text ONLY if it adds genuinely new information (< 70% overlap with primary).
 * Otherwise returns empty string so UI/API never repeats the same description twice.
 */
export function deduplicateReasonAgainstSummary(
  summary: string | null | undefined,
  reason: string | null | undefined
): string {
  const cleanSummary = String(summary || '').trim();
  const cleanReason = String(reason || '').trim();
  if (!cleanReason) return '';
  if (!cleanSummary) return cleanReason;
  if (computeTextOverlapRatio(cleanSummary, cleanReason) >= 0.7) {
    return '';
  }
  return cleanReason;
}

/**
 * Extracts a single clean, non-duplicated description from a MediaFile record.
 */
export function extractCleanMediaDescription(file: {
  semanticChunks?: any;
  chunkSummary?: string | null;
  aiContext?: string | null;
  aiContextChunk?: any;
  chunkTitle?: string | null;
  folder?: { name: string } | null;
  name: string;
}): string {
  const sem =
    file.semanticChunks && typeof file.semanticChunks === 'object'
      ? (file.semanticChunks as Record<string, any>)
      : {};
  const aiChunk =
    file.aiContextChunk && typeof file.aiContextChunk === 'object'
      ? (file.aiContextChunk as Record<string, any>)
      : {};

  const candidates = [
    typeof sem.exactDescription === 'string' ? sem.exactDescription.trim() : '',
    typeof file.chunkSummary === 'string' ? file.chunkSummary.trim() : '',
    typeof file.aiContext === 'string' ? file.aiContext.trim() : '',
    typeof aiChunk.exactDescription === 'string' ? aiChunk.exactDescription.trim() : '',
    typeof aiChunk.visualDescription === 'string' ? aiChunk.visualDescription.trim() : '',
  ].filter(Boolean);

  if (candidates.length > 0) {
    // Take the cleanest single description without concatenating duplicates
    return candidates[0].replace(/\s+/g, ' ').slice(0, 260);
  }

  return file.chunkTitle?.trim() || `Ảnh trong bộ ${file.folder?.name || file.name}`;
}

export function extractMediaTags(file: {
  semanticChunks?: any;
  aiContextChunk?: any;
}): string[] {
  const sem =
    file.semanticChunks && typeof file.semanticChunks === 'object'
      ? (file.semanticChunks as Record<string, any>)
      : {};
  const aiChunk =
    file.aiContextChunk && typeof file.aiContextChunk === 'object'
      ? (file.aiContextChunk as Record<string, any>)
      : {};

  const raw = Array.isArray(sem.semanticTags)
    ? sem.semanticTags
    : Array.isArray(aiChunk.tags)
      ? aiChunk.tags
      : [];

  return Array.from(
    new Set(raw.map((t: any) => String(t || '').trim()).filter(Boolean))
  ).slice(0, 6);
}

/**
 * Extracts camera prefix + numeric frame sequence from filenames like:
 * - "nhd04366-1794585255872-6n1p.webp" -> { prefix: "nhd", seq: 4366 }
 * - "IMG_2045.webp" -> { prefix: "img", seq: 2045 }
 * - "DSC08123-thu-nhan.webp" -> { prefix: "dsc", seq: 8123 }
 */
export function extractBurstKey(rawNameOrUrl: string): { prefix: string; seq: number | null } {
  const base = String(rawNameOrUrl || '')
    .split('/')
    .pop()
    ?.replace(/\.(webp|jpg|jpeg|png)$/i, '')
    // Strip upload timestamp + random suffix: -1794585255872-6n1p
    .replace(/-\d{10,14}-[a-z0-9]{3,8}$/i, '')
    .replace(/-\d{10,14}$/i, '')
    .trim()
    .toLowerCase() || '';

  // Match patterns like nhd04366, dsc_0123, img-2045, _mg_4521
  const match = base.match(/([a-z]{2,8})[_\-]?(\d{3,6})/);
  if (match) {
    return {
      prefix: match[1],
      seq: parseInt(match[2], 10),
    };
  }

  // Fallback: leading or trailing 3-5 digit sequence
  const numMatch = base.match(/(?:^|[_\-])(\d{3,5})(?:$|[_\-])/);
  if (numMatch) {
    return {
      prefix: base.replace(numMatch[0], '').slice(0, 12) || 'frame',
      seq: parseInt(numMatch[1], 10),
    };
  }

  return { prefix: base.slice(0, 16), seq: null };
}

const SEMANTIC_STOP_WORDS = new Set([
  'co', 'dau', 'chu', 're', 'anh', 'chup', 'cuoi', 'trong', 'mot', 'voi', 'cua',
  'dang', 'ben', 'nhau', 'ngay', 'cung', 'hai', 'ban', 'nhin', 'rat', 'tu', 'nhien',
  'sang', 'dep', 'khi', 'tai', 'va', 'la', 'duoc', 'cho', 'den', 'len', 'ra', 'vao',
  'tren', 'duoi', 'giua', 'nhung', 'cac', 'nay', 'do', 'khung', 'hinh', 'khoanh', 'khac',
]);

/**
 * Computes semantic similarity (0..1) across `exactDescription` + `semanticTags` + `chunkTitle`
 * after removing generic wedding stop-words, so two shots of the same stage angle or pose
 * are reliably caught even when filenames have random upload timestamps.
 */
export function computeSemanticPhotoSimilarity(
  a: Pick<CuratedAlbumPhoto, 'exactDescription' | 'semanticTags' | 'chunkTitle' | 'shotRole' | 'mainSubjects'>,
  b: Pick<CuratedAlbumPhoto, 'exactDescription' | 'semanticTags' | 'chunkTitle' | 'shotRole' | 'mainSubjects'>
): number {
  const rawOverlap = computeTextOverlapRatio(a.exactDescription, b.exactDescription);

  const buildSceneTokens = (
    p: Pick<CuratedAlbumPhoto, 'exactDescription' | 'semanticTags' | 'chunkTitle'>
  ) => {
    const combined = normalizeVietnameseText(
      `${p.exactDescription} ${(p.semanticTags || []).join(' ')} ${p.chunkTitle || ''}`
    );
    return new Set(
      combined
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 2 && !SEMANTIC_STOP_WORDS.has(t))
    );
  };

  const setA = buildSceneTokens(a);
  const setB = buildSceneTokens(b);
  let sceneOverlap = 0;
  if (setA.size > 0 && setB.size > 0) {
    let inter = 0;
    for (const tok of setA) {
      if (setB.has(tok)) inter += 1;
    }
    const union = setA.size + setB.size - inter;
    sceneOverlap = union > 0 ? inter / union : 0;
  }

  // Slight boost if both shots also share identical shotRole + mainSubjects
  const sameRoleSubjectBonus =
    a.shotRole && b.shotRole && a.shotRole === b.shotRole && a.mainSubjects === b.mainSubjects
      ? 0.08
      : 0;

  return Math.min(1, Math.max(rawOverlap, sceneOverlap) + sameRoleSubjectBonus);
}

/**
 * Returns true if two photos are burst shots or near-identical angles:
 * - Same camera prefix with frame sequence within ±5, OR
 * - Semantic overlap (exactDescription + semanticTags) >= 55% (0.55)
 */
export function isBurstOrNearDuplicate(a: CuratedAlbumPhoto, b: CuratedAlbumPhoto): boolean {
  if (a.id === b.id || a.url === b.url) return true;

  const keyA = extractBurstKey(a.name || a.url);
  const keyB = extractBurstKey(b.name || b.url);

  if (
    keyA.seq !== null &&
    keyB.seq !== null &&
    keyA.prefix === keyB.prefix &&
    Math.abs(keyA.seq - keyB.seq) <= 5
  ) {
    return true;
  }

  if (computeSemanticPhotoSimilarity(a, b) >= 0.55) {
    return true;
  }

  return false;
}

type NarrativeBeat =
  | 'STAGE_CEREMONY'
  | 'FAMILY_PARENTS'
  | 'WIDE_VENUE'
  | 'CLOSEUP_DETAIL'
  | 'TOAST_JOY_PARTY'
  | 'PORTRAIT_COUPLE';

const NARRATIVE_BEAT_ORDER: NarrativeBeat[] = [
  'PORTRAIT_COUPLE',
  'STAGE_CEREMONY',
  'FAMILY_PARENTS',
  'WIDE_VENUE',
  'CLOSEUP_DETAIL',
  'TOAST_JOY_PARTY',
];

function classifyNarrativeBeat(photo: CuratedAlbumPhoto): NarrativeBeat {
  const text = normalizeVietnameseText(
    `${photo.exactDescription} ${(photo.semanticTags || []).join(' ')} ${photo.chunkTitle}`
  );
  if (photo.shotRole === 'CLOSEUP_DETAIL' || /(can canh|nhan cuoi|hoa cuoi|ban tay|chi tiet|trang suc|giay|voan)/.test(text)) {
    return 'CLOSEUP_DETAIL';
  }
  if (photo.shotRole === 'WIDE_ATMOSPHERE' || /(toan canh|sanh tiec|khan phong|khong gian|khach moi)/.test(text)) {
    return 'WIDE_VENUE';
  }
  if (/(ba me|cha me|bo me|gia dinh|phu huynh|om me|om ba|nuoc mat|xuc dong)/.test(text)) {
    return 'FAMILY_PARENTS';
  }
  if (/(nang ly|cung ly|ruou|banh cuoi|khieu vu|first dance|dua vui|tung hoa|tiec toi|ban be)/.test(text)) {
    return 'TOAST_JOY_PARTY';
  }
  if (/(san khau|le duong|nghi thuc|gia tien|ban tho|trao nhan|the nguyen|buoc vao)/.test(text)) {
    return 'STAGE_CEREMONY';
  }
  return 'PORTRAIT_COUPLE';
}

/**
 * Infers the canonical wedding context category from a campaign/post/blog query.
 */
export function inferContextCategoryFromQuery(query: string): ContextCategoryKey {
  const norm = normalizeVietnameseText(query);
  if (!norm) return 'ANY';

  const scores: Record<Exclude<ContextCategoryKey, 'ANY'>, number> = {
    LE_GIA_TIEN: 0,
    TIEC_CUOI: 0,
    PRE_WEDDING_STUDIO: 0,
    PRE_WEDDING_OUTDOOR: 0,
  };

  if (/(gia tien|ao dai|vu quy|tan hon|dam hoi|be trap|mam qua|ruoc dau|truyen thong)/.test(norm)) {
    scores.LE_GIA_TIEN += 3;
  }
  if (/(tiec cuoi|tiec toi|sanh tiec|le duong|first dance|reception|ngay cuoi|phong su cuoi)/.test(norm)) {
    scores.TIEC_CUOI += 2;
  }
  if (/(tiec cuoi|tiec toi|sanh tiec|le duong|first dance|reception)/.test(norm)) {
    scores.TIEC_CUOI += 2;
  }
  if (/(studio|han quoc|phong tron|toi gian|minimalist|indoor)/.test(norm)) {
    scores.PRE_WEDDING_STUDIO += 3;
  }
  if (/(ngoai canh|pre-wedding|prewedding|da lat|phu quoc|bien|hoang hon|outdoor|san vuon)/.test(norm)) {
    scores.PRE_WEDDING_OUTDOOR += 3;
  }

  const ranked = (Object.entries(scores) as Array<[Exclude<ContextCategoryKey, 'ANY'>, number]>).sort(
    (a, b) => b[1] - a[1]
  );

  if (ranked[0][1] === 0) return 'ANY';
  return ranked[0][0];
}

function isNonEditorialOrNonAdAsset(url: string, name: string, folderName: string): boolean {
  const hay = normalizeVietnameseText(`${url} ${name} ${folderName}`);
  if (url.endsWith('-sm.webp') || url.endsWith('-md.webp')) return true;
  if (
    hay.includes('invitation-') ||
    hay.includes('/uploads/invitations/') ||
    hay.includes('thiep-cuoi') ||
    hay.includes('qr-code') ||
    hay.includes('vietqr') ||
    hay.includes('/images/logo') ||
    hay.includes('bang-gia') ||
    hay.includes('pricing') ||
    hay.includes('banggia')
  ) {
    return true;
  }
  return false;
}

/**
 * Anti-Burst & Role-Diverse filter INSIDE a single locked album.
 * Guarantees:
 * - No consecutive burst shots (|seqA - seqB| <= 5)
 * - No duplicate descriptions (>= 70% overlap)
 * - When enforceFourRoles=true: picks 4 distinct shotRoles (#1 HERO_PORTRAIT, #2 EMOTIONAL_MOMENT,
 *   #3 CLOSEUP_DETAIL, #4 WIDE_ATMOSPHERE) and NEVER picks 2 identical solo portraits (same shotRole + mainSubjects).
 */
function selectNonBurstDiverseFromSingleAlbum(
  albumItems: CuratedAlbumPhoto[],
  options: {
    targetCount: number;
    enforceFourRoles: boolean;
  }
): {
  selected: CuratedAlbumPhoto[];
  nonBurstAll: CuratedAlbumPhoto[];
} {
  // Sort by quality first: BestHero -> aestheticScore -> least used
  const sorted = [...albumItems].sort((a, b) => {
    if (a.usedInPostCount !== b.usedInPostCount) return a.usedInPostCount - b.usedInPostCount;
    if (a.isBestHero !== b.isBestHero) return a.isBestHero ? -1 : 1;
    return b.aestheticScore - a.aestheticScore;
  });

  // Step A: Deduplicate burst shots across the album
  const nonBurstAll: CuratedAlbumPhoto[] = [];
  for (const item of sorted) {
    if (nonBurstAll.some((kept) => isBurstOrNearDuplicate(kept, item))) {
      continue;
    }
    nonBurstAll.push(item);
  }

  if (!options.enforceFourRoles) {
    // Spread picks across distinct narrative beats (Portrait, Stage, Family, Wide, Detail, Toast/Joy)
    // so multi-photo sets (5–8 photos) cover the full wedding story without repeating the same angle.
    const picked: CuratedAlbumPhoto[] = [];
    const usedIds = new Set<string>();
    const byBeat = new Map<NarrativeBeat, CuratedAlbumPhoto[]>();
    for (const item of nonBurstAll) {
      const beat = classifyNarrativeBeat(item);
      const list = byBeat.get(beat) || [];
      list.push(item);
      byBeat.set(beat, list);
    }

    // Round-robin across narrative beats (1 best photo per beat per round)
    let round = 0;
    while (picked.length < options.targetCount && round < 4) {
      let addedInRound = false;
      for (const beat of NARRATIVE_BEAT_ORDER) {
        if (picked.length >= options.targetCount) break;
        const list = byBeat.get(beat) || [];
        const candidate = list.find((c) => !usedIds.has(c.id));
        if (!candidate) continue;
        // Prevent duplicate solo portraits of same role+subject
        const isSolo =
          candidate.mainSubjects === 'BRIDE_SOLO' || candidate.mainSubjects === 'GROOM_SOLO';
        if (
          isSolo &&
          picked.some(
            (p) => p.mainSubjects === candidate.mainSubjects && p.shotRole === candidate.shotRole
          )
        ) {
          continue;
        }
        picked.push(candidate);
        usedIds.add(candidate.id);
        addedInRound = true;
      }
      if (!addedInRound) break;
      round += 1;
    }

    // Top up from remaining non-burst photos in same album if needed
    for (const item of nonBurstAll) {
      if (picked.length >= options.targetCount) break;
      if (usedIds.has(item.id)) continue;
      picked.push(item);
      usedIds.add(item.id);
    }

    return { selected: picked, nonBurstAll };
  }

  // Step B (Ads 4-photo strict mode): Fill 4 distinct shotRoles in narrative order
  const selected: CuratedAlbumPhoto[] = [];
  const usedIds = new Set<string>();
  const usedRoleSubjects = new Set<string>();

  for (const role of FOUR_AD_ROLES) {
    const match = nonBurstAll.find((item) => {
      if (usedIds.has(item.id)) return false;
      if (item.shotRole !== role) return false;
      const rsKey = `${item.shotRole}::${item.mainSubjects || 'COUPLE'}`;
      if (usedRoleSubjects.has(rsKey)) return false;
      return true;
    });
    if (match) {
      selected.push(match);
      usedIds.add(match.id);
      usedRoleSubjects.add(`${match.shotRole}::${match.mainSubjects || 'COUPLE'}`);
    }
  }

  // If the album lacks one of the 4 specific roles, fill remaining slots ONLY from the SAME album
  // while strictly forbidding duplicate (shotRole + mainSubjects) for solo portraits & burst duplicates
  for (const item of nonBurstAll) {
    if (selected.length >= options.targetCount) break;
    if (usedIds.has(item.id)) continue;
    const rsKey = `${item.shotRole || 'UNKNOWN'}::${item.mainSubjects || 'UNKNOWN'}`;
    if (usedRoleSubjects.has(rsKey)) continue;
    selected.push(item);
    usedIds.add(item.id);
    usedRoleSubjects.add(rsKey);
  }

  // Final pass within same album if distinct roles < targetCount (still forbidding duplicate solo portraits)
  for (const item of nonBurstAll) {
    if (selected.length >= options.targetCount) break;
    if (usedIds.has(item.id)) continue;
    const isSolo = item.mainSubjects === 'BRIDE_SOLO' || item.mainSubjects === 'GROOM_SOLO';
    if (
      isSolo &&
      selected.some(
        (s) => s.mainSubjects === item.mainSubjects && s.shotRole === item.shotRole
      )
    ) {
      continue;
    }
    selected.push(item);
    usedIds.add(item.id);
  }

  return { selected, nonBurstAll };
}

/**
 * UNIFIED SAME-ALBUM MEDIA CURATOR (SQL/TS Deterministic Lock BEFORE AI)
 *
 * Used across ALL modules: Ads Copilot, Core Post, Auto-Post Fanpage, Blog SEO.
 * Guarantees:
 * 1. 100% of returned photos belong to ONE single Album / Couple shoot (`folderId`).
 * 2. Hard 14-day cooldown (`lastUsedInPostAt`) + Today's Queue exclusion.
 * 3. Anti-burst deduplication (no consecutive frames like nhd04366 & nhd04367) & no duplicate solo portraits.
 * 4. ZERO silent fallback: if no single album meets the criteria, returns `{ ok: false, error }` clearly.
 */
export async function curateSingleAlbumMedia(options: {
  queryText: string;
  preferredContext?: ContextCategoryKey;
  minPhotos: number;
  maxPhotos: number;
  requireAdWorthy?: boolean;
  enforceFourRoles?: boolean;
  excludeAlbumKeys?: string[];
  excludeFolderIds?: string[];
  excludeUrls?: string[];
  excludeMediaIds?: string[];
}): Promise<CuratedAlbumResult> {
  const minPhotos = Math.max(1, options.minPhotos);
  const maxPhotos = Math.max(minPhotos, options.maxPhotos);
  const requireAdWorthy = Boolean(options.requireAdWorthy);
  const enforceFourRoles = Boolean(options.enforceFourRoles);
  const targetContext: ContextCategoryKey =
    options.preferredContext && options.preferredContext !== 'ANY'
      ? options.preferredContext
      : inferContextCategoryFromQuery(options.queryText);

  const [allChunkedMedia, hardExcluded] = await Promise.all([
    prisma.mediaFile.findMany({
      where: {
        format: 'WEBP',
        isChunked: true,
        chunkStatus: 'CHUNKED',
        ...(requireAdWorthy ? { isAdWorthy: true } : {}),
        NOT: [{ url: { contains: 'invitation-' } }],
      },
      include: {
        folder: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [
        { usedInPostCount: 'asc' },
        { isBestHero: 'desc' },
        { aestheticScore: 'desc' },
        { createdAt: 'desc' },
      ],
      take: 1500,
    }),
    getHardExcludedMedia(),
  ]);

  const totalChunkedPool = allChunkedMedia.length;

  const excludedIdSet = new Set<string>([
    ...Array.from(hardExcluded.hardExcludedIds),
    ...(options.excludeMediaIds || []).map((v) => String(v || '').trim()).filter(Boolean),
  ]);
  const excludedUrlSet = new Set<string>([
    ...Array.from(hardExcluded.hardExcludedUrls),
    ...(options.excludeUrls || []).map((v) => String(v || '').trim()).filter(Boolean),
  ]);
  const excludedAlbumSet = new Set<string>([
    ...(options.excludeAlbumKeys || []).map((v) => String(v || '').trim().toLowerCase()).filter(Boolean),
    ...(options.excludeFolderIds || []).map((v) => String(v || '').trim().toLowerCase()).filter(Boolean),
  ]);

  // Also exclude any albumKey that owns an explicitly passed excludeMediaId so re-clicking
  // "AI Tự Chọn 4 Ảnh" / "Đổi Bộ Ảnh Mới" rotates to a completely different couple/album!
  if ((options.excludeMediaIds || []).length > 0) {
    const manualExcludeIds = new Set((options.excludeMediaIds || []).map((v) => String(v || '').trim()));
    for (const m of allChunkedMedia) {
      if (manualExcludeIds.has(m.id) || manualExcludeIds.has(m.url)) {
        const key = (m.folderId || m.folder?.slug || '').toLowerCase();
        if (key) excludedAlbumSet.add(key);
      }
    }
  }

  const DISALLOWED_AD_SUBJECTS = new Set(['FAMILY_GUESTS', 'BRIDESMAIDS_GROOMSMEN']);
  const COMMERCIAL_SUBJECTS = new Set(['COUPLE', 'BRIDE_SOLO', 'DETAIL_OBJECT']);

  // Group strictly by folderId (1 folder = 1 wedding shoot / 1 couple)
  const buckets = new Map<
    string,
    {
      albumKey: string;
      folderId: string | null;
      albumName: string;
      items: CuratedAlbumPhoto[];
      contextCounts: Map<string, number>;
    }
  >();

  for (const m of allChunkedMedia) {
    if (!m.url || !m.folderId) continue; // Strict album lock: must belong to a real MediaFolder
    if (excludedIdSet.has(m.id) || excludedUrlSet.has(m.url)) continue;

    const folderName = m.folder?.name?.trim() || 'PlusMoments Studio';
    if (isNonEditorialOrNonAdAsset(m.url, m.name, folderName)) continue;

    if (requireAdWorthy) {
      if (!m.isAdWorthy) continue;
      if (DISALLOWED_AD_SUBJECTS.has(String(m.mainSubjects || ''))) continue;
      if (m.mainSubjects && !COMMERCIAL_SUBJECTS.has(String(m.mainSubjects))) continue;
      if (Number(m.aestheticScore || 0) < 80) continue;
    }

    const albumKey = m.folderId;
    if (
      excludedAlbumSet.has(albumKey.toLowerCase()) ||
      (m.folder?.slug && excludedAlbumSet.has(m.folder.slug.toLowerCase())) ||
      excludedAlbumSet.has(folderName.toLowerCase())
    ) {
      continue;
    }

    const exactDescription = extractCleanMediaDescription(m);
    const photo: CuratedAlbumPhoto = {
      id: m.id,
      url: m.url,
      name: m.name,
      folderId: m.folderId,
      albumKey,
      albumName: folderName,
      contextCategory: m.contextCategory || null,
      shotRole: m.shotRole || null,
      mainSubjects: m.mainSubjects || null,
      aestheticScore: Number(m.aestheticScore || 0),
      isAdWorthy: Boolean(m.isAdWorthy),
      isBestHero: Boolean(m.isBestHero),
      chunkTitle: m.chunkTitle?.trim() || folderName,
      exactDescription,
      semanticTags: extractMediaTags(m),
      width: m.width ?? null,
      height: m.height ?? null,
      usedInPostCount: Number(m.usedInPostCount || 0),
      lastUsedInPostAt: m.lastUsedInPostAt ? m.lastUsedInPostAt.toISOString() : null,
    };

    let bucket = buckets.get(albumKey);
    if (!bucket) {
      bucket = {
        albumKey,
        folderId: m.folderId,
        albumName: folderName,
        items: [],
        contextCounts: new Map(),
      };
      buckets.set(albumKey, bucket);
    }
    bucket.items.push(photo);
    if (photo.contextCategory) {
      bucket.contextCounts.set(
        photo.contextCategory,
        (bucket.contextCounts.get(photo.contextCategory) || 0) + 1
      );
    }
  }

  // Evaluate each single-album bucket
  const queryNorm = normalizeVietnameseText(options.queryText);
  const stopWords = new Set(['cua', 'cho', 'voi', 'cac', 'nhung', 'ngay', 'anh', 'chup', 'cuoi', 'goi', 'dich', 'vu']);
  const queryTokens = Array.from(
    new Set(queryNorm.split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !stopWords.has(t)))
  );

  interface RankedAlbum {
    albumKey: string;
    folderId: string | null;
    albumName: string;
    dominantContext: ContextCategoryKey;
    selected: CuratedAlbumPhoto[];
    nonBurstAll: CuratedAlbumPhoto[];
    score: number;
    matchesTargetContext: boolean;
  }

  const qualifyingAlbums: RankedAlbum[] = [];

  for (const bucket of buckets.values()) {
    // If a specific contextCategory is requested, filter items inside the album that match or stay compatible
    const contextMatchedItems =
      targetContext !== 'ANY'
        ? bucket.items.filter(
            (it) =>
              it.contextCategory === targetContext ||
              normalizeVietnameseText(`${it.albumName} ${it.chunkTitle} ${it.exactDescription}`).includes(
                targetContext === 'LE_GIA_TIEN'
                  ? 'gia tien'
                  : targetContext === 'TIEC_CUOI'
                    ? 'tiec'
                    : targetContext === 'PRE_WEDDING_STUDIO'
                      ? 'studio'
                      : 'ngoai canh'
              )
          )
        : bucket.items;

    const candidatePool =
      targetContext !== 'ANY' && contextMatchedItems.length >= minPhotos
        ? contextMatchedItems
        : bucket.items;

    const { selected, nonBurstAll } = selectNonBurstDiverseFromSingleAlbum(candidatePool, {
      targetCount: maxPhotos,
      enforceFourRoles,
    });

    if (selected.length < minPhotos) continue;

    // Determine dominant context of this album
    let dominantContext: ContextCategoryKey = 'ANY';
    let topCtxCount = 0;
    for (const [ctx, count] of bucket.contextCounts.entries()) {
      if (
        count > topCtxCount &&
        (ctx === 'LE_GIA_TIEN' ||
          ctx === 'TIEC_CUOI' ||
          ctx === 'PRE_WEDDING_STUDIO' ||
          ctx === 'PRE_WEDDING_OUTDOOR')
      ) {
        topCtxCount = count;
        dominantContext = ctx;
      }
    }

    const matchesTargetContext =
      targetContext === 'ANY' ||
      dominantContext === targetContext ||
      contextMatchedItems.length >= minPhotos;

    // Score album quality + context relevance + role diversity + freshness
    const avgAes =
      selected.reduce((sum, p) => sum + p.aestheticScore, 0) / Math.max(1, selected.length);
    const avgUsage =
      selected.reduce((sum, p) => sum + p.usedInPostCount, 0) / Math.max(1, selected.length);
    const distinctRoles = new Set(selected.map((p) => p.shotRole).filter(Boolean)).size;
    const albumText = normalizeVietnameseText(
      `${bucket.albumName} ${selected.map((p) => `${p.chunkTitle} ${p.exactDescription}`).join(' ')}`
    );
    let tokenHits = 0;
    for (const tok of queryTokens) {
      if (albumText.includes(tok)) tokenHits += 1;
    }

    const score =
      (matchesTargetContext ? 120 : 0) +
      distinctRoles * 18 +
      avgAes * 0.9 +
      Math.min(40, tokenHits * 8) -
      avgUsage * 25;

    qualifyingAlbums.push({
      albumKey: bucket.albumKey,
      folderId: bucket.folderId,
      albumName: bucket.albumName,
      dominantContext,
      selected,
      nonBurstAll,
      score,
      matchesTargetContext,
    });
  }

  // Strictly prefer albums matching targetContext when targetContext !== 'ANY'
  const contextStrictAlbums =
    targetContext !== 'ANY'
      ? qualifyingAlbums.filter((a) => a.matchesTargetContext)
      : qualifyingAlbums;

  const finalCandidates = contextStrictAlbums.length > 0 ? contextStrictAlbums : qualifyingAlbums;

  if (finalCandidates.length === 0) {
    const contextHint =
      targetContext !== 'ANY' ? ` cho chủ đề ${targetContext}` : '';
    return {
      ok: false,
      error: `Chưa đủ ${minPhotos} ảnh đã Chunk chuẩn 1-1${requireAdWorthy ? ' đạt chuẩn quảng cáo (isAdWorthy)' : ''} trong cùng 1 Album${contextHint} (hoặc các Album phù hợp đã dùng trong 14 ngày gần nhất) — vui lòng chọn thủ công từ Kho Media hoặc chạy Re-Chunk.`,
      albumKey: '',
      albumName: '',
      folderId: null,
      contextCategory: targetContext,
      photos: [],
      allAlbumCandidates: [],
      totalChunkedPool,
      matchedAlbumCount: 0,
    };
  }

  finalCandidates.sort((a, b) => b.score - a.score);
  const chosen = finalCandidates[0];

  return {
    ok: true,
    albumKey: chosen.albumKey,
    albumName: chosen.albumName,
    folderId: chosen.folderId,
    contextCategory: chosen.dominantContext,
    photos: chosen.selected.slice(0, maxPhotos),
    allAlbumCandidates: chosen.nonBurstAll.slice(0, 16),
    totalChunkedPool,
    matchedAlbumCount: finalCandidates.length,
  };
}

/**
 * 1-Click Single-Photo Swap inside the SAME locked Album:
 * Finds the best replacement photo in `folderId` that:
 * - Is not in `excludeIds`
 * - Passes semantic anti-burst deduplication (< 55% similarity & not ±5 burst frame)
 *   against all currently kept photos in the grid.
 */
export async function findSingleReplacementPhotoInAlbum(params: {
  folderId: string;
  keepPhotoIds: string[];
  excludePhotoIds: string[];
  requireAdWorthy?: boolean;
}): Promise<{ ok: boolean; photo?: CuratedAlbumPhoto; error?: string }> {
  const folderId = String(params.folderId || '').trim();
  if (!folderId) {
    return { ok: false, error: 'Thiếu mã thư mục Album để đổi ảnh.' };
  }

  const allInFolder = await prisma.mediaFile.findMany({
    where: {
      folderId,
      format: 'WEBP',
      isChunked: true,
      chunkStatus: 'CHUNKED',
      NOT: [{ url: { contains: 'invitation-' } }],
    },
    include: {
      folder: { select: { id: true, name: true, slug: true } },
    },
    orderBy: [
      { isAdWorthy: 'desc' },
      { isBestHero: 'desc' },
      { aestheticScore: 'desc' },
      { createdAt: 'desc' },
    ],
    take: 300,
  });

  const DISALLOWED_AD_SUBJECTS = new Set(['FAMILY_GUESTS', 'BRIDESMAIDS_GROOMSMEN']);
  const toPhoto = (m: (typeof allInFolder)[number]): CuratedAlbumPhoto => ({
    id: m.id,
    url: m.url,
    name: m.name,
    folderId: m.folderId,
    albumKey: m.folderId || folderId,
    albumName: m.folder?.name?.trim() || 'PlusMoments Studio',
    contextCategory: m.contextCategory || null,
    shotRole: m.shotRole || null,
    mainSubjects: m.mainSubjects || null,
    aestheticScore: Number(m.aestheticScore || 0),
    isAdWorthy: Boolean(m.isAdWorthy),
    isBestHero: Boolean(m.isBestHero),
    chunkTitle: m.chunkTitle?.trim() || m.folder?.name?.trim() || 'PlusMoments',
    exactDescription: extractCleanMediaDescription(m),
    semanticTags: extractMediaTags(m),
    width: m.width ?? null,
    height: m.height ?? null,
    usedInPostCount: Number(m.usedInPostCount || 0),
    lastUsedInPostAt: m.lastUsedInPostAt ? m.lastUsedInPostAt.toISOString() : null,
  });

  const mapped = allInFolder
    .filter((m) => !isNonEditorialOrNonAdAsset(m.url, m.name, m.folder?.name || ''))
    .filter((m) => !DISALLOWED_AD_SUBJECTS.has(String(m.mainSubjects || '')))
    .map(toPhoto);

  const keepSet = new Set(params.keepPhotoIds.map(String));
  const excludeSet = new Set([
    ...params.keepPhotoIds.map(String),
    ...params.excludePhotoIds.map(String),
  ]);

  const keptPhotos = mapped.filter((p) => keepSet.has(p.id));
  const pool = mapped.filter((p) => {
    if (excludeSet.has(p.id)) return false;
    if (params.requireAdWorthy && !p.isAdWorthy) return false;
    return true;
  });

  // Prefer a candidate that is strictly non-burst & < 55% semantically similar to every kept photo
  const nonDuplicate = pool.find(
    (cand) => !keptPhotos.some((kept) => isBurstOrNearDuplicate(kept, cand))
  );
  if (nonDuplicate) {
    return { ok: true, photo: nonDuplicate };
  }

  // If adWorthy pool exhausted in this album, allow other chunked couple/detail shots from the SAME album
  if (params.requireAdWorthy) {
    const relaxedPool = mapped.filter((p) => !excludeSet.has(p.id));
    const relaxedPick = relaxedPool.find(
      (cand) => !keptPhotos.some((kept) => isBurstOrNearDuplicate(kept, cand))
    );
    if (relaxedPick) {
      return { ok: true, photo: relaxedPick };
    }
  }

  return {
    ok: false,
    error: 'Đã hết ảnh khác góc trong cùng Album này — bạn có thể giữ nguyên hoặc bấm Bỏ ảnh.',
  };
}
