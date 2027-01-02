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
      'Dòng 1 (<= 16 từ, đứng riêng 1 dòng): Chụp đúng 1 chi tiết sống động thật sự có trong ảnh đính kèm (cái nắm tay lên xe hoa, nụ cười bên hội bạn bê tráp, ánh mắt nhìn nhau lúc trao nhẫn...). Cấm bịa chi tiết ngoài ảnh, cấm mở đầu bằng chữ IN HOA hay "Gửi [Tên]...".',
  },
  {
    id: 'RELATABLE_TRUTH',
    label: 'Tâm lý thật dâu rể',
    shortName: 'Relatable Truth',
    promptGuide:
      'Dòng 1 (<= 16 từ, đứng riêng 1 dòng): Chạm thẳng một nỗi lo hoặc sự thật rất đời mà dâu rể hay hỏi (VD: "Chú rể ngại ống kính, đứng đâu cũng sợ đơ — làm sao để ảnh cưới vẫn tự nhiên?"). Tuyệt đối KHÔNG mở đầu bằng "Nhiều cặp đôi...".',
  },
  {
    id: 'TAG_A_FRIEND',
    label: 'Gửi hội bạn thân & gia đình',
    shortName: 'Tag-a-Friend Hook',
    promptGuide:
      'Dòng 1 (<= 16 từ, đứng riêng 1 dòng): Gợi cảm xúc về dàn bê tráp, hội bạn thân hoặc ba mẹ có mặt trong bộ ảnh để người xem muốn tag ngay người thương/bạn thân (VD: "Ngày cưới vui nhất không phải lúc lên sân khấu, mà là lúc cả hội bạn thân rộn ràng từ 6h sáng.").',
  },
  {
    id: 'BEHIND_THE_LENS',
    label: 'Góc nhìn thật sau ống kính',
    shortName: 'Behind-the-Lens',
    promptGuide:
      'Dòng 1 (<= 16 từ, đứng riêng 1 dòng): 1 câu nhận định thẳng thắn, có gu từ kinh nghiệm 10 năm chụp phóng sự cưới Sài Gòn (VD: "Khung hình đẹp nhất của lễ gia tiên hiếm khi nằm ở lúc hai họ ngồi ngay ngắn nhìn máy."). Viết số bình thường (6h30, 1.5m), cấm đánh vần số thành chữ.',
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
  // Essay / technical / bureaucratic AI-slop phrases banned on Facebook
  'đóng vai trò quyết định',
  'bài toán thú vị',
  'một vài điều chỉnh nhỏ',
  'đòi hỏi sự tinh tế',
  'tối ưu hóa không gian',
  'sở hữu những khung hình',
  'phóng sự cưới chuẩn mực',
  'bóp méo tỷ lệ không gian',
  'giữ trọn vẹn sự trang nghiêm',
  'mời bạn ghé xem trọn vẹn',
  'người thợ bấm máy',
  'không thể phủ nhận',
  'chính là chìa khóa',
  'mang đến cảm giác',
  'từ đó tạo nên',
  'tỏa sáng rực rỡ',
];

/**
 * Regex patterns catching unnatural TTS/AI spelled-out camera specs and measurements
 * (e.g. "tiêu cự ba mươi lăm milimét", "hai mét rưỡi", "mười lăm phút").
 */
export const SPELLED_OUT_TECH_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: 'đánh vần thông số ống kính bằng chữ (milimét)',
    regex: /\b(?:mười|hai mươi|ba mươi|năm mươi|tám mươi|bảy mươi)[\p{L}\s]{0,20}(?:milimét|mili\s*mét|mi-li-mét)\b/iu,
  },
  {
    label: 'đánh vần khoảng cách mét bằng chữ (VD: hai mét rưỡi → nên viết 2.5m)',
    regex: /\b(?:một|hai|ba|bốn|năm)\s+mét(?:\s+rưỡi)?\b/iu,
  },
  {
    label: 'đánh vần giờ sáng/chiều rườm rà (VD: sáu rưỡi sáng → nên viết 6h30 sáng)',
    regex: /\b(?:năm|sáu|bảy|tám|chín|mười)\s+(?:giờ\s+)?rưỡi\s+(?:sáng|chiều|tối)\b/iu,
  },
  {
    label: 'đánh vần số phút bằng chữ (VD: mười lăm phút → nên viết 15 phút)',
    regex: /\b(?:mười|mười lăm|hai mươi|ba mươi)\s+phút\b/iu,
  },
];

export const BANNED_BOT_CLOSINGS: string[] = [
  'gam màu truyền thống hay hiện đại',
  'còn hai bạn đang chuẩn bị cưới vào tháng mấy',
  'bạn nghĩ sao về điều này',
  'hãy để lại bình luận bên dưới nhé',
];

export interface FacebookCaptionQualityReport {
  passed: boolean;
  score: number;
  issues: string[];
  stats: {
    wordCount: number;
    firstLineChars: number;
    firstLineWords: number;
    paragraphCount: number;
    maxParagraphWords: number;
  };
}

/**
 * Strips the official PlusMoments brand footer and trailing hashtags so quality metrics
 * inspect only the editorial body of the Facebook post.
 */
export function extractFacebookCaptionBody(caption: string): string {
  const lines = String(caption || '')
    .split('\n')
    .map((l) => l.trimEnd());

  while (lines.length > 0) {
    const last = lines[lines.length - 1].trim();
    if (
      !last ||
      /^#[^\s]+(?:\s+#[^\s]+)*$/i.test(last) ||
      /plusmoments\s*[—\-–]\s*wedding/i.test(last) ||
      (/zalo|hotline/i.test(last) && /cao thắng|hồ chí minh|tp\.?\s*hcm|0\d{8,}/i.test(last))
    ) {
      lines.pop();
    } else {
      break;
    }
  }

  return lines.join('\n').trim();
}

/**
 * Deterministic Post-Generation Quality Gate for Fanpage captions.
 * Detects robotic essay prose, wall-of-text hooks, spelled-out numbers, clichés,
 * hallucinated studio address ("hẻm Cao Thắng") inside story copy, and generic bot closings.
 */
export function evaluateFacebookCaptionQuality(
  caption: string,
  options?: { allowStudioAddressInBody?: boolean }
): FacebookCaptionQualityReport {
  const body = extractFacebookCaptionBody(caption);
  const lowerBody = body.toLowerCase();
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const nonEmptyLines = body
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const firstLine = nonEmptyLines[0] || '';
  const firstLineWords = firstLine ? firstLine.split(/\s+/).filter(Boolean).length : 0;
  const firstLineChars = firstLine.length;
  const wordCount = body ? body.split(/\s+/).filter(Boolean).length : 0;
  const maxParagraphWords = paragraphs.reduce((max, p) => {
    const subLines = p
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const isBulletBlock =
      subLines.length > 1 &&
      subLines.every((l) => /^(?:[—\-–•*]|\d+[.)])\s+/.test(l));

    if (isBulletBlock) {
      const longestBullet = subLines.reduce(
        (bMax, line) => Math.max(bMax, line.split(/\s+/).filter(Boolean).length),
        0
      );
      return Math.max(max, longestBullet);
    }

    const wc = p.split(/\s+/).filter(Boolean).length;
    return Math.max(max, wc);
  }, 0);

  const issues: string[] = [];

  if (!body || wordCount < 65) {
    issues.push(`Thân bài quá ngắn (${wordCount} từ, cần tối thiểu 75 từ có nội dung thực chất).`);
  } else if (wordCount > 195) {
    issues.push(`Thân bài quá dài (${wordCount} từ, cần tinh gọn dưới 185 từ để không bị ngợp trên điện thoại).`);
  }

  // 1. 3-Second Scroll-Stopper Hook Check (Line 1 must stand crisp and punchy)
  if (firstLineChars > 155 || firstLineWords > 30) {
    issues.push(
      `Dòng 1 quá dài (${firstLineWords} từ / ${firstLineChars} ký tự) — bị dính thành tường chữ, mất hook 3 giây. Phải mở đầu bằng ĐÚNG 1 câu ngắn dưới 18 từ rồi xuống dòng trắng.`
    );
  }
  const cleanFirstLower = firstLine.toLowerCase().replace(/^["'“”‘’•\-–—\s]+/, '');
  const bannedStarts = [
    'nhiều cặp đôi',
    'các cặp đôi',
    'mỗi cặp đôi',
    'bạn có bao giờ',
    'trong ngày trọng đại',
    'gửi cô dâu và chú rể',
  ];
  for (const prefix of bannedStarts) {
    if (cleanFirstLower.startsWith(prefix)) {
      issues.push(`Mở đầu bằng cụm sáo rỗng bị cấm: "${prefix}".`);
    }
  }
  if (firstLine.length >= 12 && firstLine === firstLine.toUpperCase() && /[A-ZÀ-Ỹ]/.test(firstLine)) {
    issues.push('Dòng đầu viết HOA toàn bộ như bài quảng cáo spam.');
  }

  // 2. Scannability Check (No heavy mobile walls of text)
  if (paragraphs.length < 2) {
    issues.push('Thiếu ngắt đoạn thoáng mắt (cần ít nhất 3 đoạn ngắn cách nhau bằng dòng trống).');
  }
  if (maxParagraphWords > 65) {
    issues.push(
      `Có đoạn văn dài ${maxParagraphWords} từ (vượt ngưỡng 65 từ/đoạn), gây mỏi mắt trên điện thoại — hãy tách đoạn ngắn 2–3 dòng hoặc dùng gạch ý "—".`
    );
  }

  // 3. Cliché & Robotic Essay Slop Check
  for (const phrase of AI_CLICHE_BLACKLIST) {
    if (lowerBody.includes(phrase.toLowerCase())) {
      issues.push(`Chứa cụm văn mẫu / văn hành chính AI: "${phrase}".`);
    }
  }

  // 4. Spelled-Out Tech/Measurements Check
  for (const pat of SPELLED_OUT_TECH_PATTERNS) {
    if (pat.regex.test(body)) {
      issues.push(`Diễn đạt thiếu tự nhiên: ${pat.label}.`);
    }
  }

  // 5. Hallucinated Studio Address Inside Bride/Groom Story Body
  if (!options?.allowStudioAddressInBody && /\b(?:hẻm\s+)?cao\s+thắng\b/i.test(lowerBody)) {
    issues.push(
      'Tự bịa địa chỉ studio ("Cao Thắng") gắn vào nhà cô dâu/bối cảnh câu chuyện. Địa chỉ studio chỉ đặt ở chữ ký cuối bài.'
    );
  }

  // 6. Generic Bot Closing Check
  for (const closing of BANNED_BOT_CLOSINGS) {
    if (lowerBody.includes(closing)) {
      issues.push(`Câu hỏi kết bài khuôn mẫu kiểu bot: "${closing}".`);
    }
  }

  // 7. Zero-Link Check
  if (/https?:\/\/|plusmoments\.vn\//i.test(body)) {
    issues.push('Thân bài chứa đường link URL (vi phạm kỷ luật Zero-Link In Caption).');
  }

  const score = Math.max(0, 100 - issues.length * 18);
  return {
    passed: issues.length === 0,
    score,
    issues,
    stats: {
      wordCount,
      firstLineChars,
      firstLineWords,
      paragraphCount: paragraphs.length,
      maxParagraphWords,
    },
  };
}

/**
 * Checks whether an AI-generated firstCommentLead sounds human and natural
 * (rejects bureaucratic/robotic templates and word-count leaks).
 */
export function evaluateFirstCommentQuality(leadText: string): {
  passed: boolean;
  issues: string[];
} {
  const clean = String(leadText || '').trim();
  const lower = clean.toLowerCase();
  const words = clean ? clean.split(/\s+/).filter(Boolean).length : 0;
  const issues: string[] = [];

  if (!clean || words < 15) {
    issues.push('Lời dẫn bình luận quá ngắn hoặc trống.');
  } else if (words > 75) {
    issues.push(`Lời dẫn bình luận hơi dài (${words} từ, nên gọn trong 25–55 từ).`);
  }
  if (/\(\d{1,3}\)\s*\S+|\b\d{1,3}\)\s+[a-zA-ZÀ-ỹ]/u.test(clean)) {
    issues.push('Chứa lỗi đánh số đếm từ của AI.');
  }
  if (clean && !/[.!?…]$/.test(clean)) {
    issues.push('Bình luận bị cắt giữa chừng, thiếu dấu kết câu.');
  }

  const roboticCommentPhrases = [
    'đòi hỏi sự tinh tế',
    'mời bạn ghé xem trọn vẹn',
    'sở hữu những khung hình',
    'phóng sự cưới chuẩn mực',
    'tối ưu hóa không gian',
    'xem trọn vẹn bộ ảnh chất lượng cao của hai bạn tại website plusmoments',
  ];
  for (const p of roboticCommentPhrases) {
    if (lower.includes(p)) {
      issues.push(`Bình luận mang văn phong hành chính/robot: "${p}".`);
    }
  }

  return { passed: issues.length === 0, issues };
}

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
      ? `Tụi mình đã tổng hợp chi tiết các lưu ý thực tế về "${title}" kèm hình minh họa ngay bên dưới — mấy bạn sắp cưới lưu lại đọc trước 1 lượt cho ngày lễ thật thong dong nha.`
      : 'Tụi mình đã ghi lại đầy đủ checklist ánh sáng và cách sắp xếp lịch trình ngày cưới ngay bên dưới để hai bạn tham khảo trước cho nhẹ đầu nha.';
    return assembleFacebookFirstComment({
      leadText: topicPart,
      url: cleanUrl,
      type: 'blog',
      hotline,
    });
  }

  const storyLead = couple
    ? `Trọn bộ ảnh chất lượng gốc của ${couple}${location ? ` tại ${location}` : ''} vẫn còn nhiều khoảnh khắc tự nhiên phía sau mà bài đăng chưa up hết — mời cả nhà ghé xem thêm nha.`
    : title
      ? `Trọn bộ "${title}"${location ? ` tại ${location}` : ''} bản gốc sắc nét tụi mình đã cập nhật đủ trên web, bạn nào đang tìm cảm hứng cho ngày cưới ghé xem thêm nhé.`
      : 'Trọn bộ hình ảnh chất lượng gốc của buổi chụp tụi mình để sẵn bên dưới để hai bạn dễ xem chi tiết màu phim và cảm xúc thật nha.';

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
