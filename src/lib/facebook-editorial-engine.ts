import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

export interface EditorialStyleSpec {
  id:
    | 'PHOTOGRAPHER_POV'
    | 'POETIC_HOOK'
    | 'MICRO_MOMENT'
    | 'CINEMATIC_FRAME'
    | 'INTIMATE_NOTE'
    | 'CANDID_JOY';
  label: string;
  shortName: string;
  promptGuide: string;
}

export const EDITORIAL_STYLES: EditorialStyleSpec[] = [
  {
    id: 'PHOTOGRAPHER_POV',
    label: 'Góc nhìn nhiếp ảnh gia',
    shortName: "Photographer's POV",
    promptGuide:
      'Góc nhìn người kể chuyện phía sau ống kính (Photographer\'s POV): mở bài bằng một khoảnh khắc bấm máy đắt giá nhất trong cụm ảnh — điều khiến người cầm máy phải khựng lại một nhịp để giữ trọn cảm xúc thật của hai nhân vật.',
  },
  {
    id: 'POETIC_HOOK',
    label: 'Chiêm nghiệm sâu lắng',
    shortName: 'Poetic Hook',
    promptGuide:
      'Mở đầu bằng một câu chiêm nghiệm ngắn gọn, sâu lắng và đời thật về tình yêu hoặc sự đồng hành (1–2 dòng sắc sảo, giàu dư âm như lời đề từ trên tạp chí cưới, tuyệt đối tránh văn mẫu sáo rỗng).',
  },
  {
    id: 'MICRO_MOMENT',
    label: 'Chi tiết vi mô',
    shortName: 'Micro-moment',
    promptGuide:
      'Tập trung vào chi tiết vi mô (Micro-moment): phóng đại một cử chỉ rất nhỏ nhìn thấy trong ảnh — cái siết tay nhẹ, ánh mắt ngập ngừng, khóe môi mỉm cười, hay một chi tiết rất khẽ giữa người thân và cặp đôi.',
  },
  {
    id: 'CINEMATIC_FRAME',
    label: 'Nhịp điệu điện ảnh',
    shortName: 'Cinematic Frame',
    promptGuide:
      'Nhịp điệu điện ảnh (Cinematic Frame): viết như đang mô tả một thước phim chậm có sự giao thoa giữa nguồn sáng thực tế, chuyển động tự nhiên, bố cục khung hình và cảm xúc đang diễn ra trong ảnh.',
  },
  {
    id: 'INTIMATE_NOTE',
    label: 'Lời tự sự gửi cặp đôi',
    shortName: 'Intimate Note',
    promptGuide:
      'Lời tự sự nhẹ nhàng dành cho cặp đôi (Intimate Note): giọng văn ấm áp, chân thành, thủ thỉ như một bức thư ngắn gửi riêng hai bạn để sau nhiều năm mở lại vẫn thấy nguyên vẹn cảm giác của ngày hôm ấy.',
  },
  {
    id: 'CANDID_JOY',
    label: 'Khoảnh khắc vỡ òa',
    shortName: 'Candid Joy',
    promptGuide:
      'Điểm nhấn khoảnh khắc bùng nổ niềm vui (Candid Joy): nhịp văn tươi mới, sống động, giàu năng lượng hạnh phúc, bắt trọn tiếng cười giòn tan và sự tự nhiên thoải mái không hề có kịch bản.',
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
];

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
