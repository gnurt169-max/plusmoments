import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';

export interface SemanticChunkDetail {
  settingCeremony: string;
  emotionMoment: string;
  lightingComposition: string;
  semanticTags: string[];
}

export interface VisionAIChunk {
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
  } catch {}
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (match && match[1]) {
    try {
      return JSON.parse(match[1].trim());
    } catch {}
  }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    } catch {}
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
 * Call Gemini Vision AI to analyze an image and return structured chunk
 */
export async function analyzeImageWithVisionAI(imageUrl: string): Promise<VisionAIChunk | null> {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
    });
    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      console.warn('[VISION_AI_WARN]: Chưa cấu hình Gemini API Key.');
      return null;
    }

    const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite').replace(/^models\//, '').trim();
    const candidateModels = [
      preferredModel,
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
      'gemini-3.8-flash',
    ].filter((m, idx, arr) => m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx);

    const imgData = await getImageBase64(imageUrl);
    if (!imgData) {
      console.warn('[VISION_AI_WARN]: Không thể đọc dữ liệu ảnh:', imageUrl);
      return null;
    }

    const prompt = `Bạn là Giám đốc Hình ảnh & Chuyên gia Thị giác cho PlusMoments Wedding Studio (plusmoments.vn).
Hãy phân tích sâu bức ảnh cưới này theo 4 tầng ngữ nghĩa và chấm điểm thẩm mỹ/chuyển đổi:
1. Bối cảnh & Nghi thức (settingCeremony): VD "Lễ Gia Tiên áo dài đỏ truyền thống", "Lễ đường nhà hàng sang trọng", "Pre-wedding ngoại cảnh Đà Lạt".
2. Cảm xúc & Khoảnh khắc (emotionMoment): VD "Cô dâu cầm quạt hoa sen mỉm cười rạng rỡ", "Nghi thức trao nhẫn xúc động", "Khoảnh khắc cặp đôi nhận bao lì xì vui vẻ".
3. Ánh sáng, Bố cục & Góc máy (lightingComposition): VD "Ánh sáng tự nhiên mềm mại, bokeh ấm, khung dọc 9:16 chuẩn Reels/Story".
4. Chấm điểm thẩm mỹ & thu hút (aestheticScore từ 1 đến 100):
   - 88–98: Ảnh sắc nét, biểu cảm gương mặt tự nhiên rạng rỡ, ánh sáng điện ảnh, bố cục sạch đẹp, có sức hút dừng lướt (scroll-stopping) cho Quảng cáo & Ảnh bìa Fanpage.
   - 65–87: Ảnh đẹp ổn định, tự nhiên nhưng góc máy hoặc biểu cảm ở mức khá.
   - 1–55: Ảnh mờ nhòe, nhắm mắt, ngược sáng hỏng nét, HOẶC ảnh chụp bảng giá / chữ text / QR code / poster thô (isPricingOrTextGraphic = true).

Trả về DUY NHẤT một khối JSON hợp lệ theo định dạng:
{
  "settingCeremony": "Bối cảnh & Nghi thức cụ thể",
  "emotionMoment": "Cảm xúc & Khoảnh khắc nổi bật của nhân vật",
  "lightingComposition": "Ánh sáng, màu sắc, bố cục & góc máy",
  "visualDescription": "Mô tả tổng hợp tự nhiên, đầy đủ về bối cảnh, trang phục, cảm xúc và ánh sáng trong ảnh",
  "mainSubject": "Chủ thể chính (ngắn gọn 5-10 từ)",
  "colorMood": "Tone màu và ánh sáng",
  "suggestedAlt": "Alt text mô tả sang trọng chuẩn Google Image SEO dưới 100 ký tự",
  "suggestedCaption": "Chú thích ảnh tinh tế, ngắn gọn (dưới 120 ký tự)",
  "tags": ["từ khóa ngữ nghĩa 1", "từ khóa ngữ nghĩa 2", "từ khóa ngữ nghĩa 3"],
  "chunkName": "Cụm chủ đề phù hợp nhất (1 trong: Lễ Gia Tiên Truyền Thống | Nghi Thức Trao Nhẫn & Lễ Đường | Váy Cưới & Phụ Kiện Chi Tiết | Chân Dung Cô Dâu Chú Rể | Pre-Wedding Ngoại Cảnh | Studio Tối Giản Hàn Quốc | Tiệc Cưới & Không Gian Sang Trọng | Khoảnh Khắc Cảm Xúc & Phóng Sự)",
  "aestheticScore": 90,
  "isPricingOrTextGraphic": false
}`;

    for (const modelName of candidateModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;

          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    { text: prompt },
                    {
                      inlineData: {
                        mimeType: imgData.mimeType,
                        data: imgData.base64,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.2,
                responseMimeType: 'application/json',
              },
            }),
            signal: AbortSignal.timeout(15000),
          });

          if (!res.ok) {
            const errText = await res.text().catch(() => '');
            console.warn(`[VISION_AI_WARN] Model ${modelName} (attempt ${attempt + 1}) HTTP ${res.status}: ${errText.slice(0, 120)}`);
            if (res.status === 429 && attempt === 0) {
              await new Promise((r) => setTimeout(r, 1200));
              continue;
            }
            break;
          }

          const data = await res.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const parsed = extractJson(rawText);

          if (parsed && (parsed.visualDescription || parsed.suggestedAlt || parsed.settingCeremony)) {
            const isPricing = Boolean(parsed.isPricingOrTextGraphic);
            const rawScore = Number(parsed.aestheticScore);
            const aestheticScore = isPricing
              ? Math.min(45, Number.isFinite(rawScore) ? Math.max(1, Math.round(rawScore)) : 35)
              : Number.isFinite(rawScore)
              ? Math.max(1, Math.min(100, Math.round(rawScore)))
              : 78;
            const isBestHero = aestheticScore >= 88 && !isPricing;
            const semanticTags = Array.isArray(parsed.tags) ? parsed.tags.map(String).filter(Boolean) : [];
            const settingCeremony = String(parsed.settingCeremony || '').trim();
            const emotionMoment = String(parsed.emotionMoment || '').trim();
            const lightingComposition = String(parsed.lightingComposition || '').trim();
            const chunkSummary = [settingCeremony, emotionMoment, lightingComposition]
              .filter(Boolean)
              .join(' • ');

            const rawChunk: VisionAIChunk = {
              visualDescription:
                parsed.visualDescription ||
                chunkSummary ||
                'Khoảnh khắc chụp ảnh cưới nghệ thuật tại PlusMoments Studio',
              mainSubject: parsed.mainSubject || 'Ảnh cưới nghệ thuật',
              colorMood: parsed.colorMood || lightingComposition || 'Phong cách sang trọng, tối giản',
              suggestedAlt: parsed.suggestedAlt || 'Ảnh cưới nghệ thuật sang trọng tại PlusMoments Studio',
              suggestedCaption: parsed.suggestedCaption || '',
              tags: semanticTags,
              chunkName: parsed.chunkName || undefined,
              settingCeremony,
              emotionMoment,
              lightingComposition,
              semanticChunks: {
                settingCeremony,
                emotionMoment,
                lightingComposition,
                semanticTags,
              },
              chunkSummary,
              aestheticScore,
              isBestHero,
              isPricingOrTextGraphic: isPricing,
              aiStatus: 'DONE',
              analyzedAt: new Date().toISOString(),
            };
            rawChunk.chunkName = inferChunkName(rawChunk);
            return rawChunk;
          }
          break;
        } catch (err: any) {
          console.warn(`[VISION_AI_WARN] Model ${modelName} (attempt ${attempt + 1}) failed:`, err.message);
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 800));
          }
        }
      }
    }

    return null;
  } catch (error) {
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

