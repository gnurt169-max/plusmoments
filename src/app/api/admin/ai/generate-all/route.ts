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

function formatAltText(chunk: VisionAIChunk, postTitle: string, index: number): string {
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
    const { title, category, images } = body;

    const postTitle = (title || '').trim();
    if (!postTitle) {
      return NextResponse.json(
        { success: false, message: 'Vui lòng nhập tiêu đề bài viết trước khi kích hoạt AI Auto-Complete.' },
        { status: 400 }
      );
    }

    // 1. Validate Multi-Key Pool & load settings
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

    // 2. Process all images: get cached vision chunks or scan on-the-fly
    const imageList: Array<{ url: string; id?: string }> = Array.isArray(images) ? images : [];
    const imagesMetadata: Array<{ alt: string; caption: string; visualDescription?: string }> = [];
    const visualContextLines: string[] = [];

    for (let i = 0; i < imageList.length; i++) {
      const item = imageList[i];
      const url = typeof item === 'string' ? item : item.url;
      const id = typeof item === 'object' ? item.id : undefined;

      let chunk: VisionAIChunk | null = null;
      if (url) {
        chunk = await getOrAnalyzeImageChunk(url, id);
      }

      if (chunk) {
        const alt = formatAltText(chunk, postTitle, i);
        const caption =
          chunk.suggestedCaption ||
          (chunk.mainSubject ? `${chunk.mainSubject} (${chunk.colorMood})` : '');
        imagesMetadata.push({ alt, caption, visualDescription: chunk.visualDescription });
        visualContextLines.push(
          `- [image:${i + 1}]: ${chunk.visualDescription} (Chủ thể chính: ${chunk.mainSubject}, Tone/Bối cảnh: ${chunk.colorMood})`
        );
      } else {
        const fallbackAlt = `${postTitle} - Khoảnh khắc ảnh cưới PlusMoments #${i + 1}`;
        imagesMetadata.push({ alt: fallbackAlt, caption: '' });
      }
    }

    // 3. Build unified Master Prompt for Gemini
    let visualContextPrompt = '';
    if (visualContextLines.length > 0) {
      visualContextPrompt = `\n\nDANH SÁCH CHI TIẾT CÁC BỨC ẢNH THỰC TẾ TRONG BỘ SƯU TẬP BÀI VIẾT NÀY:
${visualContextLines.join('\n')}
YÊU CẦU: Hãy đọc kỹ từng khoảnh khắc hình ảnh trên và xây dựng mạch văn bài viết ăn khớp 100% với từng chi tiết thực tế của ảnh (váy cưới, biểu cảm, phụ kiện, ánh sáng...). Hãy lồng ghép đúng mã shortcode [image:X] vào phân đoạn tương ứng miêu tả chi tiết đó một cách tự nhiên và giàu cảm xúc.`;
    }

    const photographerPersona = buildPhotographerPersonaPrompt({ channel: 'BLOG' });
    const systemInstruction = `${photographerPersona}

Bạn là Tổng Biên Tập tạp chí cưới cao cấp & Chuyên gia SEO của PlusMoments Wedding Studio (plusmoments.vn).
Hãy viết bài Cẩm Nang Cưới chuẩn chuyên gia E-E-A-T đạt **1.800 – 2.400 từ** bằng Markdown sạch:
- Mở bài 130–160 từ bằng bối cảnh thực tế giàu cảm giác (CẤM mở đầu "Trong cuộc sống hiện đại", "Ngày nay", "Nhiều cặp đôi", "Khi những bước chân đầu tiên").
- Tối thiểu 5–6 mục \`##\` (H2) và 8–10 tiểu mục \`###\` (H3) giàu thông số thực chiến tại TP.HCM (ánh sáng giờ vàng, chất liệu vải, timeline, xử lý rủi ro).
- Ít nhất 1 Bảng đối chiếu/lịch trình Markdown (\`| ... | ... |\`), 2 Blockquote lời khuyên chuyên gia (\`> **Lời khuyên từ Nhiếp ảnh gia trưởng PlusMoments:** ...\`).
- Mục \`## Câu Hỏi Thường Gặp\` gồm 4 câu hỏi \`###\` (mỗi câu trên 1 dòng riêng, trả lời trực diện 2–4 câu).
- Lồng ghép tự nhiên liên kết nội bộ: [Bộ sưu tập ảnh cưới](/bo-suu-tap), [Gói dịch vụ Bespoke](/bang-gia), [Lịch Đỏ – Lịch Xanh ngày cưới](/lich-cuoi), [Thiệp cưới Online](/thiep-cuoi).
- TUYỆT ĐỐI KHÔNG nêu giá tiền số (VNĐ, triệu đồng, % giảm giá) và CẤM sáo ngữ AI.
- CHỈ trả về JSON hợp lệ.`;

    const targetImgCount = Math.max(imageList.length, 4);
    const userPrompt = `Hãy khởi tạo toàn bộ bài viết Cẩm Nang Cưới chuyên sâu **1.800 – 2.400 từ** dựa trên:
- Tiêu đề bài viết: "${postTitle}"
- Chuyên mục: "${category || 'Cẩm nang cưới'}"${visualContextPrompt}
${!visualContextPrompt ? `- Bài viết đi kèm ${targetImgCount} ảnh cưới: lồng ghép đầy đủ [image:1]..[image:${targetImgCount}] xen kẽ giữa các mục H2 (có thể đặt 2 mã liên tiếp nhau để tạo cặp ảnh đôi Diptych).` : ''}

TRẢ VỀ ĐÚNG 1 KHỐI JSON HỢP LỆ:
{
  "excerpt": "Đoạn Sapo tạp chí tinh tế 2–3 câu (150–200 ký tự), giàu cảm xúc và cuốn hút dâu rể.",
  "content": "Toàn văn bài viết Markdown chuẩn chuyên gia 1.800 – 2.400 từ có đầy đủ ## H2, ### H3, bảng Markdown, 2+ blockquote chuyên gia, các mã [image:1]..[image:${targetImgCount}] đúng ngữ cảnh, mục ## Câu Hỏi Thường Gặp (4 ###) và liên kết nội bộ.",
  "seoTitle": "Tiêu đề SEO chuẩn Google 52–62 ký tự, hấp dẫn click",
  "seoDescription": "Mô tả SEO meta description 142–158 ký tự, chạm cảm xúc dâu rể",
  "keywords": ["từ khóa chính", "từ khóa liên quan 2", "từ khóa 3", "từ khóa 4", "từ khóa 5", "từ khóa 6"]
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

    const parsed = extractGeminiJson(aiRes.text) || extractJson(aiRes.text);

    if (!parsed) {
      return NextResponse.json(
        { success: false, message: 'Không thể tạo nội dung từ AI. Vui lòng thử lại sau.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        excerpt: parsed.excerpt || '',
        content: parsed.content || '',
        imagesMetadata,
        seoTitle: parsed.seoTitle || `${postTitle} | PlusMoments`,
        seoDescription: parsed.seoDescription || parsed.excerpt || '',
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      },
    });
  } catch (error: any) {
    console.error('[GENERATE_ALL_API_ERROR]:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Lỗi khi tự động tạo toàn bộ dữ liệu.' },
      { status: 500 }
    );
  }
}

