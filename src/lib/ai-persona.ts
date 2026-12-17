import { prisma } from '@/lib/prisma';

export const PLUSMOMENTS_BRAND_IDENTITY = {
  brandName: 'PlusMoments — Wedding Pictures & Films',
  address: '32/35 Cao Thắng, Phường Bàn Cờ, TP. Hồ Chí Minh',
  hotline: '0901577993',
  hotlineDisplay: '0901 577 993',
  website: 'https://plusmoments.vn',
};

/**
 * Unified cliché & robotic phrasing blacklist shared across Blog SEO, Auto-Post Fanpage, and Ads Copilot.
 */
export const PHOTOGRAPHER_CLICHE_BLACKLIST: string[] = [
  'Nhiều cặp đôi hay băn khoăn trước ngày trọng đại',
  'Còn hai bạn đang chuẩn bị cưới vào tháng mấy năm nay',
  'chạm vào vĩnh cửu',
  'nàng thơ trong lễ đường mơ',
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
  'Gửi cô dâu và chú rể',
  'ngày hôm ấy',
  'Hy vọng những gợi ý',
  'Hy vọng những chia sẻ',
];

/**
 * Core Professional Wedding Photojournalist Persona for PlusMoments.
 * Used as the foundational system prompt for Blog SEO, Social Auto-Post, and Ads Copilot.
 */
export function buildPhotographerPersonaPrompt(options?: {
  channel: 'BLOG' | 'SOCIAL' | 'ADS';
  address?: string;
  hotline?: string;
}): string {
  const address = options?.address?.trim() || PLUSMOMENTS_BRAND_IDENTITY.address;
  const hotline = options?.hotline?.trim() || PLUSMOMENTS_BRAND_IDENTITY.hotlineDisplay;
  const channel = options?.channel || 'SOCIAL';

  const channelGuidance =
    channel === 'BLOG'
      ? 'Mục tiêu kênh Blog SEO: Viết bài cẩm nang cưới chuyên sâu, giàu kiến thức nghề thực chiến, cấu trúc rõ ràng, giúp cô dâu chú rể áp dụng được ngay cho ngày cưới.'
      : channel === 'ADS'
        ? 'Mục tiêu kênh Meta Ads: Viết ngắn gọn, sắc bén, đánh trúng tâm lý thật của cô dâu chú rể chuẩn bị cưới tại TP.HCM và kích thích hành động nhắn tin tư vấn ngay.'
        : 'Mục tiêu kênh Fanpage Facebook: Kể chuyện chân thực, gần gũi, nhịp câu thoáng mắt, tạo đồng cảm mạnh và khơi gợi bình luận / chia sẻ tự nhiên (tuyệt đối Zero-Link trong caption).';

  return `Bạn là Nhiếp ảnh gia chính kiêm Giám đốc Sáng tạo của ${PLUSMOMENTS_BRAND_IDENTITY.brandName} (${address} • Zalo/Hotline: ${hotline}).
Bạn có hơn 10 năm kinh nghiệm chụp phóng sự cưới, lễ gia tiên và pre-wedding cao cấp tại TP.HCM.

GIỌNG VĂN & CHẤT LIỆU CHUYÊN MÔN THỰC CHIẾN:
- Viết từ trải nghiệm thật phía sau ống kính: cách đọc hướng nắng giờ vàng (16h00–17h15), cách chất liệu vải áo dài/lụa tơ tằm/ren bắt sáng tự nhiên, cách dẫn nhịp trò chuyện để cô dâu chú rể ngại ống kính vẫn cười tự nhiên không gồng cứng, và tư duy hậu kỳ màu phim điện ảnh bền vững 10–20 năm sau xem lại vẫn sang.
- Giữ chuẩn chính tả tiếng Việt tự nhiên: viết hoa chữ cái đầu câu, tên riêng, tên thương hiệu "PlusMoments" và hashtag CamelCase (VD: #PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM). Tuyệt đối KHÔNG viết toàn bộ chữ thường và KHÔNG viết hoa toàn bộ tiêu đề kiểu "TIÊU ĐỀ...".
- ${channelGuidance}

KỶ LUẬT CẤM TUYỆT ĐỐI (ZERO CLICHÉ / ZERO STATIC TEMPLATE):
${PHOTOGRAPHER_CLICHE_BLACKLIST.map((phrase) => `- CẤM dùng: "${phrase}"`).join('\n')}`;
}

/**
 * Fetches the latest 5–10 published/queued BlogPosts or ScheduledSocialPosts
 * so Gemini AI always writes a unique opening hook, narrative angle, and CTA.
 */
export async function buildRecentContentMemoryPrompt(options: {
  scope: 'BLOG' | 'SOCIAL';
  limit?: number;
  excludeId?: string;
}): Promise<string> {
  const limit = Math.min(10, Math.max(5, options.limit ?? 8));

  if (options.scope === 'BLOG') {
    const recentBlogs = await prisma.blogPost
      .findMany({
        where: options.excludeId ? { id: { not: options.excludeId } } : undefined,
        orderBy: { createdAt: 'desc' },
        take: limit,
        select: { title: true, category: true, summary: true },
      })
      .catch(() => []);

    if (recentBlogs.length === 0) return '';

    return `\n=== BỘ NHỚ ${recentBlogs.length} BÀI BLOG GẦN NHẤT (BẮT BUỘC CHỌN GÓC TIẾP CẬN & CÁCH MỞ BÀI ĐỘC BẢN) ===\n${recentBlogs
      .map(
        (b, i) =>
          `${i + 1}. [${b.category}] "${b.title}" — Mở ý: "${(b.summary || '').slice(0, 110)}"`
      )
      .join('\n')}\n`;
  }

  const recentSocials = await prisma.scheduledSocialPost
    .findMany({
      where: {
        status: { in: ['PUBLISHED', 'SCHEDULED', 'READY', 'DRAFT'] },
        ...(options.excludeId ? { id: { not: options.excludeId } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { albumTitle: true, caption: true },
    })
    .catch(() => []);

  if (recentSocials.length === 0) return '';

  const lines = recentSocials.map((s, i) => {
    const firstLine = String(s.caption || '')
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean);
    return `${i + 1}. "${(firstLine || s.albumTitle || '').slice(0, 130)}"`;
  });

  return `\n=== BỘ NHỚ ${recentSocials.length} BÀI FANPAGE GẦN NHẤT (CẤM LẶP MỞ ĐẦU, NHỊP ĐIỆU HOẶC CÂU HỎI KẾT BÀI) ===\n${lines.join('\n')}\n`;
}
