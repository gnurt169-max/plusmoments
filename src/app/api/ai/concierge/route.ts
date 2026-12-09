import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { sanitizePlainText } from '@/lib/security';

export const dynamic = 'force-dynamic';

const conciergeRequestSchema = z.object({
  prompt: z.string().min(6, 'Vui lòng mô tả mong muốn của bạn (tối thiểu 6 ký tự).').max(800),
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

function extractBudgetVnd(text: string): number | null {
  const lower = text.toLowerCase();
  const trieuMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|m\b)/);
  if (trieuMatch) {
    const num = parseFloat(trieuMatch[1].replace(',', '.'));
    if (!Number.isNaN(num) && num > 0 && num < 500) {
      return Math.round(num * 1_000_000);
    }
  }
  return null;
}

function buildDeterministicFallback(
  prompt: string,
  packages: GroundedPackage[],
  albums: GroundedAlbum[]
) {
  const lower = prompt.toLowerCase();
  const budget = extractBudgetVnd(prompt);

  // Pick best-matching package from real DB rows
  let bestPkg = packages[0] || null;
  if (packages.length > 0) {
    if (budget) {
      bestPkg = [...packages].sort(
        (a, b) => Math.abs((a.price || 0) - budget) - Math.abs((b.price || 0) - budget)
      )[0];
    } else if (/cinema|phóng sự|quay phim|200 khách|lớn|luxury|tiệc tối/.test(lower)) {
      bestPkg =
        packages.find((p) => /luxury|premium|deluxe/i.test(p.name)) ||
        packages[Math.min(3, packages.length - 1)];
    } else if (/gia tiên|nhỏ|tinh gọn|ấm cúng/.test(lower)) {
      bestPkg =
        packages.find((p) => /classic|basic/i.test(p.name)) || packages[0];
    }
  }

  // Pick matching reference album
  const matchedAlbum =
    albums.find((a) => {
      const hay = `${a.title} ${a.concept} ${a.location}`.toLowerCase();
      if (lower.includes('đà lạt') && hay.includes('đà lạt')) return true;
      if (lower.includes('studio') && hay.includes('studio')) return true;
      if (lower.includes('gia tiên') && hay.includes('gia tiên')) return true;
      if (lower.includes('phóng sự') && hay.includes('phóng sự')) return true;
      return false;
    }) || albums[0] || null;

  const formattedPrice =
    bestPkg && bestPkg.price > 0
      ? `${new Intl.NumberFormat('vi-VN').format(bestPkg.price)}đ`
      : 'Thiết kế báo giá riêng (Bespoke)';

  return {
    provider: 'GROUNDED_FALLBACK' as const,
    summary: bestPkg
      ? `Dựa trên nhu cầu của hai bạn, gói ${bestPkg.name} (${formattedPrice}) là lựa chọn cân đối nhất để ghi lại trọn vẹn cảm xúc lễ cưới với phong cách ánh sáng tự nhiên chuẩn điện ảnh.`
      : 'PlusMoments sẵn sàng thiết kế lịch trình chụp và quay phim cưới riêng biệt theo đúng ngân sách và phong cách của hai bạn.',
    recommendedPackage: bestPkg
      ? {
          id: bestPkg.id,
          name: bestPkg.name,
          slug: bestPkg.slug,
          category: bestPkg.category,
          price: bestPkg.price,
          originalPrice: bestPkg.originalPrice,
          unit: bestPkg.unit,
          coverImage: bestPkg.coverImage,
          reason: `Phù hợp quy mô & ngân sách bạn mô tả, bao gồm ekip chuyên trách và hậu kỳ màu phim thủ công của PlusMoments.`,
        }
      : null,
    conceptPlan: {
      lightingAndMood:
        'Ánh sáng tự nhiên mềm mại (Soft Editorial Daylight) cho lễ gia tiên kết hợp tone màu điện ảnh ấm áp (Warm Champagne Film) cho sảnh tiệc tối.',
      attireSuggestion:
        'Áo dài lụa tơ tằm màu kem ngà / đỏ trầm cho nghi thức sáng; váy cưới dáng A-line tối giản cùng Tuxedo cổ điển cho buổi tiệc tối.',
      timelineSuggestion: [
        '07:00 – 09:30: Ghi hình chuẩn bị (Getting Ready) & Nghi thức Lễ Gia Tiên',
        '10:00 – 11:00: Bộ ảnh chân dung cặp đôi nhanh tại không gian kiến trúc',
        '17:30 – 21:00: Đón khách, First Look, Nghi thức lễ đường & Phóng sự tiệc tối',
      ],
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
  };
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

    // 1. Fetch Grounded Context from PostgreSQL (Real Packages + Real Albums + Gemini Key)
    const [dbPackages, dbAlbums, settings] = await Promise.all([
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
        take: 8,
        select: {
          id: true,
          title: true,
          slug: true,
          concept: true,
          location: true,
          coverImage: true,
        },
      }),
      prisma.systemSetting
        .findUnique({
          where: { id: 'default' },
          select: { geminiApiKey: true },
        })
        .catch(() => null),
    ]);

    const packages: GroundedPackage[] = dbPackages.map((p) => ({
      ...p,
      price: Number(p.price || 0),
      originalPrice: p.originalPrice ? Number(p.originalPrice) : null,
    }));

    const fallbackResult = buildDeterministicFallback(cleanPrompt, packages, dbAlbums);
    const geminiApiKey = (settings?.geminiApiKey || process.env.GEMINI_API_KEY || '').trim();

    if (!geminiApiKey || packages.length === 0) {
      return NextResponse.json({
        success: true,
        data: fallbackResult,
      });
    }

    // 2. Call Google Gemini API with strict Grounded JSON Schema instructions
    const packagesContext = packages
      .map(
        (p) =>
          `- slug="${p.slug}" | name="${p.name}" | category="${p.category}" | price=${p.price} VND | subtitle="${p.subtitle || ''}" | inclusions="${p.inclusions.slice(0, 260)}"`
      )
      .join('\n');

    const albumsContext = dbAlbums
      .map(
        (a) => `- slug="${a.slug}" | title="${a.title}" | concept="${a.concept}" | location="${a.location}"`
      )
      .join('\n');

    const systemInstruction = `Bạn là Chuyên viên Tư vấn Concept Cưới cao cấp (AI Wedding Concierge) của PlusMoments Studio (plusmoments.vn).
QUY TẮC BẮT BUỘC (GROUNDING):
1. CHỈ ĐƯỢC chọn recommendedPackageSlug từ danh sách gói dịch vụ thật dưới đây (TUYỆT ĐỐI KHÔNG tự bịa gói mới hay bịa giá khác).
2. CHỈ ĐƯỢC chọn referenceAlbumSlug từ danh sách album thật dưới đây.
3. Trả về DUY NHẤT 1 đối tượng JSON hợp lệ (không markdown code fence), đúng cấu trúc:
{
  "summary": "2-3 câu tư vấn ấm áp, tinh tế chuẩn Quiet Luxury bằng tiếng Việt",
  "recommendedPackageSlug": "slug chính xác của 1 gói phù hợp nhất",
  "packageReason": "1-2 câu lý do vì sao gói này khớp ngân sách & nhu cầu khách",
  "lightingAndMood": "Gợi ý ánh sáng & tone màu ảnh/phim",
  "attireSuggestion": "Gợi ý trang phục dâu rể phù hợp bối cảnh",
  "timelineSuggestion": ["Mốc giờ 1", "Mốc giờ 2", "Mốc giờ 3"],
  "referenceAlbumSlug": "slug chính xác của 1 album tham khảo phù hợp nhất"
}

DANH SÁCH GÓI DỊCH VỤ THẬT:
${packagesContext}

DANH SÁCH ALBUM THẬT:
${albumsContext}`;

    try {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiApiKey
      )}`;

      const aiRes = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${systemInstruction}\n\nYÊU CẦU CỦA KHÁCH HÀNG:\n"${cleanPrompt}"`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (!aiRes.ok) {
        return NextResponse.json({ success: true, data: fallbackResult });
      }

      const aiJson = await aiRes.json();
      const rawText: string =
        aiJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleanedJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();

      const aiParsed = JSON.parse(cleanedJson);
      const matchedPkg =
        packages.find((p) => p.slug === aiParsed.recommendedPackageSlug) ||
        packages.find((p) => p.slug === fallbackResult.recommendedPackage?.slug) ||
        packages[0];
      const matchedAlbum =
        dbAlbums.find((a) => a.slug === aiParsed.referenceAlbumSlug) ||
        dbAlbums[0] ||
        null;

      return NextResponse.json({
        success: true,
        data: {
          provider: 'GEMINI_AI' as const,
          summary: String(aiParsed.summary || fallbackResult.summary),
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
                reason: String(
                  aiParsed.packageReason ||
                    fallbackResult.recommendedPackage?.reason ||
                    ''
                ),
              }
            : null,
          conceptPlan: {
            lightingAndMood: String(
              aiParsed.lightingAndMood || fallbackResult.conceptPlan.lightingAndMood
            ),
            attireSuggestion: String(
              aiParsed.attireSuggestion || fallbackResult.conceptPlan.attireSuggestion
            ),
            timelineSuggestion:
              Array.isArray(aiParsed.timelineSuggestion) &&
              aiParsed.timelineSuggestion.length > 0
                ? aiParsed.timelineSuggestion.slice(0, 4).map(String)
                : fallbackResult.conceptPlan.timelineSuggestion,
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
        },
      });
    } catch (geminiErr) {
      console.warn('[AI Concierge Gemini Fallback]:', geminiErr);
      return NextResponse.json({
        success: true,
        data: fallbackResult,
      });
    }
  } catch (error: any) {
    console.error('[POST /api/ai/concierge ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Trợ lý AI đang bận, bạn vui lòng thử lại sau ít giây nhé.',
      },
      { status: 500 }
    );
  }
}
