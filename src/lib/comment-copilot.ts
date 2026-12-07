import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import {
  getOrCreateSocialAutoConfig,
  resolveFacebookCredentials,
  resolvePageAccessToken,
} from '@/lib/social-autopilot';
import {
  buildWeddingCalendarMonth,
  DEMAND_META,
  formatDateKey,
  formatDisplayDate,
} from '@/lib/wedding-calendar';

export type CopilotIntentCategory =
  | 'PRICING'
  | 'CONCEPT_LOCATION'
  | 'AUSPICIOUS_DATE'
  | 'GENERAL';

export interface RawCommentInput {
  commentId?: string | null;
  commenterName: string;
  commentText: string;
}

export interface SiteContentEntry {
  type: 'blog' | 'album' | 'page';
  title: string;
  url: string;
  summary: string;
  keywords: string;
}

export interface AnalyzedCommentResult {
  commentId?: string | null;
  commenterName: string;
  commentText: string;
  intentCategory: CopilotIntentCategory;
  intentScore: number; // 1..10
  shouldEngage: boolean;
  matchedContentTitle: string | null;
  matchedContentUrl: string | null;
  suggestedReply: string;
  privateReplyText: string | null;
}

const DEFAULT_BASE_URL = 'https://plusmoments.vn';

function stripVietnamese(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd');
}

/**
 * Parses pasted raw text copied from Facebook groups/pages into structured { commenterName, commentText } rows.
 * Supports:
 * - "Nguyễn Lan: Cho mình hỏi địa điểm này ở đâu ạ?"
 * - "Nguyễn Lan - Xin giá gói phóng sự cưới"
 * - Plain lines (auto-labeled "Khách hàng #N")
 */
export function parseRawCommentsBlock(rawText: string): RawCommentInput[] {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 3);

  const results: RawCommentInput[] = [];
  let anonymousIdx = 1;

  for (const line of lines) {
    // Skip common Facebook UI noise lines if someone pasted a full thread
    if (
      /^(thích|trả lời|phản hồi|chia sẻ|\d+\s*(phút|giờ|ngày|tuần)|xem thêm bình luận)$/i.test(
        line
      )
    ) {
      continue;
    }

    const colonMatch = line.match(/^([^:]{2,45}):\s+(.{3,})$/);
    if (colonMatch) {
      results.push({
        commenterName: colonMatch[1].trim(),
        commentText: colonMatch[2].trim(),
      });
      continue;
    }

    const dashMatch = line.match(/^([^-–—]{2,40})\s+[-–—]\s+(.{3,})$/);
    if (dashMatch) {
      results.push({
        commenterName: dashMatch[1].trim(),
        commentText: dashMatch[2].trim(),
      });
      continue;
    }

    results.push({
      commenterName: `Dâu rể #${anonymousIdx++}`,
      commentText: line,
    });
  }

  return results.slice(0, 30);
}

/**
 * Loads the real catalog of published BlogPosts, Albums, and core conversion pages from PostgreSQL
 * so AI ONLY ever matches 100% real URLs on plusmoments.vn (Zero-Hallucination URL Policy).
 */
export async function loadRealSiteContentCatalog(): Promise<{
  baseUrl: string;
  catalog: SiteContentEntry[];
  apiKey: string;
  preferredModel: string;
}> {
  const [setting, blogs, albums] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    prisma.blogPost.findMany({
      where: { published: true },
      orderBy: { publishedAt: 'desc' },
      take: 40,
      select: {
        title: true,
        slug: true,
        summary: true,
        category: true,
        keywords: true,
      },
    }),
    prisma.album.findMany({
      where: { published: true },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 30,
      select: {
        title: true,
        slug: true,
        concept: true,
        location: true,
        coupleNames: true,
        description: true,
      },
    }),
  ]);

  const baseUrl = (
    setting?.canonicalBaseUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    DEFAULT_BASE_URL
  ).replace(/\/+$/, '');

  const catalog: SiteContentEntry[] = [
    {
      type: 'page',
      title: 'Chi Tiết Các Gói Dịch Vụ Chụp Ảnh Cưới Bespoke — PlusMoments',
      url: `${baseUrl}/bang-gia`,
      summary:
        'Thông tin chi tiết 5 hạng gói dịch vụ Pre-Wedding & Phóng sự cưới thiết kế riêng tại PlusMoments.',
      keywords: 'báo giá gói chụp ảnh cưới phóng sự pre-wedding chi phí ekip',
    },
    {
      type: 'page',
      title: 'Tra Cứu Lịch Đỏ – Lịch Xanh Ngày Cưới Đẹp & Nhu Cầu Chụp Ảnh',
      url: `${baseUrl}/lich-cuoi`,
      summary:
        'Công cụ tra cứu ngày Hoàng Đạo, Âm lịch Việt Nam và mức độ cao điểm đặt ekip chụp ảnh cưới.',
      keywords: 'ngày đẹp lịch cưới âm lịch hoàng đạo đặt lịch sớm cao điểm',
    },
    {
      type: 'page',
      title: 'Bộ Sưu Tập Ảnh Cưới Thực Tế — PlusMoments Studio',
      url: `${baseUrl}/bo-suu-tap`,
      summary: 'Thư viện các bộ ảnh cưới thực tế Pre-Wedding, Studio, Lễ Gia Tiên & Phóng sự cưới.',
      keywords: 'bộ sưu tập album ảnh cưới concept thực tế phóng sự studio',
    },
    {
      type: 'page',
      title: 'Tạo Thiệp Cưới Online Cao Cấp — PlusMoments',
      url: `${baseUrl}/thiep-cuoi`,
      summary: 'Trải nghiệm thiệp cưới điện tử mở phong bì niêm phong sáp 3D và quản lý RSVP.',
      keywords: 'thiệp cưới online điện tử rsvp mời cưới',
    },
    ...blogs.map((b) => ({
      type: 'blog' as const,
      title: b.title,
      url: `${baseUrl}/blog/${b.slug}`,
      summary: (b.summary || '').slice(0, 180),
      keywords: [b.category, ...(b.keywords || [])].join(' '),
    })),
    ...albums.map((a) => ({
      type: 'album' as const,
      title: `${a.title} (${a.concept} — ${a.location})`,
      url: `${baseUrl}/bo-suu-tap/${a.slug}`,
      summary: (a.description || `Bộ ảnh cưới của ${a.coupleNames} tại ${a.location}`).slice(0, 160),
      keywords: `${a.concept} ${a.location} ${a.coupleNames}`,
    })),
  ];

  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();

  return { baseUrl, catalog, apiKey, preferredModel };
}

/**
 * Deterministic fallback scorer when Gemini API is unavailable or fails
 */
function fallbackAnalyzeSingleComment(
  comment: RawCommentInput,
  postContext: string,
  catalog: SiteContentEntry[]
): AnalyzedCommentResult {
  const norm = stripVietnamese(`${postContext} ${comment.commentText}`);
  const textOnlyNorm = stripVietnamese(comment.commentText);

  let intentCategory: CopilotIntentCategory = 'GENERAL';
  let intentScore = 3;

  if (
    /(gia|bao gia|chi phi|goi chup|bao nhieu|ib gia|xin gia|ekip|chup phong su)/i.test(
      textOnlyNorm
    )
  ) {
    intentCategory = 'PRICING';
    intentScore = 9;
  } else if (
    /(ngay dep|ngay cuoi|thang \d|lich chup|dat lich|mua mua|hoang dao|khi nao chup)/i.test(
      textOnlyNorm
    )
  ) {
    intentCategory = 'AUSPICIOUS_DATE';
    intentScore = 8;
  } else if (
    /(o dau|dia diem|phim truong|studio|concept|ao dai|gia tien|vay cuoi|da lat|sai gon|tphcm|phong cach|chup o)/i.test(
      textOnlyNorm
    )
  ) {
    intentCategory = 'CONCEPT_LOCATION';
    intentScore = 8;
  } else if (/(dep qua|xin info|tu van|tham khao|sap cuoi|chuan bi cuoi)/i.test(textOnlyNorm)) {
    intentCategory = 'CONCEPT_LOCATION';
    intentScore = 6;
  }

  // Pick best matching catalog item
  let bestEntry = catalog[0];
  let bestScore = -1;
  for (const item of catalog) {
    let score = 0;
    const itemNorm = stripVietnamese(`${item.title} ${item.summary} ${item.keywords}`);
    if (intentCategory === 'PRICING' && item.url.endsWith('/bang-gia')) score += 50;
    if (intentCategory === 'AUSPICIOUS_DATE' && item.url.endsWith('/lich-cuoi')) score += 50;

    const tokens = norm.split(/\s+/).filter((t) => t.length >= 3);
    for (const tok of tokens) {
      if (itemNorm.includes(tok)) score += 3;
    }
    if (item.type === 'blog' && intentCategory === 'CONCEPT_LOCATION') score += 5;
    if (score > bestScore) {
      bestScore = score;
      bestEntry = item;
    }
  }

  const shouldEngage = intentScore >= 6;
  const replyTemplates: Record<CopilotIntentCategory, string> = {
    PRICING: `Chào ${comment.commenterName}, tùy vào số lượng bối cảnh và hình thức chụp phóng sự hay Pre-wedding mà ekip sẽ bố trí nhân sự phù hợp để hai bạn thoải mái nhất. Bạn có thể tham khảo chi tiết các hạng gói thiết kế riêng tại đây nhé: ${bestEntry.url}`,
    CONCEPT_LOCATION: `Chào ${comment.commenterName}, với phong cách này điều quan trọng nhất là chọn đúng khung giờ ánh sáng tự nhiên (sáng sớm hoặc cuối chiều) và chất liệu trang phục đồng điệu với không gian. Mình gửi bạn bài chia sẻ & bộ ảnh thực tế để hai bạn dễ hình dung thêm nhé: ${bestEntry.url}`,
    AUSPICIOUS_DATE: `Chào ${comment.commenterName}, mùa cưới cuối năm và các ngày Hoàng Đạo thường kín lịch ekip khá sớm nên hai bạn nên kiểm tra trước khoảng 1–2 tháng để chủ động chọn khung giờ đẹp. Bạn có thể tra cứu nhanh ngày đẹp & mật độ lịch chụp tại đây nhé: ${bestEntry.url}`,
    GENERAL: `Cảm ơn ${comment.commenterName} đã quan tâm đến chia sẻ này. Nếu hai bạn đang chuẩn bị cho ngày trọng đại, có thể xem thêm cảm hứng thực tế tại ${bestEntry.url} nhé.`,
  };

  const privateReplyText =
    intentScore >= 7
      ? `Chào ${comment.commenterName}, cảm ơn bạn đã quan tâm trên Fanpage PlusMoments. Mình gửi riêng thông tin tham khảo chi tiết tại ${bestEntry.url} — nếu hai bạn đã có ngày dự kiến hoặc phong cách yêu thích, cứ nhắn cho ekip tư vấn nhẹ nhàng nhé.`
      : null;

  return {
    commentId: comment.commentId || null,
    commenterName: comment.commenterName,
    commentText: comment.commentText,
    intentCategory,
    intentScore,
    shouldEngage,
    matchedContentTitle: shouldEngage ? bestEntry.title : null,
    matchedContentUrl: shouldEngage ? bestEntry.url : null,
    suggestedReply: replyTemplates[intentCategory],
    privateReplyText,
  };
}

/**
 * Core 3-Step Gemini AI Context-to-Content Engine:
 * 1. Scores real wedding intent (1–10) into PRICING | CONCEPT_LOCATION | AUSPICIOUS_DATE | GENERAL
 * 2. Matches exactly 1 REAL URL from published BlogPosts / Albums / core pages on plusmoments.vn
 * 3. Drafts a 2–3 sentence empathetic, non-spammy expert reply naturally weaving in the matched URL
 */
export async function analyzeCommentsWithGemini(params: {
  postContext: string;
  comments: RawCommentInput[];
  sourceName?: string;
}): Promise<AnalyzedCommentResult[]> {
  const { postContext, comments } = params;
  if (!comments || comments.length === 0) return [];

  const { catalog, apiKey, preferredModel } = await loadRealSiteContentCatalog();
  const validUrlMap = new Map(catalog.map((c) => [c.url, c]));

  if (!apiKey) {
    return comments.map((c) => fallbackAnalyzeSingleComment(c, postContext, catalog));
  }

  const catalogBlock = catalog
    .map(
      (item, idx) =>
        `${idx + 1}. [${item.type.toUpperCase()}] "${item.title}" | URL: ${item.url} | Tóm tắt: ${item.summary}`
    )
    .join('\n');

  const commentsBlock = comments
    .map((c, idx) => `${idx + 1}. Người bình luận: "${c.commenterName}" | Nội dung: "${c.commentText}"`)
    .join('\n');

  const systemInstruction = `Bạn là Chuyên gia Tư vấn Cưới & Nhiếp ảnh gia của PlusMoments Wedding Studio (plusmoments.vn).
Nhiệm vụ của bạn là đọc ngữ cảnh bài đăng mạng xã hội và từng bình luận của người dùng theo đúng quy trình 3 bước:

BƯỚC 1 — CHẤM ĐIỂM NHU CẦU THẬT (intentScore 1–10) & PHÂN LOẠI (intentCategory):
- "PRICING": Hỏi báo giá, chi phí, gói chụp, số lượng ekip.
- "CONCEPT_LOCATION": Hỏi địa điểm chụp, phim trường, studio, concept, áo dài, váy cưới, lễ gia tiên, phong cách ảnh.
- "AUSPICIOUS_DATE": Hỏi ngày đẹp, lịch cưới, mùa mưa/nắng, đặt lịch chụp trước bao lâu.
- "GENERAL": Bình luận xã giao, khen chung chung, tag đùa không có nhu cầu rõ ràng (intentScore <= 4).

BƯỚC 2 — CHỌN ĐÚNG 1 URL THỰC TẾ KHỚP NHẤT TỪ DANH SÁCH ĐƯỢC CUNG CẤP:
- BẮT BUỘC chỉ chọn URL có sẵn nguyên văn trong DANH MỤC NỘI DUNG PLUSMOMENTS bên dưới. TUYỆT ĐỐI KHÔNG tự bịa URL.

BƯỚC 3 — SOẠN CÂU PHẢN HỒI TỰ NHIÊN (NON-SPAMMY EXPERT TONE):
- Viết 2–3 câu ngắn gọn, giọng văn đồng cảm, tinh tế như một nhiếp ảnh gia chia sẻ kinh nghiệm thật.
- Giải đáp thẳng điều người bình luận đang băn khoăn TRƯỚC, rồi mới gợi ý nhẹ nhàng 1 link tham khảo ở cuối.
- CẤM TUYỆT ĐỐI văn phong rao vặt/spam ("Inbox shop báo giá ngay ạ!", "Ib em tư vấn nhé!", "Chấm bài nhận ưu đãi sốc!") và CẤM tự bịa con số bảng giá (VNĐ, triệu đồng).
- Nếu intentScore >= 7, viết thêm 1 câu "privateReplyText" lịch sự (2 câu) dùng để gửi tin nhắn riêng qua Messenger (cho Fanpage chính chủ).

CHỈ TRẢ VỀ JSON HỢP LỆ theo mảng:
{
  "results": [
    {
      "index": 1,
      "intentCategory": "PRICING" | "CONCEPT_LOCATION" | "AUSPICIOUS_DATE" | "GENERAL",
      "intentScore": 8,
      "matchedContentUrl": "https://plusmoments.vn/...",
      "suggestedReply": "2–3 câu chia sẻ tinh tế kèm link...",
      "privateReplyText": "2 câu tin nhắn riêng tinh tế hoặc null"
    }
  ]
}`;

  const userPrompt = `=== NGỮ CẢNH BÀI ĐĂNG GỐC ===
${postContext?.trim() || '(Bài đăng chia sẻ về chụp ảnh cưới & chuẩn bị ngày cưới)'}

=== DANH MỤC NỘI DUNG THẬT TRÊN PLUSMOMENTS.VN (CHỈ ĐƯỢC CHỌN URL TRONG ĐÂY) ===
${catalogBlock}

=== DANH SÁCH BÌNH LUẬN CẦN PHÂN TÍCH (${comments.length} BÌNH LUẬN) ===
${commentsBlock}`;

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
            temperature: 0.45,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(45000),
      });

      const raw = await res.json().catch(() => null);
      const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      if (!res.ok || !textOut) continue;

      const cleaned = textOut
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      const list = Array.isArray(parsed?.results) ? parsed.results : [];
      if (list.length === 0) continue;

      const byIdx = new Map<number, any>();
      for (const item of list) {
        if (typeof item?.index === 'number') {
          byIdx.set(item.index, item);
        }
      }

      return comments.map((comment, idx) => {
        const aiItem = byIdx.get(idx + 1);
        if (!aiItem) {
          return fallbackAnalyzeSingleComment(comment, postContext, catalog);
        }

        const score = Math.max(1, Math.min(10, Math.round(Number(aiItem.intentScore) || 5)));
        const validCats: CopilotIntentCategory[] = [
          'PRICING',
          'CONCEPT_LOCATION',
          'AUSPICIOUS_DATE',
          'GENERAL',
        ];
        const category: CopilotIntentCategory = validCats.includes(aiItem.intentCategory)
          ? aiItem.intentCategory
          : 'GENERAL';

        const rawUrl = typeof aiItem.matchedContentUrl === 'string' ? aiItem.matchedContentUrl.trim() : '';
        const matchedEntry = validUrlMap.get(rawUrl) || catalog[0];

        const shouldEngage = score >= 6;
        const reply =
          typeof aiItem.suggestedReply === 'string' && aiItem.suggestedReply.trim()
            ? aiItem.suggestedReply.trim()
            : fallbackAnalyzeSingleComment(comment, postContext, catalog).suggestedReply;

        return {
          commentId: comment.commentId || null,
          commenterName: comment.commenterName,
          commentText: comment.commentText,
          intentCategory: category,
          intentScore: score,
          shouldEngage,
          matchedContentTitle: matchedEntry?.title || null,
          matchedContentUrl: matchedEntry?.url || null,
          suggestedReply: reply,
          privateReplyText:
            typeof aiItem.privateReplyText === 'string' && aiItem.privateReplyText.trim()
              ? aiItem.privateReplyText.trim()
              : null,
        };
      });
    } catch (err: any) {
      console.warn(`[COMMENT_COPILOT_GEMINI] Model ${modelName} failed:`, err?.message);
    }
  }

  return comments.map((c) => fallbackAnalyzeSingleComment(c, postContext, catalog));
}

/**
 * Replies publicly to a comment on PlusMoments' OWN Facebook Page and optionally sends a
 * Messenger Private Reply via Graph API v21.0.
 */
export async function sendFacebookCommentReplyAndPrivateMessage(params: {
  commentId: string;
  publicReplyText?: string | null;
  privateReplyText?: string | null;
}): Promise<{
  publicReplyOk: boolean;
  privateReplyOk: boolean;
  error?: string;
}> {
  const config = await getOrCreateSocialAutoConfig();
  const { pageId, accessToken } = resolveFacebookCredentials(config);
  if (!pageId || !accessToken) {
    return {
      publicReplyOk: false,
      privateReplyOk: false,
      error: 'Chưa cấu hình Facebook Page ID hoặc Page Access Token.',
    };
  }

  const resolved = await resolvePageAccessToken(pageId, accessToken);
  if (!resolved.ok || !resolved.effectiveToken) {
    return {
      publicReplyOk: false,
      privateReplyOk: false,
      error: resolved.error || 'Không thể xác thực Page Access Token.',
    };
  }

  const token = resolved.effectiveToken;
  let publicReplyOk = false;
  let privateReplyOk = false;
  let lastError: string | undefined;

  if (params.publicReplyText?.trim()) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(params.commentId)}/comments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: params.publicReplyText.trim(),
            access_token: token,
          }),
          signal: AbortSignal.timeout(15000),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.id) {
        publicReplyOk = true;
      } else {
        lastError = data?.error?.message || `HTTP ${res.status}`;
      }
    } catch (err: any) {
      lastError = err?.message;
    }
  }

  if (params.privateReplyText?.trim()) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipient: { comment_id: params.commentId },
            message: { text: params.privateReplyText.trim() },
            access_token: token,
          }),
          signal: AbortSignal.timeout(15000),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && (data?.message_id || data?.recipient_id)) {
        privateReplyOk = true;
      } else if (!lastError) {
        lastError = data?.error?.message || `Private Reply HTTP ${res.status}`;
      }
    } catch (err: any) {
      if (!lastError) lastError = err?.message;
    }
  }

  return { publicReplyOk, privateReplyOk, error: lastError };
}

/**
 * Extracts a Vietnamese wedding date mentioned in a post (e.g. "9/1/2027", "09-01-2027", "ngày 9 tháng 1 năm 2027")
 * and looks up its real Lịch Đỏ – Lịch Xanh status from src/lib/wedding-calendar.ts + PostgreSQL overrides.
 */
export async function lookupMentionedWeddingDateInfo(text: string): Promise<{
  dateKey: string;
  displayDate: string;
  demandLabel: string;
  lunarLabel: string;
  summary: string;
} | null> {
  if (!text) return null;

  let day = 0;
  let month = 0;
  let year = 0;

  const slashMatch = text.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](202\d)\b/);
  if (slashMatch) {
    day = parseInt(slashMatch[1], 10);
    month = parseInt(slashMatch[2], 10);
    year = parseInt(slashMatch[3], 10);
  } else {
    const viMatch = text.match(
      /ng[àa]y\s+(\d{1,2})\s+th[áa]ng\s+(\d{1,2})(?:\s+n[ăa]m\s+(202\d))?/i
    );
    if (viMatch) {
      day = parseInt(viMatch[1], 10);
      month = parseInt(viMatch[2], 10);
      year = viMatch[3] ? parseInt(viMatch[3], 10) : new Date().getFullYear() + 1;
    }
  }

  if (day < 1 || day > 31 || month < 1 || month > 12 || year < 2025 || year > 2032) {
    return null;
  }

  try {
    const dateKey = formatDateKey(year, month, day);
    const overrides = await prisma.calendarDayOverride.findMany({
      where: { dateKey },
    });

    const calendarMonth = buildWeddingCalendarMonth({
      year,
      month,
      overrides: overrides.map((o) => ({
        dateKey: o.dateKey,
        demandLevel: o.demandLevel,
        customLabel: o.customLabel,
        maxSlots: o.maxSlots,
        adminNote: o.adminNote,
      })),
      bookingsByDate: {},
    });

    const foundDay = calendarMonth.days.find((d) => d.dateKey === dateKey);
    if (!foundDay) return null;

    const meta = DEMAND_META[foundDay.demandLevel];
    const displayDate = formatDisplayDate(year, month, day);
    const lunarLabel = foundDay.lunar?.fullLabel || foundDay.lunar?.shortLabel || '';
    const demandLabel = meta?.shortLabel || foundDay.demandLevel;

    return {
      dateKey,
      displayDate,
      demandLabel,
      lunarLabel,
      summary: `Ngày ${displayDate}${lunarLabel ? ` (${lunarLabel})` : ''} thuộc ${demandLabel} (${meta?.label || ''}) — ${foundDay.demandLevel === 'HIGH' || foundDay.demandLevel === 'FULL' ? 'ngày đẹp cao điểm, nên đặt giữ ekip sớm' : 'lịch còn khá thoáng, dễ chọn khung giờ ánh sáng đẹp'}.`,
    };
  } catch {
    return null;
  }
}

export interface DirectPostLeadAnalysis {
  isPhotographerRequest: boolean;
  intentCategory: CopilotIntentCategory;
  intentScore: number;
  needSummary: string;
  detectedDate: string | null;
  calendarInsight: string | null;
  detectedLocation: string | null;
  matchedContentTitle: string | null;
  matchedContentUrl: string | null;
  studioPitchReply: string; // Option 1: Giọng Studio tư vấn tận tâm
  softShareReply: string; // Option 2: Giọng chia sẻ kinh nghiệm nhẹ nhàng kèm link
}

/**
 * Direct Post-Level Lead Analysis (Chế Độ 1 — Không bắt buộc có Comment):
 * Analyzes the post author's photographer/wedding request, cross-checks Lịch Đỏ–Xanh if a date is mentioned,
 * matches the best REAL BlogPost/Album on plusmoments.vn, and generates 2 distinct reply options.
 */
export async function analyzeDirectPostLeadWithGemini(params: {
  postContext: string;
  postUrl?: string | null;
  sourceName?: string;
}): Promise<DirectPostLeadAnalysis> {
  const { postContext, postUrl, sourceName } = params;
  const cleanContext = (postContext || '').trim();
  const [{ catalog, apiKey, preferredModel }, dateInfo] = await Promise.all([
    loadRealSiteContentCatalog(),
    lookupMentionedWeddingDateInfo(cleanContext),
  ]);

  const validUrlMap = new Map(catalog.map((c) => [c.url, c]));
  const norm = stripVietnamese(cleanContext);

  const isRequestHeuristic =
    /(tim tho|tim chup|tim ekip|tim studio|can tim|phong su cuoi|pre-wedding|prewedding|quay phong su|xin info|chup anh cuoi|chup cuoi|gia tien|chup le|bao gia)/i.test(
      norm
    );

  // Pick smart deterministic fallback match
  const fallbackMatch = (() => {
    let best = catalog.find((c) => c.type === 'album') || catalog[0];
    let bestScore = -1;
    for (const item of catalog) {
      let sc = 0;
      const itemNorm = stripVietnamese(`${item.title} ${item.summary} ${item.keywords}`);
      if (/(gia|bao gia|goi)/.test(norm) && item.url.endsWith('/bang-gia')) sc += 30;
      if (dateInfo && item.url.endsWith('/lich-cuoi')) sc += 20;
      const tokens = norm.split(/\s+/).filter((t) => t.length >= 3);
      for (const tok of tokens) {
        if (itemNorm.includes(tok)) sc += 3;
      }
      if (item.type === 'album' && /(tim tho|tim chup|phong su|pre-wedding|studio)/.test(norm)) {
        sc += 12;
      }
      if (sc > bestScore) {
        bestScore = sc;
        best = item;
      }
    }
    return best;
  })();

  const buildFallbackResult = (): DirectPostLeadAnalysis => {
    const dateMention = dateInfo
      ? `cho ngày ${dateInfo.displayDate} (${dateInfo.demandLabel})`
      : 'cho ngày trọng đại sắp tới';
    const locMention = /(tphcm|sai gon|hcm|tp\.hcm|ho chi minh)/.test(norm)
      ? ' tại TP.HCM'
      : '';

    return {
      isPhotographerRequest: isRequestHeuristic || cleanContext.length > 0,
      intentCategory: /(gia|bao gia|chi phi)/.test(norm)
        ? 'PRICING'
        : dateInfo
          ? 'AUSPICIOUS_DATE'
          : 'CONCEPT_LOCATION',
      intentScore: isRequestHeuristic ? 9 : 7,
      needSummary: dateInfo
        ? `Cặp đôi đang tìm ekip chụp cưới ngày ${dateInfo.displayDate}${locMention} (${dateInfo.demandLabel})`
        : `Thành viên đang hỏi thông tin chụp ảnh cưới${locMention}`,
      detectedDate: dateInfo?.displayDate || null,
      calendarInsight: dateInfo?.summary || null,
      detectedLocation: locMention ? 'TP.HCM' : null,
      matchedContentTitle: fallbackMatch?.title || null,
      matchedContentUrl: fallbackMatch?.url || null,
      studioPitchReply: `Chào bạn, thấy bạn đang tìm ekip chụp cưới ${dateMention}${locMention} nên tụi mình xin phép chia sẻ nhẹ nha. Ekip PlusMoments chuyên phong cách ánh sáng tự nhiên, bắt trọn cảm xúc chân thật không gượng gạo — bạn có thể xem thử bộ ảnh thực tế của tụi mình tại ${fallbackMatch?.url || 'https://plusmoments.vn/bo-suu-tap'} để xem có hợp gu hai bạn không nhé.`,
      softShareReply: `Chào bạn, ${dateInfo ? `ngày ${dateInfo.displayDate} rơi vào ${dateInfo.demandLabel} nên hai bạn tìm hiểu và giữ ekip sớm là rất chuẩn luôn ạ. ` : ''}Kinh nghiệm nhỏ là hai bạn nên xem trước ảnh gốc/album phóng sự hoàn chỉnh để chọn đúng ekip hợp gu ánh sáng và màu da tự nhiên nhất, bạn có thể tham khảo thêm tại ${fallbackMatch?.url || 'https://plusmoments.vn/blog'} nhé.`,
    };
  };

  if (!apiKey) {
    return buildFallbackResult();
  }

  const catalogBlock = catalog
    .map(
      (item, idx) =>
        `${idx + 1}. [${item.type.toUpperCase()}] "${item.title}" | URL: ${item.url} | Tóm tắt: ${item.summary}`
    )
    .join('\n');

  const systemInstruction = `Bạn là Chuyên gia Tư vấn & Nhiếp ảnh gia trưởng của PlusMoments Wedding Studio (plusmoments.vn, TP.HCM).
Một cô dâu/chú rể vừa đăng bài trực tiếp trên Facebook Group để tìm thợ chụp ảnh/quay phim cưới (hoặc hỏi kinh nghiệm cưới).
Hãy phân tích CHÍNH CHỦ BÀI VIẾT và tạo ra **2 phương án câu bình luận chào khách** đạt chuẩn High-Converting Soft Pitch:

QUY TẮC BẮT BUỘC:
1. Gọi đúng chi tiết thật trong bài đăng (ngày cưới nếu có, khu vực TP.HCM/tỉnh, nhu cầu chụp phóng sự/pre-wedding/gia tiên). Nếu có thông tin Lịch Đỏ–Xanh đính kèm, khéo léo nhắc nhẹ để thể hiện sự chuyên nghiệp.
2. Nêu ngắn gọn thế mạnh đúng gu PlusMoments: ánh sáng tự nhiên, bắt trọn cảm xúc chân thật, dẫn dắt nhẹ nhàng không gượng gạo.
3. Chọn đúng 1 URL THỰC TẾ khớp nhất từ DANH MỤC NỘI DUNG PLUSMOMENTS (tuyệt đối không tự bịa URL).
4. CẤM TUYỆT ĐỐI văn phong rao vặt/spam ("Inbox shop báo giá ngay ạ!", "Ib em tư vấn!", "Giảm ngay XX%") và CẤM tự bịa giá số.
5. Tạo ĐÚNG 2 phương án khác biệt rõ rệt:
   - "studioPitchReply": 2–3 câu giọng Studio tư vấn tận tâm, lịch sự, mời xem bộ ảnh/thông tin thực tế kèm link.
   - "softShareReply": 2–3 câu giọng chia sẻ kinh nghiệm thực tế nhẹ nhàng (ưu tiên chia sẻ giá trị trước, gợi ý link tham khảo tinh tế ở cuối).

CHỈ TRẢ VỀ JSON HỢP LỆ:
{
  "isPhotographerRequest": true,
  "intentCategory": "PRICING" | "CONCEPT_LOCATION" | "AUSPICIOUS_DATE" | "GENERAL",
  "intentScore": 9,
  "needSummary": "1 câu ngắn tóm tắt nhu cầu cốt lõi của user (VD: Cô dâu tìm ekip chụp phóng sự cưới tự nhiên ngày 09/01/2027 tại TP.HCM)",
  "detectedDate": "09/01/2027 hoặc null",
  "detectedLocation": "TP.HCM hoặc null",
  "matchedContentUrl": "https://plusmoments.vn/...",
  "studioPitchReply": "...",
  "softShareReply": "..."
}`;

  const userPrompt = `=== NGUỒN & LINK BÀI ĐĂNG ===
- Nhóm/Page: "${sourceName || 'Hội Nhóm Cưới Hỏi Facebook'}"
- URL bài viết: ${postUrl || '(Không có)'}
${dateInfo ? `- Dữ liệu Lịch Đỏ – Lịch Xanh hệ thống PlusMoments: ${dateInfo.summary}` : ''}

=== NỘI DUNG BÀI ĐĂNG TÌM THỢ CỦA KHÁCH ===
${cleanContext || '(Người dùng chỉ dán link bài đăng tìm thợ chụp ảnh cưới từ Facebook Group)'}

=== DANH MỤC NỘI DUNG THẬT TRÊN PLUSMOMENTS.VN (CHỈ ĐƯỢC CHỌN URL TRONG ĐÂY) ===
${catalogBlock}`;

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
            temperature: 0.55,
            maxOutputTokens: 1536,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(30000),
      });

      const raw = await res.json().catch(() => null);
      const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      if (!res.ok || !textOut) continue;

      const cleaned = textOut
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      if (!parsed || typeof parsed.studioPitchReply !== 'string') continue;

      const matchedEntry =
        validUrlMap.get(String(parsed.matchedContentUrl || '').trim()) || fallbackMatch;
      const validCats: CopilotIntentCategory[] = [
        'PRICING',
        'CONCEPT_LOCATION',
        'AUSPICIOUS_DATE',
        'GENERAL',
      ];
      const intentCategory: CopilotIntentCategory = validCats.includes(parsed.intentCategory)
        ? parsed.intentCategory
        : 'CONCEPT_LOCATION';

      return {
        isPhotographerRequest: parsed.isPhotographerRequest !== false,
        intentCategory,
        intentScore: Math.max(6, Math.min(10, Math.round(Number(parsed.intentScore) || 9))),
        needSummary:
          typeof parsed.needSummary === 'string' && parsed.needSummary.trim()
            ? parsed.needSummary.trim()
            : buildFallbackResult().needSummary,
        detectedDate: parsed.detectedDate || dateInfo?.displayDate || null,
        calendarInsight: dateInfo?.summary || null,
        detectedLocation: parsed.detectedLocation || null,
        matchedContentTitle: matchedEntry?.title || null,
        matchedContentUrl: matchedEntry?.url || null,
        studioPitchReply: parsed.studioPitchReply.trim(),
        softShareReply:
          typeof parsed.softShareReply === 'string' && parsed.softShareReply.trim()
            ? parsed.softShareReply.trim()
            : buildFallbackResult().softShareReply,
      };
    } catch (err: any) {
      console.warn(`[DIRECT_POST_LEAD_GEMINI] Model ${modelName} failed:`, err?.message);
    }
  }

  return buildFallbackResult();
}

const LEAD_SEEKER_REGEX =
  /(tìm thợ|tim tho|tìm chụp|tim chup|cần tìm studio|can tim studio|tìm ekip|phóng sự cưới|phong su cuoi|pre-wedding|prewedding|chụp ảnh cưới|chup anh cuoi|quay phóng sự|xin info chụp|xin báo giá)/i;

const SPAM_SELLER_REGEX =
  /(nhận chụp|tuyển mẫu|tuyển dụng|thanh lý váy|thanh ly|giảm giá sốc|chỉ từ \d|ib nhận ưu đãi)/i;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return '';
      }
    });
}

function maskFacebookCookieHint(cookie: string): string {
  const cUserMatch = cookie.match(/(?:^|;\s*)c_user=([^;\s]+)/i);
  if (cUserMatch?.[1]) {
    const uid = cUserMatch[1];
    const maskedUid = uid.length > 6 ? `${uid.slice(0, 4)}***${uid.slice(-3)}` : uid;
    return `c_user=${maskedUid} • Đã lưu bảo mật`;
  }
  return `Cookie dài ${cookie.length} ký tự • Đã lưu bảo mật`;
}

/**
 * Loads read-only FACEBOOK_GROUP_READER_COOKIE and ensures a persistent browserIngestKey
 * exists in SocialAutoConfig for the 1-click Browser Bookmarklet.
 */
export async function getGroupReaderCookieConfig(): Promise<{
  cookie: string;
  hasCookie: boolean;
  cookieHint: string | null;
  ingestKey: string;
}> {
  let config = await getOrCreateSocialAutoConfig();
  let ingestKey = (config.browserIngestKey || '').trim();

  if (!ingestKey) {
    ingestKey = `pm_ing_${crypto.randomBytes(16).toString('hex')}`;
    config = await prisma.socialAutoConfig.update({
      where: { id: config.id },
      data: { browserIngestKey: ingestKey },
    });
  }

  const cookie = (
    config.fbGroupReaderCookie ||
    process.env.FACEBOOK_GROUP_READER_COOKIE ||
    ''
  ).trim();

  return {
    cookie,
    hasCookie: cookie.length > 0,
    cookieHint: cookie ? maskFacebookCookieHint(cookie) : null,
    ingestKey,
  };
}

/**
 * Fetches HTML from a Facebook Group/Post URL (trying both mbasic and www endpoints),
 * optionally attaching the read-only FACEBOOK_GROUP_READER_COOKIE, and extracts candidate
 * member posts ([role="article"], div[data-ft], <article>, og:description) seeking wedding services.
 */
export async function fetchPublicFacebookPostSnippets(
  targetUrl: string,
  options?: { cookie?: string | null }
): Promise<{
  requiresLogin: boolean;
  cookieExpired: boolean;
  resolvedUrl: string;
  snippets: Array<{ text: string; url: string; authorName?: string }>;
}> {
  let resolvedUrl = targetUrl;
  const snippets: Array<{ text: string; url: string; authorName?: string }> = [];
  const seen = new Set<string>();
  let anyLoginWall = false;
  const activeCookie = (options?.cookie || '').trim();

  const candidateUrls: string[] = [];
  try {
    const u = new URL(targetUrl);
    if (u.hostname.includes('facebook.com')) {
      const mbasic = new URL(targetUrl);
      mbasic.hostname = 'mbasic.facebook.com';
      const www = new URL(targetUrl);
      www.hostname = 'www.facebook.com';
      // When authenticated via read-only cookie, mbasic renders clean server-side HTML articles first
      if (activeCookie) {
        candidateUrls.push(mbasic.toString(), www.toString());
      } else {
        candidateUrls.push(www.toString(), mbasic.toString());
      }
    } else {
      candidateUrls.push(targetUrl);
    }
  } catch {
    candidateUrls.push(targetUrl);
  }

  for (const urlToTry of candidateUrls) {
    try {
      const isMbasic = urlToTry.includes('mbasic.');
      const headers: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Upgrade-Insecure-Requests': '1',
      };
      if (activeCookie) {
        headers.Cookie = activeCookie;
      }

      const res = await fetch(urlToTry, {
        method: 'GET',
        redirect: 'follow',
        headers,
        signal: AbortSignal.timeout(9000),
      });

      if (res.url && !res.url.includes('/login') && !res.url.includes('/checkpoint')) {
        resolvedUrl = res.url.replace('mbasic.facebook.com', 'www.facebook.com');
      }

      const html = (await res.text()).slice(0, 420000);
      const isLoginWall =
        res.url.includes('/login') ||
        res.url.includes('/checkpoint') ||
        /id=["']login_form["']|log in to facebook|đăng nhập vào facebook|you must log in to continue|bạn phải đăng nhập để tiếp tục/i.test(
          html
        );
      if (isLoginWall) anyLoginWall = true;

      const pushCandidate = (rawText: string, postHref?: string | null, authorName?: string) => {
        const clean = decodeHtmlEntities(rawText).replace(/\s+/g, ' ').trim();
        if (clean.length < 22 || clean.length > 1800) return;
        const dedupKey = clean.slice(0, 90).toLowerCase();
        if (seen.has(dedupKey)) return;
        if (!LEAD_SEEKER_REGEX.test(clean) || SPAM_SELLER_REGEX.test(clean)) return;

        let finalUrl = resolvedUrl;
        if (postHref) {
          const decodedHref = decodeHtmlEntities(postHref);
          if (decodedHref.startsWith('http')) {
            finalUrl = decodedHref.replace('mbasic.facebook.com', 'www.facebook.com');
          } else if (decodedHref.startsWith('/')) {
            finalUrl = `https://www.facebook.com${decodedHref}`;
          }
        }

        seen.add(dedupKey);
        snippets.push({
          text: clean,
          url: finalUrl,
          authorName: authorName ? decodeHtmlEntities(authorName).trim() : 'Thành viên Group',
        });
      };

      // 1. Parse <article> or <div data-ft="..."> or [role="article"] blocks (mbasic & www)
      const articleRegex =
        /<(?:article\b[^>]*|div\b[^>]*(?:data-ft|role=["']article["'])[^>]*)>([\s\S]{40,8000}?)<\/(?:article|div)>/gi;
      let match: RegExpExecArray | null;
      while ((match = articleRegex.exec(html)) !== null && snippets.length < 8) {
        const block = match[1];
        const authorMatch =
          block.match(/<h3[^>]*>[\s\S]*?<a[^>]*>([^<]{2,60})<\/a>/i) ||
          block.match(/<strong[^>]*><a[^>]*>([^<]{2,60})<\/a><\/strong>/i);
        const permalinkMatch =
          block.match(/href=["']([^"']*(?:\/groups\/[^"']*(?:permalink|posts)\/\d+[^"']*))["']/i) ||
          block.match(/href=["']([^"']*\/story\.php\?[^"']+)["']/i);
        const paragraphs = block.match(/<p[^>]*>([\s\S]*?)<\/p>/gi) || [];
        const joinedText =
          paragraphs.length > 0
            ? paragraphs
                .map((p) => p.replace(/<[^>]+>/g, ' '))
                .join(' ')
            : block.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ');

        pushCandidate(joinedText, permalinkMatch?.[1], authorMatch?.[1]);
      }

      // 2. Check og:description
      const ogDesc =
        html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i)?.[1] ||
        '';
      if (ogDesc) {
        pushCandidate(ogDesc, resolvedUrl, 'Thành viên Group');
      }

      // 3. Scan embedded JSON message texts in www.facebook.com payload ("message":{"text":"..."})
      if (!isMbasic && snippets.length < 6) {
        const jsonMsgRegex = /"message"\s*:\s*\{\s*"text"\s*:\s*"((?:\\.|[^"\\]){25,1200})"/g;
        let jm: RegExpExecArray | null;
        while ((jm = jsonMsgRegex.exec(html)) !== null && snippets.length < 8) {
          try {
            const decodedText = JSON.parse(`"${jm[1]}"`);
            if (typeof decodedText === 'string') {
              pushCandidate(decodedText, resolvedUrl, 'Thành viên Group');
            }
          } catch {}
        }
      }

      // 4. Fallback scan visible <p> and <span> story blocks
      if (snippets.length < 6) {
        const textBlocks = html.match(/<(?:p|span)[^>]*>([^<]{25,500})<\/(?:p|span)>/gi) || [];
        for (const block of textBlocks) {
          const plain = block.replace(/<[^>]+>/g, '');
          pushCandidate(plain, resolvedUrl, 'Thành viên Group');
          if (snippets.length >= 6) break;
        }
      }

      if (snippets.length > 0) break;
    } catch {
      anyLoginWall = true;
    }
  }

  return {
    requiresLogin: anyLoginWall && snippets.length === 0,
    cookieExpired: Boolean(activeCookie && anyLoginWall && snippets.length === 0),
    resolvedUrl,
    snippets,
  };
}

export interface BrowserIngestPostItem {
  authorName?: string;
  postText: string;
  postUrl?: string;
  groupName?: string;
  groupUrl?: string;
}

interface RadarHeartbeatState {
  lastPingAt: string | null;
  lastMode: string | null;
  lastGroupName: string | null;
}

const globalForRadar = globalThis as unknown as {
  __pmRadarHeartbeat?: RadarHeartbeatState;
};

export function recordRadarHeartbeat(meta?: { mode?: string; groupName?: string }) {
  globalForRadar.__pmRadarHeartbeat = {
    lastPingAt: new Date().toISOString(),
    lastMode: meta?.mode || globalForRadar.__pmRadarHeartbeat?.lastMode || 'SYNC',
    lastGroupName: meta?.groupName || globalForRadar.__pmRadarHeartbeat?.lastGroupName || null,
  };
}

export async function getRadarHeartbeatStatus(): Promise<{
  lastPingAt: string | null;
  isOnline: boolean;
  lastMode: string | null;
  lastGroupName: string | null;
}> {
  const mem = globalForRadar.__pmRadarHeartbeat;
  let lastPingAt = mem?.lastPingAt || null;

  if (!lastPingAt) {
    const latestExternal = await prisma.socialCommentOpportunity.findFirst({
      where: { sourceType: 'EXTERNAL_PAGE_SCAN' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (latestExternal?.createdAt) {
      lastPingAt = latestExternal.createdAt.toISOString();
    }
  }

  const isOnline = Boolean(
    lastPingAt && Date.now() - new Date(lastPingAt).getTime() <= 5 * 60 * 1000
  );

  return {
    lastPingAt,
    isOnline,
    lastMode: mem?.lastMode || null,
    lastGroupName: mem?.lastGroupName || null,
  };
}

/**
 * Processes posts extracted directly from the user's open Facebook Group tab via
 * the Chrome Extension Real-Time Radar or 1-Click Browser Bookmarklet:
 * deduplicates, filters spam, runs Gemini AI intent analysis + real plusmoments.vn URL matching,
 * and saves qualified leads (intentScore >= minScore, default 5).
 */
export async function ingestBrowserGroupPosts(params: {
  posts: BrowserIngestPostItem[];
  defaultGroupName?: string;
  defaultGroupUrl?: string;
  minScore?: number;
  saveAll?: boolean;
}): Promise<{
  receivedCount: number;
  savedCount: number;
  skippedDuplicates: number;
  filteredOutCount: number;
  savedOpportunities: any[];
}> {
  const { posts, defaultGroupName, defaultGroupUrl, minScore = 5, saveAll = false } = params;
  const savedOpportunities: any[] = [];
  let skippedDuplicates = 0;
  let filteredOutCount = 0;

  const limitedPosts = posts.slice(0, 15);

  for (const item of limitedPosts) {
    const cleanText = String(item.postText || '').replace(/\s+/g, ' ').trim();
    if (cleanText.length < 20) {
      filteredOutCount += 1;
      continue;
    }

    if (!saveAll && SPAM_SELLER_REGEX.test(cleanText) && !LEAD_SEEKER_REGEX.test(cleanText)) {
      filteredOutCount += 1;
      continue;
    }

    const postUrl = String(item.postUrl || item.groupUrl || defaultGroupUrl || '').trim() || null;
    const sourceName =
      String(item.groupName || defaultGroupName || 'Facebook Group (Radar)').trim() ||
      'Facebook Group (Radar)';
    const authorName = String(item.authorName || 'Thành viên Group Facebook').trim();

    // Anti-duplicate check by text prefix or exact permalink URL
    const existing = await prisma.socialCommentOpportunity.findFirst({
      where: {
        OR: [
          { commentText: { startsWith: cleanText.slice(0, 80) } },
          ...(postUrl && /\/(posts|permalink)\/\d+|story_fbid=/i.test(postUrl) ? [{ postUrl }] : []),
        ],
      },
      select: { id: true },
    });

    if (existing) {
      skippedDuplicates += 1;
      continue;
    }

    const analysis = await analyzeDirectPostLeadWithGemini({
      postContext: cleanText,
      postUrl,
      sourceName,
    });

    if (!saveAll && (!analysis.isPhotographerRequest || analysis.intentScore < minScore)) {
      filteredOutCount += 1;
      continue;
    }

    const created = await prisma.socialCommentOpportunity.create({
      data: {
        sourceType: 'EXTERNAL_PAGE_SCAN',
        sourceName,
        postTitle: analysis.needSummary,
        postUrl,
        commenterName: authorName,
        commentText: analysis.calendarInsight
          ? `${cleanText}\n📅 ${analysis.calendarInsight}`
          : cleanText,
        intentCategory: analysis.intentCategory,
        intentScore: analysis.intentScore,
        matchedContentTitle: analysis.matchedContentTitle,
        matchedContentUrl: analysis.matchedContentUrl,
        suggestedReply: analysis.studioPitchReply,
        privateReplyText: analysis.softShareReply,
        status: 'PENDING',
      },
    });
    savedOpportunities.push(created);
  }

  return {
    receivedCount: limitedPosts.length,
    savedCount: savedOpportunities.length,
    skippedDuplicates,
    filteredOutCount,
    savedOpportunities,
  };
}

/**
 * Regenerates a fresh alternative AI reply angle for an existing SocialCommentOpportunity
 * when Admin clicks "↻ Viết Lại" (keeps the matched plusmoments.vn URL intact).
 */
export async function regenerateReplyForOpportunity(opportunityId: string) {
  const opp = await prisma.socialCommentOpportunity.findUnique({
    where: { id: opportunityId },
  });
  if (!opp) {
    throw new Error('Không tìm thấy bài đăng cần viết lại câu trả lời.');
  }

  const { apiKey, preferredModel } = await loadRealSiteContentCatalog();
  const targetUrl = opp.matchedContentUrl || 'https://plusmoments.vn/bo-suu-tap';

  const fallbackAlt = `Chào bạn, kinh nghiệm thực tế khi chuẩn bị chụp cưới là nên xem trước trọn bộ ảnh gốc & cách ekip xử lý ánh sáng tự nhiên để đảm bảo lên hình thật tự nhiên, không bị gượng. Bạn có thể tham khảo thêm cảm hứng thực tế của tụi mình tại ${targetUrl} nhé.`;

  let newReply = '';

  if (apiKey) {
    const modelName =
      preferredModel &&
      !preferredModel.includes('2.5') &&
      !preferredModel.includes('2.0') &&
      !preferredModel.includes('1.5')
        ? preferredModel
        : 'gemini-3.1-flash-lite';

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = `Bạn là nhiếp ảnh gia của PlusMoments Wedding Studio. Hãy viết lại 1 bình luận Facebook KHÁC HẲN về cách mở đầu và góc tiếp cận so với câu cũ (2–3 câu ngắn gọn, chân thành, tinh tế, không rao vặt, không bịa giá số, lồng ghép tự nhiên đúng đường link ${targetUrl}).

- Bài đăng của user trong Group "${opp.sourceName}":
"${opp.commentText}"
- Câu trả lời cũ (KHÔNG ĐƯỢC LẶP LẠI CÂU NÀY):
"${opp.suggestedReply}"

Chỉ trả về đúng đoạn bình luận mới (plain text), không thêm tiêu đề hay dấu ngoặc kép.`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.85, maxOutputTokens: 320 },
        }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await res.json().catch(() => null);
      const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      if (res.ok && out) {
        newReply = out.replace(/^["'“”]+|["'“”]+$/g, '').trim();
      }
    } catch {}
  }

  const finalReply = newReply || fallbackAlt;
  const updated = await prisma.socialCommentOpportunity.update({
    where: { id: opp.id },
    data: { suggestedReply: finalReply },
  });

  return updated;
}
