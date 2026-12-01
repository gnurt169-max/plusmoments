import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const DEFAULT_KEYWORD = 'chụp ảnh cưới cao cấp';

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

function normalizeKeywords(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
    ? raw.split(/[\n,]/)
    : [];

  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }

  if (cleaned.length === 0) {
    cleaned.push(DEFAULT_KEYWORD);
  }

  return cleaned;
}

function containsKeyword(text: string, keyword: string): boolean {
  if (!text || !keyword) return false;
  return text.toLowerCase().includes(keyword.toLowerCase());
}

function trimToMaxLength(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced).replace(/[.,;:\-|\s]+$/, '');
}

function buildSeoImageAlts(
  imageUrls: string[],
  aiAlts: unknown,
  primaryKeyword: string,
  title: string,
  coupleNames: string,
  location: string
): string[] {
  const provided = Array.isArray(aiAlts)
    ? aiAlts.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
    : [];

  const couplePart = coupleNames ? `${coupleNames}` : 'cặp đôi';
  const locPart = location ? `tại ${location}` : 'tại PlusMoments Studio';
  const variations = [
    `khoảnh khắc cảm xúc tự nhiên`,
    `góc máy điện ảnh tinh tế`,
    `ánh sáng nghệ thuật sang trọng`,
    `chân dung cô dâu chú rể lãng mạn`,
    `bố cục tạp chí thanh lịch`,
    `chi tiết trang phục và biểu cảm ngọt ngào`,
  ];

  return imageUrls.map((_, idx) => {
    const candidate = provided[idx]?.trim();
    if (
      candidate &&
      containsKeyword(candidate, primaryKeyword) &&
      (!coupleNames || containsKeyword(candidate, coupleNames))
    ) {
      return trimToMaxLength(candidate, 125);
    }
    const baseText = candidate
      ? `${primaryKeyword} - ${candidate} (${couplePart}) | PlusMoments`
      : `${primaryKeyword} ${title ? `- ${title} ` : ''}của ${couplePart} - ${
          variations[idx % variations.length]
        } ${locPart} | PlusMoments Studio`;
    return trimToMaxLength(baseText, 125);
  });
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    const coupleNames = String(body.coupleNames || '').trim();
    const concept = String(body.concept || '').trim();
    const location = String(body.location || '').trim();
    const existingDescription = String(body.description || '').trim();
    const imageUrls: string[] = Array.isArray(body.imageUrls)
      ? body.imageUrls.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
      : [];

    if (!title && !coupleNames) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập Tên Album hoặc Tên Dâu Rể trước khi chạy AI viết bài SEO.' },
        { status: 400 }
      );
    }

    const targetKeywords = normalizeKeywords(body.seoKeywords);
    const primaryKeyword = targetKeywords[0];

    const setting = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
    });

    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Chưa cấu hình Google Gemini API Key. Vui lòng vào Cài Đặt (/admin/settings) -> Tab Gemini AI để nhập API Key.',
        },
        { status: 400 }
      );
    }

    const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
      .replace(/^models\//, '')
      .trim();
    const candidateModels = [
      preferredModel,
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
      'gemini-3.8-flash',
    ].filter(
      (m, idx, arr) =>
        m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx
    );

    const effectiveAddress =
      setting?.studioAddress?.trim() ||
      setting?.address?.trim() ||
      '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';
    const effectiveHotline =
      setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901577993';

    const prompt = `Bạn là Giám đốc Sáng tạo & Chuyên gia SEO Cấp Cao của PlusMoments Studio (plusmoments.vn) — studio chụp ảnh cưới cao cấp theo phong cách Luxury, Minimalist & Cinematic Art tại TP. Hồ Chí Minh.

THÔNG TIN BỘ SƯU TẬP ALBUM:
- Tên Album: "${title || 'Bộ Sưu Tập Cưới Độc Bản'}"
- Cặp đôi (Dâu Rể): "${coupleNames || 'Cô dâu & Chú rể'}"
- Phong cách / Concept: "${concept || 'Cinematic Luxury'}"
- Địa điểm chụp: "${location || 'Studio PlusMoments - TP. Hồ Chí Minh'}"
- Mô tả hiện có (nếu có): "${existingDescription || '(Chưa có)'}"
- Số lượng ảnh trong bộ sưu tập: ${Math.max(imageUrls.length, 1)} ảnh
- Địa chỉ Studio: ${effectiveAddress}
- Hotline tư vấn riêng: ${effectiveHotline}

DANH SÁCH TỪ KHÓA SEO MỤC TIÊU BẮT BUỘC (PHẢI XUẤT HIỆN 100% ĐẦY ĐỦ, CHÍNH XÁC TỪNG CỤM TỪ):
${targetKeywords.map((kw, i) => `${i + 1}. "${kw}"${i === 0 ? ' (TỪ KHÓA CHÍNH)' : ''}`).join('\n')}

QUY TẮC BẮT BUỘC:
1. BẮT BUỘC lồng ghép tự nhiên, tinh tế và CHÍNH XÁC 100% TẤT CẢ các từ khóa mục tiêu nêu trên vào bài viết editorial (seoArticle) và phần mở đầu (description).
2. TUYỆT ĐỐI KHÔNG NÊU BẤT KỲ CON SỐ GIÁ TIỀN NÀO (không nhắc triệu đồng, VNĐ, bảng giá số hay phần trăm giảm giá). Mọi lời kêu gọi hành động chỉ mời cặp đôi liên hệ tư vấn riêng cùng đội ngũ PlusMoments.
3. Giọng văn tạp chí cưới sang trọng (Vogue / Harper's Bazaar Bridal), giàu hình ảnh, giàu cảm xúc, tiếng Việt chuẩn mực.
4. Định dạng đầu ra DUY NHẤT là một JSON hợp lệ với đúng 5 trường sau:
{
  "metaTitle": "Tiêu đề SEO dưới 60 ký tự, BẮT BUỘC chứa từ khóa chính '${primaryKeyword}' và thương hiệu 'PlusMoments'",
  "metaDescription": "Mô tả SEO dài đúng khoảng 145–160 ký tự, chứa từ khóa chính '${primaryKeyword}' và lời mời liên hệ tư vấn riêng (KHÔNG ghi giá số)",
  "description": "Đoạn Sapo mở đầu 2–3 câu giàu cảm xúc điện ảnh, lồng ghép khéo léo từ khóa chính '${primaryKeyword}'",
  "seoArticle": "Bài viết editorial chuẩn SEO dài khoảng 450–600 từ định dạng Markdown, chia thành 3 tiểu mục rõ ràng dùng cú pháp '## Tiêu đề mục' (gồm: 1) Cảm hứng concept & câu chuyện cặp đôi, 2) Ngôn ngữ ánh sáng, bố cục & trang phục cưới, 3) Trải nghiệm thực hiện bộ ảnh tại PlusMoments Studio & lời mời liên hệ tư vấn). PHẢI chứa đầy đủ TẤT CẢ ${targetKeywords.length} từ khóa mục tiêu một cách tự nhiên.",
  "imageAlts": [${Math.min(Math.max(imageUrls.length, 3), 24)} chuỗi alt ảnh chuẩn SEO tiếng Việt, mỗi chuỗi dài 65–115 ký tự, chứa từ khóa chính '${primaryKeyword}' và tên cặp đôi '${coupleNames || title}', mô tả đa dạng từng khung hình]
}
Chỉ trả về JSON thuần túy, không kèm giải thích hay ký tự thừa bên ngoài JSON.`;

    let parsed: any = null;
    let lastError = '';

    for (const modelName of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.72,
              maxOutputTokens: 2800,
              responseMimeType: 'application/json',
            },
          }),
        });

        const raw = await res.json().catch(() => ({}));
        if (!res.ok) {
          lastError = raw?.error?.message || `Gemini HTTP ${res.status}`;
          continue;
        }

        const textOut =
          raw?.candidates?.[0]?.content?.parts
            ?.map((p: any) => p.text || '')
            .join('\n') || '';

        const json = extractJson(textOut);
        if (json && (json.seoArticle || json.metaTitle || json.description)) {
          parsed = json;
          break;
        }
        lastError = 'AI trả về định dạng không phải JSON hợp lệ.';
      } catch (err: any) {
        lastError = err?.message || 'Lỗi kết nối Gemini API.';
      }
    }

    if (!parsed) {
      return NextResponse.json(
        { success: false, error: `Không thể sinh nội dung AI SEO: ${lastError}` },
        { status: 502 }
      );
    }

    // =========================================================================
    // POST-VALIDATION: GUARANTEE 100% SELECTED HOT KEYWORDS APPEAR IN OUTPUT
    // =========================================================================
    let metaTitle = String(parsed.metaTitle || '').trim();
    let metaDescription = String(parsed.metaDescription || '').trim();
    let description = String(parsed.description || '').trim();
    let seoArticle = String(parsed.seoArticle || '').trim();

    // 1. Validate metaTitle (<= 60 chars, contains primaryKeyword & PlusMoments)
    if (!metaTitle || !containsKeyword(metaTitle, primaryKeyword)) {
      const capPrimary = primaryKeyword.charAt(0).toUpperCase() + primaryKeyword.slice(1);
      const shortAlbum = title ? trimToMaxLength(title, 26) : coupleNames || 'Album Cưới';
      metaTitle = `${capPrimary} ${shortAlbum} | PlusMoments`;
    }
    if (!containsKeyword(metaTitle, 'PlusMoments')) {
      metaTitle = `${trimToMaxLength(metaTitle, 45)} | PlusMoments`;
    }
    metaTitle = trimToMaxLength(metaTitle, 60);

    // 2. Validate metaDescription (145-160 chars, contains primaryKeyword + CTA)
    if (!metaDescription) {
      metaDescription = `Khám phá bộ ảnh ${primaryKeyword} ${title} của ${
        coupleNames || 'cặp đôi'
      } tại PlusMoments Studio. Liên hệ ngay để nhận tư vấn concept độc bản.`;
    } else if (!containsKeyword(metaDescription, primaryKeyword)) {
      metaDescription = `${primaryKeyword.charAt(0).toUpperCase() + primaryKeyword.slice(1)} — ${metaDescription}`;
    }
    metaDescription = trimToMaxLength(metaDescription, 160);

    // 3. Validate description Sapo (contains primaryKeyword)
    if (!description) {
      description = `Bộ sưu tập ${title} của ${
        coupleNames || 'hai bạn'
      } mang đậm dấu ấn ${primaryKeyword} với ngôn ngữ ánh sáng điện ảnh và cảm xúc thuần khiết do PlusMoments Studio thực hiện.`;
    } else if (!containsKeyword(description, primaryKeyword)) {
      description = `${description} Đây là một trong những bộ ảnh ${primaryKeyword} tiêu biểu mang dấu ấn cảm xúc riêng tại PlusMoments Studio.`;
    }

    // 4. Validate seoArticle contains EVERY single keyword selected by Admin
    const missingInArticle = targetKeywords.filter((kw) => !containsKeyword(seoArticle, kw));
    const missingInjected: string[] = [];

    if (missingInArticle.length > 0) {
      const formattedMissing = missingInArticle.join(', ');
      const closingBlock = `\n\n## Tư Vấn Concept Riêng Tại PlusMoments Studio\n\nNếu hai bạn đang tìm kiếm dịch vụ ${formattedMissing} với phong cách nghệ thuật tinh tế, không rập khuôn và được cá nhân hóa trọn vẹn theo câu chuyện tình yêu của riêng mình, đội ngũ PlusMoments Studio (${effectiveAddress}) luôn sẵn sàng đồng hành. Hãy liên hệ trực tiếp qua Hotline ${effectiveHotline} hoặc đặt lịch hẹn riêng để cùng chúng tôi phác thảo concept độc bản dành cho ngày trọng đại của hai bạn.`;
      seoArticle = `${seoArticle}${closingBlock}`.trim();
      missingInjected.push(...missingInArticle);
    }

    // 5. Generate & validate SEO alt tags for all album images
    const imageAlts = buildSeoImageAlts(
      imageUrls.length > 0 ? imageUrls : [title || 'album-cover'],
      parsed.imageAlts,
      primaryKeyword,
      title,
      coupleNames,
      location
    );

    const combinedText = `${metaTitle} ${metaDescription} ${description} ${seoArticle}`;
    const verifiedKeywords = targetKeywords.map((kw) => ({
      keyword: kw,
      present: containsKeyword(combinedText, kw),
    }));

    return NextResponse.json({
      success: true,
      data: {
        metaTitle,
        metaDescription,
        description,
        seoArticle,
        imageAlts,
        seoKeywords: targetKeywords,
        verifiedKeywords,
        missingInjected,
      },
    });
  } catch (error: any) {
    console.error('[ALBUM_AI_GENERATE_SEO_ERROR]', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi máy chủ khi gọi AI SEO Album.' },
      { status: 500 }
    );
  }
}
