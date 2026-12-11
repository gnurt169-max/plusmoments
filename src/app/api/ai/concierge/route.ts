import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { sanitizePlainText } from '@/lib/security';

export const dynamic = 'force-dynamic';

const conciergeRequestSchema = z.object({
  prompt: z
    .string()
    .min(6, 'Vui lòng mô tả mong muốn của bạn (tối thiểu 6 ký tự).')
    .max(800),
});

interface GroundedPackage {
  id: string;
  name: string;
  slug: string;
  category: string;
  subtitle: string | null;
  price: number;
  originalPrice: number | null;
  unit: string;
  coverImage: string;
  inclusions: string;
}

interface GroundedAlbum {
  id: string;
  title: string;
  slug: string;
  concept: string;
  location: string;
  coverImage: string;
}

interface GroundedBlog {
  id: string;
  title: string;
  slug: string;
  category: string;
  summary: string;
}

function parseJsonSafe(rawText: string): Record<string, any> | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const rawJson = await request.json();
    const parsed = conciergeRequestSchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Yêu cầu tư vấn chưa hợp lệ.',
        },
        { status: 400 }
      );
    }

    const cleanPrompt = sanitizePlainText(parsed.data.prompt, 800);

    // 1. Fetch Grounded Context from PostgreSQL (Real Packages + Albums + Blogs + SystemSetting Gemini Key & Model)
    const [dbPackages, dbAlbums, dbBlogs, settings] = await Promise.all([
      prisma.servicePackage.findMany({
        where: { published: true },
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          category: true,
          subtitle: true,
          price: true,
          originalPrice: true,
          unit: true,
          coverImage: true,
          inclusions: true,
        },
      }),
      prisma.album.findMany({
        where: { published: true },
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          id: true,
          title: true,
          slug: true,
          concept: true,
          location: true,
          coverImage: true,
        },
      }),
      prisma.blogPost.findMany({
        where: { published: true },
        orderBy: { publishedAt: 'desc' },
        take: 8,
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
          summary: true,
        },
      }),
      prisma.systemSetting
        .findUnique({
          where: { id: 'default' },
          select: { geminiApiKey: true, geminiModel: true },
        })
        .catch(() => null),
    ]);

    const packages: GroundedPackage[] = dbPackages.map((p) => ({
      ...p,
      price: Number(p.price || 0),
      originalPrice: p.originalPrice ? Number(p.originalPrice) : null,
    }));

    const geminiApiKey = (
      settings?.geminiApiKey?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      ''
    );

    if (!geminiApiKey) {
      console.error('[AI_CONCIERGE_ERROR] Missing GEMINI_API_KEY in both SystemSetting and process.env');
      return NextResponse.json(
        {
          success: false,
          error:
            'Trợ lý AI hiện chưa được cấu hình khóa Gemini API trong Cài đặt Admin. Bạn vui lòng bấm "Đặt lịch tư vấn" để nhận hỗ trợ trực tiếp từ ekip PlusMoments.',
        },
        { status: 503 }
      );
    }

    if (packages.length === 0) {
      console.error('[AI_CONCIERGE_ERROR] No published ServicePackage found in PostgreSQL');
      return NextResponse.json(
        {
          success: false,
          error: 'Hệ thống đang cập nhật danh sách gói dịch vụ. Bạn vui lòng thử lại sau ít phút.',
        },
        { status: 503 }
      );
    }

    // 2. Build candidate models synced identically with Admin Auto-Blog & Social Auto-Pilot
    const preferredModel = (settings?.geminiModel || 'gemini-3.1-flash-lite')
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

    // 3. Build Grounded Context Prompt (4-Factor Deep Contextual Analysis)
    const packagesContext = packages
      .map((p, idx) => {
        const priceLabel =
          p.price > 0
            ? `${new Intl.NumberFormat('vi-VN').format(p.price)} VND`
            : 'Thiết kế báo giá riêng (Bespoke theo quy mô)';
        return `${idx + 1}. slug="${p.slug}" | name="${p.name}" | category="${p.category}" | price="${priceLabel}" | subtitle="${p.subtitle || ''}" | inclusions="${p.inclusions.slice(0, 320)}"`;
      })
      .join('\n');

    const albumsContext = dbAlbums
      .map(
        (a) =>
          `- slug="${a.slug}" | title="${a.title}" | concept="${a.concept}" | location="${a.location}"`
      )
      .join('\n');

    const blogsContext = dbBlogs
      .map(
        (b: GroundedBlog) =>
          `- slug="${b.slug}" | title="${b.title}" | category="${b.category}" | summary="${(b.summary || '').slice(0, 140)}"`
      )
      .join('\n');

    const systemInstruction = `Bạn là Giám đốc Tư vấn Concept Cưới cao cấp (AI Wedding Concierge) của PlusMoments Studio (plusmoments.vn).

NHIỆM VỤ PHÂN TÍCH CHUYÊN SÂU 4 YẾU TỐ TỪ YÊU CẦU KHÁCH HÀNG:
1. Địa điểm & Bối cảnh cụ thể khách nêu (VD: Đà Lạt ngoại cảnh, Tư gia TP.HCM, Sảnh tiệc nhà hàng 200 khách, Biển/Destination...). Phải nhắc đích danh địa điểm/bối cảnh đó trong phân tích!
2. Quy mô & Thời lượng (VD: 1 ngày Pre-Wedding, Lễ gia tiên sáng + Tiệc tối 200 khách, Đám cưới tư gia ấm cúng 80 khách...).
3. Ngân sách khách nêu (VD: dưới 15 triệu, khoảng 15 triệu, 20 triệu...):
   - Chọn CHÍNH XÁC 1 gói phù hợp nhất trong DANH SÁCH GÓI DỊCH VỤ THẬT dưới đây (không chọn bừa gói đầu tiên: VD tiệc 200 khách + lễ gia tiên nên chọn gói tầm trung-cao như LUXURY/PREMIUM/DELUXE thay vì CLASSIC; tư gia 80 khách tinh gọn dưới 15 triệu chọn gói gọn như CLASSIC/ESSENTIAL; Pre-wedding ngoại cảnh chọn gói khớp bối cảnh).
   - Nếu gói trong DB đang để "Thiết kế báo giá riêng (Bespoke)", hãy giải thích rõ cách PlusMoments tối ưu số lượng máy/hạng mục chụp-quay để vừa vặn với đúng mức ngân sách khách đã nêu.
4. Ánh sáng & Tone màu + Trang phục + Lịch trình chụp (3–4 mốc giờ cụ thể):
   - BẮT BUỘC cá nhân hóa 100% theo đúng địa điểm, thời tiết/ánh sáng và kịch bản khách vừa nhập (VD: Đà Lạt phải nói tới ánh nắng sớm xuyên sương mù, đồi thông, hoàng hôn vàng; Tư gia 80 khách nói tới tận dụng ánh sáng cửa sổ tự nhiên, khoảnh khắc gần gũi gia đình; Tiệc tối 200 khách nói tới ánh đèn sảnh ấm và đa góc máy bắt khoảnh khắc sân khấu).
   - TUYỆT ĐỐI KHÔNG dùng văn mẫu chung chung lặp lại.

QUY TẮC GROUNDING:
- recommendedPackageSlug BẮT BUỘC là 1 slug có thật trong DANH SÁCH GÓI DỊCH VỤ THẬT.
- referenceAlbumSlug BẮT BUỘC là 1 slug có thật trong DANH SÁCH ALBUM THẬT (nếu có).
- referenceBlogSlug (tùy chọn) là 1 slug có thật trong DANH SÁCH CẨM NANG CƯỚI THẬT nếu liên quan trực tiếp.

DANH SÁCH GÓI DỊCH VỤ THẬT:
${packagesContext}

DANH SÁCH ALBUM THẬT:
${albumsContext || '(Chưa có album)'}

DANH SÁCH CẨM NANG CƯỚI THẬT:
${blogsContext || '(Chưa có bài viết)'}`;

    const responseSchema = {
      type: 'OBJECT',
      properties: {
        summary: { type: 'STRING' },
        recommendedPackageSlug: {
          type: 'STRING',
          enum: packages.map((p) => p.slug),
        },
        packageReason: { type: 'STRING' },
        lightingAndMood: { type: 'STRING' },
        attireSuggestion: { type: 'STRING' },
        timelineSuggestion: {
          type: 'ARRAY',
          items: { type: 'STRING' },
        },
        referenceAlbumSlug: { type: 'STRING' },
        referenceBlogSlug: { type: 'STRING' },
      },
      required: [
        'summary',
        'recommendedPackageSlug',
        'packageReason',
        'lightingAndMood',
        'attireSuggestion',
        'timelineSuggestion',
      ],
    };

    let lastErrorDetail = '';

    for (const modelName of candidateModels) {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

      const invokeGemini = async (disableThinking: boolean) => {
        const generationConfig: Record<string, any> = {
          temperature: 0.55,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
          responseSchema,
        };
        if (disableThinking) {
          generationConfig.thinkingConfig = { thinkingBudget: 0 };
        }

        const res = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(18_000),
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `YÊU CẦU THỰC TẾ CỦA KHÁCH HÀNG:\n"${cleanPrompt}"\n\nHãy phân tích chi tiết 4 yếu tố trên và trả về JSON chuẩn.`,
                  },
                ],
              },
            ],
            generationConfig,
          }),
        });
        const payload = await res.json().catch(() => null);
        return { res, payload };
      };

      try {
        let { res, payload } = await invokeGemini(true);

        // Retry once without thinkingConfig if model rejects thinkingConfig parameter
        if (
          !res.ok &&
          res.status === 400 &&
          JSON.stringify(payload || '').toLowerCase().includes('thinking')
        ) {
          ({ res, payload } = await invokeGemini(false));
        }

        if (!res.ok) {
          const apiErrMsg = payload?.error?.message || `HTTP ${res.status}`;
          lastErrorDetail = `${modelName}: ${apiErrMsg}`;
          console.error('[AI_CONCIERGE_ERROR]', lastErrorDetail);
          continue;
        }

        const parts: any[] = payload?.candidates?.[0]?.content?.parts || [];
        const rawText = parts
          .filter((p) => !p?.thought && typeof p?.text === 'string')
          .map((p) => p.text)
          .join('\n')
          .trim();

        const aiParsed = parseJsonSafe(rawText);
        if (!aiParsed || typeof aiParsed.summary !== 'string' || !aiParsed.summary.trim()) {
          lastErrorDetail = `${modelName}: Invalid JSON output`;
          console.error('[AI_CONCIERGE_ERROR]', lastErrorDetail, rawText.slice(0, 200));
          continue;
        }

        const matchedPkg =
          packages.find((p) => p.slug === aiParsed.recommendedPackageSlug) || packages[0];
        const matchedAlbum =
          dbAlbums.find((a) => a.slug === aiParsed.referenceAlbumSlug) ||
          dbAlbums[0] ||
          null;
        const matchedBlog =
          dbBlogs.find((b) => b.slug === aiParsed.referenceBlogSlug) || null;

        return NextResponse.json({
          success: true,
          data: {
            provider: 'GEMINI_AI' as const,
            model: modelName,
            summary: aiParsed.summary.trim(),
            recommendedPackage: matchedPkg
              ? {
                  id: matchedPkg.id,
                  name: matchedPkg.name,
                  slug: matchedPkg.slug,
                  category: matchedPkg.category,
                  price: matchedPkg.price,
                  originalPrice: matchedPkg.originalPrice,
                  unit: matchedPkg.unit,
                  coverImage: matchedPkg.coverImage,
                  reason: String(aiParsed.packageReason || '').trim(),
                }
              : null,
            conceptPlan: {
              lightingAndMood: String(aiParsed.lightingAndMood || '').trim(),
              attireSuggestion: String(aiParsed.attireSuggestion || '').trim(),
              timelineSuggestion: Array.isArray(aiParsed.timelineSuggestion)
                ? aiParsed.timelineSuggestion.slice(0, 5).map((s: any) => String(s).trim()).filter(Boolean)
                : [],
            },
            referenceAlbum: matchedAlbum
              ? {
                  title: matchedAlbum.title,
                  slug: matchedAlbum.slug,
                  concept: matchedAlbum.concept,
                  location: matchedAlbum.location,
                  coverImage: matchedAlbum.coverImage,
                }
              : null,
            referenceBlog: matchedBlog
              ? {
                  title: matchedBlog.title,
                  slug: matchedBlog.slug,
                  category: matchedBlog.category,
                }
              : null,
          },
        });
      } catch (err: any) {
        lastErrorDetail = `${modelName}: ${err?.message || 'Timeout/Network error'}`;
        console.error('[AI_CONCIERGE_ERROR]', lastErrorDetail);
      }
    }

    return NextResponse.json(
      {
        success: false,
        error:
          'Trợ lý AI Gemini đang tạm thời quá tải hoặc gặp gián đoạn kết nối. Bạn vui lòng bấm thử lại sau vài giây hoặc chọn "Đặt Lịch Tư Vấn Trực Tiếp" với ekip PlusMoments nhé.',
        detail: process.env.NODE_ENV === 'development' ? lastErrorDetail : undefined,
      },
      { status: 503 }
    );
  } catch (error: any) {
    console.error('[AI_CONCIERGE_ERROR]', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Trợ lý AI đang bận, bạn vui lòng thử lại sau ít giây nhé.',
      },
      { status: 500 }
    );
  }
}
