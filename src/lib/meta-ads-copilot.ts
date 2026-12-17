import { prisma } from '@/lib/prisma';
import {
  extractGeminiJson,
  GEMINI_QUOTA_EXHAUSTED_VI_MSG,
  getGeminiConfig,
  isGeminiQuotaExceededOnly,
  isGeminiQuotaOrUnavailableError,
  withGlobalGeminiThrottle,
} from '@/lib/gemini-config';
import {
  compositeHeroOfferOverlay,
  DEFAULT_HERO_OVERLAY_CONFIG,
  loadAdImageBuffer,
  type HeroOverlayConfig,
} from '@/lib/ad-overlay-compositor';
import { resolvePageAccessToken } from '@/lib/social-autopilot';
import {
  buildChunkMatchProofForUrls,
  getHardExcludedMedia,
  type ChunkMatchProofItem,
} from '@/lib/media-usage-guard';

const GRAPH_VERSION = 'v21.0';
const DEFAULT_BASE_URL = 'https://plusmoments.vn';

export type AdFormatMode = 'REELS_PUBLIC_POST' | 'CAROUSEL_DARK_POST';

export type AdsObjectiveKey =
  | 'MESSENGER_LEADS'
  | 'WEBSITE_TRAFFIC'
  | 'WEBSITE_LEADS'
  | 'BRAND_AWARENESS'
  | 'PAGE_FOLLOWS'
  | 'CORE_POST_ENGAGEMENT';

export interface CuratedAdPhoto {
  id: string;
  url: string;
  name: string;
  folderName: string;
  chunkTitle: string;
  chunkLabel: string;
  reason: string;
  role: 'HERO' | 'SUPPORT';
  score: number;
}

export type TargetingPillar = 'DEMOGRAPHICS' | 'INTERESTS' | 'BEHAVIORS';

export interface CustomMetaTargetingItem {
  id: string;
  name: string;
  category: TargetingPillar;
  metaType: 'interests' | 'life_events' | 'behaviors' | 'relationship_statuses' | 'education_statuses';
  audienceSize?: number | null;
}

export interface AdsTargetingConfig {
  ageMin: number;
  ageMax: number;
  location: string;
  locationKey?: string;
  radiusKm: number;
  gender?: 'ALL' | 'FEMALE' | 'MALE';
  demographics?: string[];
  interests: string[];
  behaviors?: string[];
  customMetaItems?: CustomMetaTargetingItem[];
  targetingRationale?: string;
  placements: string[];
  excludedPlacements?: string[];
  enableInstagram?: boolean;
  advantageAudience?: boolean;
  adFormatMode?: AdFormatMode;
  heroOverlay?: HeroOverlayConfig;
  curatedPhotos?: CuratedAdPhoto[];
}

export const DEMOGRAPHICS_PRESET_LABELS = [
  'Mới đính hôn (1 năm)',
  'Mới đính hôn (6 tháng)',
  'Mới đính hôn (3 tháng)',
  'Đang hẹn hò (In a relationship)',
  'Tốt nghiệp Đại học',
] as const;

export const INTERESTS_PRESET_LABELS = [
  'Weddings (Đám cưới)',
  'Ảnh cưới (Wedding photography)',
  'Váy cưới (Wedding dress)',
  'Cô dâu (Bride)',
  'Nhẫn cưới (Wedding ring)',
  'Tiệc cưới & Nhà hàng (Wedding reception)',
  'Trăng mật (Honeymoon)',
] as const;

export const BEHAVIORS_PRESET_LABELS = [
  'Người mua sắm tương tác (Engaged Shoppers)',
  'Người dùng iOS / Thiết bị cao cấp',
  'Người thường xuyên du lịch (Frequent Travelers)',
] as const;

export interface CarouselCardCopy {
  cardIndex: number;
  headline: string;
  description: string;
}

export const DEFAULT_CAROUSEL_CARDS: CarouselCardCopy[] = [
  {
    cardIndex: 1,
    headline: 'Không diễn xuất, chỉ giữ cảm xúc thật',
    description: 'Phóng sự cưới tự nhiên chuẩn điện ảnh',
  },
  {
    cardIndex: 2,
    headline: 'Màu phim điện ảnh, 10 năm vẫn sang',
    description: 'Hậu kỳ thủ công từng khung hình',
  },
  {
    cardIndex: 3,
    headline: 'Nhận Full Bảng Giá & Album Gốc',
    description: 'Báo giá rõ ràng • Không phát sinh',
  },
  {
    cardIndex: 4,
    headline: 'Check lịch trống ngày cưới của bạn',
    description: 'Giới hạn 2 ekip/ngày • Nhắn ngay',
  },
];

export function normalizeCarouselCards(
  rawCards: unknown,
  _curatedPhotos?: CuratedAdPhoto[],
  fallbackHeadline?: string,
  fallbackDescription?: string
): CarouselCardCopy[] {
  const arr = Array.isArray(rawCards) ? rawCards : [];
  return [0, 1, 2, 3].map((idx) => {
    const raw = (arr[idx] as any) || {};
    const headline = String(
      raw.headline ||
        DEFAULT_CAROUSEL_CARDS[idx]?.headline ||
        fallbackHeadline ||
        `PlusMoments — Phóng Sự Cưới #${idx + 1}`
    )
      .trim()
      .slice(0, 60);
    const description = String(
      raw.description ||
        DEFAULT_CAROUSEL_CARDS[idx]?.description ||
        fallbackDescription ||
        'Phóng sự cưới tự nhiên chuẩn điện ảnh'
    )
      .trim()
      .slice(0, 80);
    return {
      cardIndex: idx + 1,
      headline: headline || DEFAULT_CAROUSEL_CARDS[idx].headline,
      description: description || DEFAULT_CAROUSEL_CARDS[idx].description,
    };
  });
}

export interface AdVariantCopy {
  label: string;
  primaryText: string;
  headline: string;
  description: string;
  cta: string;
  carouselCards?: CarouselCardCopy[];
}

export interface GeneratedAdCampaignPlan {
  campaignName: string;
  budgetAdvice: string;
  targeting: AdsTargetingConfig;
  variantA: AdVariantCopy;
  variantB: AdVariantCopy;
  icebreakers: string[];
}

export interface MetaCampaignInsightRow {
  id: string;
  name: string;
  status: string;
  objective: string;
  dailyBudget: number;
  createdTime?: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  messages: number;
  leads: number;
  results: number;
  costPerResult: number | null;
}

/**
 * Normalize & validate Meta Ad Account ID.
 * - Accepts raw digits (e.g. "123456789012") -> "act_123456789012"
 * - Accepts valid "act_123456789012"
 * - Rejects & clears invalid autofilled strings (e.g. "trunglnm", emails, passwords) -> ""
 */
export function normalizeAdAccountId(raw?: string | null): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';
  if (/^act_\d{6,25}$/.test(cleaned)) return cleaned;
  if (/^\d{6,25}$/.test(cleaned)) return `act_${cleaned}`;
  return '';
}

/**
 * Validate Meta Access Token shape to prevent browser-autofilled short passwords
 * from overwriting or being sent as OAuth access tokens (causing #190 errors).
 */
export function sanitizeMetaAccessToken(raw?: string | null): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';
  // Meta Graph/Marketing API tokens are long alphanumeric strings (typically 60+ chars, no spaces)
  if (cleaned.length < 30 || /\s/.test(cleaned)) return '';
  return cleaned;
}

export async function resolveMetaAdsCredentials() {
  const [setting, socialConfig] = await Promise.all([
    prisma.systemSetting
      .findUnique({
        where: { id: 'default' },
        select: {
          metaAdAccountId: true,
          metaAdsAccessToken: true,
          metaPixelId: true,
          instagramActorId: true,
          canonicalBaseUrl: true,
          geminiApiKey: true,
          geminiModel: true,
          hotlineDisplay: true,
          hotline: true,
          studioAddress: true,
        },
      })
      .catch(() => null),
    prisma.socialAutoConfig
      .findUnique({
        where: { id: 'default' },
        select: { fbPageId: true, fbAccessToken: true },
      })
      .catch(() => null),
  ]);

  const adAccountId = normalizeAdAccountId(
    setting?.metaAdAccountId?.trim() || process.env.META_AD_ACCOUNT_ID?.trim() || ''
  );
  const accessToken =
    sanitizeMetaAccessToken(setting?.metaAdsAccessToken) ||
    sanitizeMetaAccessToken(process.env.META_ADS_ACCESS_TOKEN) ||
    sanitizeMetaAccessToken(socialConfig?.fbAccessToken) ||
    sanitizeMetaAccessToken(process.env.FB_ACCESS_TOKEN) ||
    sanitizeMetaAccessToken(process.env.FB_PAGE_ACCESS_TOKEN) ||
    '';
  const pixelId = (
    setting?.metaPixelId?.trim() ||
    process.env.META_PIXEL_ID?.trim() ||
    ''
  );
  const instagramActorId = (
    setting?.instagramActorId?.trim() ||
    process.env.INSTAGRAM_ACTOR_ID?.trim() ||
    ''
  );
  const fbPageId = (
    socialConfig?.fbPageId?.trim() ||
    process.env.FB_PAGE_ID?.trim() ||
    ''
  );
  const fbPageToken =
    sanitizeMetaAccessToken(socialConfig?.fbAccessToken) ||
    sanitizeMetaAccessToken(process.env.FB_ACCESS_TOKEN) ||
    sanitizeMetaAccessToken(process.env.FB_PAGE_ACCESS_TOKEN) ||
    accessToken;
  const baseUrl = (
    setting?.canonicalBaseUrl?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    DEFAULT_BASE_URL
  ).replace(/\/+$/, '');

  return {
    adAccountId,
    accessToken,
    pixelId,
    instagramActorId,
    fbPageId,
    fbPageToken,
    baseUrl,
    tokenSource: setting?.metaAdsAccessToken?.trim()
      ? 'ads_config'
      : process.env.META_ADS_ACCESS_TOKEN?.trim()
      ? 'env_ads'
      : socialConfig?.fbAccessToken?.trim()
      ? 'social_inherited'
      : accessToken
      ? 'env_fb'
      : 'none',
    setting,
  };
}

const ACCOUNT_STATUS_MAP: Record<number, string> = {
  1: 'Đang hoạt động (ACTIVE)',
  2: 'Đã vô hiệu hóa (DISABLED)',
  3: 'Chưa thanh toán (UNSETTLED)',
  7: 'Đang xét duyệt rủi ro',
  8: 'Chờ thanh toán số dư',
  9: 'Đang trong thời gian ân hạn',
  100: 'Chờ đóng tài khoản',
  101: 'Đã đóng tài khoản',
};

export async function testMetaAdAccountConnection(override?: {
  adAccountId?: string;
  accessToken?: string;
}) {
  const resolved = await resolveMetaAdsCredentials();
  const adAccountId = normalizeAdAccountId(override?.adAccountId || resolved.adAccountId);
  const overrideToken = sanitizeMetaAccessToken(override?.accessToken);
  const accessToken = overrideToken || resolved.accessToken || '';

  if (!adAccountId) {
    return {
      ok: false,
      error: 'Vui lòng nhập Meta Ad Account ID (định dạng act_xxxxxxxxx).',
    };
  }
  if (!accessToken) {
    return {
      ok: false,
      error: 'Chưa có Meta Access Token (vui lòng nhập token có quyền ads_management & ads_read).',
    };
  }

  try {
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
      adAccountId
    )}?fields=id,name,account_status,currency,amount_spent&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || data?.error) {
      const code = data?.error?.code ? `(#${data.error.code}) ` : '';
      const msg = data?.error?.message || `HTTP ${res.status}`;
      const missingPermission =
        data?.error?.code === 200 ||
        data?.error?.code === 190 ||
        /ads_read|ads_management|permission/i.test(msg);
      return {
        ok: false,
        missingAdsPermission: missingPermission,
        error: `Kết nối Meta Ads thất bại: ${code}${msg}`,
      };
    }

    const statusCode = Number(data.account_status || 0);
    return {
      ok: true,
      account: {
        id: String(data.id || adAccountId),
        name: String(data.name || adAccountId),
        accountStatus: statusCode,
        accountStatusLabel: ACCOUNT_STATUS_MAP[statusCode] || `Mã trạng thái ${statusCode}`,
        currency: String(data.currency || 'VND'),
        amountSpent: Number(data.amount_spent || 0),
      },
    };
  } catch (err: any) {
    return {
      ok: false,
      error: `Lỗi mạng khi gọi Meta Marketing API: ${err?.message || 'Timeout'}`,
    };
  }
}

async function callGeminiJson(params: {
  systemInstruction: string;
  userPrompt: string;
  responseSchema?: Record<string, any>;
  maxOutputTokens?: number;
  temperature?: number;
}) {
  const { apiKey, candidateModels } = await getGeminiConfig();
  if (!apiKey) {
    throw new Error('Chưa cấu hình Gemini API Key trong Cài đặt Admin hoặc biến môi trường .env.');
  }

  const sysText = String(params.systemInstruction || '').trim();
  const userText = String(params.userPrompt || '').trim() || 'Hãy trả về JSON hợp lệ theo yêu cầu.';
  const safeMaxTokens = Math.max(512, Math.min(4096, Number(params.maxOutputTokens) || 2048));
  const safeTemp = typeof params.temperature === 'number' ? params.temperature : 0.65;

  let lastErr = '';
  let sawQuota429 = false;
  for (const modelName of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const invoke = async (useJsonMime: boolean) => {
      // Strictly compatible generationConfig for all Flash & Flash-Lite models (NO thinkingConfig, NO complex responseSchema)
      const generationConfig: Record<string, any> = {
        temperature: safeTemp,
        maxOutputTokens: safeMaxTokens,
      };
      if (useJsonMime) {
        generationConfig.responseMimeType = 'application/json';
      }

      const bodyPayload: Record<string, any> = {
        contents: [{ role: 'user', parts: [{ text: userText }] }],
        generationConfig,
      };
      if (sysText) {
        bodyPayload.system_instruction = { parts: [{ text: sysText }] };
      }

      return withGlobalGeminiThrottle('normal', async () => {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(22000),
          body: JSON.stringify(bodyPayload),
        });
        const payload = await res.json().catch(() => null);
        return { res, payload };
      });
    };

    try {
      let { res, payload } = await invoke(true);
      // If responseMimeType: "application/json" triggers 400 INVALID_ARGUMENT, retry same model in plain-text mode
      if (!res.ok && res.status === 400) {
        console.warn(`[GEMINI_400_JSON_RETRY] ${modelName} payload:`, JSON.stringify(payload));
        ({ res, payload } = await invoke(false));
      }

      if (!res.ok) {
        const msg = payload?.error?.message || `HTTP ${res.status}`;
        const details = payload?.error?.details ? ` (${JSON.stringify(payload.error.details)})` : '';
        lastErr = `${modelName}: ${msg}${details}`;
        if (res.status === 400) {
          console.error(`[GEMINI_400_ERROR] ${modelName}:`, JSON.stringify(payload));
        }
        if (isGeminiQuotaExceededOnly(res.status, payload)) {
          sawQuota429 = true;
        }
        if (isGeminiQuotaOrUnavailableError(res.status, payload)) {
          console.warn(`[GEMINI_FALLBACK] ${modelName} quota/unavailable (${res.status}), switching to next Lite model...`);
        }
        continue;
      }

      const parts: any[] = payload?.candidates?.[0]?.content?.parts || [];
      const rawText = parts
        .filter((p) => !p?.thought && typeof p?.text === 'string')
        .map((p) => p.text)
        .join('\n')
        .trim();

      const parsed = extractGeminiJson(rawText);
      return { parsed, model: modelName };
    } catch (err: any) {
      lastErr = `${modelName}: ${err?.message || 'Parse/Network error'}`;
    }
  }

  if (sawQuota429) {
    throw new Error(GEMINI_QUOTA_EXHAUSTED_VI_MSG);
  }
  throw new Error(`Không thể gọi Gemini AI lúc này (${lastErr || 'Unknown error'}).`);
}

function stripVietnameseAccents(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function isNonAdAsset(url: string, name: string, folderName: string, allowTextGraphics: boolean): boolean {
  const hay = stripVietnameseAccents(`${url} ${name} ${folderName}`);
  if (url.includes('-sm.webp') || url.includes('-md.webp')) return true;
  if (hay.includes('invitation-') || hay.includes('thiep-cuoi') || hay.includes('qr-code') || hay.includes('vietqr') || hay.includes('logo')) {
    return true;
  }
  if (!allowTextGraphics && (hay.includes('bang-gia') || hay.includes('pricing') || hay.includes('banggia'))) {
    return true;
  }
  return false;
}

function extractChunkSummary(file: {
  chunkTitle?: string | null;
  chunkGroup?: string | null;
  aiContext?: string | null;
  aiContextChunk?: any;
  folder?: { name: string } | null;
  name: string;
}): { title: string; summary: string; tags: string[] } {
  const json = (file.aiContextChunk && typeof file.aiContextChunk === 'object' ? file.aiContextChunk : {}) as Record<string, any>;
  const tags = Array.isArray(json.tags) ? json.tags.map(String) : [];
  const title =
    file.chunkTitle?.trim() ||
    file.chunkGroup?.trim() ||
    (typeof json.mainSubject === 'string' && json.mainSubject.trim()) ||
    file.folder?.name ||
    'Khoảnh khắc cưới PlusMoments';

  const parts = [
    file.aiContext?.trim(),
    typeof json.visualDescription === 'string' ? json.visualDescription.trim() : '',
    typeof json.colorMood === 'string' ? `Tone màu: ${json.colorMood.trim()}` : '',
    typeof json.suggestedAlt === 'string' ? json.suggestedAlt.trim() : '',
    tags.length > 0 ? `Tags: ${tags.slice(0, 6).join(', ')}` : '',
  ].filter(Boolean);

  const summary = parts.join(' • ').slice(0, 320) || `Ảnh trong bộ sưu tập ${file.folder?.name || file.name}`;
  return { title, summary, tags };
}

/**
 * Queries PostgreSQL MediaFile Knowledge Chunks (aiContext, aiContextChunk, chunkTitle)
 * and uses Semantic Pre-Scoring + Gemini AI Selection to curate Top 8-12 campaign photos
 * (with Top 4 structured as 1 HERO + 3 SUPPORTING shots for Facebook Album Grid).
 */
export async function curateAdPhotosFromKnowledgeChunks(input: {
  objective: AdsObjectiveKey;
  packageId?: string | null;
  selectedPackageName?: string | null;
  selectedPackageDescription?: string | null;
  targetGender?: 'ALL' | 'FEMALE' | 'MALE';
  targetInterests?: string[];
  customNote?: string | null;
  excludeMediaIds?: string[];
  limit?: number;
}): Promise<{
  top4: CuratedAdPhoto[];
  suggestions: CuratedAdPhoto[];
  totalChunkedPool: number;
  model: string;
  chunkMatchProof: ChunkMatchProofItem[];
}> {
  const [pkg, allMedia, hardExcluded] = await Promise.all([
    input.packageId
      ? prisma.servicePackage.findUnique({
          where: { id: input.packageId },
          select: { name: true, category: true, subtitle: true, inclusions: true },
        })
      : Promise.resolve(null),
    prisma.mediaFile.findMany({
      include: {
        folder: { select: { name: true, slug: true } },
      },
      orderBy: [
        { usedInPostCount: 'asc' },
        { isBestHero: 'desc' },
        { aestheticScore: 'desc' },
        { isChunked: 'desc' },
        { createdAt: 'desc' },
      ],
      take: 500,
    }),
    getHardExcludedMedia(),
  ]);

  const excludeSet = new Set([
    ...Array.from(hardExcluded.hardExcludedIds),
    ...Array.from(hardExcluded.hardExcludedUrls),
    ...(input.excludeMediaIds || []).map((id) => String(id || '').trim()).filter(Boolean),
  ]);

  const queryRaw = [
    pkg?.name || input.selectedPackageName || '',
    pkg?.category || '',
    pkg?.subtitle || input.selectedPackageDescription || '',
    ...(input.targetInterests || []),
    input.customNote || '',
    input.objective === 'MESSENGER_LEADS'
      ? 'phóng sự cưới cảm xúc lễ đường gia tiên'
      : input.objective === 'WEBSITE_TRAFFIC'
      ? 'bộ sưu tập ngoại cảnh ánh sáng điện ảnh'
      : input.objective === 'BRAND_AWARENESS'
      ? 'phóng sự cưới nghệ thuật cảm xúc gia đình'
      : 'đặt lịch chụp ảnh cưới cao cấp',
  ].join(' ');

  const queryNorm = stripVietnameseAccents(queryRaw);
  const allowTextGraphics = queryNorm.includes('bang gia') || queryNorm.includes('text');

  // Extract meaningful tokens (>= 3 chars)
  const stopWords = new Set(['cua', 'cho', 'voi', 'cac', 'nhung', 'ngay', 'anh', 'chup', 'cuoi', 'goi', 'dich', 'vu']);
  const tokens = Array.from(
    new Set(
      queryNorm
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3 && !stopWords.has(t))
    )
  );

  // Commercial Ad-Worthy Filter:
  // Hard-exclude FAMILY_GUESTS & BRIDESMAIDS_GROOMSMEN; strongly prioritize isAdWorthy === true,
  // aestheticScore >= 82, and mainSubjects in ['COUPLE', 'BRIDE_SOLO', 'DETAIL_OBJECT'].
  const COMMERCIAL_SUBJECTS = new Set(['COUPLE', 'BRIDE_SOLO', 'DETAIL_OBJECT']);
  const DISALLOWED_AD_SUBJECTS = new Set(['FAMILY_GUESTS', 'BRIDESMAIDS_GROOMSMEN']);

  const eligibleCommercial = allMedia.filter(
    (f) =>
      !isNonAdAsset(f.url, f.name, f.folder?.name || '', allowTextGraphics) &&
      !DISALLOWED_AD_SUBJECTS.has(String((f as any).mainSubjects || ''))
  );
  const strictAdWorthy = eligibleCommercial.filter(
    (f) =>
      Boolean((f as any).isAdWorthy) &&
      Number(f.aestheticScore || 0) >= 82 &&
      (!((f as any).mainSubjects) || COMMERCIAL_SUBJECTS.has(String((f as any).mainSubjects)))
  );
  const effectiveMediaPool = strictAdWorthy.length >= 4 ? strictAdWorthy : eligibleCommercial;

  // Filter out non-ad assets & score every photo
  const rawPool = effectiveMediaPool.map((f) => {
      const chunk = extractChunkSummary(f);
      const haystack = stripVietnameseAccents(
        `${chunk.title} ${chunk.summary} ${f.chunkSummary || ''} ${f.folder?.name || ''} ${f.name}`
      );
      let score =
        Boolean(f.isChunked) || f.chunkStatus === 'CHUNKED' || Boolean(f.aiContext) || Boolean(f.aiContextChunk)
          ? 30
          : 10;

      // Prioritize commercial isAdWorthy + HERO_PORTRAIT / EMOTIONAL_MOMENT of COUPLE/BRIDE_SOLO
      if ((f as any).isAdWorthy) score += 65;
      if ((f as any).mainSubjects === 'COUPLE') score += 35;
      else if ((f as any).mainSubjects === 'BRIDE_SOLO') score += 25;
      else if ((f as any).mainSubjects === 'DETAIL_OBJECT') score += 15;
      if ((f as any).shotRole === 'HERO_PORTRAIT' || (f as any).shotRole === 'EMOTIONAL_MOMENT') {
        score += 25;
      }

      // Prioritize AI-scored Best Hero shots & high aestheticScore (>= 82)
      if (f.isBestHero) score += 50;
      const aes = Number(f.aestheticScore || 0);
      if (aes >= 82) score += Math.round(aes * 0.5);
      else if (aes > 0) score += Math.round(aes * 0.2);

      // Boost matching campaign keywords
      for (const tok of tokens) {
        if (haystack.includes(tok)) score += 12;
      }
      // Phrase boosts for core wedding concepts
      if (queryNorm.includes('gia tien') && haystack.includes('gia tien')) score += 40;
      if (queryNorm.includes('phong su') && (haystack.includes('phong su') || haystack.includes('le duong') || haystack.includes('tiec'))) score += 32;
      if ((queryNorm.includes('pre-wedding') || queryNorm.includes('pre wedding') || queryNorm.includes('ngoai canh')) && (haystack.includes('pre-wedding') || haystack.includes('ngoai canh') || haystack.includes('da lat'))) score += 38;
      if (queryNorm.includes('da lat') && haystack.includes('da lat')) score += 45;
      if (queryNorm.includes('ao dai') && haystack.includes('ao dai')) score += 28;
      if (queryNorm.includes('anh sang') && haystack.includes('anh sang')) score += 18;
      if (haystack.includes('cam xuc') || haystack.includes('nu cuoi') || haystack.includes('hon') || haystack.includes('khoc')) score += 12;

      return {
        file: f,
        chunk,
        score,
        // Small jitter so equally relevant folders rotate naturally on re-click
        sortScore: score + Math.random() * 8,
      };
    });

  // Apply excludeMediaIds when enough alternative candidates remain (>= 8)
  const nonExcluded = rawPool.filter(
    (item) => !excludeSet.has(item.file.id) && !excludeSet.has(item.file.url)
  );
  const scoredPool = (nonExcluded.length >= 8 ? nonExcluded : rawPool).sort(
    (a, b) => b.sortScore - a.sortScore
  );

  const totalChunkedPool = rawPool.filter(
    (s) => Boolean(s.file.isChunked) || s.file.chunkStatus === 'CHUNKED' || Boolean(s.file.aiContext) || Boolean(s.file.aiContextChunk)
  ).length;

  // Diversify 45-55 candidates across many folders (max 3 per folder) so Gemini has rich visual variety
  const folderCounts = new Map<string, number>();
  const candidates: typeof scoredPool = [];
  for (const item of scoredPool) {
    const fKey = item.file.folder?.slug || 'root';
    const count = folderCounts.get(fKey) || 0;
    if (count >= 3) continue;
    folderCounts.set(fKey, count + 1);
    candidates.push(item);
    if (candidates.length >= 50) break;
  }

  if (candidates.length === 0) {
    return { top4: [], suggestions: [], totalChunkedPool: 0, model: 'none', chunkMatchProof: [] };
  }

  const candidateById = new Map(candidates.map((c) => [c.file.id, c]));
  const targetCount = Math.min(input.limit || 10, candidates.length);

  try {
    const candidateLines = candidates
      .map(
        (c, idx) =>
          `${idx + 1}. id="${c.file.id}" | folder="${c.file.folder?.name || 'Root'}" | score=${Number(c.file.aestheticScore || 75)}${c.file.isBestHero ? ' [HERO]' : ''} | chunk="${c.chunk.title}" | context="${c.file.chunkSummary || c.chunk.summary}"`
      )
      .join('\n');

    const systemInstruction = `Bạn là Giám Đốc Nghệ Thuật (Creative Director) của PlusMoments — Wedding Pictures & Films.
Hãy phân tích ngữ cảnh chiến dịch hiện tại và tuyển chọn từ danh sách ứng viên bên dưới đúng ${targetCount} ID ảnh KHÁC NHAU (4 ảnh đầu tiên là bộ 4 ảnh chính của quảng cáo) tuân thủ 3 QUY TẮC BẮT BUỘC:
1. KHỚP SÁT NGỮ CẢNH CHIẾN DỊCH:
   - Nếu chọn gói Pre-Wedding / Ngoại cảnh -> ưu tiên ảnh ngoại cảnh/váy cưới.
   - Nếu chọn Lễ Gia Tiên -> ưu tiên áo dài/nghi thức gia tiên.
   - Nếu chọn Phóng sự cưới tổng hợp -> kết hợp hài hòa lễ gia tiên, lễ đường và khoảnh khắc cảm xúc.
   - Tôn trọng giới tính mục tiêu, sở thích và ghi chú định hướng của Super Admin.
2. ĐA DẠNG GÓC MÁY & KHOẢNH KHẮC (TUYỆT ĐỐI KHÔNG CHỌN 3–4 ẢNH GIỐNG HỆT NHAU TỪ CÙNG 1 GÓC):
   - Ảnh #1 (role: HERO): Ảnh toàn cảnh hoặc trung cảnh đắt giá nhất, ánh sáng điện ảnh, biểu cảm rạng rỡ thu hút ánh nhìn ngay 1 giây đầu tiên (scroll-stopper).
   - Ảnh #2 (role: SUPPORT): Ảnh cận cảnh chi tiết tinh tế (nhẫn cưới, hoa cưới, cái nắm tay, tà váy/áo dài).
   - Ảnh #3 (role: SUPPORT): Ảnh khoảnh khắc tương tác tự nhiên đầy cảm xúc (nụ cười tự nhiên, ánh mắt cô dâu chú rể hoặc khoảnh khắc xúc động bên gia đình).
   - Ảnh #4 (role: SUPPORT): Ảnh không gian lễ đường / tiệc cưới hoặc toàn cảnh nghệ thuật sang trọng để khẳng định đẳng cấp ekip.
3. VIẾT LÝ DO RIÊNG BIỆT CHO TỪNG TẤM (reason — 1 câu sắc gọn, KHÔNG ĐƯỢC LẶP LẠI NHAU): Giải thích rõ vì sao tấm ảnh đó khớp đúng vai trò (#1 HERO / #2 CẬN CẢNH / #3 CẢM XÚC / #4 KHÔNG GIAN) trong chiến dịch này.`;

    const responseSchema = {
      type: 'OBJECT',
      properties: {
        selected: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              id: { type: 'STRING' },
              role: { type: 'STRING', enum: ['HERO', 'SUPPORT'] },
              chunkLabel: { type: 'STRING' },
              reason: { type: 'STRING' },
            },
            required: ['id', 'role', 'chunkLabel', 'reason'],
          },
        },
      },
      required: ['selected'],
    };

    const genderDesc =
      input.targetGender === 'FEMALE'
        ? 'Chỉ Nữ (Cô dâu)'
        : input.targetGender === 'MALE'
        ? 'Chỉ Nam (Chú rể)'
        : 'Tất cả (Nam & Nữ)';

    const { parsed, model } = await callGeminiJson({
      systemInstruction,
      temperature: 0.7,
      maxOutputTokens: 2048,
      userPrompt: `NGỮ CẢNH CHIẾN DỊCH HIỆN TẠI:
- Mục tiêu: ${input.objective}
- Gói dịch vụ: ${pkg ? `${pkg.name} (${pkg.category}) — ${pkg.subtitle || ''}` : input.selectedPackageName || 'Phóng Sự Cưới & Pre-Wedding'}
- Mô tả gói: ${pkg?.inclusions?.slice(0, 220) || input.selectedPackageDescription || 'Tư vấn Concept cưới cao cấp'}
- Giới tính mục tiêu: ${genderDesc}
- Sở thích / Nhắm mục tiêu: ${(input.targetInterests || []).join(', ') || 'Chụp ảnh cưới & Phóng sự cưới'}
- Ghi chú định hướng Admin: ${input.customNote || 'Cảm xúc tự nhiên, ánh sáng điện ảnh sang trọng'}

KHO ẢNH KNOWLEDGE CHUNKS (${candidates.length} ứng viên đa dạng thư mục):
${candidateLines}`,
      responseSchema,
    });

    const seen = new Set<string>();
    const curated: CuratedAdPhoto[] = [];
    const rawList: any[] = Array.isArray(parsed?.selected) ? parsed.selected : [];

    for (const item of rawList) {
      const id = String(item?.id || '').trim();
      if (!id || seen.has(id)) continue;
      const found = candidateById.get(id);
      if (!found) continue;
      seen.add(id);
      curated.push({
        id: found.file.id,
        url: found.file.url,
        name: found.file.name,
        folderName: found.file.folder?.name || 'Media Library',
        chunkTitle: found.chunk.title,
        chunkLabel: String(item.chunkLabel || found.chunk.title).trim(),
        reason: String(item.reason || found.chunk.summary).trim(),
        role: curated.length === 0 ? 'HERO' : 'SUPPORT',
        score: found.score,
      });
    }

    // Pad with top deterministic candidates if Gemini returned fewer than 4
    for (const c of candidates) {
      if (curated.length >= targetCount) break;
      if (seen.has(c.file.id)) continue;
      seen.add(c.file.id);
      curated.push({
        id: c.file.id,
        url: c.file.url,
        name: c.file.name,
        folderName: c.file.folder?.name || 'Media Library',
        chunkTitle: c.chunk.title,
        chunkLabel: c.chunk.title,
        reason: c.chunk.summary,
        role: curated.length === 0 ? 'HERO' : 'SUPPORT',
        score: c.score,
      });
    }

    const top4 = curated.slice(0, 4);
    const aiReasoningsByUrl: Record<string, string> = {};
    for (const p of top4) {
      if (p.url && p.reason) aiReasoningsByUrl[p.url] = p.reason;
    }
    const chunkMatchProof = await buildChunkMatchProofForUrls({
      urls: top4.map((p) => p.url),
      contextTitle: pkg?.name || input.selectedPackageName || input.objective,
      contextBody: queryRaw,
      keywords: tokens,
      aiReasoningsByUrl,
    });

    return {
      top4,
      suggestions: curated.slice(0, 12),
      totalChunkedPool,
      model,
      chunkMatchProof,
    };
  } catch (err: any) {
    console.warn('[ADS_CURATOR_FALLBACK]:', err?.message || err);
    const fallbackCurated: CuratedAdPhoto[] = candidates.slice(0, targetCount).map((c, idx) => ({
      id: c.file.id,
      url: c.file.url,
      name: c.file.name,
      folderName: c.file.folder?.name || 'Media Library',
      chunkTitle: c.chunk.title,
      chunkLabel: c.chunk.title,
      reason: c.chunk.summary,
      role: idx === 0 ? 'HERO' : 'SUPPORT',
      score: c.score,
    }));
    const top4 = fallbackCurated.slice(0, 4);
    const chunkMatchProof = await buildChunkMatchProofForUrls({
      urls: top4.map((p) => p.url),
      contextTitle: pkg?.name || input.selectedPackageName || input.objective,
      contextBody: queryRaw,
      keywords: tokens,
    });
    return {
      top4,
      suggestions: fallbackCurated.slice(0, 12),
      totalChunkedPool,
      model: 'semantic-fallback',
      chunkMatchProof,
    };
  }
}

export async function generateAiAdCampaignPlan(input: {
  objective: AdsObjectiveKey;
  totalBudgetVnd: number;
  durationDays: number;
  packageId?: string | null;
  customNote?: string | null;
  imageCount: number;
  curatedPhotos?: CuratedAdPhoto[];
  targetingInput?: Partial<AdsTargetingConfig>;
}): Promise<{ plan: GeneratedAdCampaignPlan; model: string; packageName: string }> {
  const [pkg, activeVouchers, creds] = await Promise.all([
    input.packageId
      ? prisma.servicePackage.findUnique({
          where: { id: input.packageId },
          select: {
            id: true,
            name: true,
            slug: true,
            category: true,
            subtitle: true,
            price: true,
            originalPrice: true,
            unit: true,
            inclusions: true,
            deliverables: true,
          },
        })
      : Promise.resolve(null),
    prisma.voucher
      .findMany({
        where: {
          isActive: true,
          endDate: { gte: new Date() },
        },
        orderBy: { discountValue: 'desc' },
        take: 3,
        select: {
          code: true,
          description: true,
          discountType: true,
          discountValue: true,
        },
      })
      .catch(() => []),
    resolveMetaAdsCredentials(),
  ]);

  const dailyBudget = Math.max(25_000, Math.round(input.totalBudgetVnd / Math.max(1, input.durationDays)));
  const objectiveLabel =
    input.objective === 'MESSENGER_LEADS'
      ? 'Nhắn Tin Tư Vấn (Messenger Leads)'
      : input.objective === 'BRAND_AWARENESS'
      ? 'Mức Độ Nhận Biết & Phủ Thương Hiệu (Brand Awareness)'
      : input.objective === 'WEBSITE_TRAFFIC'
      ? 'Lưu Lượng Truy Cập Web (/bo-suu-tap, /bang-gia)'
      : 'Chuyển Đổi Đặt Lịch (Website Leads)';

  const defaultCta =
    input.objective === 'MESSENGER_LEADS'
      ? 'Gửi tin nhắn'
      : input.objective === 'BRAND_AWARENESS' || input.objective === 'WEBSITE_TRAFFIC'
      ? 'Tìm hiểu thêm'
      : 'Đặt lịch ngay';

  const pkgPriceNum = pkg ? Number(pkg.price || 0) : 0;
  const pkgOriginalPriceNum = pkg?.originalPrice ? Number(pkg.originalPrice) : 0;
  const formattedDbPrice =
    pkgPriceNum > 0
      ? `${pkgPriceNum.toLocaleString('vi-VN')}đ (${Math.round(pkgPriceNum / 1000).toLocaleString('vi-VN')}K)`
      : 'BÁO GIÁ THIẾT KẾ RIÊNG (BESPOKE — KHÔNG CÓ GIÁ SỐ CỐ ĐỊNH)';
  const voucherContext =
    activeVouchers.length > 0
      ? `\n- Voucher đang hoạt động trong DB: ${activeVouchers
          .map(
            (v) =>
              `${v.code} (${v.discountType === 'PERCENT' ? `giảm ${v.discountValue}%` : `giảm ${v.discountValue.toLocaleString('vi-VN')}đ`}${v.description ? ` — ${v.description}` : ''})`
          )
          .join('; ')}`
      : '';

  const packageContext = pkg
    ? `DỮ LIỆU THẬT TỪ POSTGRESQL SERVICEPACKAGE:
- Tên gói: ${pkg.name} (${pkg.category}) — ${pkg.subtitle || ''}
- Giá niêm yết thật trong DB: ${formattedDbPrice}${pkgOriginalPriceNum > pkgPriceNum ? ` (Giá gốc: ${pkgOriginalPriceNum.toLocaleString('vi-VN')}đ)` : ''} / ${pkg.unit || 'trọn gói'}
- Hạng mục: ${(pkg.inclusions || '').slice(0, 350)}
- Bàn giao: ${(pkg.deliverables || '').slice(0, 220)}${voucherContext}`
    : `CHƯA CHỌN GÓI CỐ ĐỊNH (Tư vấn Concept Riêng / Bespoke):
- Không có mức giá số cố định trong DB — BẮT BUỘC dùng "BÁO GIÁ THIẾT KẾ RIÊNG" hoặc "TƯ VẤN GÓI CHỤP RIÊNG" (trừ khi Admin ghi mức giá cụ thể trong Ghi chú định hướng).${voucherContext}`;

  const systemInstruction = `Bạn là Senior Performance Copywriter & Creative Director của thương hiệu chụp ảnh/quay phim cưới cao cấp PlusMoments — Wedding Pictures & Films (TP. Hồ Chí Minh, plusmoments.vn).

CÔNG THỨC "QUIET LUXURY REELS CONVERSION COPY" (BẮT BUỘC TUÂN THỦ 100%):
1. KỶ LUẬT DỮ LIỆU THẬT TỪ DATABASE (ZERO FAKE PRICE):
   - TUYỆT ĐỐI KHÔNG tự bịa bất kỳ con số giá nào (như "12.900K", "15 triệu") nếu không có trong dữ liệu ServicePackage DB hoặc Ghi chú định hướng của Admin.
   - Nếu gói có giá thật trong DB (VD: 15.000.000đ) -> dùng chính xác con số đó (VD: "TRỌN GÓI 15.000K"). Nếu gói là Bespoke / chưa chọn gói cụ thể -> dùng "BÁO GIÁ THIẾT KẾ RIÊNG" hoặc "TƯ VẤN GÓI CHỤP RIÊNG".
2. CẤM TUYỆT ĐỐI VĂN MẪU SÁO RỖNG:
   - Cấm tuyệt đối các câu mở đầu dài dòng kiểu cũ ("Bạn lo lắng ảnh cưới bị gượng gạo...", "chạm vào vĩnh cửu", "nàng thơ", "trọn một đời", "lưu giữ thanh xuân", "ngưng đọng thời gian").
   - Cấm ngôn từ khuyến mãi đại trà ("giảm giá 2 triệu", "sale sốc", "chốt đơn ngay kẻo lỡ").
3. ÉP CẤU TRÚC CHÍNH XÁC 5 DÒNG CHUẨN REELS CHO primaryText (CẢ BIẾN THỂ A & BIẾN THỂ B):
   - DÒNG 1 (BẮT BUỘC IN HOA, 28–45 KÝ TỰ — KHÔNG VƯỢT QUÁ 45 KÝ TỰ): Nêu trực diện Tên Concept + Quyền lợi/Mức giá thật từ DB (VD: "PHÓNG SỰ CƯỚI ĐIỆN ẢNH • BÁO GIÁ RIÊNG" hoặc "GÓI CLASSIC • TRỌN GÓI 15.000K").
   - DÒNG 2, 3, 4 (3 gạch đầu dòng ngắn gọn bắt đầu bằng "• "): Điểm khác biệt cốt lõi của PlusMoments (ánh sáng điện ảnh tự nhiên, không diễn xuất gượng gạo, bàn giao ảnh chất lượng cao đúng hẹn).
   - DÒNG 5 (CTA ngắn gọn 1 dòng): Mời bấm "${defaultCta}" nhận bảng giá chi tiết & kiểm tra lịch trống ngày cưới.
4. PHÂN TÁCH 2 BIẾN THỂ A/B TEST THỰC CHẤT:
   - Biến thể A ("Cảm Xúc Tự Nhiên & Gia Đình"): Nhấn mạnh bắt trọn khoảnh khắc thật bên ba mẹ & người thân, không bắt diễn gượng gạo.
   - Biến thể B ("Gu Điện Ảnh, Bảng Giá Minh Bạch & Giữ Lịch"): Nhấn mạnh ánh sáng tinh tế, màu phim bền vững 10–20 năm & bảng giá rõ ràng không phát sinh.
5. SINH DỮ LIỆU heroOverlay (CHỮ IN TRÊN ẢNH BÌA #1) ĐỒNG BỘ 100% VỚI DB & CAPTION:
   - heroOverlay.mainHeadline: 2–5 từ IN HOA (VD: "PHÓNG SỰ CƯỚI ĐIỆN ẢNH" hoặc "GÓI LUXURY").
   - heroOverlay.subLine: Cam kết ngắn gọn IN HOA (VD: "TỰ NHIÊN KHÔNG DIỄN XUẤT • MÀU PHIM THỦ CÔNG").
   - heroOverlay.priceBadge: Đúng giá thật từ DB (VD: "TRỌN GÓI 15.000K") hoặc "BÁO GIÁ THIẾT KẾ RIÊNG".
6. PHỄU CHUYỂN ĐỔI 4 BƯỚC CHO MẢNG carouselCards (BẮT BUỘC ĐỦ 4 THẺ, MỖI TIÊU ĐỀ 24–38 KÝ TỰ):
   - Thẻ #1 (Hook): Đánh trúng tâm lý sợ bị đơ/gượng | Description: "Phóng sự cưới tự nhiên chuẩn điện ảnh"
   - Thẻ #2 (Visual Proof): Chất lượng ánh sáng & Màu phim | Description: "Hậu kỳ thủ công từng khung hình"
   - Thẻ #3 (Tangible Offer): Bảng giá minh bạch & Album gốc | Description: "Báo giá rõ ràng • Không phát sinh"
   - Thẻ #4 (Urgency & Action): Check lịch trống ngày cưới | Description: "Giới hạn 2 ekip/ngày • Nhắn ngay"
7. Tạo đúng 3 câu hỏi mở đầu Messenger (Icebreakers) ngắn gọn, thực tế để cô dâu chú rể chạm 1 lần nhận bảng giá & check lịch trống ngay.
8. Đưa ra lời khuyên phân bổ ngân sách sắc bén dựa trên tổng ngân sách ${input.totalBudgetVnd.toLocaleString('vi-VN')}đ trong ${input.durationDays} ngày (~${dailyBudget.toLocaleString('vi-VN')}đ/ngày).${
    input.objective === 'BRAND_AWARENESS'
      ? `\n9. CHỈ THỊ RIÊNG CHO MỤC TIÊU NHẬN BIẾT & PHỦ THƯƠNG HIỆU (BRAND AWARENESS):
   - Thiên về kể chuyện thương hiệu "PlusMoments — Phóng Sự Cưới Điện Ảnh", tôn vinh gu thẩm mỹ Quiet Luxury, ánh sáng tự nhiên và cảm xúc chân thật bên gia đình để ghi dấu ấn sâu sắc với các cặp đôi tại TP.HCM.
   - Mời cặp đôi ghé xem Bộ Sưu Tập thực tế tại plusmoments.vn/bo-suu-tap với nút CTA "Tìm hiểu thêm".`
      : ''
  }`;

  const tIn = input.targetingInput || {};
  const targetAgeMin = Math.max(18, Math.min(65, Number(tIn.ageMin) || 24));
  const targetAgeMax = Math.max(targetAgeMin, Math.min(65, Number(tIn.ageMax) || 34));
  const targetLocation = String(tIn.location || 'TP.HCM + Bán kính 20km').trim();
  const targetLocationKey = String(tIn.locationKey || 'hcm_20km').trim();
  const targetRadiusKm = Number(tIn.radiusKm ?? 20);
  const targetGender: 'ALL' | 'FEMALE' | 'MALE' =
    tIn.gender === 'FEMALE' || tIn.gender === 'MALE' ? tIn.gender : 'ALL';
  const targetDemographics: string[] =
    Array.isArray(tIn.demographics) && tIn.demographics.length > 0
      ? tIn.demographics.map(String)
      : ['Mới đính hôn (6 tháng)', 'Mới đính hôn (1 năm)'];
  const targetInterests: string[] =
    Array.isArray(tIn.interests) && tIn.interests.length > 0
      ? tIn.interests.map(String)
      : ['Ảnh cưới (Wedding photography)', 'Váy cưới (Wedding dress)', 'Tiệc cưới & Nhà hàng (Wedding reception)'];
  const targetBehaviors: string[] =
    Array.isArray(tIn.behaviors) && tIn.behaviors.length > 0
      ? tIn.behaviors.map(String)
      : ['Người mua sắm tương tác (Engaged Shoppers)'];
  const targetCustomMetaItems: CustomMetaTargetingItem[] = Array.isArray(tIn.customMetaItems)
    ? tIn.customMetaItems
    : [];
  const targetEnableInstagram = Boolean(tIn.enableInstagram);
  const targetAdvantageAudience = tIn.advantageAudience !== false;
  const targetAdFormatMode: AdFormatMode =
    tIn.adFormatMode === 'CAROUSEL_DARK_POST' ? 'CAROUSEL_DARK_POST' : 'REELS_PUBLIC_POST';
  const targetHeroOverlay: HeroOverlayConfig = {
    template:
      tIn.heroOverlay?.template === 'EDITORIAL_CONCEPT' ||
      tIn.heroOverlay?.template === 'PURE_PHOTO'
        ? tIn.heroOverlay.template
        : DEFAULT_HERO_OVERLAY_CONFIG.template,
    topEyebrow: String(tIn.heroOverlay?.topEyebrow || DEFAULT_HERO_OVERLAY_CONFIG.topEyebrow).trim(),
    mainHeadline: String(
      tIn.heroOverlay?.mainHeadline ||
        (pkg?.name ? `GÓI ${pkg.name.toUpperCase()}` : DEFAULT_HERO_OVERLAY_CONFIG.mainHeadline)
    ).trim(),
    subLine: String(tIn.heroOverlay?.subLine || DEFAULT_HERO_OVERLAY_CONFIG.subLine).trim(),
    priceBadge: String(
      tIn.heroOverlay?.priceBadge ||
        (pkg?.price ? `TRỌN GÓI ${Math.round(Number(pkg.price) / 1000).toLocaleString('vi-VN')}K` : DEFAULT_HERO_OVERLAY_CONFIG.priceBadge)
    ).trim(),
  };

  const genderLabel =
    targetGender === 'FEMALE'
      ? 'Chỉ Nữ (Cô dâu — viết góc nhìn chạm đúng cảm xúc cô dâu, váy cưới, ánh sáng tôn da)'
      : targetGender === 'MALE'
      ? 'Chỉ Nam (Chú rể — viết góc nhìn tinh tế, gọn gàng, chủ động lo chu toàn ngày cưới)'
      : 'Tất cả (Nam & Nữ — cặp đôi chuẩn bị cưới)';

  const photoContextBlock =
    input.curatedPhotos && input.curatedPhotos.length > 0
      ? `\nBỘ 4 ẢNH THỰC TẾ SẼ HIỂN THỊ TRONG BÀI QUẢNG CÁO (TRÍCH TỪ KNOWLEDGE CHUNKS — CAPTION PHẢI MÔ TẢ ĂN KHỚP TỰ NHIÊN VỚI ĐÚNG BỐI CẢNH 4 ẢNH NÀY):\n${input.curatedPhotos
          .map(
            (p, idx) =>
              `  - Ảnh #${idx + 1} (${p.role}): [${p.chunkLabel}] — ${p.reason} (Thư mục: ${p.folderName})`
          )
          .join('\n')}`
      : '';

  const userPrompt = `THÔNG SỐ CHIẾN DỊCH CẦN LẬP KẾ HOẠCH:
- Mục tiêu: ${objectiveLabel}
- Tổng ngân sách: ${input.totalBudgetVnd.toLocaleString('vi-VN')} VNĐ trong ${input.durationDays} ngày (~${dailyBudget.toLocaleString('vi-VN')} VNĐ/ngày)
- Số ảnh quảng cáo: ${input.imageCount} ảnh
- ${packageContext}
- BỘ NHẮM MỤC TIÊU 3 LỚP ĐÃ CHỌN (BẮT BUỘC VIẾT CAPTION & ICEBREAKERS KHỚP ĐÚNG TỆP NÀY):
  + Khu vực: ${targetLocation}
  + Độ tuổi: ${targetAgeMin} – ${targetAgeMax} tuổi
  + Giới tính: ${genderLabel}
  + Lớp 1 — Nhân khẩu học (Demographics): ${targetDemographics.join(', ')}
  + Lớp 2 — Mối quan tâm (Interests): ${targetInterests.join(', ')}
  + Lớp 3 — Hành vi (Behaviors): ${targetBehaviors.join(', ')}
  ${targetCustomMetaItems.length > 0 ? `+ Từ khóa Meta tùy chọn: ${targetCustomMetaItems.map((i) => i.name).join(', ')}` : ''}
  + Advantage+ Audience: ${targetAdvantageAudience ? 'Bật (Mở rộng đối tượng tương tự)' : 'Tắt (Khóa chặt tệp mục tiêu)'}${photoContextBlock}
- Địa chỉ Studio: ${creds.setting?.studioAddress || '31 Hùng Vương, Phường An Đông, TP.HCM'} • Hotline/Zalo: ${creds.setting?.hotlineDisplay || '0903.768.871'}
${input.customNote?.trim() ? `- Ghi chú thêm từ Admin: ${input.customNote.trim()}` : ''}

Hãy trả về JSON chuẩn theo schema (bao gồm targetingRationale: 1–2 câu giải thích sắc bén vì sao bộ 3 lớp Nhân khẩu học + Mối quan tâm + Hành vi trên giúp tối ưu chuyển đổi cho chiến dịch này; đồng thời nội dung Primary Text của Biến thể A và Biến thể B phải ăn khớp tự nhiên với bối cảnh thật của bộ 4 ảnh trên).`;

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      campaignName: { type: 'STRING' },
      budgetAdvice: { type: 'STRING' },
      targetingRationale: { type: 'STRING' },
      heroOverlay: {
        type: 'OBJECT',
        properties: {
          mainHeadline: { type: 'STRING' },
          subLine: { type: 'STRING' },
          priceBadge: { type: 'STRING' },
        },
        required: ['mainHeadline', 'subLine', 'priceBadge'],
      },
      targeting: {
        type: 'OBJECT',
        properties: {
          ageMin: { type: 'INTEGER' },
          ageMax: { type: 'INTEGER' },
          location: { type: 'STRING' },
          radiusKm: { type: 'INTEGER' },
          interests: { type: 'ARRAY', items: { type: 'STRING' } },
          placements: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['ageMin', 'ageMax', 'location', 'radiusKm', 'interests', 'placements'],
      },
      variantA: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          primaryText: { type: 'STRING' },
          headline: { type: 'STRING' },
          description: { type: 'STRING' },
          cta: { type: 'STRING' },
          carouselCards: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                cardIndex: { type: 'INTEGER' },
                headline: { type: 'STRING' },
                description: { type: 'STRING' },
              },
              required: ['cardIndex', 'headline', 'description'],
            },
          },
        },
        required: ['label', 'primaryText', 'headline', 'description', 'cta', 'carouselCards'],
      },
      variantB: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          primaryText: { type: 'STRING' },
          headline: { type: 'STRING' },
          description: { type: 'STRING' },
          cta: { type: 'STRING' },
          carouselCards: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                cardIndex: { type: 'INTEGER' },
                headline: { type: 'STRING' },
                description: { type: 'STRING' },
              },
              required: ['cardIndex', 'headline', 'description'],
            },
          },
        },
        required: ['label', 'primaryText', 'headline', 'description', 'cta', 'carouselCards'],
      },
      icebreakers: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    required: ['campaignName', 'budgetAdvice', 'targetingRationale', 'heroOverlay', 'targeting', 'variantA', 'variantB', 'icebreakers'],
  };

  const { parsed, model } = await callGeminiJson({
    systemInstruction:
      systemInstruction +
      `\n7. BẮT BUỘC sinh đủ 4 phần tử trong mảng carouselCards (cardIndex: 1, 2, 3, 4) cho cả variantA và variantB. Mỗi thẻ phải có headline riêng giàu cảm xúc (25–40 ký tự, khớp đúng khoảnh khắc của tấm ảnh tương ứng) và description riêng ngắn gọn (20–35 ký tự), tuyệt đối không để trống.`,
    userPrompt,
    responseSchema,
    maxOutputTokens: 2800,
  });

  const variantAHeadline = String(parsed.variantA?.headline || 'PlusMoments — Phóng Sự Cưới Điện Ảnh').trim();
  const variantADesc = String(parsed.variantA?.description || 'Nhắn tin nhận Catalog & lịch trống 2026').trim();
  const variantBHeadline = String(parsed.variantB?.headline || 'Giữ Trọn Cảm Xúc Ngày Cưới Tự Nhiên').trim();
  const variantBDesc = String(parsed.variantB?.description || 'Tư vấn Concept riêng cùng Ekip PlusMoments').trim();

  const aiOverlay: HeroOverlayConfig = {
    template: targetHeroOverlay.template,
    topEyebrow: targetHeroOverlay.topEyebrow,
    mainHeadline: String(parsed.heroOverlay?.mainHeadline || targetHeroOverlay.mainHeadline)
      .trim()
      .toUpperCase(),
    subLine: String(parsed.heroOverlay?.subLine || targetHeroOverlay.subLine)
      .trim()
      .toUpperCase(),
    priceBadge: String(parsed.heroOverlay?.priceBadge || targetHeroOverlay.priceBadge)
      .trim()
      .toUpperCase(),
  };

  const plan: GeneratedAdCampaignPlan = {
    campaignName: String(
      parsed.campaignName || `PlusMoments — ${pkg?.name || 'Phóng Sự Cưới'} (${objectiveLabel})`
    ).trim(),
    budgetAdvice: String(
      parsed.budgetAdvice ||
        `Với ngân sách ~${dailyBudget.toLocaleString('vi-VN')}đ/ngày, khuyến nghị gom vào 1 Ad Set duy nhất chạy song song 2 biến thể A/B để thuật toán Meta tối ưu chi phí mỗi tin nhắn trong 48 giờ đầu.`
    ).trim(),
    targeting: {
      ageMin: targetAgeMin,
      ageMax: targetAgeMax,
      location: targetLocation,
      locationKey: targetLocationKey,
      radiusKm: targetRadiusKm,
      gender: targetGender,
      demographics: targetDemographics,
      interests: targetInterests,
      behaviors: targetBehaviors,
      customMetaItems: targetCustomMetaItems,
      targetingRationale: String(
        parsed.targetingRationale ||
          tIn.targetingRationale ||
          `Kết hợp ${targetDemographics.slice(0, 2).join(' & ')} cùng sở thích ${targetInterests.slice(0, 2).join(', ')} và hành vi ${targetBehaviors[0] || 'Engaged Shoppers'} giúp tiếp cận đúng cặp đôi có nhu cầu chốt lịch chụp ngay.`
      ).trim(),
      placements: targetEnableInstagram
        ? ['Facebook Feed', 'Facebook Reels', 'Facebook Story', 'Instagram Feed', 'Instagram Reels', 'Instagram Story']
        : ['Facebook Feed', 'Facebook Reels', 'Facebook Story'],
      excludedPlacements: targetEnableInstagram
        ? ['Audience Network', 'Messenger Stories']
        : ['Instagram', 'Audience Network', 'Messenger Stories'],
      enableInstagram: targetEnableInstagram,
      advantageAudience: targetAdvantageAudience,
      adFormatMode: targetAdFormatMode,
      heroOverlay: aiOverlay,
    },
    variantA: {
      label: String(parsed.variantA?.label || 'Biến thể A — Album 4 Ảnh Cảm Xúc').trim(),
      primaryText: String(parsed.variantA?.primaryText || '').trim(),
      headline: variantAHeadline,
      description: variantADesc,
      cta: String(parsed.variantA?.cta || defaultCta).trim(),
      carouselCards: normalizeCarouselCards(
        parsed.variantA?.carouselCards,
        input.curatedPhotos,
        variantAHeadline,
        variantADesc
      ),
    },
    variantB: {
      label: String(parsed.variantB?.label || 'Biến thể B — Storytelling Khung Giờ Vàng').trim(),
      primaryText: String(parsed.variantB?.primaryText || '').trim(),
      headline: variantBHeadline,
      description: variantBDesc,
      cta: String(parsed.variantB?.cta || defaultCta).trim(),
      carouselCards: normalizeCarouselCards(
        parsed.variantB?.carouselCards,
        input.curatedPhotos,
        variantBHeadline,
        variantBDesc
      ),
    },
    icebreakers:
      Array.isArray(parsed.icebreakers) && parsed.icebreakers.length > 0
        ? parsed.icebreakers.slice(0, 3).map(String)
        : [
            'Cho mình xin Catalog & bảng giá gói Phóng Sự Cưới nhé',
            'Kiểm tra lịch trống ekip tháng cưới của hai bạn',
            'Tư vấn Concept & ánh sáng phù hợp sảnh tiệc của mình',
          ],
  };

  return { plan, model, packageName: pkg?.name || 'Concept Riêng (Bespoke)' };
}

/**
 * Regenerates 4 individual Carousel Card headlines (25-40 chars) & descriptions (20-35 chars)
 * tailored to the current 4 photos / Knowledge Chunks.
 */
export async function regenerateCarouselCardsWithAI(input: {
  objective: AdsObjectiveKey;
  campaignName?: string;
  primaryText?: string;
  imageUrls: string[];
  curatedPhotos?: CuratedAdPhoto[];
}): Promise<{ carouselCards: CarouselCardCopy[]; model: string }> {
  const urls = (input.imageUrls || []).filter(Boolean).slice(0, 4);
  const mediaRecords =
    urls.length > 0
      ? await prisma.mediaFile
          .findMany({
            where: { url: { in: urls } },
            select: {
              url: true,
              name: true,
              chunkTitle: true,
              aiContext: true,
              aiContextChunk: true,
              folder: { select: { name: true } },
            },
          })
          .catch(() => [])
      : [];

  const photoDescriptions = [0, 1, 2, 3].map((idx) => {
    const url = urls[idx] || '';
    const curated = input.curatedPhotos?.find((c) => c.url === url) || input.curatedPhotos?.[idx];
    const media = mediaRecords.find((m) => m.url === url);
    const context =
      curated?.chunkLabel ||
      media?.chunkTitle ||
      media?.aiContext ||
      media?.aiContextChunk ||
      media?.folder?.name ||
      DEFAULT_CAROUSEL_CARDS[idx].headline;
    return `Thẻ #${idx + 1}: ${context}${curated?.reason ? ` — ${curated.reason}` : ''}`;
  });

  const systemInstruction = `Bạn là Senior Performance Copywriter của thương hiệu chụp ảnh cưới cao cấp PlusMoments (TP.HCM).
Hãy viết đúng 4 cặp Tiêu đề (headline: 24–38 ký tự, ngắn gọn, sắc bén, không bị cắt trên mobile) và Mô tả (description: 20–35 ký tự) theo PHỄU CHUYỂN ĐỔI 4 BƯỚC:
- Thẻ #1 (Hook — Đánh trúng tâm lý / Sự khác biệt): VD "Không diễn xuất, chỉ giữ cảm xúc thật" | "Phóng sự cưới tự nhiên chuẩn điện ảnh"
- Thẻ #2 (Visual Proof — Ánh sáng & Màu phim): VD "Màu phim điện ảnh, 10 năm vẫn sang" | "Hậu kỳ thủ công từng khung hình"
- Thẻ #3 (Tangible Offer — Bảng giá & Album gốc): VD "Nhận Full Bảng Giá & Album Gốc" | "Báo giá rõ ràng • Không phát sinh"
- Thẻ #4 (Urgency & Action — Check lịch trống ngay): VD "Check lịch trống ngày cưới của bạn" | "Giới hạn 2 ekip/ngày • Nhắn ngay"

CẤM TUYỆT ĐỐI văn mẫu sáo rỗng ("chạm vào vĩnh cửu", "nàng thơ", "trọn một đời", "lưu giữ thanh xuân", "ngưng đọng thời gian") và cấm ngôn từ giảm giá đại trà ("giảm 2 triệu", "sale sốc").`;

  const userPrompt = `Chiến dịch: ${input.campaignName || 'PlusMoments — Phóng Sự Cưới'}
Mục tiêu: ${input.objective}
${input.primaryText ? `Nội dung bài chính: ${input.primaryText.slice(0, 350)}` : ''}
4 Ảnh Carousel hiện tại:
${photoDescriptions.join('\n')}

Trả về JSON chứa mảng carouselCards gồm đúng 4 phần tử (cardIndex 1..4, headline, description).`;

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      carouselCards: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            cardIndex: { type: 'INTEGER' },
            headline: { type: 'STRING' },
            description: { type: 'STRING' },
          },
          required: ['cardIndex', 'headline', 'description'],
        },
      },
    },
    required: ['carouselCards'],
  };

  const { parsed, model } = await callGeminiJson({
    systemInstruction,
    userPrompt,
    responseSchema,
    maxOutputTokens: 700,
  });

  return {
    carouselCards: normalizeCarouselCards(parsed.carouselCards, input.curatedPhotos),
    model,
  };
}

/**
 * Gemini AI 3-Pillar Targeting Strategist:
 * Analyzes campaign objective, budget, package/concept, location, and custom note to
 * recommend the optimal combination of Demographics + Interests + Behaviors + strategic rationale.
 */
export async function recommendThreePillarTargetingWithAI(input: {
  objective: AdsObjectiveKey;
  totalBudgetVnd: number;
  durationDays: number;
  packageId?: string | null;
  locationLabel?: string;
  customNote?: string | null;
}): Promise<{
  demographics: string[];
  interests: string[];
  behaviors: string[];
  ageMin: number;
  ageMax: number;
  gender: 'ALL' | 'FEMALE' | 'MALE';
  rationale: string;
  model: string;
}> {
  const pkg = input.packageId
    ? await prisma.servicePackage.findUnique({
        where: { id: input.packageId },
        select: { name: true, category: true, subtitle: true, inclusions: true },
      })
    : null;

  const dailyBudget = Math.round(input.totalBudgetVnd / Math.max(1, input.durationDays));
  const objectiveLabel =
    input.objective === 'MESSENGER_LEADS'
      ? 'Nhắn Tin Tư Vấn (Messenger Leads)'
      : input.objective === 'BRAND_AWARENESS'
      ? 'Mức Độ Nhận Biết & Phủ Thương Hiệu (Brand Awareness)'
      : input.objective === 'WEBSITE_TRAFFIC'
      ? 'Lưu Lượng Truy Cập Web'
      : 'Chuyển Đổi Đặt Lịch Website';

  const systemInstruction = `Bạn là Senior Performance Media Buyer chuyên ngành cưới cao cấp tại Việt Nam (PlusMoments — Wedding Pictures & Films).
Nhiệm vụ: Chọn bộ kết hợp tối ưu nhất gồm ĐỦ 3 LỚP (Nhân khẩu học + Mối quan tâm + Hành vi) từ ĐÚNG danh sách tùy chọn cho sẵn bên dưới, kèm 1–2 câu giải thích chiến lược sắc bén bằng tiếng Việt.
CHỈ ĐƯỢC CHỌN CÁC CHUỖI CHÍNH XÁC TỪ DANH SÁCH ĐƯỢC CUNG CẤP (không tự bịa nhãn ngoài danh sách).`;

  const userPrompt = `THÔNG SỐ CHIẾN DỊCH:
- Mục tiêu: ${objectiveLabel}
- Ngân sách: ${input.totalBudgetVnd.toLocaleString('vi-VN')} VNĐ / ${input.durationDays} ngày (~${dailyBudget.toLocaleString('vi-VN')} VNĐ/ngày)
- Khu vực: ${input.locationLabel || 'TP.HCM + Bán kính 20km'}
- Gói dịch vụ / Concept: ${pkg ? `${pkg.name} (${pkg.category}) — ${pkg.subtitle || ''}` : 'Concept Riêng (Bespoke) Phóng Sự Cưới & Pre-Wedding'}
${input.customNote?.trim() ? `- Ghi chú định hướng từ Admin: ${input.customNote.trim()}` : ''}

DANH SÁCH TÙY CHỌN HỢP LỆ CHO 3 LỚP:
1. Nhân khẩu học (chọn 2–3 mục): ${JSON.stringify(DEMOGRAPHICS_PRESET_LABELS)}
2. Mối quan tâm (chọn 3–4 mục): ${JSON.stringify(INTERESTS_PRESET_LABELS)}
3. Hành vi (chọn 1–2 mục): ${JSON.stringify(BEHAVIORS_PRESET_LABELS)}

Trả về JSON gồm: demographics, interests, behaviors, ageMin (22-28), ageMax (32-38), gender ("ALL" | "FEMALE" | "MALE"), và rationale (1–2 câu ngắn gọn giải thích chiến lược kết hợp 3 lớp này).`;

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      demographics: { type: 'ARRAY', items: { type: 'STRING' } },
      interests: { type: 'ARRAY', items: { type: 'STRING' } },
      behaviors: { type: 'ARRAY', items: { type: 'STRING' } },
      ageMin: { type: 'INTEGER' },
      ageMax: { type: 'INTEGER' },
      gender: { type: 'STRING' },
      rationale: { type: 'STRING' },
    },
    required: ['demographics', 'interests', 'behaviors', 'ageMin', 'ageMax', 'gender', 'rationale'],
  };

  const { parsed, model } = await callGeminiJson({
    systemInstruction,
    userPrompt,
    responseSchema,
    maxOutputTokens: 700,
  });

  const validDemoSet = new Set<string>(DEMOGRAPHICS_PRESET_LABELS);
  const validIntSet = new Set<string>(INTERESTS_PRESET_LABELS);
  const validBehSet = new Set<string>(BEHAVIORS_PRESET_LABELS);

  const demographics = (Array.isArray(parsed.demographics) ? parsed.demographics : [])
    .map(String)
    .filter((x: string) => validDemoSet.has(x));
  const interests = (Array.isArray(parsed.interests) ? parsed.interests : [])
    .map(String)
    .filter((x: string) => validIntSet.has(x));
  const behaviors = (Array.isArray(parsed.behaviors) ? parsed.behaviors : [])
    .map(String)
    .filter((x: string) => validBehSet.has(x));

  const finalDemographics =
    demographics.length > 0 ? demographics : ['Mới đính hôn (6 tháng)', 'Mới đính hôn (1 năm)'];
  const finalInterests =
    interests.length > 0
      ? interests
      : ['Ảnh cưới (Wedding photography)', 'Váy cưới (Wedding dress)', 'Tiệc cưới & Nhà hàng (Wedding reception)'];
  const finalBehaviors =
    behaviors.length > 0 ? behaviors : ['Người mua sắm tương tác (Engaged Shoppers)'];

  const ageMin = Math.max(18, Math.min(45, Number(parsed.ageMin) || 24));
  const ageMax = Math.max(ageMin, Math.min(65, Number(parsed.ageMax) || 34));
  const gender: 'ALL' | 'FEMALE' | 'MALE' =
    parsed.gender === 'FEMALE' || parsed.gender === 'MALE' ? parsed.gender : 'ALL';

  const rationale = String(
    parsed.rationale ||
      `Kết hợp "${finalDemographics[0]}" + "${finalInterests[0]}" + hành vi "${finalBehaviors[0]}" để lọc chính xác cặp đôi đang lên kế hoạch cưới và có xu hướng bấm nhắn tin đặt lịch cao.`
  ).trim();

  return {
    demographics: finalDemographics,
    interests: finalInterests,
    behaviors: finalBehaviors,
    ageMin,
    ageMax,
    gender,
    rationale,
    model,
  };
}

async function uploadImageToMetaAdAccount(
  adAccountId: string,
  accessToken: string,
  imageUrl: string,
  baseUrl: string,
  bufferOverride?: Buffer | null
): Promise<string | null> {
  try {
    const buffer =
      bufferOverride && bufferOverride.length > 0
        ? bufferOverride
        : await loadAdImageBuffer(imageUrl, baseUrl);
    if (!buffer || buffer.length === 0) return null;

    const form = new URLSearchParams();
    form.set('bytes', buffer.toString('base64'));
    form.set('access_token', accessToken);

    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(adAccountId)}/adimages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        signal: AbortSignal.timeout(25000),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.error || !data?.images) return null;
    const firstKey = Object.keys(data.images)[0];
    return firstKey ? String(data.images[firstKey]?.hash || '') || null : null;
  } catch {
    return null;
  }
}

async function uploadPhotoBufferToFacebookPage(
  pageId: string,
  pageAccessToken: string,
  buffer: Buffer,
  fileName: string
): Promise<{ mediaFbid?: string; error?: string }> {
  try {
    const formData = new FormData();
    formData.append('source', new Blob([new Uint8Array(buffer)], { type: 'image/jpeg' }), fileName);
    formData.append('published', 'false');
    formData.append('access_token', pageAccessToken);

    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId)}/photos`,
      {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(25000),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.id) {
      return {
        error: formatMetaGraphError('[Upload ảnh lên Fanpage]', data, res.status),
      };
    }
    return { mediaFbid: String(data.id) };
  } catch (err: any) {
    return { error: err?.message || 'Lỗi mạng khi upload ảnh lên Fanpage.' };
  }
}

async function createPublicReelsFeedPost(params: {
  pageId: string;
  pageAccessToken: string;
  message: string;
  mediaFbIds: string[];
  isMessenger: boolean;
  ctaType: string;
  destinationLink: string;
}): Promise<{ storyId?: string; error?: string }> {
  const baseBody: Record<string, any> = {
    message: params.message,
    attached_media: params.mediaFbIds.map((id) => ({ media_fbid: id })),
    access_token: params.pageAccessToken,
  };

  const ctaPayload = params.isMessenger
    ? {
        type: 'MESSAGE_PAGE',
        value: { link: `https://m.me/${params.pageId}` },
      }
    : {
        type: params.ctaType,
        value: { link: params.destinationLink },
      };

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(params.pageId)}/feed`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...baseBody, call_to_action: ctaPayload }),
      signal: AbortSignal.timeout(25000),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (res.ok && (data?.id || data?.post_id)) {
    const rawId = String(data.post_id || data.id);
    return { storyId: rawId.includes('_') ? rawId : `${params.pageId}_${rawId}` };
  }

  // Fallback if Page CTA on /feed is rejected by Meta permissions: create public multi-photo post without explicit CTA field
  const fallbackRes = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(params.pageId)}/feed`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(baseBody),
      signal: AbortSignal.timeout(25000),
    }
  );
  const fallbackData = await fallbackRes.json().catch(() => ({}));
  if (fallbackRes.ok && (fallbackData?.id || fallbackData?.post_id)) {
    const rawId = String(fallbackData.post_id || fallbackData.id);
    return { storyId: rawId.includes('_') ? rawId : `${params.pageId}_${rawId}` };
  }

  return {
    error: formatMetaGraphError('[Đăng bài công khai Fanpage]', data, res.status),
  };
}

/**
 * Formats Meta Marketing API errors with full diagnostic detail:
 * step label, code/subcode, error_user_title, error_user_msg, and technical message.
 */
function formatMetaGraphError(stepLabel: string, payload: any, httpStatus: number): string {
  const err = payload?.error;
  if (!err) return `${stepLabel} thất bại (HTTP ${httpStatus}).`;
  const codePart = err.code
    ? `(#${err.code}${err.error_subcode ? `/${err.error_subcode}` : ''})`
    : `(HTTP ${httpStatus})`;
  const userTitle = err.error_user_title ? `${err.error_user_title}: ` : '';
  const userMsg = err.error_user_msg ? String(err.error_user_msg).trim() : '';
  const techMsg = err.message ? String(err.message).trim() : '';

  if (userMsg) {
    return `${stepLabel} lỗi ${codePart} — ${userTitle}${userMsg}${techMsg && techMsg !== userMsg ? ` [${techMsg}]` : ''}`;
  }
  return `${stepLabel} lỗi ${codePart} — ${techMsg || `HTTP ${httpStatus}`}`;
}

/**
 * Maps any campaign objective + free-form CTA label to a strictly valid Meta Graph API v21.0
 * call_to_action.type enum (MESSAGE_PAGE for Messenger, LEARN_MORE / BOOK_NOW / GET_QUOTE / CONTACT_US for Website).
 */
export function normalizeMetaCtaType(
  objective: string,
  rawCta?: string | null
): 'MESSAGE_PAGE' | 'LEARN_MORE' | 'BOOK_NOW' | 'GET_QUOTE' | 'CONTACT_US' {
  if (objective === 'MESSENGER_LEADS' || objective === 'OUTCOME_ENGAGEMENT') {
    return 'MESSAGE_PAGE';
  }
  if (objective === 'BRAND_AWARENESS' || objective === 'OUTCOME_AWARENESS') {
    return 'LEARN_MORE';
  }
  const normalized = stripVietnameseAccents(rawCta || '');
  const upper = (rawCta || '').trim().toUpperCase();
  if (upper === 'BOOK_NOW' || normalized.includes('dat lich') || normalized.includes('book')) {
    return 'BOOK_NOW';
  }
  if (upper === 'GET_QUOTE' || normalized.includes('bao gia') || normalized.includes('quote')) {
    return 'GET_QUOTE';
  }
  if (upper === 'CONTACT_US' || normalized.includes('lien he') || normalized.includes('contact')) {
    return 'CONTACT_US';
  }
  return 'LEARN_MORE';
}

const ZERO_DECIMAL_CURRENCIES = new Set(['VND', 'JPY', 'KRW', 'CLP', 'HUF', 'IDR', 'ISK', 'TWD']);

interface ResolvedMetaEntity {
  id: string;
  name: string;
}

async function searchMetaVietnamCity(
  cityQuery: string,
  accessToken: string
): Promise<{ key: string; name: string; region?: string } | null> {
  try {
    const url =
      `https://graph.facebook.com/${GRAPH_VERSION}/search` +
      `?type=adgeolocation` +
      `&location_types=${encodeURIComponent('["city"]')}` +
      `&q=${encodeURIComponent(cityQuery)}` +
      `&country_code=VN` +
      `&limit=10` +
      `&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(json?.data) || json.data.length === 0) return null;

    const vnCities = json.data.filter(
      (item: any) =>
        item &&
        item.key &&
        String(item.country_code || '').toUpperCase() === 'VN'
    );
    if (vnCities.length === 0) return null;

    const qNorm = stripVietnameseAccents(cityQuery);
    const best =
      vnCities.find((item: any) => stripVietnameseAccents(String(item.name || '')) === qNorm) ||
      vnCities.find((item: any) => stripVietnameseAccents(String(item.name || '')).includes(qNorm)) ||
      vnCities[0];

    return {
      key: String(best.key),
      name: String(best.name || cityQuery),
      region: best.region ? String(best.region) : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Dynamically resolves official Meta AdGeolocation city keys for Vietnam via
 * GET /v21.0/search?type=adgeolocation&location_types=["city"]&country_code=VN
 * Never uses raw lat/lng custom_locations (which Meta reverse-geocodes inaccurately).
 */
async function resolveMetaGeoLocations(
  locationChoice: string,
  radiusKmInput: number | undefined,
  accessToken: string
): Promise<{ geoLocations: Record<string, any>; resolvedGeoSummary: string }> {
  const locKey = String(locationChoice || 'hcm_20km').trim();

  if (locKey === 'vietnam') {
    return {
      geoLocations: { countries: ['VN'] },
      resolvedGeoSummary: 'Toàn quốc (Việt Nam)',
    };
  }

  if (locKey === 'hcm_all') {
    const city =
      (await searchMetaVietnamCity('Ho Chi Minh City', accessToken)) ||
      (await searchMetaVietnamCity('Ho Chi Minh', accessToken));
    if (city) {
      return {
        geoLocations: {
          cities: [{ key: city.key, radius: 40, distance_unit: 'kilometer' }],
        },
        resolvedGeoSummary: `${city.name} (+40 km)`,
      };
    }
    return {
      geoLocations: { countries: ['VN'] },
      resolvedGeoSummary: 'Việt Nam (Fallback toàn quốc)',
    };
  }

  if (locKey === 'dalat') {
    const city = await searchMetaVietnamCity('Da Lat', accessToken);
    if (city) {
      return {
        geoLocations: {
          cities: [{ key: city.key, radius: 20, distance_unit: 'kilometer' }],
        },
        resolvedGeoSummary: `${city.name} (+20 km)`,
      };
    }
    return {
      geoLocations: { countries: ['VN'] },
      resolvedGeoSummary: 'Việt Nam (Fallback toàn quốc)',
    };
  }

  if (locKey === 'vungtau') {
    const city = await searchMetaVietnamCity('Vung Tau', accessToken);
    if (city) {
      return {
        geoLocations: {
          cities: [{ key: city.key, radius: 20, distance_unit: 'kilometer' }],
        },
        resolvedGeoSummary: `${city.name} (+20 km)`,
      };
    }
    return {
      geoLocations: { countries: ['VN'] },
      resolvedGeoSummary: 'Việt Nam (Fallback toàn quốc)',
    };
  }

  if (locKey === 'bd_dn') {
    const [tdm, bienHoa] = await Promise.all([
      searchMetaVietnamCity('Thu Dau Mot', accessToken),
      searchMetaVietnamCity('Bien Hoa', accessToken),
    ]);
    const cities: Array<{ key: string; radius: number; distance_unit: 'kilometer' }> = [];
    const names: string[] = [];
    if (tdm) {
      cities.push({ key: tdm.key, radius: 20, distance_unit: 'kilometer' });
      names.push(`${tdm.name} (+20 km)`);
    }
    if (bienHoa) {
      cities.push({ key: bienHoa.key, radius: 20, distance_unit: 'kilometer' });
      names.push(`${bienHoa.name} (+20 km)`);
    }
    if (cities.length > 0) {
      return {
        geoLocations: { cities },
        resolvedGeoSummary: names.join(' & '),
      };
    }
    return {
      geoLocations: { countries: ['VN'] },
      resolvedGeoSummary: 'Việt Nam (Fallback toàn quốc)',
    };
  }

  // Default: hcm_20km
  const radiusKm = Math.max(17, Math.min(80, Number(radiusKmInput) || 20));
  const city =
    (await searchMetaVietnamCity('Ho Chi Minh City', accessToken)) ||
    (await searchMetaVietnamCity('Ho Chi Minh', accessToken));
  if (city) {
    return {
      geoLocations: {
        cities: [{ key: city.key, radius: radiusKm, distance_unit: 'kilometer' }],
      },
      resolvedGeoSummary: `${city.name} (+${radiusKm} km)`,
    };
  }

  return {
    geoLocations: { countries: ['VN'] },
    resolvedGeoSummary: 'Việt Nam (Fallback toàn quốc)',
  };
}

async function searchMetaInterest(
  query: string,
  accessToken: string
): Promise<ResolvedMetaEntity | null> {
  try {
    const url =
      `https://graph.facebook.com/${GRAPH_VERSION}/search` +
      `?type=adinterest` +
      `&q=${encodeURIComponent(query)}` +
      `&limit=5` +
      `&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(json?.data) || json.data.length === 0) return null;
    const first = json.data.find((item: any) => item?.id && item?.name);
    if (!first) return null;
    return { id: String(first.id), name: String(first.name) };
  } catch {
    return null;
  }
}

async function fetchMetaTargetingCategory(
  categoryClass: 'life_events' | 'behaviors',
  accessToken: string
): Promise<Array<{ id: string; name: string; audience_size_lower_bound?: number; audience_size_upper_bound?: number }>> {
  try {
    const url =
      `https://graph.facebook.com/${GRAPH_VERSION}/search` +
      `?type=adTargetingCategory` +
      `&class=${encodeURIComponent(categoryClass)}` +
      `&access_token=${encodeURIComponent(accessToken)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !Array.isArray(json?.data)) return [];
    return json.data.filter((item: any) => item?.id && item?.name);
  } catch {
    return [];
  }
}

/**
 * Live Meta Graph API Targeting Search for Admin UI:
 * Searches Interests (adinterest), Life Events (adTargetingCategory&class=life_events),
 * and Behaviors (adTargetingCategory&class=behaviors) in parallel.
 */
export async function searchMetaTargetingLive(query: string): Promise<{
  ok: boolean;
  results: CustomMetaTargetingItem[];
  error?: string;
}> {
  const q = query.trim();
  if (q.length < 2) {
    return { ok: true, results: [] };
  }
  const creds = await resolveMetaAdsCredentials();
  if (!creds.accessToken) {
    return {
      ok: false,
      results: [],
      error: 'Chưa cấu hình Meta Ads Access Token để tìm kiếm trực tiếp từ Meta.',
    };
  }

  try {
    const qNorm = stripVietnameseAccents(q);
    const interestUrl =
      `https://graph.facebook.com/${GRAPH_VERSION}/search` +
      `?type=adinterest` +
      `&q=${encodeURIComponent(q)}` +
      `&limit=12` +
      `&access_token=${encodeURIComponent(creds.accessToken)}`;

    const [interestRes, lifeEventsRaw, behaviorsRaw] = await Promise.all([
      fetch(interestUrl, { signal: AbortSignal.timeout(12000) })
        .then((r) => r.json().catch(() => ({})))
        .catch(() => ({})),
      fetchMetaTargetingCategory('life_events', creds.accessToken),
      fetchMetaTargetingCategory('behaviors', creds.accessToken),
    ]);

    const results: CustomMetaTargetingItem[] = [];
    const seen = new Set<string>();

    // 1. Matching Life Events (Demographics)
    for (const ev of lifeEventsRaw) {
      const nameNorm = stripVietnameseAccents(String(ev.name || ''));
      if (nameNorm.includes(qNorm) || qNorm.split(/\s+/).every((tok) => tok.length >= 2 && nameNorm.includes(tok))) {
        const key = `life_events:${ev.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            id: String(ev.id),
            name: String(ev.name),
            category: 'DEMOGRAPHICS',
            metaType: 'life_events',
            audienceSize: Number(ev.audience_size_upper_bound || ev.audience_size_lower_bound || 0) || null,
          });
        }
      }
      if (results.length >= 4) break;
    }

    // 2. Matching Behaviors
    let behCount = 0;
    for (const beh of behaviorsRaw) {
      const nameNorm = stripVietnameseAccents(String(beh.name || ''));
      if (nameNorm.includes(qNorm) || qNorm.split(/\s+/).every((tok) => tok.length >= 2 && nameNorm.includes(tok))) {
        const key = `behaviors:${beh.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            id: String(beh.id),
            name: String(beh.name),
            category: 'BEHAVIORS',
            metaType: 'behaviors',
            audienceSize: Number(beh.audience_size_upper_bound || beh.audience_size_lower_bound || 0) || null,
          });
          behCount += 1;
        }
      }
      if (behCount >= 4) break;
    }

    // 3. Matching Interests
    if (Array.isArray(interestRes?.data)) {
      for (const item of interestRes.data) {
        if (!item?.id || !item?.name) continue;
        const key = `interests:${item.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          results.push({
            id: String(item.id),
            name: String(item.name),
            category: 'INTERESTS',
            metaType: 'interests',
            audienceSize: Number(item.audience_size_upper_bound || item.audience_size_lower_bound || item.audience_size || 0) || null,
          });
        }
      }
    }

    return { ok: true, results: results.slice(0, 18) };
  } catch (err: any) {
    return {
      ok: false,
      results: [],
      error: err?.message || 'Lỗi khi tìm kiếm từ khóa Meta Targeting.',
    };
  }
}

/**
 * Resolves all 3 pillars (Demographics, Interests, Behaviors) + custom Meta items
 * into official Meta Marketing API v21.0 flexible_spec fields.
 */
async function resolveMetaDetailedTargeting(
  input: {
    demographics?: string[];
    interests?: string[];
    behaviors?: string[];
    customMetaItems?: CustomMetaTargetingItem[];
  },
  accessToken: string
): Promise<{
  interests: ResolvedMetaEntity[];
  lifeEvents: ResolvedMetaEntity[];
  behaviors: ResolvedMetaEntity[];
  relationshipStatuses: number[];
  educationStatuses: number[];
  resolvedLabels: string[];
  breakdown: {
    demographics: string[];
    interests: string[];
    behaviors: string[];
  };
}> {
  const demographicsChips = Array.isArray(input.demographics)
    ? input.demographics.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const interestChips = Array.isArray(input.interests)
    ? input.interests.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const behaviorChips = Array.isArray(input.behaviors)
    ? input.behaviors.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
  const customItems = Array.isArray(input.customMetaItems) ? input.customMetaItems : [];

  const interestMap = new Map<string, ResolvedMetaEntity>();
  const lifeEventMap = new Map<string, ResolvedMetaEntity>();
  const behaviorMap = new Map<string, ResolvedMetaEntity>();
  const relationshipSet = new Set<number>();
  const educationSet = new Set<number>();
  const demoBreakdownLabels: string[] = [];

  // Pre-seed any custom items that already carry real Meta IDs from live search
  for (const item of customItems) {
    if (!item?.id || !item?.name) continue;
    if (item.metaType === 'life_events') {
      lifeEventMap.set(item.id, { id: item.id, name: item.name });
    } else if (item.metaType === 'behaviors') {
      behaviorMap.set(item.id, { id: item.id, name: item.name });
    } else if (item.metaType === 'interests') {
      interestMap.set(item.id, { id: item.id, name: item.name });
    }
  }

  // Fetch Meta category catalogs once if needed
  const needLifeEvents =
    demographicsChips.some((c) => {
      const n = stripVietnameseAccents(c);
      return n.includes('dinh hon') || n.includes('engaged') || n.includes('su kien');
    }) ||
    interestChips.some((c) => {
      const n = stripVietnameseAccents(c);
      return n.includes('dinh hon') || n.includes('newly engaged');
    });
  const needBehaviors = behaviorChips.length > 0;

  const [lifeEventsCatalog, behaviorsCatalog] = await Promise.all([
    needLifeEvents ? fetchMetaTargetingCategory('life_events', accessToken) : Promise.resolve([]),
    needBehaviors ? fetchMetaTargetingCategory('behaviors', accessToken) : Promise.resolve([]),
  ]);

  // 1. Resolve Pillar 1: Demographics
  for (const chip of demographicsChips) {
    const norm = stripVietnameseAccents(chip);
    if (norm.includes('1 nam') || norm.includes('1 year')) {
      const hit = lifeEventsCatalog.find((e) => /newly engaged.*1\s*year/i.test(e.name));
      if (hit) lifeEventMap.set(String(hit.id), { id: String(hit.id), name: String(hit.name) });
    } else if (norm.includes('6 thang') || norm.includes('6 months')) {
      const hit = lifeEventsCatalog.find((e) => /newly engaged.*6\s*months/i.test(e.name));
      if (hit) lifeEventMap.set(String(hit.id), { id: String(hit.id), name: String(hit.name) });
    } else if (norm.includes('3 thang') || norm.includes('3 months')) {
      const hit = lifeEventsCatalog.find((e) => /newly engaged.*3\s*months/i.test(e.name));
      if (hit) lifeEventMap.set(String(hit.id), { id: String(hit.id), name: String(hit.name) });
    } else if (norm.includes('dinh hon') || norm.includes('engaged')) {
      const hits = lifeEventsCatalog
        .filter((e) => /newly engaged/i.test(e.name))
        .slice(0, 2);
      for (const h of hits) {
        lifeEventMap.set(String(h.id), { id: String(h.id), name: String(h.name) });
      }
    } else if (norm.includes('hen ho') || norm.includes('in a relationship')) {
      relationshipSet.add(2); // Meta Marketing API enum: 2 = In a relationship
      demoBreakdownLabels.push('In a relationship');
    } else if (norm.includes('dai hoc') || norm.includes('college')) {
      educationSet.add(3); // Meta Marketing API enum: 3 = College grad
      demoBreakdownLabels.push('College grad');
    }
  }

  // 2. Resolve Pillar 2: Interests (parallel Meta adinterest search)
  await Promise.all(
    interestChips.map(async (chip) => {
      const norm = stripVietnameseAccents(chip);

      if (norm.includes('dinh hon') || norm.includes('newly engaged')) {
        const hits = lifeEventsCatalog.filter((e) => /newly engaged/i.test(e.name)).slice(0, 2);
        for (const h of hits) lifeEventMap.set(String(h.id), { id: String(h.id), name: String(h.name) });
        const hit = await searchMetaInterest('Engagement', accessToken);
        if (hit) interestMap.set(hit.id, hit);
        return;
      }
      if (norm.includes('co dau') || norm === 'bride' || norm.includes('(bride)')) {
        const hit = await searchMetaInterest('Bride', accessToken);
        if (hit) interestMap.set(hit.id, hit);
        return;
      }
      if (norm.includes('vay cuoi') || norm.includes('trang phuc') || norm.includes('wedding dress')) {
        const hit = await searchMetaInterest('Wedding dress', accessToken);
        if (hit) interestMap.set(hit.id, hit);
        return;
      }
      if (
        norm.includes('tiec cuoi') ||
        norm.includes('nha hang') ||
        norm.includes('wedding reception') ||
        norm.includes('venue')
      ) {
        const hit =
          (await searchMetaInterest('Wedding reception', accessToken)) ||
          (await searchMetaInterest('Wedding', accessToken));
        if (hit) interestMap.set(hit.id, hit);
        return;
      }
      if (
        norm.includes('anh cuoi') ||
        norm.includes('pre-wedding') ||
        norm.includes('pre wedding') ||
        norm.includes('phong su cuoi') ||
        norm.includes('wedding photography')
      ) {
        const hit = await searchMetaInterest('Wedding photography', accessToken);
        if (hit) interestMap.set(hit.id, hit);
        return;
      }
      if (norm.includes('nhan cuoi') || norm.includes('trang suc') || norm.includes('wedding ring')) {
        const hit = await searchMetaInterest('Wedding ring', accessToken);
        if (hit) interestMap.set(hit.id, hit);
        return;
      }
      if (norm.includes('trang mat') || norm.includes('du lich cap doi') || norm.includes('honeymoon')) {
        const hit = await searchMetaInterest('Honeymoon', accessToken);
        if (hit) interestMap.set(hit.id, hit);
        return;
      }
      if (norm.includes('dam cuoi') || norm.includes('weddings')) {
        const hit = await searchMetaInterest('Weddings', accessToken);
        if (hit) interestMap.set(hit.id, hit);
        return;
      }

      const genericHit = await searchMetaInterest(chip, accessToken);
      if (genericHit) interestMap.set(genericHit.id, genericHit);
    })
  );

  // 3. Resolve Pillar 3: Behaviors (from Meta adTargetingCategory&class=behaviors)
  for (const chip of behaviorChips) {
    const norm = stripVietnameseAccents(chip);
    if (norm.includes('engaged shoppers') || norm.includes('mua sam tuong tac')) {
      const hit = behaviorsCatalog.find((b) => /engaged shoppers/i.test(b.name));
      if (hit) {
        behaviorMap.set(String(hit.id), { id: String(hit.id), name: String(hit.name) });
      } else {
        behaviorMap.set('6071631556783', { id: '6071631556783', name: 'Engaged Shoppers' });
      }
    } else if (norm.includes('ios') || norm.includes('thiet bi cao cap') || norm.includes('iphone')) {
      const hit =
        behaviorsCatalog.find((b) => /facebook access \(mobile\):.*ios/i.test(b.name)) ||
        behaviorsCatalog.find((b) => /owns:.*iphone/i.test(b.name)) ||
        behaviorsCatalog.find((b) => /ios/i.test(b.name));
      if (hit) {
        behaviorMap.set(String(hit.id), { id: String(hit.id), name: String(hit.name) });
      }
    } else if (norm.includes('du lich') || norm.includes('frequent travelers')) {
      const hit =
        behaviorsCatalog.find((b) => /^frequent travelers$/i.test(b.name)) ||
        behaviorsCatalog.find((b) => /frequent.*traveler/i.test(b.name));
      if (hit) {
        behaviorMap.set(String(hit.id), { id: String(hit.id), name: String(hit.name) });
      }
    }
  }

  const interests = Array.from(interestMap.values());
  const lifeEvents = Array.from(lifeEventMap.values());
  const behaviors = Array.from(behaviorMap.values());
  const relationshipStatuses = Array.from(relationshipSet.values());
  const educationStatuses = Array.from(educationSet.values());

  const demographicsSummary = [...lifeEvents.map((e) => e.name), ...demoBreakdownLabels];
  const interestsSummary = interests.map((i) => i.name);
  const behaviorsSummary = behaviors.map((b) => b.name);

  const resolvedLabels = [
    ...demographicsSummary.map((d) => `Nhân khẩu học > ${d}`),
    ...interestsSummary.map((i) => `Mối quan tâm > ${i}`),
    ...behaviorsSummary.map((b) => `Hành vi > ${b}`),
  ];

  return {
    interests,
    lifeEvents,
    behaviors,
    relationshipStatuses,
    educationStatuses,
    resolvedLabels,
    breakdown: {
      demographics: demographicsSummary,
      interests: interestsSummary,
      behaviors: behaviorsSummary,
    },
  };
}

async function cleanupOrphanMetaCampaign(campaignId: string, accessToken: string): Promise<boolean> {
  if (!campaignId || !accessToken) return false;
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
        campaignId
      )}?access_token=${encodeURIComponent(accessToken)}`,
      {
        method: 'DELETE',
        signal: AbortSignal.timeout(12000),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Safely publishes a draft campaign to Meta Marketing API v21.0 (ODAX) strictly in PAUSED status
 * across Campaign -> AdSet -> AdImage(s) -> AdCreative (Carousel 4-card or Single Hero) -> Ad.
 */
export async function publishDraftToMetaAdsPaused(
  draftId: string,
  options?: {
    activeVariant?: 'A' | 'B';
    publishMode?: 'ACTIVE_ONLY' | 'AB_BOTH';
  }
) {
  const [draft, creds] = await Promise.all([
    prisma.adCampaignDraft.findUnique({ where: { id: draftId } }),
    resolveMetaAdsCredentials(),
  ]);

  if (!draft) {
    return { ok: false, error: 'Không tìm thấy bản nháp chiến dịch.' };
  }
  if (!creds.adAccountId || !creds.accessToken) {
    return {
      ok: false,
      missingAdsPermission: true,
      error:
        'Chưa cấu hình Meta Ad Account ID (act_...) hoặc Meta Ads Access Token. Bạn có thể cấu hình ở mục Kết Nối phía trên hoặc bấm "Copy Trọn Bộ Chạy Tay" để dán vào Ads Manager.',
    };
  }
  if (!creds.fbPageId) {
    return {
      ok: false,
      error:
        'Chưa có Facebook Page ID (vui lòng cấu hình FB Page ID trong Auto-Post Fanpage hoặc biến môi trường FB_PAGE_ID).',
    };
  }

  const adAccountId = creds.adAccountId;
  const accessToken = creds.accessToken;
  const targeting = (draft.targeting as any) || {};
  const variantA = (draft.variantA as any) || {};
  const variantB = (draft.variantB as any) || {};

  // Strict Meta API v21.0 ODAX objectives
  const metaObjective =
    draft.objective === 'MESSENGER_LEADS' ||
    draft.objective === 'PAGE_FOLLOWS' ||
    draft.objective === 'CORE_POST_ENGAGEMENT'
      ? 'OUTCOME_ENGAGEMENT'
      : draft.objective === 'BRAND_AWARENESS'
      ? 'OUTCOME_AWARENESS'
      : draft.objective === 'WEBSITE_LEADS'
      ? 'OUTCOME_LEADS'
      : 'OUTCOME_TRAFFIC';

  const hasPixelForLeads = draft.objective === 'WEBSITE_LEADS' && Boolean(creds.pixelId);

  const optimizationGoal =
    draft.objective === 'MESSENGER_LEADS'
      ? 'CONVERSATIONS'
      : draft.objective === 'PAGE_FOLLOWS'
      ? 'PAGE_LIKES'
      : draft.objective === 'CORE_POST_ENGAGEMENT'
      ? 'POST_ENGAGEMENT'
      : draft.objective === 'BRAND_AWARENESS'
      ? 'REACH'
      : hasPixelForLeads
      ? 'OFFSITE_CONVERSIONS'
      : 'LINK_CLICKS';

  const destinationLink =
    draft.destinationUrl?.trim() ||
    (draft.objective === 'BRAND_AWARENESS'
      ? `${creds.baseUrl}/bo-suu-tap`
      : `${creds.baseUrl}/bang-gia`);

  // Detect Ad Account currency (default VND — zero-decimal currency: pass raw VND integer, NEVER x100)
  let accountCurrency = 'VND';
  try {
    const accRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
        adAccountId
      )}?fields=currency&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(10000) }
    );
    const accJson = await accRes.json().catch(() => ({}));
    if (accRes.ok && typeof accJson?.currency === 'string' && accJson.currency.trim()) {
      accountCurrency = accJson.currency.trim().toUpperCase();
    }
  } catch {
    // Keep VND default
  }

  const rawDailyVnd = Math.max(
    26_000,
    Math.round(draft.totalBudgetVnd / Math.max(1, draft.durationDays))
  );
  // Zero-decimal currencies (VND, JPY, KRW...) take direct integer units; USD/etc take minor units (cents)
  const metaDailyBudget = ZERO_DECIMAL_CURRENCIES.has(accountCurrency)
    ? rawDailyVnd
    : Math.max(100, Math.round((rawDailyVnd / 25_000) * 100));

  let createdMetaCampaignId: string | null = null;

  try {
    // =========================================================================
    // [Bước 1/4: Tạo Campaign] — ODAX v21.0 + is_adset_budget_sharing_enabled: false
    // =========================================================================
    const campRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(adAccountId)}/campaigns`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: draft.name,
          objective: metaObjective,
          status: 'PAUSED',
          special_ad_categories: [],
          is_adset_budget_sharing_enabled: false,
          access_token: accessToken,
        }),
        signal: AbortSignal.timeout(20000),
      }
    );
    const campData = await campRes.json().catch(() => ({}));
    if (!campRes.ok || !campData?.id) {
      const errCode = campData?.error?.code;
      const detailedErr = formatMetaGraphError('[Bước 1/4: Tạo Campaign]', campData, campRes.status);
      const missingPerm =
        errCode === 200 || errCode === 190 || /ads_management|permission|oauth/i.test(detailedErr);
      console.error('[META_ADS_STEP1_CAMPAIGN_ERROR]', JSON.stringify(campData));
      await prisma.adCampaignDraft.update({
        where: { id: draft.id },
        data: { status: 'FAILED', metaError: detailedErr },
      });
      return {
        ok: false,
        missingAdsPermission: missingPerm,
        error: detailedErr,
      };
    }
    const metaCampaignId = String(campData.id);
    createdMetaCampaignId = metaCampaignId;

    // =========================================================================
    // [Bước 2/4: Tạo AdSet] — Dynamic Meta AdGeolocation City Keys & 3-Pillar Detailed Targeting IDs
    // =========================================================================
    const locKey = String(targeting.locationKey || 'hcm_20km');
    const selectedDemographics: string[] = Array.isArray(targeting.demographics)
      ? targeting.demographics.map(String)
      : [];
    const selectedInterestChips: string[] = Array.isArray(targeting.interests)
      ? targeting.interests.map(String)
      : [];
    const selectedBehaviors: string[] = Array.isArray(targeting.behaviors)
      ? targeting.behaviors.map(String)
      : [];
    const selectedCustomMetaItems: CustomMetaTargetingItem[] = Array.isArray(targeting.customMetaItems)
      ? targeting.customMetaItems
      : [];

    const [
      { geoLocations, resolvedGeoSummary },
      detailedTargeting,
    ] = await Promise.all([
      resolveMetaGeoLocations(locKey, targeting.radiusKm, accessToken),
      resolveMetaDetailedTargeting(
        {
          demographics: selectedDemographics,
          interests: selectedInterestChips,
          behaviors: selectedBehaviors,
          customMetaItems: selectedCustomMetaItems,
        },
        accessToken
      ),
    ]);

    const resolvedAgeMin = Math.max(18, Math.min(65, Number(targeting.ageMin) || 24));
    const resolvedAgeMax = Math.max(resolvedAgeMin, Math.min(65, Number(targeting.ageMax) || 34));
    // Enforce Meta v21.0 rule: if age_max < 65, disable advantage_audience (0) so Meta honors exact age_max
    const effectiveAdvantageAudience =
      resolvedAgeMax < 65 ? 0 : targeting.advantageAudience !== false ? 1 : 0;

    const enableInstagram = Boolean(targeting.enableInstagram);
    const placementSummary = enableInstagram
      ? 'Facebook & Instagram (Feed, Reels, Story)'
      : 'Chỉ Facebook (Feed, Reels, Story)';

    const metaTargeting: Record<string, any> = {
      age_min: resolvedAgeMin,
      age_max: effectiveAdvantageAudience === 1 ? 65 : resolvedAgeMax,
      geo_locations: geoLocations,
      publisher_platforms: enableInstagram ? ['facebook', 'instagram'] : ['facebook'],
      facebook_positions: ['feed', 'facebook_reels', 'story'],
      ...(enableInstagram ? { instagram_positions: ['stream', 'reels', 'story'] } : {}),
      targeting_automation: {
        advantage_audience: effectiveAdvantageAudience,
      },
    };
    const flexibleSpecEntry: Record<string, any> = {};
    if (detailedTargeting.interests.length > 0) {
      flexibleSpecEntry.interests = detailedTargeting.interests;
    }
    if (detailedTargeting.lifeEvents.length > 0) {
      flexibleSpecEntry.life_events = detailedTargeting.lifeEvents;
    }
    if (detailedTargeting.behaviors.length > 0) {
      flexibleSpecEntry.behaviors = detailedTargeting.behaviors;
    }
    if (detailedTargeting.relationshipStatuses.length > 0) {
      flexibleSpecEntry.relationship_statuses = detailedTargeting.relationshipStatuses;
    }
    if (detailedTargeting.educationStatuses.length > 0) {
      flexibleSpecEntry.education_statuses = detailedTargeting.educationStatuses;
    }
    if (Object.keys(flexibleSpecEntry).length > 0) {
      metaTargeting.flexible_spec = [flexibleSpecEntry];
    }
    if (targeting.gender === 'FEMALE') {
      metaTargeting.genders = [2];
    } else if (targeting.gender === 'MALE') {
      metaTargeting.genders = [1];
    }

    const adSetPayload: Record<string, any> = {
      name: `${draft.name} — ${targeting.location || 'TP.HCM'} (${metaTargeting.age_min}-${metaTargeting.age_max})`,
      campaign_id: metaCampaignId,
      daily_budget: metaDailyBudget,
      billing_event: 'IMPRESSIONS',
      optimization_goal: optimizationGoal,
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      targeting: metaTargeting,
      status: 'PAUSED',
      access_token: accessToken,
    };

    if (draft.objective === 'MESSENGER_LEADS') {
      adSetPayload.destination_type = 'MESSENGER';
      adSetPayload.promoted_object = { page_id: creds.fbPageId };
    } else if (
      draft.objective === 'BRAND_AWARENESS' ||
      draft.objective === 'PAGE_FOLLOWS' ||
      draft.objective === 'CORE_POST_ENGAGEMENT'
    ) {
      adSetPayload.promoted_object = { page_id: creds.fbPageId };
    } else if (hasPixelForLeads) {
      adSetPayload.destination_type = 'WEBSITE';
      adSetPayload.promoted_object = {
        pixel_id: creds.pixelId,
        custom_event_type: 'LEAD',
      };
    } else {
      adSetPayload.destination_type = 'WEBSITE';
    }

    const adSetRes = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(adAccountId)}/adsets`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adSetPayload),
        signal: AbortSignal.timeout(20000),
      }
    );
    const adSetData = await adSetRes.json().catch(() => ({}));
    if (!adSetRes.ok || !adSetData?.id) {
      const detailedErr = formatMetaGraphError('[Bước 2/4: Tạo AdSet]', adSetData, adSetRes.status);
      console.error('[META_ADS_STEP2_ADSET_ERROR]', JSON.stringify(adSetData));
      // Cleanup orphan Campaign so Meta Ads Manager has zero empty trash campaigns
      const cleaned = await cleanupOrphanMetaCampaign(metaCampaignId, accessToken);
      await prisma.adCampaignDraft.update({
        where: { id: draft.id },
        data: { status: 'FAILED', metaCampaignId: null, metaAdSetId: null, metaError: detailedErr },
      });
      return {
        ok: false,
        error: `${detailedErr}${cleaned ? ' (Đã tự động xóa Campaign rỗng vừa tạo trên Meta Ads Manager.)' : ''}`,
      };
    }
    const metaAdSetId = String(adSetData.id);

    // =========================================================================
    // [Bước 3/4: Chuẩn bị Ảnh (gồm Ảnh #1 thiết kế Editorial Offer Overlay nếu bật) & Upload]
    // =========================================================================
    const targetObjectStoryId =
      typeof targeting.targetObjectStoryId === 'string' && targeting.targetObjectStoryId.trim()
        ? targeting.targetObjectStoryId.trim()
        : null;
    const isDirectExistingPostEngagement =
      draft.objective === 'CORE_POST_ENGAGEMENT' && Boolean(targetObjectStoryId);

    const selectedUrls = (draft.imageUrls || []).filter(Boolean).slice(0, 4);
    const adFormatMode: AdFormatMode =
      draft.objective === 'PAGE_FOLLOWS'
        ? 'CAROUSEL_DARK_POST'
        : targeting.adFormatMode === 'CAROUSEL_DARK_POST'
          ? 'CAROUSEL_DARK_POST'
          : 'REELS_PUBLIC_POST';
    const heroOverlayConfig: HeroOverlayConfig | null = targeting.heroOverlay || null;
    const hasHeroOverlay = Boolean(
      heroOverlayConfig && heroOverlayConfig.template && heroOverlayConfig.template !== 'PURE_PHOTO'
    );

    const preparedBuffers = await Promise.all(
      selectedUrls.map(async (rawUrl, idx) => {
        const rawBuf = await loadAdImageBuffer(rawUrl, creds.baseUrl);
        if (!rawBuf) return { rawUrl, buffer: null as Buffer | null };
        if (idx === 0 && hasHeroOverlay && heroOverlayConfig) {
          try {
            const composited = await compositeHeroOfferOverlay(rawBuf, heroOverlayConfig);
            return { rawUrl, buffer: composited };
          } catch (overlayErr) {
            console.warn('[ADS_COPILOT_OVERLAY_FALLBACK]', overlayErr);
            return { rawUrl, buffer: rawBuf };
          }
        }
        return { rawUrl, buffer: rawBuf };
      })
    );

    const uploadedPhotos =
      adFormatMode === 'CAROUSEL_DARK_POST'
        ? await Promise.all(
            preparedBuffers.map(async ({ rawUrl, buffer }) => {
              const hash = await uploadImageToMetaAdAccount(
                adAccountId,
                accessToken,
                rawUrl,
                creds.baseUrl,
                buffer
              );
              const absoluteUrl = rawUrl.startsWith('http')
                ? rawUrl
                : `${creds.baseUrl}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
              return { rawUrl, absoluteUrl, hash };
            })
          )
        : [];

    // For REELS_PUBLIC_POST, upload all 4 photos unpublished to Fanpage to obtain attached_media IDs
    let pageMediaFbIds: string[] = [];
    let resolvedPageToken = '';
    if (adFormatMode === 'REELS_PUBLIC_POST' && !isDirectExistingPostEngagement) {
      const tokenRes = await resolvePageAccessToken(creds.fbPageId, creds.fbPageToken || accessToken);
      if (!tokenRes.ok || !tokenRes.effectiveToken) {
        const cleaned = await cleanupOrphanMetaCampaign(metaCampaignId, accessToken);
        const errMsg = `[Bước 3/4: Lấy Page Access Token] ${tokenRes.error || 'Không thể lấy Page Token cho Fanpage.'}${cleaned ? ' (Đã tự động xóa Campaign rỗng vừa tạo.)' : ''}`;
        await prisma.adCampaignDraft.update({
          where: { id: draft.id },
          data: { status: 'FAILED', metaCampaignId: null, metaAdSetId: null, metaError: errMsg },
        });
        return { ok: false, error: errMsg };
      }
      resolvedPageToken = tokenRes.effectiveToken;

      for (let i = 0; i < preparedBuffers.length; i++) {
        const item = preparedBuffers[i];
        if (!item.buffer) continue;
        const up = await uploadPhotoBufferToFacebookPage(
          creds.fbPageId,
          resolvedPageToken,
          item.buffer,
          `plusmoments-ad-${i + 1}.jpg`
        );
        if (!up.mediaFbid) {
          const cleaned = await cleanupOrphanMetaCampaign(metaCampaignId, accessToken);
          const errMsg = `${up.error || '[Bước 3/4: Upload ảnh lên Fanpage] Thất bại.'}${cleaned ? ' (Đã tự động xóa Campaign rỗng vừa tạo.)' : ''}`;
          await prisma.adCampaignDraft.update({
            where: { id: draft.id },
            data: { status: 'FAILED', metaCampaignId: null, metaAdSetId: null, metaError: errMsg },
          });
          return { ok: false, error: errMsg };
        }
        pageMediaFbIds.push(up.mediaFbid);
      }
    }

    const isCarousel = adFormatMode === 'CAROUSEL_DARK_POST' && uploadedPhotos.length >= 2;
    const formatLabel =
      adFormatMode === 'REELS_PUBLIC_POST'
        ? `Reels Công Khai ${pageMediaFbIds.length} Ảnh (object_story_id${hasHeroOverlay ? ' + Typography Offer' : ''})`
        : isCarousel
        ? `Carousel ${uploadedPhotos.length} thẻ ảnh${hasHeroOverlay ? ' + Typography Offer' : ''}`
        : 'Ảnh đơn (Single Hero Image)';

    // =========================================================================
    // [Bước 4/4: Tạo AdCreative & Ad (REELS_PUBLIC_POST object_story_id hoặc CAROUSEL_DARK_POST, STRICTLY PAUSED)]
    // =========================================================================
    const activeVariantKey: 'A' | 'B' = options?.activeVariant === 'B' ? 'B' : 'A';
    const publishMode: 'ACTIVE_ONLY' | 'AB_BOTH' =
      options?.publishMode === 'AB_BOTH' ? 'AB_BOTH' : 'ACTIVE_ONLY';

    const allVariants = [
      { key: 'A' as const, data: variantA },
      { key: 'B' as const, data: variantB },
    ];
    const variants =
      publishMode === 'ACTIVE_ONLY'
        ? allVariants.filter((v) => v.key === activeVariantKey)
        : [
            ...allVariants.filter((v) => v.key === activeVariantKey),
            ...allVariants.filter((v) => v.key !== activeVariantKey),
          ];

    const createdAdIds: string[] = [];
    const publishedVariantLabels: string[] = [];
    let publishedCarouselCards: CarouselCardCopy[] = [];
    let publishedStoryId: string | null = null;
    const step4Errors: string[] = [];

    for (const v of variants) {
      if (!v.data?.primaryText) continue;
      const isMessengerDestination = adSetPayload.destination_type === 'MESSENGER';
      const effectiveCtaType = isMessengerDestination
        ? 'MESSAGE_PAGE'
        : normalizeMetaCtaType(draft.objective, v.data.cta);
      const messengerDestinationUrl = `https://m.me/${creds.fbPageId}`;
      const adLink = isMessengerDestination ? messengerDestinationUrl : destinationLink;

      let creativePayload: Record<string, any>;

      if (isDirectExistingPostEngagement && targetObjectStoryId) {
        publishedStoryId = targetObjectStoryId;
        creativePayload = {
          name: `${draft.name} - Core Post Engagement`,
          object_story_id: targetObjectStoryId,
          access_token: accessToken,
        };
      } else if (draft.objective === 'PAGE_FOLLOWS') {
        const heroPhoto = uploadedPhotos[0];
        creativePayload = {
          name: `${draft.name} - Page Follows (${v.key})`,
          object_story_spec: {
            page_id: creds.fbPageId,
            link_data: {
              message: v.data.primaryText,
              link: `https://www.facebook.com/${creds.fbPageId}`,
              ...(heroPhoto?.hash ? { image_hash: heroPhoto.hash } : {}),
              call_to_action: {
                type: 'LIKE_PAGE',
                value: { page: creds.fbPageId },
              },
            },
          },
          access_token: accessToken,
        };
      } else if (adFormatMode === 'REELS_PUBLIC_POST') {
        const postRes = await createPublicReelsFeedPost({
          pageId: creds.fbPageId,
          pageAccessToken: resolvedPageToken,
          message: v.data.primaryText,
          mediaFbIds: pageMediaFbIds,
          isMessenger: isMessengerDestination,
          ctaType: effectiveCtaType,
          destinationLink,
        });
        if (!postRes.storyId) {
          step4Errors.push(postRes.error || `[Bước 4/4: Đăng bài công khai ${v.key}] Không tạo được bài viết Fanpage.`);
          continue;
        }
        if (!publishedStoryId) publishedStoryId = postRes.storyId;

        creativePayload = {
          name: `${draft.name} — Creative ${v.key} (Reels Multi-Photo)`,
          object_story_id: postRes.storyId,
          access_token: accessToken,
        };
      } else {
        const ctaObject = isMessengerDestination
          ? {
              type: 'MESSAGE_PAGE' as const,
              value: { app_destination: 'MESSENGER' as const },
            }
          : {
              type: effectiveCtaType,
              value: { link: destinationLink },
            };

        const linkData: Record<string, any> = {
          message: v.data.primaryText,
          link: adLink,
          call_to_action: ctaObject,
        };

        if (isCarousel) {
          const childAttachments = uploadedPhotos.map((photo, idx) => {
            const card = Array.isArray(v.data.carouselCards) ? v.data.carouselCards[idx] : undefined;
            const safeCardHeadline = String(
              card?.headline ||
                DEFAULT_CAROUSEL_CARDS[idx]?.headline ||
                v.data.headline ||
                'PlusMoments — Phóng Sự Cưới'
            )
              .trim()
              .slice(0, 60);
            const safeCardDescription = String(
              card?.description ||
                DEFAULT_CAROUSEL_CARDS[idx]?.description ||
                v.data.description ||
                'Phóng sự cưới tự nhiên chuẩn điện ảnh'
            )
              .trim()
              .slice(0, 80);

            return {
              ...(photo.hash ? { image_hash: photo.hash } : { picture: photo.absoluteUrl }),
              name: safeCardHeadline || DEFAULT_CAROUSEL_CARDS[idx]?.headline || 'PlusMoments — Phóng Sự Cưới',
              description: safeCardDescription || 'Phóng sự cưới tự nhiên chuẩn điện ảnh',
              link: adLink,
              call_to_action: isMessengerDestination
                ? {
                    type: 'MESSAGE_PAGE',
                    value: {
                      app_destination: 'MESSENGER',
                    },
                  }
                : {
                    type: effectiveCtaType,
                    value: {
                      link: destinationLink,
                    },
                  },
            };
          });

          if (childAttachments.some((item) => !item.name || item.name.trim().length === 0)) {
            step4Errors.push(`[Bước 4/4: Tạo AdCreative ${v.key}] Thiếu tiêu đề (name) cho ít nhất 1 thẻ Carousel.`);
            continue;
          }

          linkData.name = childAttachments[0].name;
          linkData.description = childAttachments[0].description;
          linkData.child_attachments = childAttachments;
          linkData.multi_share_optimized = false;
          linkData.multi_share_end_card = false;

          if (publishedCarouselCards.length === 0) {
            publishedCarouselCards = childAttachments.map((item, idx) => ({
              cardIndex: idx + 1,
              headline: item.name,
              description: item.description,
            }));
          }
        } else {
          linkData.name = v.data.headline || draft.name;
          linkData.description = v.data.description || 'PlusMoments — Wedding Pictures & Films';
          const single = uploadedPhotos[0];
          if (single?.hash) {
            linkData.image_hash = single.hash;
          } else if (single?.absoluteUrl) {
            linkData.picture = single.absoluteUrl;
          }
        }

        creativePayload = {
          name: `${draft.name} — Creative ${v.key} (${isCarousel ? 'Carousel' : 'Single'})`,
          object_story_spec: {
            page_id: creds.fbPageId,
            ...(enableInstagram && creds.instagramActorId
              ? { instagram_actor_id: creds.instagramActorId }
              : {}),
            link_data: linkData,
          },
          access_token: accessToken,
        };
      }

      const creativeRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(adAccountId)}/adcreatives`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(creativePayload),
          signal: AbortSignal.timeout(20000),
        }
      );
      const creativeData = await creativeRes.json().catch(() => ({}));
      if (!creativeRes.ok || !creativeData?.id) {
        const cErr = formatMetaGraphError(
          `[Bước 4/4: Tạo AdCreative ${v.key}]`,
          creativeData,
          creativeRes.status
        );
        console.warn('[META_ADS_CREATIVE_ERROR]', cErr);
        step4Errors.push(cErr);
        continue;
      }

      const adRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(adAccountId)}/ads`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `${draft.name} — Biến thể ${v.key}`,
            adset_id: metaAdSetId,
            creative: { creative_id: String(creativeData.id) },
            status: 'PAUSED',
            access_token: accessToken,
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      const adData = await adRes.json().catch(() => ({}));
      if (adRes.ok && adData?.id) {
        createdAdIds.push(String(adData.id));
        publishedVariantLabels.push(`Biến thể ${v.key}`);
      } else {
        const aErr = formatMetaGraphError(`[Bước 4/4: Tạo Ad ${v.key}]`, adData, adRes.status);
        console.warn('[META_ADS_AD_ERROR]', aErr);
        step4Errors.push(aErr);
      }
    }

    if (createdAdIds.length === 0 && step4Errors.length > 0) {
      const cleaned = await cleanupOrphanMetaCampaign(metaCampaignId, accessToken);
      const combinedErr = `${step4Errors[0]}${cleaned ? ' (Đã tự động xóa Campaign rỗng vừa tạo trên Meta Ads Manager.)' : ''}`;
      await prisma.adCampaignDraft.update({
        where: { id: draft.id },
        data: {
          status: 'FAILED',
          metaCampaignId: null,
          metaAdSetId: null,
          metaAdIds: [],
          metaError: combinedErr,
        },
      });
      return {
        ok: false,
        error: combinedErr,
      };
    }

    const enrichedTargeting = {
      ...targeting,
      publishedStoryId,
      adFormatMode,
      targetingSummary: `${resolvedGeoSummary} • ${metaTargeting.age_min}–${metaTargeting.age_max} tuổi • ${placementSummary}`,
    };

    // Always isolate each published campaign as a distinct DB record (never overwrite an already pushed campaign)
    const updatedDraft =
      draft.status === 'PUSHED_PAUSED'
        ? await prisma.adCampaignDraft.create({
            data: {
              name: draft.name,
              objective: draft.objective,
              totalBudgetVnd: draft.totalBudgetVnd,
              durationDays: draft.durationDays,
              dailyBudgetVnd: draft.dailyBudgetVnd,
              packageId: draft.packageId,
              packageName: draft.packageName,
              destinationUrl: draft.destinationUrl,
              imageUrls: draft.imageUrls,
              targeting: enrichedTargeting as any,
              variantA: draft.variantA as any,
              variantB: draft.variantB as any,
              icebreakers: draft.icebreakers,
              aiAdvice: draft.aiAdvice,
              status: 'PUSHED_PAUSED',
              metaCampaignId,
              metaAdSetId,
              metaAdIds: createdAdIds,
              metaError: null,
            },
          })
        : await prisma.adCampaignDraft.update({
            where: { id: draft.id },
            data: {
              status: 'PUSHED_PAUSED',
              targeting: enrichedTargeting as any,
              metaCampaignId,
              metaAdSetId,
              metaAdIds: createdAdIds,
              metaError: null,
            },
          });

    return {
      ok: true,
      draft: updatedDraft,
      metaCampaignId,
      metaAdSetId,
      metaAdIds: createdAdIds,
      publishSummary: {
        metaCampaignId,
        metaAdSetId,
        geoSummary: resolvedGeoSummary,
        resolvedGeoSummary,
        resolvedInterests: detailedTargeting.resolvedLabels,
        resolvedTargetingBreakdown: detailedTargeting.breakdown,
        placementSummary,
        enableInstagram,
        ageRange: `${metaTargeting.age_min}–${metaTargeting.age_max} tuổi`,
        formatLabel,
        adFormatMode,
        publishedStoryId,
        publishedVariants: publishedVariantLabels,
        publishedCarouselCards,
      },
    };
  } catch (err: any) {
    if (createdMetaCampaignId) {
      await cleanupOrphanMetaCampaign(createdMetaCampaignId, accessToken);
    }
    const msg = err?.message || 'Lỗi mạng khi đẩy chiến dịch lên Meta Marketing API.';
    await prisma.adCampaignDraft.update({
      where: { id: draft.id },
      data: { status: 'FAILED', metaCampaignId: null, metaAdSetId: null, metaError: msg },
    });
    return { ok: false, error: msg };
  }
}

export async function fetchMetaAdCampaignInsights(): Promise<{
  ok: boolean;
  campaigns: MetaCampaignInsightRow[];
  error?: string;
  missingAdsPermission?: boolean;
}> {
  const creds = await resolveMetaAdsCredentials();
  if (!creds.adAccountId || !creds.accessToken) {
    return {
      ok: false,
      campaigns: [],
      error: 'Chưa cấu hình Meta Ad Account ID hoặc Access Token.',
    };
  }

  try {
    const fields =
      'id,name,status,objective,daily_budget,created_time,insights.date_preset(last_30d){spend,impressions,clicks,ctr,actions}';
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
      creds.adAccountId
    )}/campaigns?fields=${encodeURIComponent(fields)}&limit=20&access_token=${encodeURIComponent(
      creds.accessToken
    )}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(18000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      const code = data?.error?.code;
      const msg = data?.error?.message || `HTTP ${res.status}`;
      return {
        ok: false,
        campaigns: [],
        missingAdsPermission: code === 200 || code === 190 || /ads_read|permission/i.test(msg),
        error: `${code ? `(#${code}) ` : ''}${msg}`,
      };
    }

    const rows: MetaCampaignInsightRow[] = (Array.isArray(data.data) ? data.data : []).map(
      (c: any) => {
        const insight = c.insights?.data?.[0] || {};
        const actions: any[] = Array.isArray(insight.actions) ? insight.actions : [];
        const messages = actions
          .filter((a) =>
            String(a.action_type || '').includes('onsite_conversion.messaging_conversation_started_7d')
          )
          .reduce((sum, a) => sum + Number(a.value || 0), 0);
        const leads = actions
          .filter((a) => a.action_type === 'lead' || a.action_type === 'onsite_conversion.lead_grouped')
          .reduce((sum, a) => sum + Number(a.value || 0), 0);
        const spend = Number(insight.spend || 0);
        const results = messages + leads;

        return {
          id: String(c.id),
          name: String(c.name || 'Chiến dịch không tên'),
          status: String(c.status || 'PAUSED'),
          objective: String(c.objective || ''),
          dailyBudget: Number(c.daily_budget || 0),
          createdTime: c.created_time || undefined,
          spend,
          impressions: Number(insight.impressions || 0),
          clicks: Number(insight.clicks || 0),
          ctr: Number(insight.ctr || 0),
          messages,
          leads,
          results,
          costPerResult: results > 0 ? Math.round(spend / results) : null,
        };
      }
    );

    return { ok: true, campaigns: rows };
  } catch (err: any) {
    return {
      ok: false,
      campaigns: [],
      error: err?.message || 'Lỗi kết nối Meta Insights API.',
    };
  }
}

export async function analyzeCampaignPerformanceWithGemini(
  campaigns: MetaCampaignInsightRow[]
): Promise<{
  summary: string;
  winners: string[];
  pauseRecommendations: string[];
  creativeActions: string[];
  model: string;
}> {
  const metricsText =
    campaigns.length > 0
      ? campaigns
          .map(
            (c, i) =>
              `${i + 1}. "${c.name}" | status=${c.status} | spend=${c.spend} | impressions=${c.impressions} | clicks=${c.clicks} | CTR=${c.ctr.toFixed(2)}% | messages=${c.messages} | leads=${c.leads} | costPerResult=${c.costPerResult ?? 'N/A'}`
          )
          .join('\n')
      : 'Chưa có chiến dịch nào có chi tiêu trên tài khoản quảng cáo.';

  const systemInstruction = `Bạn là Chuyên gia Tối ưu Quảng cáo Facebook/Instagram (Performance Marketing) cho Studio Cưới cao cấp PlusMoments (TP.HCM).
Dựa trên số liệu thực tế từ Meta Insights API, hãy phân tích ngắn gọn, sắc bén bằng tiếng Việt:
- Đánh giá ngưỡng chi phí chuẩn ngành cưới TP.HCM: tin nhắn dưới 45.000đ là tốt, trên 60.000đ/tin nhắn hoặc CTR < 1.2% sau 48 giờ là cảnh báo cần tắt hoặc đổi ảnh bìa đầu tiên.
- Chỉ đích danh tên chiến dịch đang hiệu quả (winners), tên chiến dịch vượt ngưỡng cần tắt (pauseRecommendations), và hành động sáng tạo cụ thể (creativeActions: khi nào đổi ảnh đầu tiên, đổi Hook dòng 1, hoặc giữ nguyên ngân sách để không phá Learning Phase).`;

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      summary: { type: 'STRING' },
      winners: { type: 'ARRAY', items: { type: 'STRING' } },
      pauseRecommendations: { type: 'ARRAY', items: { type: 'STRING' } },
      creativeActions: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    required: ['summary', 'winners', 'pauseRecommendations', 'creativeActions'],
  };

  const { parsed, model } = await callGeminiJson({
    systemInstruction,
    userPrompt: `SỐ LIỆU META ADS INSIGHTS THỰC TẾ (30 NGÀY GẦN NHẤT):\n${metricsText}\n\nHãy phân tích và trả về JSON đề xuất tối ưu.`,
    responseSchema,
    maxOutputTokens: 2048,
  });

  return {
    summary: String(parsed.summary || '').trim(),
    winners: Array.isArray(parsed.winners) ? parsed.winners.map(String) : [],
    pauseRecommendations: Array.isArray(parsed.pauseRecommendations)
      ? parsed.pauseRecommendations.map(String)
      : [],
    creativeActions: Array.isArray(parsed.creativeActions)
      ? parsed.creativeActions.map(String)
      : [],
    model,
  };
}
