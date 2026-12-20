import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

export interface EditorialStyleSpec {
  id: 'MICRO_MOMENT' | 'RELATABLE_TRUTH' | 'TAG_A_FRIEND' | 'BEHIND_THE_LENS';
  label: string;
  shortName: string;
  promptGuide: string;
}

export const EDITORIAL_STYLES: EditorialStyleSpec[] = [
  {
    id: 'MICRO_MOMENT',
    label: 'Khoảnh khắc đắt giá',
    shortName: 'Micro-Moment',
    promptGuide:
      'Mở đầu bằng 1–2 câu chạm tim về một chi tiết đời thường hoặc câu thoại rất nhỏ trong bộ ảnh (VD: "Có những khoảnh khắc trong lễ Gia Tiên mà cả ekip bấm máy cũng phải lặng đi vài giây..."). Tuyệt đối không mở đầu bằng chữ IN HOA hay "Gửi [Tên]...".',
  },
  {
    id: 'RELATABLE_TRUTH',
    label: 'Tâm lý dâu rể',
    shortName: 'Relatable Truth',
    promptGuide:
      'Mở đầu bằng một nỗi lo hoặc niềm hạnh phúc rất thật của các cặp đôi sắp cưới (VD: "Nhiều cặp đôi hay hỏi PlusMoments: Làm sao để chụp ảnh cưới mà không bị gượng?"). Giọng văn gần gũi, thấu hiểu, không lên lớp.',
  },
  {
    id: 'TAG_A_FRIEND',
    label: 'Gửi hội bạn thân',
    shortName: 'Tag-a-Friend Hook',
    promptGuide:
      'Mở đầu gợi nhắc kỷ niệm thanh xuân cùng hội bạn thân, dàn bê tráp hoặc người thương đồng hành trong ngày trọng đại (VD: "Thanh xuân rực rỡ nhất chính là lúc cả hội bạn thân cùng diện áo dài, đứng cạnh nhau trong ngày vui của đứa bạn thân nhất.").',
  },
  {
    id: 'BEHIND_THE_LENS',
    label: 'Nghệ thuật ánh sáng',
    shortName: 'Behind-the-Lens',
    promptGuide:
      'Mở đầu từ góc nhìn nhiếp ảnh gia chia sẻ bí quyết ánh sáng tự nhiên, nhịp chuyển động hoặc bố cục tạo nên khung hình điện ảnh (VD: "16h30 nắng xiên Sài Gòn, không cần tạo dáng cầu kỳ — chỉ cần hai bạn bước chậm lại một nhịp.").',
  },
];

export const AI_CLICHE_BLACKLIST: string[] = [
  'Trong không gian ấm cúng',
  'Ánh sáng dịu nhẹ lan tỏa',
  'Không cần phô trương',
  'Từng nhịp thở',
  'Từng nhịp đập cảm xúc',
  'Bản tình ca êm dịu',
  'Hồi ức vô giá',
  'Vẻ đẹp vượt thời gian',
  'Khoảnh khắc chỉ diễn ra trong một cái chớp mắt',
  'Chạm đến trái tim người xem',
  'Gửi cô dâu và chú rể',
  'ngày hôm ấy',
  'Hy vọng những gợi ý',
  'Hy vọng những chia sẻ',
];

/**
 * Zero-Link In Caption sanitizer:
 * Strips any http(s):// URLs, Website: lines, and legacy `---` divider lines from Facebook captions
 * to prevent Facebook organic reach penalty.
 */
export function stripLinksFromFacebookCaption(rawCaption: string): string {
  if (!rawCaption) return '';
  return rawCaption
    .split('\n')
    .filter((line) => {
      const trimmed = line.trim();
      if (/^-{3,}$/.test(trimmed)) return false;
      if (/^(website|link|xem thêm)\s*[:\-]\s*https?:\/\//i.test(trimmed)) return false;
      return true;
    })
    .map((line) =>
      line
        .replace(/https?:\/\/[^\s)]+/gi, '')
        .replace(/\bplusmoments\.vn\/[^\s)]*/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trimEnd()
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Detects whether a saved firstComment is empty, contains leaked AI word-numbering
 * (e.g. "16) khoảnh (17) khắc"), or was cut off mid-sentence before the footer link.
 */
export function isCorruptedFirstComment(text?: string | null): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed || trimmed.length < 30) return true;
  // Detect word-numbering artifacts like "(16)" or "16) khoảnh"
  if (/\(\d{1,3}\)\s*\S+|\b\d{1,3}\)\s+[a-zA-ZÀ-ỹ]/u.test(trimmed)) {
    return true;
  }
  // Extract the lead paragraph before the "Xem trọn" / "Đọc trọn" footer
  const leadPart = trimmed.split(/\n\s*/)[0]?.trim() || trimmed;
  if (leadPart.length < 25) return true;
  // Lead must end with proper sentence punctuation (not cut off mid-word)
  if (!/[.!?…]$/.test(leadPart)) {
    return true;
  }
  return false;
}

export function assembleFacebookFirstComment(params: {
  leadText: string;
  url: string;
  type?: 'album' | 'blog';
  hotline?: string | null;
}): string {
  const cleanUrl = (params.url || 'https://plusmoments.vn/bo-suu-tap').trim();
  const hotline = (params.hotline || '0901 577 993').trim();
  // Strip any accidental URLs, duplicate Zalo lines, or word-numbering artifacts
  const cleanLead = (params.leadText || '')
    .replace(/https?:\/\/[^\s)]+/gi, '')
    .replace(/\bplusmoments\.vn\/[^\s)]*/gi, '')
    .replace(/zalo\s*tư\s*vấn[^.\n]*/gi, '')
    .replace(/\(\d{1,3}\)\s*/g, '')
    .replace(/\b\d{1,3}\)\s*/g, '')
    .replace(/^["'“”\u2726\u2728📖\s]+|["'“”\s]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const ctaLine =
    params.type === 'blog'
      ? `Đọc trọn bài hướng dẫn chi tiết tại: ${cleanUrl}`
      : `Xem trọn bộ hình ảnh & chi tiết tại: ${cleanUrl}`;

  return `${cleanLead}\n\n${ctaLine}\nZalo tư vấn concept riêng: ${hotline}`;
}

/**
 * Builds a context-aware fallback First Comment (45–75 words, Zero-Template)
 * carrying the clean destination URL and Zalo consultation line (0901 577 993).
 */
export function buildFacebookFirstComment(params: {
  type?: 'album' | 'blog';
  url: string;
  title?: string | null;
  coupleNames?: string | null;
  location?: string | null;
  concept?: string | null;
  hotline?: string | null;
}): string {
  const cleanUrl = (params.url || '').trim();
  const hotline = (params.hotline || '0901 577 993').trim();
  const title = (params.title || '').trim();
  const couple = (params.coupleNames || '').trim();
  const location = (params.location || '').trim();
  const concept = (params.concept || '').trim();

  if (params.type === 'blog') {
    const topicPart = title
      ? `Một mẹo nhỏ nhưng cực kỳ quan trọng khi chuẩn bị cho chủ đề "${title}" là hai bạn nên chốt sớm nhịp ánh sáng và lịch trình thực tế để ngày cưới luôn thong dong, không bị chạy giờ.`
      : 'Một mẹo nhỏ giúp ngày cưới luôn nhẹ nhàng là hai bạn nên chuẩn bị trước lịch trình ánh sáng và trao đổi kỹ gu cảm xúc với ekip để từng khoảnh khắc lên hình thật tự nhiên.';
    return assembleFacebookFirstComment({
      leadText: topicPart,
      url: cleanUrl,
      type: 'blog',
      hotline,
    });
  }

  const storyLead = couple
    ? `Nhìn lại từng khung hình của ${couple}${location ? ` tại ${location}` : ''}${concept ? ` theo tinh thần ${concept}` : ''}, điều ekip nhớ nhất vẫn là sự tự nhiên và những ánh mắt không hề diễn của hai bạn.`
    : title
      ? `Mỗi khung hình trong bộ "${title}"${location ? ` tại ${location}` : ''} đều được ekip giữ trọn ánh sáng tự nhiên và những nhịp cảm xúc chân thật nhất của ngày trọng đại.`
      : 'Điều ekip PlusMoments trân trọng nhất ở mỗi bộ ảnh cưới là giữ lại đúng ánh sáng thật và cảm xúc tự nhiên nhất để nhiều năm sau nhìn lại vẫn thấy nguyên vẹn rung động.';

  return assembleFacebookFirstComment({
    leadText: storyLead,
    url: cleanUrl,
    type: 'album',
    hotline,
  });
}

/**
 * Pick 1 of 6 editorial storytelling styles.
 * - Uses postIndex rotation for variety across a series
 * - If excludeStyleId is passed (e.g. clicking AI Rewrite), picks a genuinely DIFFERENT random style
 */
export function pickEditorialStyle(
  postIndex?: number,
  excludeStyleId?: string | null
): EditorialStyleSpec {
  const candidates = excludeStyleId
    ? EDITORIAL_STYLES.filter((s) => s.id !== excludeStyleId)
    : EDITORIAL_STYLES;

  if (excludeStyleId) {
    return candidates[Math.floor(Math.random() * candidates.length)] || EDITORIAL_STYLES[0];
  }

  if (typeof postIndex === 'number' && postIndex >= 1) {
    // Rotate cleanly across the 6 styles so no two consecutive posts share a structure
    return EDITORIAL_STYLES[(postIndex - 1) % EDITORIAL_STYLES.length];
  }

  return candidates[Math.floor(Math.random() * candidates.length)] || EDITORIAL_STYLES[0];
}

export interface WeightedChunkItem {
  text: string;
  weight: number;
}

/**
 * Weighted random sampling without replacement to pick 3–5 fresh Knowledge Chunks per post.
 * Avoids feeding the exact same static top-6 chunks to every post in a series.
 */
export function weightedSampleChunks(
  pool: WeightedChunkItem[],
  minCount = 3,
  maxCount = 5
): string[] {
  const dedupedMap = new Map<string, number>();
  for (const item of pool) {
    const clean = (item.text || '').trim();
    if (clean.length < 4) continue;
    const prev = dedupedMap.get(clean) || 0;
    dedupedMap.set(clean, Math.max(prev, Math.max(0.5, item.weight)));
  }

  const remaining: WeightedChunkItem[] = Array.from(dedupedMap.entries()).map(([text, weight]) => ({
    text,
    weight,
  }));

  if (remaining.length === 0) return [];

  const targetCount = Math.min(
    remaining.length,
    minCount + Math.floor(Math.random() * (Math.max(0, maxCount - minCount) + 1))
  );

  const selected: string[] = [];
  for (let i = 0; i < targetCount && remaining.length > 0; i++) {
    const totalWeight = remaining.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.random() * totalWeight;
    let chosenIdx = remaining.length - 1;
    for (let j = 0; j < remaining.length; j++) {
      r -= remaining[j].weight;
      if (r <= 0) {
        chosenIdx = j;
        break;
      }
    }
    selected.push(remaining[chosenIdx].text);
    remaining.splice(chosenIdx, 1);
  }

  return selected;
}

export interface GeminiInlineImagePart {
  inline_data: {
    mime_type: string;
    data: string;
  };
}

/**
 * Load and resize up to 5 actual cluster images into compact base64 JPEG parts for Gemini Multimodal Vision
 */
export async function loadClusterVisionParts(
  imageUrls: string[],
  maxImages = 5
): Promise<GeminiInlineImagePart[]> {
  const targets = Array.from(new Set(imageUrls.filter(Boolean))).slice(0, maxImages);
  if (targets.length === 0) return [];

  const results = await Promise.all(
    targets.map(async (imageUrl): Promise<GeminiInlineImagePart | null> => {
      try {
        let buffer: Buffer | null = null;

        if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
          const res = await fetch(imageUrl, { signal: AbortSignal.timeout(6000) });
          if (!res.ok) return null;
          buffer = Buffer.from(await res.arrayBuffer());
        } else {
          const cleanPath = imageUrl.replace(/^\/+/, '').split('?')[0];
          const fullPath = path.join(process.cwd(), 'public', cleanPath);

          let targetPath = fullPath;
          if (cleanPath.endsWith('.webp') && !cleanPath.endsWith('-sm.webp')) {
            const smCandidate = fullPath.replace(/\.webp$/, '-sm.webp');
            if (fs.existsSync(smCandidate)) {
              targetPath = smCandidate;
            }
          }

          if (!fs.existsSync(targetPath)) return null;
          buffer = await fs.promises.readFile(targetPath);
        }

        if (!buffer || buffer.length === 0) return null;

        const resized = await sharp(buffer)
          .resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 75 })
          .toBuffer();

        return {
          inline_data: {
            mime_type: 'image/jpeg',
            data: resized.toString('base64'),
          },
        };
      } catch (err) {
        console.warn('[FB_VISION_IMAGE_LOAD_WARN]:', imageUrl, err);
        return null;
      }
    })
  );

  return results.filter((p): p is GeminiInlineImagePart => p !== null);
}

/**
 * Returns true if the text still contains raw JSON wrapper fragments (e.g. `{"caption":`, `"firstComment":`)
 * or is empty. Used as a final safety gate before saving or publishing to Meta Graph API.
 */
export function hasRawJsonLeak(text: string): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed) return true;
  if (/^\s*\{\s*"(?:caption|firstComment|firstCommentLead)"\s*:/i.test(trimmed)) return true;
  if (/"caption"\s*:\s*"/i.test(trimmed)) return true;
  if (/"firstComment(?:Lead)?"\s*:\s*"/i.test(trimmed)) return true;
  return false;
}

/**
 * Decode JSON string escape sequences (`\\n`, `\\"`, `\\\\`, `\\t`) into clean plain text.
 */
function unescapeJsonStringFragment(fragment: string): string {
  return fragment
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, ' ')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .replace(/\\+$/, '')
    .trim();
}

/**
 * Trim a trailing incomplete sentence if the caption was cut off mid-sentence
 * (does not end with terminal punctuation, emoji, hashtag line, or Studio contact footer).
 */
function trimTruncatedTrailingSentence(text: string, forceCheck = false): string {
  const trimmed = text.trim();
  if (!trimmed) return '';

  const lines = trimmed.split('\n').map((l) => l.trimEnd());
  const lastNonEmptyLine = [...lines].reverse().find((l) => l.trim().length > 0)?.trim() || '';

  // Keep intact if it ends cleanly with hashtag, Studio signature/hotline, punctuation, or emoji
  const endsCleanly =
    /^#\S+/.test(lastNonEmptyLine) ||
    /PlusMoments|Zalo|\d{3,4}\s?\d{3}/i.test(lastNonEmptyLine) ||
    /[.!?…"'”»)]$/.test(lastNonEmptyLine) ||
    /\p{Extended_Pictographic}$/u.test(lastNonEmptyLine);

  if (endsCleanly && !forceCheck) {
    return trimmed;
  }

  if (!endsCleanly) {
    // Cut back to the last complete sentence boundary (. ! ? …) if it preserves meaningful text
    const lastPunctIdx = Math.max(
      trimmed.lastIndexOf('.'),
      trimmed.lastIndexOf('!'),
      trimmed.lastIndexOf('?'),
      trimmed.lastIndexOf('…')
    );
    if (lastPunctIdx >= 40) {
      return trimmed.slice(0, lastPunctIdx + 1).trim();
    }
  }

  return trimmed;
}

/**
 * Universal sanitizer for Facebook captions:
 * 1. Unwraps markdown code fences and extracts `caption` from valid OR truncated JSON objects.
 * 2. Decodes literal `\\n` / `\\"` escape sequences into real newlines and quotes.
 * 3. Trims trailing truncated mid-sentence fragments cleanly back to the last complete sentence.
 * 4. Enforces Zero-Link discipline via `stripLinksFromFacebookCaption`.
 */
export function sanitizeSocialText(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';

  let working = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let wasTruncatedJson = false;

  // Step 1: Unwrap JSON wrapper (valid or truncated)
  if (working.startsWith('{') || /"caption"\s*:/i.test(working)) {
    let extracted = '';
    try {
      const parsed = JSON.parse(working);
      if (parsed && typeof parsed.caption === 'string' && parsed.caption.trim()) {
        extracted = parsed.caption.trim();
      }
    } catch {
      wasTruncatedJson = true;
      // Regex extraction for truncated JSON: captures everything inside "caption": "..."
      const match = working.match(/"caption"\s*:\s*"([\s\S]*?)(?:"\s*,|"\s*\}|$)/);
      if (match && match[1]) {
        extracted = unescapeJsonStringFragment(match[1]);
      }
    }

    if (extracted) {
      working = extracted;
    }
  }

  // Step 2: Normalize any remaining literal `\n` or `\"` sequences
  if (working.includes('\\n')) {
    working = unescapeJsonStringFragment(working);
  }

  // Strip stray leading/trailing quotes if wrapped
  working = working.replace(/^"+|"+$/g, '').trim();

  // Step 3: Trim dangling mid-sentence cutoffs if truncated
  working = trimTruncatedTrailingSentence(working, wasTruncatedJson);

  // Step 4: Enforce Zero-Link In Caption
  return stripLinksFromFacebookCaption(working);
}
