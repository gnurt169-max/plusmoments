import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';

const GRAPH_VERSION = 'v21.0';
const DEFAULT_BASE_URL = 'https://plusmoments.vn';

export type AdsObjectiveKey = 'MESSENGER_LEADS' | 'WEBSITE_TRAFFIC' | 'WEBSITE_LEADS';

export interface AdsTargetingConfig {
  ageMin: number;
  ageMax: number;
  location: string;
  radiusKm: number;
  interests: string[];
  placements: string[];
  excludedPlacements?: string[];
}

export interface AdVariantCopy {
  label: string;
  primaryText: string;
  headline: string;
  description: string;
  cta: string;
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
  const fbPageId = (
    socialConfig?.fbPageId?.trim() ||
    process.env.FB_PAGE_ID?.trim() ||
    ''
  );
  const baseUrl = (
    setting?.canonicalBaseUrl?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    DEFAULT_BASE_URL
  ).replace(/\/+$/, '');

  return {
    adAccountId,
    accessToken,
    pixelId,
    fbPageId,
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
}) {
  const { setting } = await resolveMetaAdsCredentials();
  const apiKey = (setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || '');
  if (!apiKey) {
    throw new Error('Chưa cấu hình Gemini API Key trong Cài đặt Admin hoặc biến môi trường .env.');
  }

  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();
  const candidateModels = [
    preferredModel,
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
    'gemini-2.5-flash',
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  let lastErr = '';
  for (const modelName of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const invoke = async (disableThinking: boolean) => {
      const generationConfig: Record<string, any> = {
        temperature: 0.65,
        maxOutputTokens: params.maxOutputTokens || 2048,
        responseMimeType: 'application/json',
      };
      if (params.responseSchema) {
        generationConfig.responseSchema = params.responseSchema;
      }
      if (disableThinking) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(22000),
        body: JSON.stringify({
          system_instruction: { parts: [{ text: params.systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
          generationConfig,
        }),
      });
      const payload = await res.json().catch(() => null);
      return { res, payload };
    };

    try {
      let { res, payload } = await invoke(true);
      if (
        !res.ok &&
        res.status === 400 &&
        JSON.stringify(payload || '').toLowerCase().includes('thinking')
      ) {
        ({ res, payload } = await invoke(false));
      }

      if (!res.ok) {
        lastErr = `${modelName}: ${payload?.error?.message || `HTTP ${res.status}`}`;
        continue;
      }

      const parts: any[] = payload?.candidates?.[0]?.content?.parts || [];
      const rawText = parts
        .filter((p) => !p?.thought && typeof p?.text === 'string')
        .map((p) => p.text)
        .join('\n')
        .trim();

      const cleaned = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      return { parsed, model: modelName };
    } catch (err: any) {
      lastErr = `${modelName}: ${err?.message || 'Parse/Network error'}`;
    }
  }

  throw new Error(`Không thể gọi Gemini AI lúc này (${lastErr || 'Unknown error'}).`);
}

export async function generateAiAdCampaignPlan(input: {
  objective: AdsObjectiveKey;
  totalBudgetVnd: number;
  durationDays: number;
  packageId?: string | null;
  customNote?: string | null;
  imageCount: number;
}): Promise<{ plan: GeneratedAdCampaignPlan; model: string; packageName: string }> {
  const [pkg, creds] = await Promise.all([
    input.packageId
      ? prisma.servicePackage.findUnique({
          where: { id: input.packageId },
          select: { id: true, name: true, slug: true, category: true, subtitle: true, price: true, inclusions: true },
        })
      : Promise.resolve(null),
    resolveMetaAdsCredentials(),
  ]);

  const dailyBudget = Math.max(25_000, Math.round(input.totalBudgetVnd / Math.max(1, input.durationDays)));
  const objectiveLabel =
    input.objective === 'MESSENGER_LEADS'
      ? 'Nhắn Tin Tư Vấn (Messenger Leads)'
      : input.objective === 'WEBSITE_TRAFFIC'
      ? 'Lưu Lượng Truy Cập Web (/bo-suu-tap, /bang-gia)'
      : 'Chuyển Đổi Đặt Lịch (Website Leads)';

  const defaultCta =
    input.objective === 'MESSENGER_LEADS'
      ? 'Gửi tin nhắn'
      : input.objective === 'WEBSITE_TRAFFIC'
      ? 'Tìm hiểu thêm'
      : 'Đặt lịch ngay';

  const packageContext = pkg
    ? `Gói trọng tâm: ${pkg.name} (${pkg.category}) — ${pkg.subtitle || ''} — Hạng mục: ${(pkg.inclusions || '').slice(0, 350)}`
    : 'Concept trọng tâm: Phóng sự cưới & Pre-Wedding phong cách điện ảnh tự nhiên PlusMoments';

  const systemInstruction = `Bạn là Senior Performance Marketing & Creative Director của thương hiệu chụp ảnh/quay phim cưới cao cấp PlusMoments — Wedding Pictures & Films (TP. Hồ Chí Minh, plusmoments.vn).

KỶ LUẬT THƯƠNG HIỆU HAUTE COUTURE (BẮT BUỘC):
1. TUYỆT ĐỐI KHÔNG dùng ngôn từ khuyến mãi đại trà rẻ tiền ("giảm giá 2 triệu", "sale sốc", "chốt đơn ngay kẻo lỡ", "giá siêu rẻ").
2. Giọng văn ấm áp, giàu cảm xúc điện ảnh, tôn vinh khoảnh khắc tự nhiên & ánh sáng tinh tế.
3. Targeting mặc định tối ưu cho cặp đôi chuẩn bị cưới tại TP.HCM: Độ tuổi 24–34, TP. Hồ Chí Minh bán kính 20km, sở thích chuẩn (Mới đính hôn, Váy cưới, Tiệc cưới, Studio chụp ảnh cưới), vị trí hiển thị CHỈ chọn Facebook Feed, Instagram Feed, Instagram Reels (loại bỏ hoàn toàn Audience Network).
4. Tạo đúng 2 biến thể quảng cáo A/B Test khác biệt rõ góc tiếp cận:
   - Biến thể A ("Album 4 Ảnh Cảm Xúc"): mở đầu bằng 1 lát cắt cảm xúc chân thật từ bộ ảnh, ngắn gọn thoáng mắt (3–4 đoạn ngắn), dẫn dắt nhẹ nhàng tới CTA "${defaultCta}".
   - Biến thể B ("Storytelling / Khung Giờ Vàng"): kể câu chuyện ánh sáng/hậu trường tạo nên khung hình cưới bền vững 10 năm sau, khơi gợi cặp đôi nhắn tin nhận Catalog riêng.
5. Tạo đúng 3 câu hỏi mở đầu Messenger (Icebreakers) ngắn gọn, tự nhiên để cô dâu chú rể chạm 1 lần hỏi bảng giá & lịch trống ngay.
6. Đưa ra lời khuyên phân bổ ngân sách sắc bén dựa trên tổng ngân sách ${input.totalBudgetVnd.toLocaleString('vi-VN')}đ trong ${input.durationDays} ngày (~${dailyBudget.toLocaleString('vi-VN')}đ/ngày).`;

  const userPrompt = `THÔNG SỐ CHIẾN DỊCH CẦN LẬP KẾ HOẠCH:
- Mục tiêu: ${objectiveLabel}
- Tổng ngân sách: ${input.totalBudgetVnd.toLocaleString('vi-VN')} VNĐ trong ${input.durationDays} ngày (~${dailyBudget.toLocaleString('vi-VN')} VNĐ/ngày)
- Số ảnh đã chọn từ Kho Media: ${input.imageCount} ảnh
- ${packageContext}
- Địa chỉ Studio: ${creds.setting?.studioAddress || '31 Hùng Vương, Phường An Đông, TP.HCM'} • Hotline/Zalo: ${creds.setting?.hotlineDisplay || '0903.768.871'}
${input.customNote?.trim() ? `- Ghi chú thêm từ Admin: ${input.customNote.trim()}` : ''}

Hãy trả về JSON chuẩn theo schema.`;

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      campaignName: { type: 'STRING' },
      budgetAdvice: { type: 'STRING' },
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
        },
        required: ['label', 'primaryText', 'headline', 'description', 'cta'],
      },
      variantB: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          primaryText: { type: 'STRING' },
          headline: { type: 'STRING' },
          description: { type: 'STRING' },
          cta: { type: 'STRING' },
        },
        required: ['label', 'primaryText', 'headline', 'description', 'cta'],
      },
      icebreakers: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    required: ['campaignName', 'budgetAdvice', 'targeting', 'variantA', 'variantB', 'icebreakers'],
  };

  const { parsed, model } = await callGeminiJson({
    systemInstruction,
    userPrompt,
    responseSchema,
    maxOutputTokens: 2048,
  });

  const plan: GeneratedAdCampaignPlan = {
    campaignName: String(
      parsed.campaignName || `PlusMoments — ${pkg?.name || 'Phóng Sự Cưới'} (${objectiveLabel})`
    ).trim(),
    budgetAdvice: String(
      parsed.budgetAdvice ||
        `Với ngân sách ~${dailyBudget.toLocaleString('vi-VN')}đ/ngày, khuyến nghị gom vào 1 Ad Set duy nhất chạy song song 2 biến thể A/B để thuật toán Meta tối ưu chi phí mỗi tin nhắn trong 48 giờ đầu.`
    ).trim(),
    targeting: {
      ageMin: Number(parsed.targeting?.ageMin) || 24,
      ageMax: Number(parsed.targeting?.ageMax) || 34,
      location: String(parsed.targeting?.location || 'TP. Hồ Chí Minh').trim(),
      radiusKm: Number(parsed.targeting?.radiusKm) || 20,
      interests:
        Array.isArray(parsed.targeting?.interests) && parsed.targeting.interests.length > 0
          ? parsed.targeting.interests.map(String)
          : ['Mới đính hôn', 'Váy cưới', 'Tiệc cưới'],
      placements: ['Facebook Feed', 'Instagram Feed', 'Instagram Reels'],
      excludedPlacements: ['Audience Network', 'Messenger Stories'],
    },
    variantA: {
      label: String(parsed.variantA?.label || 'Biến thể A — Album 4 Ảnh Cảm Xúc').trim(),
      primaryText: String(parsed.variantA?.primaryText || '').trim(),
      headline: String(parsed.variantA?.headline || 'PlusMoments — Phóng Sự Cưới Điện Ảnh').trim(),
      description: String(parsed.variantA?.description || 'Nhắn tin nhận Catalog & lịch trống 2026').trim(),
      cta: String(parsed.variantA?.cta || defaultCta).trim(),
    },
    variantB: {
      label: String(parsed.variantB?.label || 'Biến thể B — Storytelling Khung Giờ Vàng').trim(),
      primaryText: String(parsed.variantB?.primaryText || '').trim(),
      headline: String(parsed.variantB?.headline || 'Giữ Trọn Cảm Xúc Ngày Cưới Tự Nhiên').trim(),
      description: String(parsed.variantB?.description || 'Tư vấn Concept riêng cùng Ekip PlusMoments').trim(),
      cta: String(parsed.variantB?.cta || defaultCta).trim(),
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

async function uploadImageToMetaAdAccount(
  adAccountId: string,
  accessToken: string,
  imageUrl: string,
  baseUrl: string
): Promise<string | null> {
  try {
    let buffer: Buffer | null = null;
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      const r = await fetch(imageUrl, { signal: AbortSignal.timeout(15000) });
      if (r.ok) buffer = Buffer.from(await r.arrayBuffer());
    } else {
      const cleanRel = imageUrl.replace(/^\/+/, '').split('?')[0];
      const localPath = path.join(process.cwd(), 'public', cleanRel);
      if (fs.existsSync(localPath)) {
        buffer = await fs.promises.readFile(localPath);
      } else {
        const r = await fetch(`${baseUrl}/${cleanRel}`, { signal: AbortSignal.timeout(15000) });
        if (r.ok) buffer = Buffer.from(await r.arrayBuffer());
      }
    }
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

/**
 * Safely publishes a draft campaign to Meta Marketing API strictly in PAUSED status
 * across Campaign -> AdSet -> AdCreative -> Ad (Variants A & B).
 */
export async function publishDraftToMetaAdsPaused(draftId: string) {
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
        'Chưa cấu hình Meta Ad Account ID (act_...) hoặc Meta Ads Access Token. Bạn có thể cấu hình ở mục Kết Nối phía trên hoặc bấm "Copy Trọn Bộ Targeting & Nội Dung" để dán vào Ads Manager.',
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

  const metaObjective =
    draft.objective === 'MESSENGER_LEADS'
      ? 'OUTCOME_ENGAGEMENT'
      : draft.objective === 'WEBSITE_LEADS'
      ? 'OUTCOME_LEADS'
      : 'OUTCOME_TRAFFIC';

  const optimizationGoal =
    draft.objective === 'MESSENGER_LEADS'
      ? 'CONVERSATIONS'
      : draft.objective === 'WEBSITE_LEADS'
      ? 'OFFSITE_CONVERSIONS'
      : 'LINK_CLICKS';

  const ctaType =
    draft.objective === 'MESSENGER_LEADS'
      ? 'SEND_MESSAGE'
      : draft.objective === 'WEBSITE_LEADS'
      ? 'BOOK_TRAVEL'
      : 'LEARN_MORE';

  const destinationLink =
    draft.destinationUrl?.trim() || `${creds.baseUrl}/bang-gia`;

  try {
    // 1. Create Campaign (STRICTLY PAUSED)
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
          access_token: accessToken,
        }),
        signal: AbortSignal.timeout(20000),
      }
    );
    const campData = await campRes.json().catch(() => ({}));
    if (!campRes.ok || !campData?.id) {
      const errCode = campData?.error?.code;
      const errMsg = campData?.error?.message || `HTTP ${campRes.status}`;
      const missingPerm =
        errCode === 200 || errCode === 190 || /ads_management|permission|oauth/i.test(errMsg);
      await prisma.adCampaignDraft.update({
        where: { id: draft.id },
        data: { status: 'FAILED', metaError: errMsg },
      });
      return {
        ok: false,
        missingAdsPermission: missingPerm,
        error: `Lỗi tạo Campaign trên Meta Ads: ${errCode ? `(#${errCode}) ` : ''}${errMsg}`,
      };
    }
    const metaCampaignId = String(campData.id);

    // 2. Create Single AdSet (STRICTLY PAUSED, Feed & IG Reels only — zero Audience Network)
    const adSetPayload: Record<string, any> = {
      name: `${draft.name} — AdSet TP.HCM (${targeting.ageMin || 24}-${targeting.ageMax || 34})`,
      campaign_id: metaCampaignId,
      daily_budget: Math.max(25_000, draft.dailyBudgetVnd),
      billing_event: 'IMPRESSIONS',
      optimization_goal: optimizationGoal,
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
      targeting: {
        age_min: Number(targeting.ageMin) || 24,
        age_max: Number(targeting.ageMax) || 34,
        geo_locations: {
          cities: [
            {
              key: '2546461', // Ho Chi Minh City, Vietnam
              radius: Number(targeting.radiusKm) || 20,
              distance_unit: 'kilometer',
            },
          ],
        },
        publisher_platforms: ['facebook', 'instagram'],
        facebook_positions: ['feed'],
        instagram_positions: ['stream', 'reels'],
      },
      status: 'PAUSED',
      access_token: accessToken,
    };

    if (draft.objective === 'MESSENGER_LEADS') {
      adSetPayload.destination_type = 'MESSENGER';
      adSetPayload.promoted_object = { page_id: creds.fbPageId };
    } else if (draft.objective === 'WEBSITE_LEADS' && creds.pixelId) {
      adSetPayload.promoted_object = {
        pixel_id: creds.pixelId,
        custom_event_type: 'LEAD',
      };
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
      const errMsg = adSetData?.error?.message || `HTTP ${adSetRes.status}`;
      await prisma.adCampaignDraft.update({
        where: { id: draft.id },
        data: { status: 'FAILED', metaCampaignId, metaError: errMsg },
      });
      return {
        ok: false,
        error: `Đã tạo Campaign (${metaCampaignId}) nhưng lỗi tạo AdSet: ${errMsg}`,
      };
    }
    const metaAdSetId = String(adSetData.id);

    // 3. Upload creative image(s) to get image_hash
    const primaryImageUrl = draft.imageUrls?.[0] || '';
    const imageHash = primaryImageUrl
      ? await uploadImageToMetaAdAccount(adAccountId, accessToken, primaryImageUrl, creds.baseUrl)
      : null;

    // 4. Create AdCreatives + Ads (A/B Test, STRICTLY PAUSED)
    const variants = [
      { key: 'A', data: variantA },
      { key: 'B', data: variantB },
    ];
    const createdAdIds: string[] = [];

    for (const v of variants) {
      if (!v.data?.primaryText) continue;
      const linkData: Record<string, any> = {
        message: v.data.primaryText,
        link: destinationLink,
        name: v.data.headline || draft.name,
        description: v.data.description || 'PlusMoments — Wedding Pictures & Films',
        call_to_action: {
          type: ctaType,
          value: { link: destinationLink },
        },
      };
      if (imageHash) {
        linkData.image_hash = imageHash;
      } else if (primaryImageUrl) {
        linkData.picture = primaryImageUrl.startsWith('http')
          ? primaryImageUrl
          : `${creds.baseUrl}${primaryImageUrl.startsWith('/') ? '' : '/'}${primaryImageUrl}`;
      }

      const creativeRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(adAccountId)}/adcreatives`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `${draft.name} — Creative ${v.key}`,
            object_story_spec: {
              page_id: creds.fbPageId,
              link_data: linkData,
            },
            access_token: accessToken,
          }),
          signal: AbortSignal.timeout(20000),
        }
      );
      const creativeData = await creativeRes.json().catch(() => ({}));
      if (!creativeRes.ok || !creativeData?.id) {
        console.warn(`[META_ADS_CREATIVE_${v.key}]`, creativeData?.error?.message);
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
      }
    }

    const updatedDraft = await prisma.adCampaignDraft.update({
      where: { id: draft.id },
      data: {
        status: 'PUSHED_PAUSED',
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
    };
  } catch (err: any) {
    const msg = err?.message || 'Lỗi mạng khi đẩy chiến dịch lên Meta Marketing API.';
    await prisma.adCampaignDraft.update({
      where: { id: draft.id },
      data: { status: 'FAILED', metaError: msg },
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
