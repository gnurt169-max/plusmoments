import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  callGeminiPartsWithFallback,
  extractGeminiJson,
  isGeminiQuotaExceededErrorInstance,
} from '@/lib/gemini-config';
import { buildPhotographerPersonaPrompt } from '@/lib/ai-persona';
import { formatVietnamHHmm, recordAiJobWaitingQuota } from '@/lib/ai-job-queue';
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

export async function POST(request: Request) {
  const startedAt = Date.now();
  let cleanPrompt = '';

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

    cleanPrompt = sanitizePlainText(parsed.data.prompt, 800);

    // 1. Ground 100% in live PostgreSQL: ServicePackages, Active Vouchers, Published Albums, Blogs, Settings
    const now = new Date();
    const [dbPackages, dbVouchers, dbAlbums, dbBlogs, setting] = await Promise.all([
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
      prisma.voucher
        .findMany({
          where: {
            isActive: true,
            endDate: { gte: now },
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            code: true,
            description: true,
            discountType: true,
            discountValue: true,
            minOrderAmount: true,
          },
        })
        .catch(() => []),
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
          select: { studioAddress: true, address: true, hotlineDisplay: true, hotline: true },
        })
        .catch(() => null),
    ]);

    const packages: GroundedPackage[] = dbPackages.map((p) => ({
      ...p,
      price: Number(p.price || 0),
      originalPrice: p.originalPrice ? Number(p.originalPrice) : null,
    }));

    if (packages.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Hệ thống đang cập nhật danh sách gói dịch vụ. Bạn vui lòng thử lại sau ít phút.',
        },
        { status: 503 }
      );
    }

    const effectiveAddress =
      setting?.studioAddress?.trim() ||
      setting?.address?.trim() ||
      '32/35 Cao Thắng, Phường Bàn Cờ, TP. Hồ Chí Minh';
    const effectiveHotline =
      setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901 577 993';

    const packagesContext = packages
      .map((p, idx) => {
        const priceLabel =
          p.price > 0
            ? `${new Intl.NumberFormat('vi-VN').format(p.price)} VND`
            : 'Thiết kế báo giá riêng (Bespoke theo quy mô)';
        return `${idx + 1}. slug="${p.slug}" | name="${p.name}" | category="${p.category}" | price="${priceLabel}" | subtitle="${p.subtitle || ''}" | inclusions="${p.inclusions.slice(0, 320)}"`;
      })
      .join('\n');

    const vouchersContext =
      dbVouchers.length > 0
        ? dbVouchers
            .map(
              (v) =>
                `- code="${v.code}" | description="${v.description || ''}" | type=${v.discountType} | value=${v.discountValue} | minOrder=${v.minOrderAmount}`
            )
            .join('\n')
        : '(Hiện chưa có mã voucher công khai)';

    const albumsContext = dbAlbums
      .map(
        (a) =>
          `- slug="${a.slug}" | title="${a.title}" | concept="${a.concept}" | location="${a.location}"`
      )
      .join('\n');

    const blogsContext = dbBlogs
      .map(
        (b) =>
          `- slug="${b.slug}" | title="${b.title}" | category="${b.category}" | summary="${(b.summary || '').slice(0, 140)}"`
      )
      .join('\n');

    const systemInstruction = `${buildPhotographerPersonaPrompt({
      channel: 'SOCIAL',
      address: effectiveAddress,
      hotline: effectiveHotline,
    })}

VAI TRÒ TƯ VẤN TRỰC TIẾP (AI WEDDING CONCIERGE — STRICT DB GROUNDING):
- Tư vấn tinh tế, đồng cảm và giàu chuyên môn thực chiến ngày cưới (cách đọc hướng nắng, timeline lễ gia tiên, ánh sáng sảnh tiệc, phong cách phóng sự tự nhiên điện ảnh).
- KỶ LUẬT CHỐNG BỊA ĐẶT TUYỆT ĐỐI:
  * CHỈ được gợi ý các gói có thật trong DANH SÁCH GÓI DỊCH VỤ THẬT (bảng ServicePackage) bên dưới; CẤM tự bịa tên gói mới, CẤM tự bịa giá tiền.
  * Địa chỉ Studio DUY NHẤT là: ${effectiveAddress} (32/35 Cao Thắng, Phường Bàn Cờ, TP. Hồ Chí Minh) và Hotline/Zalo DUY NHẤT là: ${effectiveHotline} (0901577993). CẤM tự bịa thêm chi nhánh hay số điện thoại khác.
- Nhắc đích danh địa điểm, quy mô khách mời và mức ngân sách khách đã chia sẻ.
- Chọn 1 gói chính phù hợp nhất (recommendedPackageSlug) và tùy chọn 1 gói dự phòng/nâng cấp phù hợp thứ hai (secondaryPackageSlug) có thật trong DB.

DANH SÁCH GÓI DỊCH VỤ THẬT:
${packagesContext}

VOUCHER ĐANG HOẠT ĐỘNG:
${vouchersContext}

DANH SÁCH ALBUM THẬT:
${albumsContext || '(Chưa có album)'}

DANH SÁCH CẨM NANG CƯỚI THẬT:
${blogsContext || '(Chưa có bài viết)'}`;

    const userPrompt = `YÊU CẦU THỰC TẾ CỦA KHÁCH HÀNG:
"${cleanPrompt}"

Hãy phân tích bối cảnh, quy mô, ngân sách và trả về ĐÚNG 1 đối tượng JSON hợp lệ (không bọc markdown):
{
  "summary": "2–3 câu phân tích trực diện theo góc nhìn Nhiếp ảnh gia về địa điểm, quy mô & tinh thần bộ ảnh cho hai bạn",
  "recommendedPackageSlug": "1 slug có thật trong DANH SÁCH GÓI DỊCH VỤ THẬT",
  "packageReason": "2 câu giải thích vì sao gói này khớp ngân sách & quy mô của khách",
  "secondaryPackageSlug": "1 slug khác có thật trong DB (hoặc chuỗi rỗng nếu không cần)",
  "lightingAndMood": "Gợi ý cụ thể về ánh sáng, giờ vàng và tone màu phim phù hợp địa điểm khách nêu",
  "attireSuggestion": "Gợi ý chất liệu vải, màu sắc trang phục ăn ảnh nhất với bối cảnh này",
  "timelineSuggestion": ["Mốc giờ 1...", "Mốc giờ 2...", "Mốc giờ 3..."],
  "referenceAlbumSlug": "1 slug có thật trong DANH SÁCH ALBUM THẬT",
  "referenceBlogSlug": "1 slug có thật trong DANH SÁCH CẨM NANG CƯỚI THẬT (hoặc chuỗi rỗng)"
}`;

    const aiRes = await callGeminiPartsWithFallback({
      parts: [{ text: userPrompt }],
      systemInstruction,
      temperature: 0.55,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json',
      timeoutMs: 25000,
      priority: 'high',
      executionMode: 'interactive',
    });

    const aiParsed = extractGeminiJson(aiRes.text);
    if (!aiParsed || typeof aiParsed.summary !== 'string' || !aiParsed.summary.trim()) {
      throw new Error('Phản hồi JSON từ Gemini AI chưa hợp lệ.');
    }

    const matchedPkg =
      packages.find((p) => p.slug === aiParsed.recommendedPackageSlug) || packages[0];
    const secondaryPkg =
      aiParsed.secondaryPackageSlug &&
      aiParsed.secondaryPackageSlug !== matchedPkg?.slug
        ? packages.find((p) => p.slug === aiParsed.secondaryPackageSlug) || null
        : null;
    const matchedAlbum =
      dbAlbums.find((a) => a.slug === aiParsed.referenceAlbumSlug) ||
      dbAlbums[0] ||
      null;
    const matchedBlog =
      dbBlogs.find((b) => b.slug === aiParsed.referenceBlogSlug) || null;

    const durationMs = Date.now() - startedAt;

    // Log COMPLETED Concierge interaction into AiJobQueue for Super Admin Live Monitor
    await prisma.aiJobQueue
      .create({
        data: {
          jobType: 'CONCIERGE_CHAT',
          status: 'COMPLETED',
          label: `Tư vấn khách: "${cleanPrompt.slice(0, 75)}"`,
          targetId: matchedPkg?.slug || null,
          modelUsed: aiRes.modelUsed,
          durationMs,
          attempts: 1,
        },
      })
      .catch(() => {});

    return NextResponse.json({
      success: true,
      data: {
        provider: 'GEMINI_AI' as const,
        model: aiRes.modelUsed,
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
        secondaryPackage: secondaryPkg
          ? {
              id: secondaryPkg.id,
              name: secondaryPkg.name,
              slug: secondaryPkg.slug,
              category: secondaryPkg.category,
              price: secondaryPkg.price,
              originalPrice: secondaryPkg.originalPrice,
              unit: secondaryPkg.unit,
              coverImage: secondaryPkg.coverImage,
            }
          : null,
        conceptPlan: {
          lightingAndMood: String(aiParsed.lightingAndMood || '').trim(),
          attireSuggestion: String(aiParsed.attireSuggestion || '').trim(),
          timelineSuggestion: Array.isArray(aiParsed.timelineSuggestion)
            ? aiParsed.timelineSuggestion
                .slice(0, 5)
                .map((s: any) => String(s).trim())
                .filter(Boolean)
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
  } catch (error: any) {
    const durationMs = Date.now() - startedAt;

    if (isGeminiQuotaExceededErrorInstance(error)) {
      await recordAiJobWaitingQuota({
        jobType: 'CONCIERGE_CHAT' as any,
        label: `Tư vấn khách: "${cleanPrompt.slice(0, 75)}"`,
        retryAfter: error.retryAfter,
        lastError: error.rawDetail,
      }).catch(() => {});

      const retryVn = formatVietnamHHmm(error.retryAfter);
      return NextResponse.json(
        {
          success: false,
          waitingQuota: true,
          error: `Trợ lý AI đang tạm nghỉ hồi hạn mức (dự kiến sẵn sàng lại lúc ${retryVn}). Hai bạn có thể nhắn Zalo trực tiếp 0901 577 993 hoặc bấm Đặt Lịch Tư Vấn để ekip PlusMoments hỗ trợ ngay nhé!`,
        },
        { status: 503 }
      );
    }

    await prisma.aiJobQueue
      .create({
        data: {
          jobType: 'CONCIERGE_CHAT',
          status: 'FAILED',
          label: `Tư vấn khách: "${cleanPrompt.slice(0, 75) || 'Yêu cầu mới'}"`,
          lastError: String(error?.message || error).slice(0, 500),
          durationMs,
          attempts: 1,
        },
      })
      .catch(() => {});

    console.error('[AI_CONCIERGE_ERROR]', error);
    return NextResponse.json(
      {
        success: false,
        error:
          'Trợ lý AI đang tạm thời quá tải kết nối. Hai bạn vui lòng thử lại sau vài giây hoặc nhắn Zalo 0901 577 993 để ekip PlusMoments tư vấn trực tiếp nhé.',
      },
      { status: 503 }
    );
  }
}
