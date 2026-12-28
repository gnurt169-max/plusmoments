import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrAnalyzeImageChunk, VisionAIChunk } from '@/lib/vision-ai';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';
import {
  callGeminiPartsWithFallback,
  extractGeminiJson,
  getApiKeyPoolSnapshot,
} from '@/lib/gemini-config';
import { buildPhotographerPersonaPrompt } from '@/lib/ai-persona';

export const dynamic = 'force-dynamic';

function extractJsonFromText(text: string): any {
  if (!text) return null;

  // 1. Clean JSON parse directly
  try {
    return JSON.parse(text.trim());
  } catch {}

  // 2. Extract from markdown code block ```json ... ``` or ``` ... ```
  const codeBlockMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    try {
      return JSON.parse(codeBlockMatch[1].trim());
    } catch {}
  }

  // 3. Extract the first {...}
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    } catch {}
  }

  // 4. Extract the first [...]
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
    try {
      return JSON.parse(text.substring(firstBracket, lastBracket + 1));
    } catch {}
  }

  return null;
}

function formatAltTextFromChunk(chunk: VisionAIChunk, postTitle: string, index?: number): string {
  const subject = chunk.mainSubject || chunk.suggestedAlt || 'Ảnh cưới nghệ thuật';
  const cleanTitle = (postTitle || '').trim();

  let formatted = '';
  if (cleanTitle) {
    formatted = `${subject} - Bộ ảnh cưới ${cleanTitle} tại PlusMoments Studio`;
  } else {
    formatted = `${subject} - PlusMoments Wedding Studio`;
  }

  if (formatted.length > 98) {
    formatted = `${subject} - ${cleanTitle || 'PlusMoments'}`.slice(0, 95) + '...';
  }

  return formatted;
}

export async function POST(req: Request) {
  try {
    const originCheck = verifySameOrigin(req);
    if (!originCheck.ok) return originCheck.response;
    const auth = await requirePermission('BLOG');
    if (!auth.authorized) return auth.response;

    const body = await req.json().catch(() => ({}));
    const { action, title, postTitle, category, imageCount, imageIndex, mediaId, imageUrl, images } = body;

    const effectiveTitle = (title || postTitle || '').trim();

    // 1. Fetch system settings & validate Multi-Key Pool availability
    const [setting, poolSnapshot] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { id: 'default' } }),
      getApiKeyPoolSnapshot(),
    ]);

    if (poolSnapshot.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Chưa cấu hình Google Gemini API Key. Vui lòng vào Cài Đặt (/admin/settings) -> Tab Gemini AI để nhập API Key.',
        },
        { status: 400 }
      );
    }

    const temperature = setting?.geminiTemperature !== undefined ? Number(setting.geminiTemperature) : 0.72;

    // -------------------------------------------------------------------------
    // ACTION 1: generate_single_alt (Fast Context-Aware Alt Text from Cached Vision Chunk)
    // -------------------------------------------------------------------------
    if (action === 'generate_single_alt' || (action === 'generate_alt_text' && (imageUrl || mediaId))) {
      const targetUrl = (imageUrl || '').trim();
      const targetMediaId = mediaId || null;

      let chunk: VisionAIChunk | null = null;
      if (targetUrl || targetMediaId) {
        chunk = await getOrAnalyzeImageChunk(targetUrl, targetMediaId);
      }

      if (chunk) {
        const altText = formatAltTextFromChunk(chunk, effectiveTitle, imageIndex);
        const caption = chunk.suggestedCaption || (chunk.mainSubject ? `${chunk.mainSubject} (${chunk.colorMood})` : '');

        return NextResponse.json({
          success: true,
          cached: true,
          altText,
          caption,
          altTexts: [altText],
          aiChunk: chunk,
        });
      }

      // Fallback if Vision analysis failed
      const fallbackAlt = effectiveTitle
        ? `Khoảnh khắc chụp ảnh cưới ${effectiveTitle} tại PlusMoments #${(imageIndex ?? 0) + 1}`
        : 'Ảnh cưới phong cách sang trọng, tối giản tại PlusMoments Studio';

      return NextResponse.json({
        success: true,
        cached: false,
        altText: fallbackAlt,
        caption: '',
        altTexts: [fallbackAlt],
      });
    }

    // -------------------------------------------------------------------------
    // ACTION 2: generate_all_alt (Context-Aware Alt Text for Entire Gallery)
    // -------------------------------------------------------------------------
    if (action === 'generate_all_alt' || (action === 'generate_alt_text' && Array.isArray(images) && images.length > 0)) {
      const imgList: Array<{ url: string; id?: string }> = Array.isArray(images) ? images : [];
      const results: Array<{ altText: string; caption: string; aiChunk?: VisionAIChunk | null }> = [];

      for (let i = 0; i < imgList.length; i++) {
        const item = imgList[i];
        const url = typeof item === 'string' ? item : item.url;
        const id = typeof item === 'object' ? item.id : undefined;

        let chunk: VisionAIChunk | null = null;
        if (url) {
          chunk = await getOrAnalyzeImageChunk(url, id);
        }

        if (chunk) {
          const altText = formatAltTextFromChunk(chunk, effectiveTitle, i);
          const caption = chunk.suggestedCaption || (chunk.mainSubject ? `${chunk.mainSubject} (${chunk.colorMood})` : '');
          results.push({ altText, caption, aiChunk: chunk });
        } else {
          const alt = effectiveTitle
            ? `${effectiveTitle} - Khoảnh khắc cưới PlusMoments Studio #${i + 1}`
            : `Ảnh cưới nghệ thuật PlusMoments Studio #${i + 1}`;
          results.push({ altText: alt, caption: '' });
        }
      }

      return NextResponse.json({
        success: true,
        results,
        altTexts: results.map((r) => r.altText),
        captions: results.map((r) => r.caption),
      });
    }

    // -------------------------------------------------------------------------
    // ACTION 3: generate_blog (Context-Aware Article Generation Using Vision Chunks)
    // -------------------------------------------------------------------------
    if (action === 'generate_blog') {
      if (!effectiveTitle) {
        return NextResponse.json(
          { success: false, message: 'Vui lòng nhập tiêu đề bài viết trước khi gọi AI' },
          { status: 400 }
        );
      }

      // Collect all visual chunks from the images attached to this post
      let visualContextPrompt = '';
      const imageList = Array.isArray(images) ? images : [];

      if (imageList.length > 0) {
        const urls = imageList.map((item: any) => (typeof item === 'string' ? item : item.url)).filter(Boolean);
        const mediaFiles = await prisma.mediaFile.findMany({
          where: { url: { in: urls } },
          select: { url: true, aiContextChunk: true },
        });

        const contextLines: string[] = [];
        urls.forEach((url: string, idx: number) => {
          const mf = mediaFiles.find((m) => m.url === url);
          const chunk = mf?.aiContextChunk as any;
          if (chunk && (chunk.visualDescription || chunk.mainSubject)) {
            contextLines.push(
              `- [image:${idx + 1}]: ${chunk.visualDescription} (Chủ thể chính: ${chunk.mainSubject}, Bối cảnh/Tone màu: ${chunk.colorMood})`
            );
          }
        });

        if (contextLines.length > 0) {
          visualContextPrompt = `\n\nTHÔNG TIN NGỮ CẢNH CÁC BỨC ẢNH THỰC TẾ TRONG BỘ SƯU TẬP NÀY:
${contextLines.join('\n')}
YÊU CẦU ĐẶC BIỆT: Hãy đọc kỹ mô tả chi tiết của từng bức ảnh trên và xây dựng mạch văn bài viết ăn khớp 100% với từng chi tiết thực tế của bộ ảnh. Hãy nhắc đến và miêu tả từng khoảnh khắc này một cách tự nhiên, tinh tế, chạm đến cảm xúc dâu rể và gán đúng shortcode [image:X] vào đoạn văn tương ứng.`;
        }
      }

      const totalImages = Number(imageCount) > 0 ? Number(imageCount) : Math.max(imageList.length, 4);
      const photographerPersona = buildPhotographerPersonaPrompt({ channel: 'BLOG' });
      const systemInstruction = `${photographerPersona}

Bạn là Tổng Biên Tập tạp chí cưới cao cấp (Vogue Weddings / Kinfolk Việt Nam) của PlusMoments Wedding Studio (plusmoments.vn).
Hãy viết bài Cẩm Nang Cưới chuyên sâu chuẩn chuyên gia E-E-A-T đạt **1.800 – 2.400 từ** bằng Markdown sạch:
- Mở bài 130–160 từ bằng bối cảnh thực tế giàu cảm giác (CẤM mở đầu "Trong cuộc sống hiện đại", "Ngày nay", "Nhiều cặp đôi", "Khi những bước chân đầu tiên").
- Tối thiểu 5–6 mục \`##\` (H2) và 8–10 tiểu mục \`###\` (H3) giàu kinh nghiệm thực chiến tại TP.HCM (ánh sáng giờ vàng 06h00–08h00 & 16h00–17h30, chất liệu vải ăn ảnh, timeline, xử lý rủi ro).
- Ít nhất 1 Bảng đối chiếu/lịch trình Markdown (\`| Cột 1 | Cột 2 | Cột 3 |\`), 2 Blockquote lời khuyên chuyên gia (\`> **Lời khuyên từ Nhiếp ảnh gia trưởng PlusMoments:** ...\`).
- Mục \`## Câu Hỏi Thường Gặp\` gồm 4 câu hỏi \`###\` (mỗi câu trên 1 dòng riêng, trả lời trực diện 2–4 câu).
- Lồng ghép tự nhiên các liên kết nội bộ: [Bộ sưu tập ảnh cưới](/bo-suu-tap), [Gói dịch vụ Bespoke](/bang-gia), [Lịch Đỏ – Lịch Xanh ngày cưới đẹp](/lich-cuoi), [Thiệp cưới Online](/thiep-cuoi).
- TUYỆT ĐỐI KHÔNG nêu giá tiền số (VNĐ, triệu đồng, % giảm giá) và CẤM sáo ngữ AI.
- CHỈ trả về JSON hợp lệ.`;

      const userPrompt = `Hãy biên tập bài viết Blog chuyên sâu **1.800 – 2.400 từ** dựa trên:
- Tiêu đề: "${effectiveTitle}"
- Chuyên mục: "${category || 'Cẩm nang cưới'}"${visualContextPrompt}
${!visualContextPrompt ? `- Bài viết đi kèm ${totalImages} ảnh portfolio: hãy chèn đầy đủ [image:1] đến [image:${totalImages}] xen kẽ hợp lý giữa các mục H2 (có thể đặt 2 shortcode liên tiếp để tạo cặp ảnh đôi Diptych).` : ''}

Định dạng JSON bắt buộc:
{
  "excerpt": "Đoạn Sapo tạp chí tinh tế 2–3 câu (150–200 ký tự), giàu cảm xúc và chạm đúng trăn trở của dâu rể.",
  "content": "Toàn văn bài viết Markdown chuẩn chuyên gia 1.800 – 2.400 từ có đầy đủ ## H2, ### H3, bảng Markdown, 2+ blockquote chuyên gia, các mã [image:1]..[image:${totalImages}] đúng ngữ cảnh, mục ## Câu Hỏi Thường Gặp (4 ###) và liên kết nội bộ."
}`;

      const aiRes = await callGeminiPartsWithFallback({
        parts: [{ text: userPrompt }],
        systemInstruction,
        temperature,
        maxOutputTokens: 10240,
        responseMimeType: 'application/json',
        timeoutMs: 95000,
        priority: 'high',
        executionMode: 'interactive',
      });

      const rawText = aiRes.text || '';
      const parsed = extractGeminiJson(rawText) || extractJsonFromText(rawText);

      if (!parsed && !rawText) {
        return NextResponse.json({ success: false, message: 'Không thể tạo nội dung từ AI.' }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        data: {
          excerpt: parsed?.excerpt || `Khám phá ${effectiveTitle} cùng PlusMoments Studio.`,
          content: parsed?.content || rawText || effectiveTitle,
        },
      });
    }

    // -------------------------------------------------------------------------
    // ACTION 4: Legacy generate_alt_text (text-only prompt via 10-Key Pool)
    // -------------------------------------------------------------------------
    if (action === 'generate_alt_text') {
      const blogTitle = (effectiveTitle || 'Ảnh cưới nghệ thuật PlusMoments').trim();
      const count = Number(imageCount) > 0 ? Number(imageCount) : 1;
      const targetIndex = imageIndex !== undefined ? Number(imageIndex) + 1 : null;

      let prompt = '';
      if (targetIndex !== null) {
        prompt = `Tạo 01 chuỗi Alt Text tiếng Việt chuẩn Google Image SEO cho bức ảnh cưới thứ #${targetIndex} của bài viết "${blogTitle}".
Nguyên tắc: Tự nhiên, sang trọng, chứa từ khóa chụp ảnh cưới/studio PlusMoments, độ dài dưới 100 ký tự.
Trả về dạng JSON: {"altText": "Chuỗi alt text chuẩn SEO..."}`;
      } else {
        prompt = `Tạo ${count} chuỗi Alt Text tiếng Việt chuẩn Google Image SEO cho ảnh cưới của bài viết "${blogTitle}".
Nguyên tắc: Tự nhiên, sang trọng, chứa từ khóa chụp ảnh cưới/studio PlusMoments, độ dài dưới 100 ký tự mỗi ảnh.
Trả về dạng mảng JSON: ["Alt text 1", "Alt text 2", ...]`;
      }

      const aiRes = await callGeminiPartsWithFallback({
        parts: [{ text: prompt }],
        temperature: 0.45,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json',
        timeoutMs: 30000,
        priority: 'high',
        executionMode: 'interactive',
      });

      const rawText = aiRes.text || '';
      const parsed = extractGeminiJson(rawText) || extractJsonFromText(rawText);

      if (!parsed && !rawText) {
        return NextResponse.json(
          { success: false, message: 'Lỗi khi tạo alt text bằng AI' },
          { status: 500 }
        );
      }

      if (targetIndex !== null) {
        const altText = parsed?.altText || (Array.isArray(parsed) ? parsed[0] : rawText.trim());
        return NextResponse.json({
          success: true,
          altText: altText || `${blogTitle} - PlusMoments #${targetIndex}`,
          altTexts: [altText || `${blogTitle} - PlusMoments #${targetIndex}`],
        });
      }

      let parsedList: string[] = [];
      if (Array.isArray(parsed)) {
        parsedList = parsed.map((item) => String(item).trim());
      } else if (parsed && typeof parsed === 'object') {
        parsedList = Object.values(parsed).map((item) => String(item).trim());
      } else {
        parsedList = [rawText.trim()];
      }

      while (parsedList.length < count) {
        const idx = parsedList.length + 1;
        parsedList.push(`${blogTitle} - Khoảnh khắc cưới PlusMoments Studio #${idx}`);
      }

      return NextResponse.json({
        success: true,
        altTexts: parsedList.slice(0, count),
        altText: parsedList[0] || '',
      });
    }

    return NextResponse.json({ success: false, message: 'Hành động không hợp lệ' }, { status: 400 });
  } catch (error: any) {
    console.error('API /admin/ai/generate error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Lỗi xử lý AI' }, { status: 500 });
  }
}
