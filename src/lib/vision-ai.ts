import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import {
  callGeminiPartsWithFallback,
  extractGeminiJson,
  isGeminiQuotaExceededErrorInstance,
} from '@/lib/gemini-config';

export type MainSubjectsEnum =
  | 'COUPLE'
  | 'BRIDE_SOLO'
  | 'GROOM_SOLO'
  | 'FAMILY_GUESTS'
  | 'BRIDESMAIDS_GROOMSMEN'
  | 'DETAIL_OBJECT'
  | 'VENUE';

export type ContextCategoryEnum =
  | 'LE_GIA_TIEN'
  | 'TIEC_CUOI'
  | 'PRE_WEDDING_STUDIO'
  | 'PRE_WEDDING_OUTDOOR'
  | 'HAU_TRUONG';

export type ShotRoleEnum =
  | 'HERO_PORTRAIT'
  | 'EMOTIONAL_MOMENT'
  | 'CLOSEUP_DETAIL'
  | 'WIDE_ATMOSPHERE';

export interface SemanticChunkDetail {
  exactDescription?: string;
  mainSubjects?: MainSubjectsEnum;
  contextCategory?: ContextCategoryEnum;
  shotRole?: ShotRoleEnum;
  aestheticScore?: number;
  isAdWorthy?: boolean;
  semanticTags: string[];
  settingCeremony?: string;
  emotionMoment?: string;
  lightingComposition?: string;
}

export interface VisionAIChunk {
  exactDescription?: string;
  mainSubjects?: MainSubjectsEnum;
  contextCategory?: ContextCategoryEnum;
  shotRole?: ShotRoleEnum;
  isAdWorthy?: boolean;
  visualDescription: string;
  mainSubject: string;
  colorMood: string;
  suggestedAlt: string;
  suggestedCaption?: string;
  tags?: string[];
  chunkName?: string;
  settingCeremony?: string;
  emotionMoment?: string;
  lightingComposition?: string;
  semanticChunks?: SemanticChunkDetail;
  chunkSummary?: string;
  aestheticScore?: number;
  isBestHero?: boolean;
  isPricingOrTextGraphic?: boolean;
  aiStatus?: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';
  analyzedAt?: string;
  error?: string;
}

export function inferChunkName(chunk: Partial<VisionAIChunk>): string {
  if (chunk.chunkName && typeof chunk.chunkName === 'string' && chunk.chunkName.trim().length > 2) {
    return chunk.chunkName.trim();
  }
  const text = `${chunk.mainSubject || ''} ${chunk.visualDescription || ''} ${(chunk.tags || []).join(' ')}`.toLowerCase();
  if (text.includes('gia tiên') || text.includes('áo dài') || text.includes('bàn thờ') || text.includes('trầu cau') || text.includes('rước dâu') || text.includes('nhà gái') || text.includes('nhà trai')) {
    return 'Lễ Gia Tiên Truyền Thống';
  }
  if (text.includes('nhẫn') || text.includes('trao nhẫn') || text.includes('lễ đường') || text.includes('thề nguyện') || text.includes('cắt bánh') || text.includes('rót rượu')) {
    return 'Nghi Thức Trao Nhẫn & Lễ Đường';
  }
  if (text.includes('váy') || text.includes('giày') || text.includes('hoa cưới') || text.includes('thiệp') || text.includes('khăn voan') || text.includes('trang sức') || text.includes('phụ kiện') || text.includes('tuxedo')) {
    return 'Váy Cưới & Phụ Kiện Chi Tiết';
  }
  if (text.includes('ngoại cảnh') || text.includes('đà lạt') || text.includes('hoàng hôn') || text.includes('biển') || text.includes('đồi thông') || text.includes('thiên nhiên') || text.includes('outdoor')) {
    return 'Pre-Wedding Ngoại Cảnh';
  }
  if (text.includes('studio') || text.includes('hàn quốc') || text.includes('phông trơn') || text.includes('tối giản') || text.includes('editorial')) {
    return 'Studio Tối Giản Hàn Quốc';
  }
  if (text.includes('tiệc') || text.includes('sảnh tiệc') || text.includes('bàn tiệc') || text.includes('ánh nến') || text.includes('party') || text.includes('sự kiện')) {
    return 'Tiệc Cưới & Không Gian Sang Trọng';
  }
  if (text.includes('cười') || text.includes('nước mắt') || text.includes('ôm') || text.includes('cảm xúc') || text.includes('hôn') || text.includes('phóng sự') || text.includes('khoảnh khắc')) {
    return 'Khoảnh Khắc Cảm Xúc & Phóng Sự';
  }
  return 'Chân Dung Cô Dâu Chú Rể';
}

function extractJson(text: string): any {
  if (!text) return null;
  try {
    return JSON.parse(text.trim());
  } catch { }
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (match && match[1]) {
    try {
      return JSON.parse(match[1].trim());
    } catch { }
  }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    } catch { }
  }
  return null;
}

/**
 * Load image file as base64 and mimeType (optimizing size with sharp for fast Vision API call)
 */
async function getImageBase64(imageUrl: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    let buffer: Buffer | null = null;
    let mimeType = 'image/jpeg';

    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      const res = await fetch(imageUrl);
      if (!res.ok) return null;
      const arrayBuf = await res.arrayBuffer();
      buffer = Buffer.from(arrayBuf);
      const ct = res.headers.get('content-type');
      if (ct && ct.startsWith('image/')) mimeType = ct;
    } else {
      // Local image in public folder
      const cleanPath = imageUrl.replace(/^\/+/, '').split('?')[0];
      const fullPath = path.join(process.cwd(), 'public', cleanPath);

      // Prioritize lightweight -sm.webp variant if available on disk for fast Vision AI inference
      let targetPath = fullPath;
      if (cleanPath.endsWith('.webp') && !cleanPath.endsWith('-sm.webp')) {
        const smCandidate = fullPath.replace(/\.webp$/, '-sm.webp');
        if (fs.existsSync(smCandidate)) {
          targetPath = smCandidate;
        }
      }

      if (!fs.existsSync(targetPath)) return null;

      buffer = await fs.promises.readFile(targetPath);
      const ext = path.extname(targetPath).toLowerCase();
      if (ext === '.webp') mimeType = 'image/webp';
      else if (ext === '.png') mimeType = 'image/png';
      else if (ext === '.avif') mimeType = 'image/avif';
      else mimeType = 'image/jpeg';
    }

    if (!buffer || buffer.length === 0) return null;

    // Optimize image dimension (max 1024px) to save bandwidth and speed up Gemini Vision inference
    try {
      const optimized = await sharp(buffer)
        .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
      return {
        base64: optimized.toString('base64'),
        mimeType: 'image/jpeg',
      };
    } catch {
      return {
        base64: buffer.toString('base64'),
        mimeType,
      };
    }
  } catch (err) {
    console.warn('[VISION_IMAGE_LOAD_ERROR]:', err);
    return null;
  }
}

/**
 * Strict 1-to-1 Vision Analysis (1 image = 1 strict JSON object) with Commercial Ad-Worthy Scoring.
 * Re-throws GeminiQuotaExceededError so callers can transition to WAITING_QUOTA instead of corrupting data.
 */
export async function analyzeImageWithVisionAI(imageUrl: string): Promise<VisionAIChunk | null> {
  const imgData = await getImageBase64(imageUrl);
  if (!imgData) {
    console.warn('[VISION_AI_WARN]: Không thể đọc dữ liệu ảnh:', imageUrl);
    return null;
  }

  const prompt = `Bạn là Giám đốc Hình ảnh thương mại của PlusMoments Wedding Studio (plusmoments.vn).
QUY TẮC TUYỆT ĐỐI 1-1: CHỈ mô tả 100% những gì THỰC SỰ nhìn thấy trong ĐÚNG bức ảnh đính kèm này. TUYỆT ĐỐI KHÔNG suy diễn hay bịa thêm chi tiết không có trong khung hình.

Hãy chấm điểm thẩm mỹ thương mại và trả về DUY NHẤT 1 đối tượng JSON hợp lệ (không bọc markdown):
{
  "exactDescription": "Mô tả chính xác 100% nhân vật, trang phục, hành động, bối cảnh và ánh sáng thực sự xuất hiện trong ĐÚNG tấm ảnh này (20-40 từ tiếng Việt tự nhiên)",
  "mainSubjects": "1 trong: COUPLE | BRIDE_SOLO | GROOM_SOLO | FAMILY_GUESTS | BRIDESMAIDS_GROOMSMEN | DETAIL_OBJECT | VENUE",
  "contextCategory": "1 trong: LE_GIA_TIEN | TIEC_CUOI | PRE_WEDDING_STUDIO | PRE_WEDDING_OUTDOOR | HAU_TRUONG",
  "shotRole": "1 trong: HERO_PORTRAIT | EMOTIONAL_MOMENT | CLOSEUP_DETAIL | WIDE_ATMOSPHERE",
  "aestheticScore": 85,
  "isAdWorthy": true,
  "isPricingOrTextGraphic": false,
  "semanticTags": ["từ khóa 1", "từ khóa 2", "từ khóa 3"],
  "suggestedAlt": "Alt text mô tả chuẩn SEO dưới 95 ký tự",
  "chunkName": "1 trong: Lễ Gia Tiên Truyền Thống | Nghi Thức Trao Nhẫn & Lễ Đường | Váy Cưới & Phụ Kiện Chi Tiết | Chân Dung Cô Dâu Chú Rể | Pre-Wedding Ngoại Cảnh | Studio Tối Giản Hàn Quốc | Tiệc Cưới & Không Gian Sang Trọng | Khoảnh Khắc Cảm Xúc & Phóng Sự"
}

TIÊU CHÍ NGHIÊM NGẶT CHO isAdWorthy (CHỈ true KHI ĐẠT ĐỦ TẤT CẢ):
- Ảnh sắc nét, ánh sáng đẹp, bố cục sạch sẽ, thần thái sang trọng.
- Nhân vật chính là Cô Dâu / Chú Rể (COUPLE hoặc BRIDE_SOLO) hoặc chi tiết nghệ thuật đắt giá (DETAIL_OBJECT).
- KHÔNG nhắm mắt, KHÔNG cười lố/méo mặt, KHÔNG vướng người thừa phía trước, KHÔNG phải ảnh chụp khách mời (FAMILY_GUESTS), phù dâu/phù rể (BRIDESMAIDS_GROOMSMEN), hay poster bảng giá.`;

  try {
    const aiRes = await callGeminiPartsWithFallback({
      parts: [
        { text: prompt },
        {
          inlineData: {
            mimeType: imgData.mimeType,
            data: imgData.base64,
          },
        },
      ],
      temperature: 0.15,
      maxOutputTokens: 1024,
      responseMimeType: 'application/json',
      timeoutMs: 25000,
      priority: 'normal',
      executionMode: 'background',
    });

    const parsed = extractGeminiJson(aiRes.text) || extractJson(aiRes.text);
    if (!parsed || (!parsed.exactDescription && !parsed.visualDescription)) {
      return null;
    }

    const VALID_SUBJECTS: MainSubjectsEnum[] = [
      'COUPLE',
      'BRIDE_SOLO',
      'GROOM_SOLO',
      'FAMILY_GUESTS',
      'BRIDESMAIDS_GROOMSMEN',
      'DETAIL_OBJECT',
      'VENUE',
    ];
    const VALID_CONTEXTS: ContextCategoryEnum[] = [
      'LE_GIA_TIEN',
      'TIEC_CUOI',
      'PRE_WEDDING_STUDIO',
      'PRE_WEDDING_OUTDOOR',
      'HAU_TRUONG',
    ];
    const VALID_ROLES: ShotRoleEnum[] = [
      'HERO_PORTRAIT',
      'EMOTIONAL_MOMENT',
      'CLOSEUP_DETAIL',
      'WIDE_ATMOSPHERE',
    ];

    const mainSubjects: MainSubjectsEnum = VALID_SUBJECTS.includes(parsed.mainSubjects)
      ? parsed.mainSubjects
      : 'COUPLE';
    const contextCategory: ContextCategoryEnum = VALID_CONTEXTS.includes(parsed.contextCategory)
      ? parsed.contextCategory
      : 'LE_GIA_TIEN';
    const shotRole: ShotRoleEnum = VALID_ROLES.includes(parsed.shotRole)
      ? parsed.shotRole
      : 'EMOTIONAL_MOMENT';

    const isPricing = Boolean(parsed.isPricingOrTextGraphic);
    const rawScore = Number(parsed.aestheticScore);
    const aestheticScore = isPricing
      ? Math.min(45, Number.isFinite(rawScore) && rawScore > 0 ? Math.max(1, Math.round(rawScore)) : 35)
      : Number.isFinite(rawScore) && rawScore > 0
        ? Math.max(1, Math.min(100, Math.round(rawScore)))
        : 0;

    const commercialAllowedSubjects: MainSubjectsEnum[] = ['COUPLE', 'BRIDE_SOLO', 'DETAIL_OBJECT'];
    const isAdWorthy =
      Boolean(parsed.isAdWorthy) &&
      !isPricing &&
      aestheticScore >= 82 &&
      commercialAllowedSubjects.includes(mainSubjects);

    const isBestHero =
      isAdWorthy &&
      aestheticScore >= 86 &&
      (mainSubjects === 'COUPLE' || mainSubjects === 'BRIDE_SOLO') &&
      (shotRole === 'HERO_PORTRAIT' || shotRole === 'EMOTIONAL_MOMENT');

    const exactDescription = String(parsed.exactDescription || parsed.visualDescription || '').trim();
    const semanticTags = Array.isArray(parsed.semanticTags)
      ? parsed.semanticTags.map(String).filter(Boolean)
      : Array.isArray(parsed.tags)
        ? parsed.tags.map(String).filter(Boolean)
        : [];

    const semanticChunks: SemanticChunkDetail = {
      exactDescription,
      mainSubjects,
      contextCategory,
      shotRole,
      aestheticScore,
      isAdWorthy,
      semanticTags,
      settingCeremony: contextCategory,
      emotionMoment: exactDescription,
      lightingComposition: shotRole,
    };

    const rawChunk: VisionAIChunk = {
      exactDescription,
      mainSubjects,
      contextCategory,
      shotRole,
      isAdWorthy,
      visualDescription: exactDescription,
      mainSubject: mainSubjects,
      colorMood: contextCategory,
      suggestedAlt: String(parsed.suggestedAlt || exactDescription.slice(0, 95)).trim(),
      suggestedCaption: exactDescription.slice(0, 120),
      tags: semanticTags,
      chunkName: parsed.chunkName || undefined,
      settingCeremony: contextCategory,
      emotionMoment: exactDescription,
      lightingComposition: shotRole,
      semanticChunks,
      chunkSummary: exactDescription,
      aestheticScore,
      isBestHero,
      isPricingOrTextGraphic: isPricing,
      aiStatus: 'DONE',
      analyzedAt: new Date().toISOString(),
    };
    rawChunk.chunkName = inferChunkName(rawChunk);
    return rawChunk;
  } catch (error) {
    if (isGeminiQuotaExceededErrorInstance(error)) {
      throw error;
    }
    console.error('[VISION_AI_EXCEPTION]:', error);
    return null;
  }
}

/**
 * Get cached chunk or analyze on-the-fly and cache into Database MediaFile
 */
export async function getOrAnalyzeImageChunk(
  imageUrl: string,
  mediaId?: string | null
): Promise<VisionAIChunk | null> {
  try {
    const cleanUrl = imageUrl.split('?')[0].trim();

    // 1. Look for existing MediaFile record in DB
    let dbFile = null;
    if (mediaId && !mediaId.startsWith('/')) {
      dbFile = await prisma.mediaFile.findUnique({ where: { id: mediaId } });
    }
    if (!dbFile) {
      dbFile = await prisma.mediaFile.findFirst({ where: { url: cleanUrl } });
    }

    // 2. Return cached aiContextChunk if already present
    if (dbFile?.aiContextChunk) {
      const cached = dbFile.aiContextChunk as any;
      if (cached && (cached.visualDescription || cached.suggestedAlt)) {
        if (!cached.chunkName) {
          cached.chunkName = inferChunkName(cached);
        }
        return cached as VisionAIChunk;
      }
    }

    // 3. Analyze with Vision AI
    const analyzed = await analyzeImageWithVisionAI(cleanUrl);
    if (!analyzed) return null;

    // 4. Cache into database (preserving any existing blurDataUrl field)
    if (dbFile) {
      const existingChunk =
        dbFile.aiContextChunk && typeof dbFile.aiContextChunk === 'object'
          ? (dbFile.aiContextChunk as Record<string, any>)
          : {};
      await prisma.mediaFile.update({
        where: { id: dbFile.id },
        data: { aiContextChunk: { ...existingChunk, ...analyzed } as any },
      });
    } else {
      // Create new record for this file so chunk is persistently cached
      const filename = path.basename(cleanUrl);
      await prisma.mediaFile
        .create({
          data: {
            name: filename.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
            url: cleanUrl,
            size: 0,
            format: path.extname(cleanUrl).replace('.', '').toUpperCase() || 'WEBP',
            aiContextChunk: analyzed as any,
          },
        })
        .catch((e) => console.warn('[MEDIA_FILE_CREATE_CHUNK_WARN]:', e));
    }

    return analyzed;
  } catch (error) {
    console.error('[GET_OR_ANALYZE_CHUNK_ERROR]:', error);
    return null;
  }
}

/**
 * Background worker task to analyze image chunk asynchronously
 */
export async function analyzeAndCacheImageChunk(mediaId: string, imageUrl: string): Promise<void> {
  try {
    // Run asynchronously without blocking the upload response
    setTimeout(async () => {
      try {
        await getOrAnalyzeImageChunk(imageUrl, mediaId);
      } catch (e) {
        console.error('[ASYNC_CHUNK_WORKER_ERROR]:', e);
      }
    }, 100);
  } catch (err) {
    console.error('[BACKGROUND_CHUNK_TRIGGER_ERROR]:', err);
  }
}

