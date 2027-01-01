import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  callGeminiPartsWithFallback,
  extractGeminiJson,
  isGeminiQuotaExceededErrorInstance,
} from '@/lib/gemini-config';
import {
  buildPhotographerPersonaPrompt,
  detectClicheViolation,
} from '@/lib/ai-persona';
import { formatVietnamHHmm, recordAiJobWaitingQuota } from '@/lib/ai-job-queue';
import { sanitizePlainText } from '@/lib/security';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const historyItemSchema = z.object({
  role: z.enum(['user', 'assistant']),
  text: z.string().max(1200),
});

const conciergeRequestSchema = z.object({
  prompt: z
    .string()
    .min(4, 'Vui lòng chia sẻ ngắn gọn nhu cầu của hai bạn (tối thiểu 4 ký tự).')
    .max(1000),
  history: z.array(historyItemSchema).max(8).optional(),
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
  isPopular: boolean;
  coverImage: string;
  highlights: string[];
  inclusions: string[];
  deliverables: string;
}

function parseJsonStringList(raw?: string | null): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => String(item || '').trim())
        .filter(Boolean);
    }
  } catch {
    // Fallback to newline / bullet splitting
  }
  return trimmed
    .split(/[\r\n•]+/)
    .map((line) => line.replace(/^[-–—*\s]+/, '').trim())
    .filter(Boolean);
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  let cleanPrompt = '';

  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(`ai-concierge:${clientIp}`, 12, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Bạn đang gửi yêu cầu tư vấn hơi nhanh. Vui lòng thử lại sau ${rate.resetInSeconds} giây hoặc nhắn Zalo trực tiếp cho PlusMoments để được hỗ trợ ngay nhé.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rate.resetInSeconds) },
        }
      );
    }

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

    cleanPrompt = sanitizePlainText(parsed.data.prompt, 1000);
    const cleanHistory = (parsed.data.history || [])
      .slice(-6)
      .map((item) => ({
        role: item.role,
        text: sanitizePlainText(item.text, 900),
      }))
      .filter((item) => item.text.length > 0);

    // 1. Ground 100% in live PostgreSQL: Full ServicePackages (with crew/highlights/deliverables),
    //    Active Addons, Active Non-Expired Vouchers, Published Albums, Blogs, Testimonials, Settings
    const now = new Date();
    const [
      dbPackages,
      dbAddons,
      dbVouchers,
      dbAlbums,
      dbBlogs,
      dbTestimonials,
      setting,
    ] = await Promise.all([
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
          isPopular: true,
          coverImage: true,
          highlightPoints: true,
          inclusions: true,
          deliverables: true,
        },
      }),
      prisma.packageAddon
        .findMany({
          where: { isActive: true },
          orderBy: { orderIndex: 'asc' },
          take: 10,
          select: {
            id: true,
            name: true,
            description: true,
            price: true,
            unit: true,
          },
        })
        .catch(() => []),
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
            maxDiscountAmount: true,
            minOrderAmount: true,
            endDate: true,
          },
        })
        .catch(() => []),
      prisma.album.findMany({
        where: { published: true },
        orderBy: { createdAt: 'desc' },
        take: 14,
        select: {
          id: true,
          title: true,
          slug: true,
          concept: true,
          location: true,
          description: true,
          coverImage: true,
        },
      }),
      prisma.blogPost.findMany({
        where: { published: true },
        orderBy: { publishedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
          summary: true,
        },
      }),
      prisma.testimonial
        .findMany({
          where: { published: true },
          orderBy: { orderIndex: 'asc' },
          take: 4,
          select: {
            coupleNames: true,
            quote: true,
          },
        })
        .catch(() => []),
      prisma.systemSetting
        .findUnique({
          where: { id: 'default' },
          select: {
            studioAddress: true,
            address: true,
            hotlineDisplay: true,
            hotline: true,
          },
        })
        .catch(() => null),
    ]);

    const packages: GroundedPackage[] = dbPackages.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category,
      subtitle: p.subtitle,
      price: Number(p.price || 0),
      originalPrice: p.originalPrice ? Number(p.originalPrice) : null,
      unit: p.unit || 'trọn gói',
      isPopular: Boolean(p.isPopular),
      coverImage: p.coverImage || '',
      highlights: parseJsonStringList(p.highlightPoints),
      inclusions: parseJsonStringList(p.inclusions),
      deliverables: (p.deliverables || '').trim(),
    }));

    if (packages.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Hệ thống đang cập nhật danh sách gói dịch vụ. Bạn vui lòng thử lại sau ít phút.',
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
            ? `${new Intl.NumberFormat('vi-VN').format(p.price)} VND${
                p.originalPrice && p.originalPrice > p.price
                  ? ` (giá gốc ${new Intl.NumberFormat('vi-VN').format(p.originalPrice)} VND)`
                  : ''
              }`
            : 'Thiết kế báo giá riêng (Bespoke theo lịch trình & địa điểm thực tế)';
        const crewAndGifts =
          p.highlights.length > 0 ? p.highlights.join(' | ') : '(Chưa liệt kê)';
        const postProd =
          p.inclusions.length > 0 ? p.inclusions.join(' | ') : '(Hậu kỳ toàn bộ ảnh)';
        return [
          `${idx + 1}. slug="${p.slug}" | TÊN GÓI="${p.name}"${p.isPopular || p.slug === 'luxury' ? ' [GÓI SIGNATURE ĐƯỢC CHỌN NHIỀU NHẤT]' : ''} | Nhóm="${p.category}" | Giá="${priceLabel}"`,
          `   - Ekip & Quà tặng cụ thể: ${crewAndGifts}`,
          `   - Hậu kỳ & Đặc quyền: ${postProd}`,
          `   - Thời gian bàn giao: ${p.deliverables || 'Ảnh 3–7 ngày, Phim 7–15 ngày'}`,
        ].join('\n');
      })
      .join('\n');

    const addonsContext =
      dbAddons.length > 0
        ? dbAddons
            .map(
              (a) =>
                `- id="${a.id}" | name="${a.name}" | price=${new Intl.NumberFormat('vi-VN').format(a.price)} VND ${a.unit} | desc="${a.description || ''}"`
            )
            .join('\n')
        : '(Chưa có dịch vụ cộng thêm)';

    const validVouchers = dbVouchers.filter(
      (v) => !v.code.toUpperCase().includes('EXPIRED')
    );

    const vouchersContext =
      validVouchers.length > 0
        ? validVouchers
            .map((v) => {
              const valStr =
                v.discountType === 'PERCENT'
                  ? `Giảm ${Number(v.discountValue)}%${
                      v.maxDiscountAmount
                        ? ` (tối đa ${new Intl.NumberFormat('vi-VN').format(Number(v.maxDiscountAmount))}đ)`
                        : ''
                    }`
                  : `Giảm ${new Intl.NumberFormat('vi-VN').format(Number(v.discountValue))}đ`;
              return `- code="${v.code}" | ${valStr} | đơn tối thiểu ${new Intl.NumberFormat('vi-VN').format(Number(v.minOrderAmount || 0))}đ | mô tả="${v.description || ''}"`;
            })
            .join('\n')
        : '(Hiện chưa có mã voucher công khai)';

    const albumsContext = dbAlbums
      .map(
        (a) =>
          `- slug="${a.slug}" | title="${a.title}" | concept="${a.concept}" | location="${a.location}" | note="${(a.description || '').slice(0, 110)}"`
      )
      .join('\n');

    const blogsContext = dbBlogs
      .map(
        (b) =>
          `- slug="${b.slug}" | title="${b.title}" | category="${b.category}" | summary="${(b.summary || '').slice(0, 120)}"`
      )
      .join('\n');

    const testimonialsContext =
      dbTestimonials.length > 0
        ? dbTestimonials
            .map((t) => `- ${t.coupleNames}: "${t.quote.slice(0, 140)}"`)
            .join('\n')
        : '';

    const conversationHistoryContext =
      cleanHistory.length > 0
        ? `\n=== LỊCH SỬ TRÒ CHUYỆN TRƯỚC ĐÓ VỚI CẶP ĐÔI NÀY ===\n${cleanHistory
            .map(
              (m) =>
                `${m.role === 'user' ? 'Khách hàng' : 'Chuyên gia PlusMoments'}: ${m.text}`
            )
            .join('\n')}\n(Bắt buộc nối tiếp mạch tư vấn tự nhiên, KHÔNG lặp lại những ý đã trả lời ở lượt trước!)\n`
        : '';

    const systemInstruction = `${buildPhotographerPersonaPrompt({
      channel: 'ADS',
      address: effectiveAddress,
      hotline: effectiveHotline,
    })}

VAI TRÒ CỐT LÕI:
Bạn là **Giám Đốc Sáng Tạo kiêm Chuyên Gia Tư Vấn Cưới Cấp Cao** trực tiếp ngồi trò chuyện 1-1 với dâu rể tại ${effectiveAddress} (Hotline/Zalo: ${effectiveHotline}).
Mục tiêu của bạn KHÔNG phải trả lời lý thuyết cho có, mà phải khiến hai bạn đọc xong thấy **"đây đúng là người hiểu đám cưới của mình đến từng chi tiết"** và **muốn giữ lịch / chốt gói ngay** vì thấy rõ giá trị không thể đánh đổi.

NGHỆ THUẬT TƯ VẤN KÍCH THÍCH CHỐT ĐƠN (QUIET LUXURY CONSULTATIVE SELLING):
1. **Nói thẳng bằng kinh nghiệm cầm máy thực chiến — CẤM văn quảng cáo sáo rỗng:**
   - CẤM TUYỆT ĐỐI các cụm từ giả tạo/sáo rỗng: "Chào bạn", "Cảm ơn bạn đã chia sẻ", "Nhiều cặp đôi", "gượng gạo", "ngày hôm ấy", "ngày trọng đại", "hoàn hảo nhất", "hoành tráng", "tận hưởng trọn vẹn hạnh phúc còn... hãy để chúng tôi lo".
   - BẮT BUỘC mở câu đầu tiên bằng **1 nhận định chuyên môn sắc bén trúng tim đen đúng địa điểm/quy mô khách nêu** (VD: nhà phố Quận 3 thường hẹp ngang & ngược sáng cửa chính nên cần ống kính khẩu lớn + nhịp bắt khoảnh khắc tinh tế; tiệc tối 220 khách đèn sân khấu đổi màu mạnh nên thiếu máy phóng sự riêng sẽ mất sạch cảm xúc tự nhiên của hai họ).
2. **Đánh trúng "nỗi tiếc thật" & Giải tỏa tâm lý ngại ống kính (nếu có):**
   - Chỉ rõ lý do khách ngại chụp vẫn có ảnh đẹp: không bắt tạo dáng cứng, tách riêng **1 máy chụp truyền thống** (lo đủ ảnh nghi lễ & bàn tiệc cho ba mẹ hai họ yên tâm) và **1 máy chụp phóng sự** (giữ khoảng cách quan sát tự nhiên để hai bạn cứ trò chuyện bình thường mà vẫn có ảnh điện ảnh).
   - Nêu ĐÍCH DANH cấu hình máy & quà tặng thật trong gói được chọn từ DB (số máy chụp/quay, Photobook 100/200 ảnh thiết kế riêng, quyền chọn nhạc & yêu cầu dựng phim theo gu, USB lưu giữ nếu là PREMIUM, bàn giao ảnh nhanh 3–7 ngày qua Cổng Trả Ảnh Online riêng tư).
3. **So sánh nâng tầm (Value Anchoring) & Gợi ý Add-on ĐÚNG THỰC TẾ:**
   - Đặt 1 gói chính (recommendedPackageSlug) cạnh 1 gói so sánh (secondaryPackageSlug) và nói rõ sự khác biệt thật (VD: vì sao đáng nâng từ DELUXE lên LUXURY để có máy quay phóng sự + gấp đôi Photobook lên 200 ảnh + tự chọn nhạc dựng phim; hoặc nâng từ LUXURY lên PREMIUM khi tiệc lớn 250+ khách cần đủ 4 máy chụp/quay cả truyền thống lẫn phóng sự + USB).
   - **QUY TẮC THỰC TẾ CHO ADD-ON (CẤM GỢI Ý VÔ LÝ):**
     * CHỈ gợi ý "Quay Flycam 4K Ngoại Cảnh" khi bối cảnh là **ngoại cảnh, sân vườn, biển, Đà Lạt, biệt thự sân rộng hoặc đoàn rước dâu đường lớn**. TUYỆT ĐỐI KHÔNG gợi ý Flycam cho nhà phố hẹp hoặc sảnh tiệc trong nhà buổi tối!
     * Với nhà phố / lễ gia tiên + tiệc nhà hàng trong nhà: ưu tiên gợi ý "Album Photobook Cao Cấp 30x30cm" (in thêm 1 cuốn tặng song thân hai họ giữ làm kỷ niệm) hoặc "Makeup & Làm Tóc Cho Mẹ Dâu / Chú Rể" — hoặc để trống "" nếu gói đã đủ trọn vẹn.
4. **Tạo động lực chốt lịch tự nhiên (Soft Urgency + Clear Next Step):**
   - Nhắc 1 thực tế vận hành rõ ràng: mỗi ngày đẹp cuối tuần / mùa cao điểm, PlusMoments chỉ nhận tối đa **1–2 đám cưới/ngày** để giữ đúng tay máy chính và đồng bộ màu ảnh/phim.
   - Nếu gói có giá = 0 (Bespoke), **CẤM tự bịa con số tiền cụ thể** — gọi là "báo giá thiết kế riêng theo lịch trình thực tế" và dẫn khách bấm đặt lịch / nhắn Zalo để nhận bảng dự toán chi tiết trong 15 phút.
   - Chỉ nhắc mã Voucher thật đang hoạt động trong DB (như WELCOME10) một cách thanh lịch, ngắn gọn; không viết kiểu khuyến mãi ồn ào.
   - Kết thúc bằng **1 câu hỏi gợi mở thông minh (closingQuestion)** thật ngắn gọn (1 câu, dưới 28 chữ), đi thẳng vào bước khóa lịch (hỏi ngày cưới cụ thể hoặc khu vực làm lễ để kiểm tra lịch trống ekip chính ngay).

KỶ LUẬT CHỐNG BỊA ĐẶT TUYỆT ĐỐI (STRICT DB GROUNDING):
- CHỈ dùng tên gói, cấu hình máy, quà tặng, add-on, voucher, album và bài viết có thật trong dữ liệu DB bên dưới.
- Địa chỉ DUY NHẤT: ${effectiveAddress}. Hotline/Zalo DUY NHẤT: ${effectiveHotline}.

DANH SÁCH GÓI DỊCH VỤ THẬT (POSTGRESQL):
${packagesContext}

DỊCH VỤ CỘNG THÊM THẬT (PACKAGE ADDONS):
${addonsContext}

MÃ ƯU ĐÃI ĐANG HOẠT ĐỘNG (CHỈ DÙNG NẾU KHỚP):
${vouchersContext}

ALBUM THẬT CỦA STUDIO (ĐỂ DẪN CHỨNG GU THẨM MỸ):
${albumsContext || '(Chưa có album)'}

CẨM NANG CƯỚI THẬT:
${blogsContext || '(Chưa có bài viết)'}
${testimonialsContext ? `\nCẢM NHẬN DÂU RỂ THẬT:\n${testimonialsContext}` : ''}`;

    const userPrompt = `${conversationHistoryContext}
TIN NHẮN MỚI NHẤT CỦA KHÁCH HÀNG:
"${cleanPrompt}"

Hãy trả lời như một Giám Đốc Sáng Tạo & Chuyên Gia Tư Vấn Cưới thực thụ — sâu sắc, sắc nét, thuyết phục và kích thích khách hành động giữ lịch/đặt gói ngay.
Trả về ĐÚNG 1 đối tượng JSON hợp lệ (không bọc markdown):
{
  "directAnswer": "3–5 câu tư vấn trực diện, sắc sảo, đánh trúng bối cảnh & nỗi lo thật của hai bạn, dẫn dắt tự nhiên vào giải pháp nhân sự + phong cách ghi hình của PlusMoments (TUYỆT ĐỐI không mở đầu kiểu 'Chào bạn' hay 'Nhiều cặp đôi')",
  "conversionHighlight": "1 câu đắt giá nhất nhấn mạnh lợi ích độc quyền / lý do nên khóa sớm suất ekip chính cho phương án này (ngắn gọn, sang trọng, tạo động lực chốt)",
  "closingQuestion": "1 câu hỏi mở tinh tế từ chuyên gia để tiếp tục tư vấn sâu hơn hoặc kiểm tra lịch trống ekip (VD: hỏi tháng/ngày cưới dự kiến, địa điểm lễ/tiệc, hoặc ưu tiên quay/chụp)",
  "recommendedPackageSlug": "1 slug có thật trong DANH SÁCH GÓI DỊCH VỤ THẬT",
  "packageReason": "2–3 câu thuyết phục trực tiếp vì sao gói này là lựa chọn 'đáng tiền' nhất cho tình huống của khách — nhắc đích danh số máy, quà tặng Photobook/USB, quyền chọn nhạc dựng phim và tốc độ bàn giao 3–7 ngày",
  "secondaryPackageSlug": "1 slug khác có thật trong DB để so sánh nâng cấp hoặc tối ưu gọn (hoặc chuỗi rỗng nếu không cần)",
  "secondaryReason": "1 câu ngắn chỉ rõ điểm hơn/khác giữa gói phụ này với gói chính (hoặc chuỗi rỗng)",
  "recommendedAddonId": "1 id có thật trong DỊCH VỤ CỘNG THÊM THẬT nếu thực sự nâng tầm trải nghiệm cho nhu cầu khách nêu (hoặc chuỗi rỗng nếu không cần)",
  "addonReason": "1 câu ngắn giải thích vì sao dịch vụ cộng thêm này đáng đi kèm (hoặc chuỗi rỗng)",
  "voucherCode": "1 code có thật trong MÃ ƯU ĐÃI ĐANG HOẠT ĐỘNG nếu phù hợp áp dụng khi đặt gói (hoặc chuỗi rỗng)",
  "voucherNote": "1 câu ngắn ghi đúng điều kiện thật của mã ưu đãi đó (hoặc chuỗi rỗng)",
  "lightingAndMood": "2 câu tư vấn chuyên sâu về hướng ánh sáng thực tế, cách xử lý đèn tiệc/nắng ngoài trời và tone màu phim phù hợp đúng bối cảnh khách nêu",
  "attireSuggestion": "2 câu gợi ý cụ thể về chất liệu vải, phom dáng áo dài/váy cưới & bảng màu ăn ảnh nhất dưới ánh sáng buổi lễ/tiệc của khách",
  "timelineSuggestion": ["Mốc giờ & đầu việc cụ thể 1...", "Mốc giờ & đầu việc cụ thể 2...", "Mốc giờ & đầu việc cụ thể 3...", "Mốc giờ & đầu việc cụ thể 4..."],
  "referenceAlbumSlug": "1 slug có thật trong ALBUM THẬT CỦA STUDIO gần gu nhất",
  "referenceBlogSlug": "1 slug có thật trong CẨM NANG CƯỚI THẬT liên quan nhất (hoặc chuỗi rỗng)"
}`;

    const aiRes = await callGeminiPartsWithFallback({
      parts: [{ text: userPrompt }],
      systemInstruction,
      temperature: 0.65,
      maxOutputTokens: 2400,
      responseMimeType: 'application/json',
      timeoutMs: 28000,
      priority: 'high',
      executionMode: 'interactive',
    });

    const aiParsed = extractGeminiJson(aiRes.text);
    const directAnswerRaw = String(
      aiParsed?.directAnswer || aiParsed?.summary || ''
    ).trim();

    if (!aiParsed || !directAnswerRaw) {
      throw new Error('Phản hồi JSON từ AI chưa hợp lệ.');
    }

    // Soft check against clichés — log if ever triggered for observability
    const clicheCheck = detectClicheViolation(directAnswerRaw);
    if (clicheCheck.violated) {
      console.warn('[AI_CONCIERGE_CLICHE_WARN]', clicheCheck.reasons.join('; '));
    }

    const matchedPkg =
      packages.find((p) => p.slug === aiParsed.recommendedPackageSlug) ||
      packages.find((p) => p.slug === 'luxury') ||
      packages[0];

    const secondaryPkg =
      aiParsed.secondaryPackageSlug &&
      aiParsed.secondaryPackageSlug !== matchedPkg?.slug
        ? packages.find((p) => p.slug === aiParsed.secondaryPackageSlug) || null
        : null;

    let matchedAddon = aiParsed.recommendedAddonId
      ? dbAddons.find((a) => a.id === aiParsed.recommendedAddonId) || null
      : null;

    // Guard against illogical Flycam suggestions for purely indoor/townhouse weddings
    if (matchedAddon && /flycam/i.test(matchedAddon.name)) {
      const lowerPrompt = cleanPrompt.toLowerCase();
      const hasOutdoorSignal =
        /(ngoại cảnh|sân vườn|ngoài trời|biển|đà lạt|hồ tràm|phú quốc|biệt thự|villa|resort|flycam|trên không)/i.test(
          lowerPrompt
        );
      if (!hasOutdoorSignal) {
        matchedAddon = null;
      }
    }

    const matchedVoucher = aiParsed.voucherCode
      ? validVouchers.find(
          (v) =>
            v.code.toUpperCase() === String(aiParsed.voucherCode).trim().toUpperCase()
        ) || null
      : null;

    const matchedAlbum =
      dbAlbums.find((a) => a.slug === aiParsed.referenceAlbumSlug) ||
      dbAlbums[0] ||
      null;

    const matchedBlog =
      dbBlogs.find((b) => b.slug === aiParsed.referenceBlogSlug) || null;

    const durationMs = Date.now() - startedAt;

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
        summary: directAnswerRaw,
        conversionHighlight: String(aiParsed.conversionHighlight || '').trim(),
        closingQuestion: String(aiParsed.closingQuestion || '').trim(),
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
              highlights: matchedPkg.highlights,
              inclusions: matchedPkg.inclusions,
              deliverables: matchedPkg.deliverables,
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
              reason: String(aiParsed.secondaryReason || '').trim(),
            }
          : null,
        recommendedAddon: matchedAddon
          ? {
              id: matchedAddon.id,
              name: matchedAddon.name,
              description: matchedAddon.description || '',
              price: matchedAddon.price,
              unit: matchedAddon.unit,
              reason: String(aiParsed.addonReason || '').trim(),
            }
          : null,
        voucher: matchedVoucher
          ? {
              code: matchedVoucher.code,
              note:
                String(aiParsed.voucherNote || '').trim() ||
                matchedVoucher.description ||
                '',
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
