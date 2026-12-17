import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import {
  AI_CLICHE_BLACKLIST,
  stripLinksFromFacebookCaption,
  weightedSampleChunks,
  WeightedChunkItem,
} from '@/lib/facebook-editorial-engine';
import {
  buildChunkMatchProofForUrls,
  markMediaFilesUsed,
} from '@/lib/media-usage-guard';
import { getActiveQuotaWaitStatus } from '@/lib/ai-job-queue';
import {
  buildVietnamScheduledDate,
  findNextAvailableSocialSlot,
  generateBlogToSocialPostWithGemini,
  getVietnamDayBounds,
} from '@/lib/social-autopilot';
import {
  buildGscInspectUrl,
  getCanonicalBaseUrl,
  requestGoogleUrlIndex,
} from '@/lib/google-indexing';
import { regenerateLlmsTxt } from '@/lib/llms-generator';
import {
  analyzeInlinePhotosWithGeminiVision,
  ensureBlogCoversDeduplicatedOnce,
  sanitizeEditorialCaption,
  sanitizeRoboticCaptionsInMarkdown,
  selectUniqueBlogMedia,
} from '@/lib/blog-media-selector';
import {
  BLOG_EDITORIAL_CATEGORY_NAMES,
  normalizeBlogCategory,
} from '@/lib/blog-categories';

export const DEFAULT_BLOG_TARGET_KEYWORDS = [
  'chụp ảnh cưới',
  'chụp ảnh cưới cao cấp',
  'chụp ảnh cưới TPHCM',
  'kinh nghiệm chụp ảnh cưới',
  'phóng sự cưới',
  'studio chụp ảnh cưới đẹp',
];

const EDITORIAL_CLICHE_BLACKLIST = Array.from(
  new Set([
    ...AI_CLICHE_BLACKLIST,
    'Trong cuộc sống hiện đại ngày nay',
    'Hãy cùng chúng tôi tìm hiểu qua bài viết dưới đây',
    'Trong bài viết này, chúng ta sẽ cùng khám phá',
    'Tóm lại',
    'Kết luận lại',
    'Nhìn chung',
    'Không thể phủ nhận rằng',
    'Một trong những yếu tố quan trọng nhất không thể không nhắc đến',
  ])
);

const EDITORIAL_ANGLE_TEMPLATES = [
  // 1. Nghệ Thuật Phóng Sự Cưới (6 góc nhìn)
  {
    id: 'documentary-emotional-arc',
    category: 'Phóng Sự Cưới',
    angle:
      'Nghệ thuật kể chuyện phóng sự cưới theo mạch cảm xúc từ sáng sớm lễ gia tiên đến khoảnh khắc first dance tiệc tối — cách giữ nhịp tự nhiên không cắt ngang cảm xúc thật.',
  },
  {
    id: 'documentary-vs-traditional',
    category: 'Phóng Sự Cưới',
    angle:
      'Phân biệt chuyên sâu Phóng sự cưới và Chụp ảnh cưới truyền thống: cách kết hợp 2 ekip để vừa làm hài lòng ông bà hai họ vừa có bộ ảnh điện ảnh giàu chiều sâu.',
  },
  {
    id: 'candid-shy-couples',
    category: 'Phóng Sự Cưới',
    angle:
      'Giải mã tâm lý cặp đôi ngại ống kính: 7 kỹ thuật dẫn dắt chuyển động tự nhiên giúp cô dâu chú rể quên đi máy ảnh và tỏa sáng theo đúng cá tính thật.',
  },
  {
    id: 'unseen-family-moments',
    category: 'Phóng Sự Cưới',
    angle:
      'Những khoảnh khắc đắt giá dễ bị bỏ lỡ trong ngày cưới: ánh mắt cha mẹ lúc trao của hồi môn, cái ôm của bạn thân và nghệ thuật quan sát đa góc máy.',
  },
  {
    id: 'evening-reception-lighting',
    category: 'Phóng Sự Cưới',
    angle:
      'Kỹ thuật kiểm soát ánh sáng tiệc cưới tối tại nhà hàng & khách sạn 5 sao TP.HCM: giữ màu da tự nhiên dưới đèn sân khấu LED phức tạp và ánh nến ấm.',
  },
  {
    id: 'timeless-color-grading',
    category: 'Phóng Sự Cưới',
    angle:
      'Tư duy phối màu bền vững theo năm tháng (Timeless Editorial Grading): vì sao tông màu trung thực, giàu sắc độ da luôn đẹp nguyên vẹn sau 10–20 năm.',
  },

  // 2. Địa Điểm & Ánh Sáng Chụp Ảnh Cưới TPHCM (6 góc nhìn)
  {
    id: 'saigon-golden-hour-map',
    category: 'Địa Điểm & Ánh Sáng',
    angle:
      'Bản đồ ánh sáng giờ vàng (06h00–08h00 & 16h00–17h30) tại TP.HCM: cách chọn góc nắng xiên cho kiến trúc Đông Dương, Thảo Điền, Thủ Thiêm và khu trung tâm Quận 1.',
  },
  {
    id: 'saigon-rainy-season-backup',
    category: 'Địa Điểm & Ánh Sáng',
    angle:
      'Kinh nghiệm chụp ảnh cưới mùa mưa TP.HCM (tháng 5–11): nghệ thuật tận dụng ánh sáng mây khuếch tán mềm mịn, mặt đường phản chiếu và phương án dự phòng studio mượt mà.',
  },
  {
    id: 'minimalist-studio-light',
    category: 'Địa Điểm & Ánh Sáng',
    angle:
      'Nghệ thuật ánh sáng trong Studio tối giản chuẩn Hàn Quốc & Editorial: cách đánh đèn mềm tạo khối gương mặt, tôn chất liệu váy cưới satin/ren và giữ nét thanh thoát.',
  },
  {
    id: 'indochine-heritage-saigon',
    category: 'Địa Điểm & Ánh Sáng',
    angle:
      'Chụp ảnh cưới phong cách kiến trúc Đông Dương & Sài Gòn cổ điển: cách chọn khung giờ vắng người, phối màu trang phục hài hòa tường vàng – cửa chớp gỗ xanh.',
  },
  {
    id: 'saigon-to-dalat-prewedding',
    category: 'Địa Điểm & Ánh Sáng',
    angle:
      'So sánh chụp Pre-wedding tại TP.HCM và ngoại cảnh Đà Lạt / Hồ Tràm: phân tích ánh sáng, thể lực di chuyển, số lượng concept và cách tối ưu 1 ngày bấm máy.',
  },
  {
    id: 'film-studio-indoor-guide',
    category: 'Địa Điểm & Ánh Sáng',
    angle:
      'Kinh nghiệm chọn phim trường chụp ảnh cưới tại TP.HCM không bị sến: cách lọc góc kiến trúc tối giản, tránh bối cảnh rườm rà và tận dụng cửa sổ nắng tự nhiên.',
  },

  // 3. Cẩm Nang Lễ Gia Tiên & Áo Dài Truyền Thống (5 góc nhìn)
  {
    id: 'gia-tien-ceremony-timeline',
    category: 'Lễ Gia Tiên',
    angle:
      'Kịch bản & lịch trình Lễ Gia Tiên chuẩn mực 3 miền tại TP.HCM: phân bổ thời gian từng nghi thức (rước dâu, dâng hương, trao nữ trang) để ekip phóng sự bắt trọn mọi cảm xúc.',
  },
  {
    id: 'ao-dai-fabrics-for-camera',
    category: 'Lễ Gia Tiên',
    angle:
      'Bí quyết chọn chất liệu Áo Dài cưới ăn ảnh nhất (lụa tơ tằm, gấm hoa nổi, organza thêu tay) và cách phối màu đồng điệu giữa cô dâu, chú rể và hai bên gia đình.',
  },
  {
    id: 'gia-tien-home-lighting',
    category: 'Lễ Gia Tiên',
    angle:
      'Cách sắp xếp bàn thờ gia tiên, phông nền và ánh sáng nhà phố nhỏ tại TP.HCM sao cho khung hình Lễ Vu Quy vẫn thoáng đãng, trang trọng và sang trọng như tạp chí.',
  },
  {
    id: 'family-dresscode-harmony',
    category: 'Lễ Gia Tiên',
    angle:
      'Nghệ thuật phối bảng màu trang phục cho cha mẹ hai họ và đội bưng quả: tránh lệch tông, tránh chói màu khi lên ảnh phóng sự gia tiên.',
  },
  {
    id: 'traditional-modern-ao-dai-shoot',
    category: 'Lễ Gia Tiên',
    angle:
      'Chụp bộ ảnh Áo Dài cưới Pre-wedding mang hơi thở di sản đương đại: từ dáng tay cầm hoa sen/lan hồ điệp đến cách tạo dáng thanh lịch không cứng nhắc.',
  },

  // 4. Định Hình Concept & Trang Phục Cô Dâu Chú Rể (5 góc nhìn)
  {
    id: 'haute-couture-dress-silhouette',
    category: 'Concept & Trang Phục',
    angle:
      'Cách chọn phom dáng váy cưới Haute Couture (A-line, đuôi cá, satin tối giản, mikado) theo vóc dáng cô dâu và độ tương thích với từng bối cảnh chụp.',
  },
  {
    id: 'groom-bespoke-suit-guide',
    category: 'Concept & Trang Phục',
    angle:
      'Cẩm nang chọn Vest / Tuxedo cho chú rể chuẩn quý ông: độ dài tay áo, ve áo satin, chất liệu wool thoáng mát và sự đồng điệu thị giác bên cạnh váy cưới cô dâu.',
  },
  {
    id: 'bridal-makeup-photogenic',
    category: 'Concept & Trang Phục',
    angle:
      'Trang điểm cô dâu ăn ảnh dưới ánh sáng tự nhiên & đèn flash: vì sao lớp nền trong suốt, bảng màu đất – đào tinh tế luôn vượt trội hơn lối makeup dày phấn.',
  },
  {
    id: 'bridal-bouquet-styling',
    category: 'Concept & Trang Phục',
    angle:
      'Nghệ thuật chọn hoa cưới cầm tay theo tỷ lệ vóc dáng và phong cách váy: từ bó calla lily tối giản, lan hồ điệp rủ đến hoa vườn tự nhiên giàu chất thơ.',
  },
  {
    id: 'editorial-concept-moodboard',
    category: 'Concept & Trang Phục',
    angle:
      'Cách xây dựng Moodboard cá nhân hóa trước buổi chụp Pre-wedding: biến câu chuyện tình yêu thật của hai bạn thành ngôn ngữ hình ảnh không đụng hàng.',
  },

  // 5. Kinh Nghiệm Lên Lịch Trình Ngày Cưới Trọn Vẹn (4 góc nhìn)
  {
    id: 'wedding-date-demand-planning',
    category: 'Kinh Nghiệm Cưới',
    angle:
      'Kinh nghiệm chọn ngày chụp & đặt ekip theo Lịch Đỏ – Lịch Xanh mùa cưới: cách tránh quá tải mùa cao điểm cuối năm và giữ lịch nhiếp ảnh gia ưng ý nhất.',
  },
  {
    id: 'prewedding-7day-checklist',
    category: 'Kinh Nghiệm Cưới',
    angle:
      'Checklist 7 ngày vàng trước buổi chụp ảnh cưới: chăm sóc da, thử váy lần cuối, chuẩn bị phụ kiện nhỏ và giấc ngủ để giữ thần thái rạng rỡ nhất.',
  },
  {
    id: 'wedding-day-stress-free-run',
    category: 'Kinh Nghiệm Cưới',
    angle:
      'Bí quyết điều phối lịch trình ngày cưới mượt mà không kiệt sức: phân bổ khoảng đệm 15–20 phút giữa lễ sáng, nghỉ trưa và đón khách tiệc tối.',
  },
  {
    id: 'heirloom-album-and-digital-invite',
    category: 'Kinh Nghiệm Cưới',
    angle:
      'Từ bộ ảnh Pre-wedding đến thiệp cưới điện tử và album in nghệ thuật: cách đồng bộ thẩm mỹ hình ảnh xuyên suốt hành trình mời khách và lưu giữ kỷ niệm.',
  },

  // 6. Hậu Trường & Nghệ Thuật Lưu Giữ Ký Ức PlusMoments (4 góc nhìn)
  {
    id: 'behind-the-scenes-plusmoments-craft',
    category: 'Phóng Sự Cưới',
    angle:
      'Hậu trường một ngày bấm máy chuẩn Editorial cùng ekip PlusMoments tại TP.HCM: từ khâu đọc ánh sáng, điều phối cảm xúc đến quy trình hậu kỳ màu da trung thực.',
  },
  {
    id: 'bespoke-wedding-consultation-process',
    category: 'Phóng Sự Cưới',
    angle:
      'Quy trình tư vấn Bespoke tại PlusMoments: cách biến câu chuyện tình yêu và cá tính riêng của từng cặp đôi thành kịch bản hình ảnh độc bản không rập khuôn.',
  },
  {
    id: 'archival-print-and-heirloom-craft',
    category: 'Phóng Sự Cưới',
    angle:
      'Nghệ thuật in ấn album cưới chuẩn bảo tàng (Archival Fine-Art Print): lựa chọn giấy mỹ thuật, bố cục tạp chí và cách bảo quản cuốn sách ảnh bền màu hàng thập kỷ.',
  },
  {
    id: 'cinematic-wedding-storytelling-ethos',
    category: 'Phóng Sự Cưới',
    angle:
      'Triết lý Quiet Luxury trong nhiếp ảnh cưới hiện đại: vì sao sự tiết chế, ánh sáng thật và cảm xúc tự nhiên luôn chạm sâu hơn mọi hiệu ứng cầu kỳ.',
  },
];

/**
 * Deterministic daily human-like jitter (Asia/Ho_Chi_Minh):
 * - Slot 1: morning hour (from config.publishTime, default 09) + 3..18 minutes (e.g. 09:03–09:18)
 * - Slot 2: afternoon 15 + 5..22 minutes (e.g. 15:05–15:22)
 */
export function getJitteredBlogSlotTime(
  dateStr: string,
  slotNumber: 1 | 2,
  morningPublishTime = '09:00'
): { timeHHMM: string; scheduledDate: Date } {
  let seed = 0;
  const key = `${dateStr}-slot-${slotNumber}`;
  for (let i = 0; i < key.length; i++) {
    seed = (Math.imul(31, seed) + key.charCodeAt(i)) | 0;
  }
  const absSeed = Math.abs(seed);

  if (slotNumber === 1) {
    const baseHour = /^\d{2}:\d{2}$/.test(morningPublishTime.trim())
      ? morningPublishTime.trim().slice(0, 2)
      : '09';
    const minute = 3 + (absSeed % 16); // 03..18
    const timeHHMM = `${baseHour}:${String(minute).padStart(2, '0')}`;
    return { timeHHMM, scheduledDate: buildVietnamScheduledDate(timeHHMM, dateStr) };
  }

  const minute = 5 + (absSeed % 18); // 05..22
  const timeHHMM = `15:${String(minute).padStart(2, '0')}`;
  return { timeHHMM, scheduledDate: buildVietnamScheduledDate(timeHHMM, dateStr) };
}

export function getNextBlogScheduleSummary(params: {
  dateStr: string;
  dailyLimit: number;
  publishTime: string;
  todayAutoCount: number;
  isEnabled: boolean;
}): {
  dailyLimit: number;
  nextSlotLabel: string;
  slot1Time: string;
  slot2Time: string;
} {
  const safeLimit = Math.min(2, Math.max(1, Number(params.dailyLimit) || 1));
  const slot1 = getJitteredBlogSlotTime(params.dateStr, 1, params.publishTime || '09:00');
  const slot2 = getJitteredBlogSlotTime(params.dateStr, 2, params.publishTime || '09:00');

  if (!params.isEnabled) {
    return {
      dailyLimit: safeLimit,
      nextSlotLabel: 'Đang tạm tắt',
      slot1Time: slot1.timeHHMM,
      slot2Time: slot2.timeHHMM,
    };
  }

  if (params.todayAutoCount >= safeLimit) {
    // Next run is tomorrow morning
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tomorrowStr = getVietnamDayBounds(tomorrow).dateStr;
    const tomorrowSlot1 = getJitteredBlogSlotTime(tomorrowStr, 1, params.publishTime || '09:00');
    return {
      dailyLimit: safeLimit,
      nextSlotLabel: `Ngày mai ${tomorrowSlot1.timeHHMM} (VN)`,
      slot1Time: slot1.timeHHMM,
      slot2Time: slot2.timeHHMM,
    };
  }

  if (params.todayAutoCount === 0) {
    return {
      dailyLimit: safeLimit,
      nextSlotLabel: `Hôm nay ${slot1.timeHHMM} (VN)`,
      slot1Time: slot1.timeHHMM,
      slot2Time: slot2.timeHHMM,
    };
  }

  return {
    dailyLimit: safeLimit,
    nextSlotLabel: `Hôm nay ${slot2.timeHHMM} (VN)`,
    slot1Time: slot1.timeHHMM,
    slot2Time: slot2.timeHHMM,
  };
}

export function slugifyVietnamese(input: string): string {
  return (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 90);
}

export async function getOrCreateBlogAutoConfig() {
  let config = await prisma.blogAutoConfig.findUnique({
    where: { id: 'default' },
  });
  if (!config) {
    config = await prisma.blogAutoConfig.create({
      data: {
        id: 'default',
        isEnabled: true,
        dailyLimit: 1,
        publishTime: '09:00',
        autoPublish: true,
        autoShareToFanpage: true,
        targetKeywords: DEFAULT_BLOG_TARGET_KEYWORDS,
      },
    });
  }
  return config;
}

interface InlinePhotoCandidate {
  url: string;
  alt: string;
  caption: string;
  visualSummary?: string;
  recommendedTopic?: string;
  albumTitle: string;
  albumSlug: string;
  coupleNames: string;
  concept: string;
  location: string;
  width?: number | null;
  height?: number | null;
}

function pickRandomDistinct<T>(items: T[], count: number): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function ensureInlineImagesAndInternalLinks(
  markdown: string,
  inlinePhotos: InlinePhotoCandidate[],
  featuredAlbum: { title: string; slug: string } | null
): string {
  let out = (markdown || '').trim();

  // 1. Ensure each inline photo URL appears cleanly in the article body
  const missingPhotos = inlinePhotos.filter((p) => !out.includes(p.url));
  if (missingPhotos.length > 0) {
    const sections = out.split(/\n(?=##\s+)/);
    if (sections.length >= 2) {
      missingPhotos.forEach((photo, idx) => {
        const targetIdx = Math.min(sections.length - 1, idx + 1);
        const figureBlock = `\n\n![${photo.alt}](${photo.url})\n*${photo.caption}*`;
        sections[targetIdx] = `${sections[targetIdx].trimEnd()}${figureBlock}`;
      });
      out = sections.join('\n\n');
    } else {
      const appended = missingPhotos
        .map((photo) => `\n\n![${photo.alt}](${photo.url})\n*${photo.caption}*`)
        .join('');
      out = `${out}${appended}`;
    }
  }

  // 2. Ensure required natural internal links exist (contextual links to key conversion routes)
  const missingLinks: string[] = [];
  if (!out.includes('](/bo-suu-tap')) {
    missingLinks.push(
      featuredAlbum
        ? `[Bộ sưu tập ${featuredAlbum.title}](/bo-suu-tap/${featuredAlbum.slug}) và [thư viện ảnh cưới PlusMoments](/bo-suu-tap)`
        : `[Bộ sưu tập ảnh cưới PlusMoments](/bo-suu-tap)`
    );
  }
  if (!out.includes('](/bang-gia')) {
    missingLinks.push(`[Các gói dịch vụ chụp ảnh cưới Bespoke](/bang-gia)`);
  }
  if (!out.includes('](/lich-cuoi')) {
    missingLinks.push(`[Tra cứu Lịch Đỏ – Lịch Xanh ngày cưới đẹp](/lich-cuoi)`);
  }
  if (!out.includes('](/thiep-cuoi')) {
    missingLinks.push(`[Thiệp cưới Online cao cấp](/thiep-cuoi)`);
  }

  if (missingLinks.length > 0) {
    out += `\n\n---\n\n> **Gợi ý từ đội ngũ biên tập PlusMoments:** Để chuẩn bị trọn vẹn cho ngày trọng đại, hai bạn có thể tham khảo thêm ${missingLinks.join(', ')} hoặc [đặt lịch tư vấn concept riêng](/lien-he) cùng nhiếp ảnh gia của chúng tôi.`;
  }

  return out;
}

function extractJsonObject(raw: string): Record<string, any> | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export interface GenerateDailyBlogOptions {
  autoPublishOverride?: boolean;
  customKeyword?: string;
}

export async function generateDailyBlogPost(options?: GenerateDailyBlogOptions) {
  const [
    config,
    recentBlogs,
    publishedAlbums,
    setting,
    dbMediaChunks,
    testimonials,
    packages,
  ] = await Promise.all([
    getOrCreateBlogAutoConfig(),
    prisma.blogPost.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: {
        title: true,
        metaTitle: true,
        category: true,
        slug: true,
        keywords: true,
        coverImage: true,
        createdAt: true,
      },
    }),
    prisma.album.findMany({
      where: { published: true },
      include: {
        media: { orderBy: { orderIndex: 'asc' } },
      },
    }),
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    prisma.mediaFile.findMany({
      where: { chunkStatus: 'CHUNKED', aiContext: { not: null } },
      select: {
        url: true,
        chunkTitle: true,
        chunkGroup: true,
        aiContext: true,
        width: true,
        height: true,
      },
      take: 60,
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.testimonial.findMany({
      where: { published: true },
      select: { coupleNames: true, quote: true },
      take: 12,
    }),
    prisma.servicePackage.findMany({
      where: { published: true },
      orderBy: { orderIndex: 'asc' },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  // 1. Choose 1–2 Target SEO Keywords (avoiding immediate repetition from latest 3 posts)
  const keywordPool =
    Array.isArray(config.targetKeywords) && config.targetKeywords.length > 0
      ? config.targetKeywords
      : DEFAULT_BLOG_TARGET_KEYWORDS;

  const recentlyUsedKeywords = new Set(
    recentBlogs
      .slice(0, 3)
      .flatMap((b) => b.keywords || [])
      .map((k) => k.toLowerCase().trim())
  );

  let selectedKeywords: string[] = [];
  if (options?.customKeyword?.trim()) {
    selectedKeywords = [options.customKeyword.trim()];
    const secondary = pickRandomDistinct(
      keywordPool.filter((k) => k.toLowerCase() !== options.customKeyword!.trim().toLowerCase()),
      1
    );
    selectedKeywords.push(...secondary);
  } else {
    const freshKeywords = keywordPool.filter((k) => !recentlyUsedKeywords.has(k.toLowerCase().trim()));
    const sourcePool = freshKeywords.length >= 2 ? freshKeywords : keywordPool;
    selectedKeywords = pickRandomDistinct(sourcePool, Math.min(2, sourcePool.length));
  }
  const primaryKeyword = selectedKeywords[0] || 'chụp ảnh cưới cao cấp';

  // Anti-Cannibalization Category Rotation:
  // Strictly avoid categories of the latest 3 posts (and prefer pillars not used in the last 7 days)
  const last3Categories = new Set(
    recentBlogs
      .slice(0, 3)
      .map((b) => (b.category || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const last7DayCategories = new Set(
    recentBlogs
      .filter((b) => b.createdAt && new Date(b.createdAt).getTime() >= sevenDaysAgoMs)
      .map((b) => (b.category || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const fresh7DayAngles = EDITORIAL_ANGLE_TEMPLATES.filter(
    (a) => !last7DayCategories.has(a.category.trim().toLowerCase())
  );
  const fresh3PostAngles = EDITORIAL_ANGLE_TEMPLATES.filter(
    (a) => !last3Categories.has(a.category.trim().toLowerCase())
  );
  const anglePool =
    fresh7DayAngles.length > 0
      ? fresh7DayAngles
      : fresh3PostAngles.length > 0
        ? fresh3PostAngles
        : EDITORIAL_ANGLE_TEMPLATES;

  const chosenAngle = anglePool[Math.floor(Math.random() * anglePool.length)];

  // 2. Zero-Duplicate Image Selection across ALL published Album images + Studio Media Library
  const uniqueMedia = await selectUniqueBlogMedia({
    category: chosenAngle.category,
    keywords: selectedKeywords,
    inlineCount: 3,
  });

  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();

  // 2.5. Analyze each selected inline photo with Gemini Multimodal Vision
  // so paragraph context and editorial captions match 100% with what is actually in each frame
  const visionAnalyzedInline = await analyzeInlinePhotosWithGeminiVision(
    uniqueMedia.inlinePhotos.slice(0, 3),
    { apiKey, preferredModel }
  );

  const coverPhoto: InlinePhotoCandidate = uniqueMedia.coverPhoto;
  const inlinePhotos: InlinePhotoCandidate[] = visionAnalyzedInline;

  const chosenAlbums =
    uniqueMedia.relatedAlbumIds.length > 0
      ? publishedAlbums.filter((a) => uniqueMedia.relatedAlbumIds.includes(a.id))
      : pickRandomDistinct(publishedAlbums, Math.min(2, publishedAlbums.length));

  const selectedPhotoUrls = Array.from(
    new Set([coverPhoto.url, ...inlinePhotos.map((p) => p.url)])
  );
  const mediaMetaList =
    selectedPhotoUrls.length > 0
      ? await prisma.mediaFile.findMany({
          where: { url: { in: selectedPhotoUrls } },
          select: {
            url: true,
            width: true,
            height: true,
            chunkTitle: true,
            aiContext: true,
          },
        })
      : [];

  // 3. Synthesize 4–6 Knowledge Chunks (weighted random sampling)
  const chunkPool: WeightedChunkItem[] = [];
  mediaMetaList.forEach((m) => {
    const txt = [m.chunkTitle, m.aiContext].filter(Boolean).join(' — ').trim();
    if (txt) chunkPool.push({ text: txt.slice(0, 240), weight: 9 });
  });
  chosenAlbums.forEach((a) => {
    if (a.seoArticle) {
      a.seoArticle
        .split(/\n+/)
        .map((p) => p.replace(/^#+\s*/, '').trim())
        .filter((p) => p.length > 50)
        .slice(0, 4)
        .forEach((p) => chunkPool.push({ text: p.slice(0, 240), weight: 6 }));
    }
    if (a.description) {
      chunkPool.push({
        text: `Album "${a.title}" (${a.coupleNames} — ${a.concept}, ${a.location}): ${a.description.slice(0, 200)}`,
        weight: 6,
      });
    }
  });
  if (setting?.brandBio) {
    chunkPool.push({ text: `Triết lý thương hiệu PlusMoments: ${setting.brandBio}`, weight: 5 });
  }
  testimonials.forEach((t) => {
    if (t.quote) {
      chunkPool.push({
        text: `Cảm nhận dâu rể ${t.coupleNames}: "${t.quote.trim().slice(0, 170)}"`,
        weight: 4,
      });
    }
  });
  dbMediaChunks.forEach((gc) => {
    const txt = [gc.chunkTitle || gc.chunkGroup, gc.aiContext].filter(Boolean).join(' — ').trim();
    if (txt) chunkPool.push({ text: txt.slice(0, 220), weight: 3 });
  });

  const sampledChunks = weightedSampleChunks(chunkPool, 4, 6);
  const featuredAlbum =
    uniqueMedia.featuredAlbum ||
    (chosenAlbums[0] ? { title: chosenAlbums[0].title, slug: chosenAlbums[0].slug } : null);
  const linkedPackage = packages.length > 0 ? packages[Math.floor(Math.random() * packages.length)] : null;

  const effectiveAddress =
    setting?.studioAddress?.trim() || setting?.address?.trim() || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';
  const effectiveHotline = setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901577993';
  const baseUrl = getCanonicalBaseUrl(setting?.canonicalBaseUrl);

  const forbiddenTitles = recentBlogs
    .map((b) => {
      const t = (b.title || '').trim();
      const mt = (b.metaTitle || '').trim();
      const cat = (b.category || '').trim();
      if (!t) return '';
      return `${t}${mt && mt !== t ? ` (Meta: ${mt})` : ''}${cat ? ` [${cat}]` : ''}`;
    })
    .filter(Boolean);

  // 4. Call Gemini 3.x for 1,600–2,200 word Long-Form Expert E-E-A-T Wedding SEO Article
  const systemInstruction = `Bạn là Tổng Biên Tập tạp chí cưới cao cấp (Vogue Weddings / Kinfolk Việt Nam) đồng thời là Giám đốc Sáng tạo & Nhiếp ảnh gia trưởng của PlusMoments Wedding Studio (${effectiveAddress} — Hotline/Zalo: ${effectiveHotline}).
Nhiệm vụ của bạn là biên tập một bài Cẩm Nang Cưới chuyên sâu chuẩn chuyên gia E-E-A-T & Long-Form SEO đạt **1.600 – 2.200 từ** bằng tiếng Việt tinh tế, trầm ấm, giàu kinh nghiệm thực chiến từ phim trường & lễ cưới thật tại TP.HCM và Việt Nam.

TIÊU CHUẨN BẮT BUỘC (EXPERT WEDDING SEO EDITORIAL — CẤU TRÚC 7 TẦNG):
1. KHÔNG TRÙNG LẶP CHỦ ĐỀ với danh sách 30 bài Blog đã đăng gần đây.
2. ĐỘ DÀI CHUYÊN SÂU (1.600 – 2.200 TỪ):
   - Không viết hời hợt hay kéo dài bằng lời sáo rỗng; mỗi phần phải có thông số thực chiến (khung giờ nắng vàng 06h00–08h00 & 16h00–17h30 tại TP.HCM, chất liệu vải ăn ảnh như lụa tơ tằm/satin/mikado/organza, cách xử lý mùa mưa/nắng gắt, phối màu trang phục hai họ, checklist chuẩn bị cụ thể).
3. CẤU TRÚC NGỮ NGHĨA 7 TẦNG TRONG TRƯỜNG "content" (Định dạng Markdown chuẩn):
   - **Mở bài (120–150 từ):** Mở trực tiếp bằng một bối cảnh/trăn trở chân thật của cặp đôi, định vị góc nhìn nghệ thuật của PlusMoments và lồng ghép tự nhiên từ khóa chính "${primaryKeyword}" trong 100 chữ đầu tiên.
   - **Tối thiểu 5–6 thẻ \`##\` (H2) lớn và 8–10 thẻ \`###\` (H3) chi tiết**, đi theo mạch:
     1) Tư duy thẩm mỹ & bối cảnh thực tế
     2) Phân tích chuyên môn sâu từng khía cạnh (ánh sáng, bối cảnh, trang phục, tâm lý)
     3) Kinh nghiệm thực chiến từ ekip PlusMoments tại TP.HCM
     4) Những sai lầm phổ biến dâu rể hay gặp & cách khắc phục
     5) Bảng đối chiếu / lịch trình gợi ý chi tiết
     6) Khối Câu Hỏi Thường Gặp (\`## Câu Hỏi Thường Gặp Về ...\`) gồm **3–4 câu hỏi thực tế dạng \`###\`** với câu trả lời súc tích 2–4 câu đi thẳng vào trọng tâm (tối ưu Featured Snippets & FAQPage JSON-LD).
   - **BẮT BUỘC CÓ ÍT NHẤT 1 BẢNG ĐỐI CHIẾU / LỊCH TRÌNH (Markdown Table \`| Cột 1 | Cột 2 | Cột 3 |\`)** rõ ràng, 4–6 dòng dữ liệu thực tế.
   - **BẮT BUỘC CÓ ÍT NHẤT 2 HỘP LỜI KHUYÊN CHUYÊN GIA (Markdown Blockquote \`> **Lời khuyên từ Nhiếp ảnh gia trưởng PlusMoments:** ...\`)**.
   - **BẮT BUỘC CHÈN ĐẦY ĐỦ 2–3 ẢNH MINH HỌA THỰC TẾ ĐƯỢC CUNG CẤP** vào ĐÚNG MỤC \`##\` KHỚP 100% VỚI MÔ TẢ THỊ GIÁC THỰC TẾ CỦA TỪNG ẢNH (tuyệt đối không viết một đằng chèn ảnh một nẻo). Cú pháp:
     \`![Mô tả ảnh chuẩn SEO khớp đúng khung hình](URL_CHINH_XAC)\`
     Ngay dòng dưới mỗi ảnh viết ĐÚNG 1 câu chú thích tạp chí độc bản in nghiêng (15–28 từ, giọng nhiếp ảnh gia, mô tả khoảnh khắc + chất liệu ánh sáng thật của bức ảnh đó, kết thúc bằng \`(Tên Album)\`).
     **CẤM TUYỆT ĐỐI** các tiền tố máy móc như "Chú thích ánh sáng & cảm xúc —", "Hình ảnh minh họa cho...", "Ảnh trích từ...".
   - **BẮT BUỘC LỒNG GHÉP TỰ NHIÊN 3–4 LIÊN KẾT NỘI BỘ** ngay trong mạch văn (không dồn thành danh sách spam):
     * [Bộ sưu tập ảnh cưới PlusMoments](/bo-suu-tap)${featuredAlbum ? ` (và nhắc tới [${featuredAlbum.title}](/bo-suu-tap/${featuredAlbum.slug}))` : ''}
     * [Các gói dịch vụ chụp ảnh cưới Bespoke](/bang-gia)
     * [Tra cứu Lịch Đỏ – Lịch Xanh ngày cưới đẹp](/lich-cuoi)
     * [Thiệp cưới Online cao cấp](/thiep-cuoi)
4. KỶ LUẬT BIÊN TẬP & TỪ CẤM:
   - TUYỆT ĐỐI KHÔNG NÊU GIÁ TIỀN SỐ (không nhắc VNĐ, triệu đồng, % giảm giá).
   - TUYỆT ĐỐI KHÔNG DÙNG các cụm sáo ngữ AI: ${EDITORIAL_CLICHE_BLACKLIST.map((x) => `"${x}"`).join(', ')}.
   - \`metaTitle\`: 55–60 ký tự giàu sức hút, chứa từ khóa chính.
   - \`metaDescription\`: 145–155 ký tự chuẩn SEO, chạm cảm xúc cặp đôi.
5. CHỈ TRẢ VỀ JSON HỢP LỆ theo đúng schema được yêu cầu.`;

  const userPrompt = `Hãy biên tập 1 bài Blog Cẩm Nang Cưới chuyên sâu chuẩn chuyên gia E-E-A-T đạt **1.600 – 2.200 từ** dựa trên dữ liệu thực tế sau:

=== TỪ KHÓA SEO MỤC TIÊU ===
- Từ khóa chính: "${primaryKeyword}"
- Từ khóa bổ trợ: ${selectedKeywords.map((k) => `"${k}"`).join(', ')}
- Góc tiếp cận chuyên gia: ${chosenAngle.angle}
- Chuyên mục: "${chosenAngle.category}"

=== 30 TIÊU ĐỀ ĐÃ CÓ (TUYỆT ĐỐI KHÔNG LẶP Ý TƯỞNG) ===
${forbiddenTitles.length > 0 ? forbiddenTitles.map((t, i) => `${i + 1}. ${t}`).join('\n') : '(Chưa có bài viết trước đó)'}

=== CHẤT LIỆU CHUYÊN MÔN TỪ KNOWLEDGE CHUNKS (${sampledChunks.length} CHUNKS) ===
${sampledChunks.length > 0 ? sampledChunks.map((c, i) => `• ${i + 1}. ${c}`).join('\n') : '• Chia sẻ từ kinh nghiệm thực chiến chụp ảnh cưới cao cấp & phóng sự cưới của đội ngũ PlusMoments tại TP.HCM.'}

=== HÌNH ẢNH THẬT KHÔNG TRÙNG LẶP ĐÃ PHÂN TÍCH THỊ GIÁC (BẮT BUỘC KHỚP 100% NGỮ CẢNH ĐOẠN VĂN VỚI TỪNG ẢNH) ===
${inlinePhotos
  .slice(0, 3)
  .map(
    (p, idx) =>
      `${idx + 1}. URL: ${p.url}
   - Bộ sưu tập: "${p.albumTitle}" (Cặp đôi: ${p.coupleNames} | Concept: ${p.concept} | Bối cảnh: ${p.location})
   - Nội dung thực tế nhìn thấy trong ảnh (Gemini Vision): ${p.visualSummary || p.alt}
   - Chủ đề H2 / đoạn văn phù hợp nhất để chèn ảnh này: ${p.recommendedTopic || p.concept}
   - Gợi ý Alt SEO: "${p.alt}"
   - Chú thích tạp chí đề xuất (15–28 từ, không tiền tố máy móc): "${p.caption}"`
  )
  .join('\n')}

=== ĐỊNH DẠNG JSON TRẢ VỀ BẮT BUỘC ===
{
  "title": "Tiêu đề tạp chí chuẩn SEO (55–62 ký tự), chứa từ khóa chính",
  "slug": "slug-tieng-viet-khong-dau-gan-tu-khoa",
  "summary": "Đoạn Sapo biên tập tinh tế 2–3 câu giàu cảm xúc (120–150 từ hoặc ngắn gọn làm excerpt đầu bài)",
  "metaTitle": "Meta Title chuẩn SEO 55–60 ký tự",
  "metaDescription": "Meta Description chuẩn SEO 145–155 ký tự",
  "category": "${chosenAngle.category}",
  "keywords": ["${primaryKeyword}", "từ khóa liên quan 2", "từ khóa liên quan 3", "từ khóa liên quan 4"],
  "readingMinutes": 9,
  "content": "Nội dung bài Blog Markdown đầy đủ 1.600 – 2.200 từ gồm: đoạn mở đầu 120–150 từ, 5–6 thẻ ## H2, 8–10 thẻ ### H3, ít nhất 1 Bảng Markdown (|...|...|), ít nhất 2 Blockquote lời khuyên chuyên gia (> ...), 2–3 hình ảnh ![alt](url) kèm *chú thích ánh sáng*, mục ## Câu Hỏi Thường Gặp gồm 3–4 câu hỏi ### và liên kết nội bộ tự nhiên tới /bo-suu-tap, /bang-gia, /lich-cuoi, /thiep-cuoi."
}`;

  const candidateModels = [
    preferredModel,
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
  ].filter(
    (m, idx, arr) =>
      m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx
  );

  let parsed: Record<string, any> | null = null;

  if (apiKey) {
    for (const modelName of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.75,
              maxOutputTokens: 8192,
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'OBJECT',
                properties: {
                  title: { type: 'STRING' },
                  slug: { type: 'STRING' },
                  summary: { type: 'STRING' },
                  metaTitle: { type: 'STRING' },
                  metaDescription: { type: 'STRING' },
                  category: {
                    type: 'STRING',
                    enum: [...BLOG_EDITORIAL_CATEGORY_NAMES],
                  },
                  keywords: {
                    type: 'ARRAY',
                    items: { type: 'STRING' },
                  },
                  readingMinutes: { type: 'INTEGER' },
                  content: { type: 'STRING' },
                },
                required: ['title', 'summary', 'category', 'content'],
              },
            },
          }),
          signal: AbortSignal.timeout(90000),
        });

        const raw = await res.json().catch(() => null);
        const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
        if (res.ok && textOut) {
          const obj = extractJsonObject(textOut);
          if (obj && typeof obj.title === 'string' && typeof obj.content === 'string' && obj.content.length > 800) {
            parsed = obj;
            break;
          }
        }
      } catch (err: any) {
        console.warn(`[BLOG_AUTOPILOT_GEMINI] Model ${modelName} failed:`, err?.message);
      }
    }
  }

  // Fallback high-quality editorial template if Gemini API is unavailable
  const { dateStr } = getVietnamDayBounds();
  if (!parsed) {
    const fallbackTitle = `${primaryKeyword.charAt(0).toUpperCase() + primaryKeyword.slice(1)}: Bí Quyết Giữ Trọn Cảm Xúc Tự Nhiên`;
    const photoBlocks = inlinePhotos.map(
      (p) => `![${p.alt}](${p.url})\n*${p.caption}*`
    );
    parsed = {
      title: fallbackTitle.slice(0, 65),
      slug: `${slugifyVietnamese(fallbackTitle)}-${dateStr}`,
      summary: `Một bộ ảnh cưới bền vững theo năm tháng không đến từ những tư thế cầu kỳ, mà bắt nguồn từ ánh sáng tinh tế và sự thoải mái trọn vẹn của hai bạn. Cùng PlusMoments khám phá kinh nghiệm thực tế để chuẩn bị cho buổi chụp đáng nhớ nhất.`,
      metaTitle: `${fallbackTitle.slice(0, 52)} | PlusMoments`,
      metaDescription: `Kinh nghiệm ${primaryKeyword} tinh tế từ đội ngũ PlusMoments Wedding Studio: cách chọn ánh sáng, chuẩn bị tâm lý và giữ cảm xúc tự nhiên nhất.`,
      category: chosenAngle.category,
      keywords: Array.from(new Set([...selectedKeywords, 'PlusMoments', 'cẩm nang cưới'])),
      readingMinutes: 5,
      content: `## Vì Sao Cảm Xúc Tự Nhiên Là Linh Hồn Của Bộ Ảnh Cưới?

Khi lên kế hoạch **${primaryKeyword}**, nhiều cặp đôi thường lo lắng mình không biết cách tạo dáng trước ống kính. Thực tế từ hàng trăm buổi chụp của đội ngũ biên tập **PlusMoments** cho thấy những khung hình khiến cô dâu chú rể mỉm cười sau nhiều năm lại là khoảnh khắc hai bạn quên mất sự hiện diện của máy ảnh.

### Bắt đầu từ sự lắng nghe trước ngày bấm máy

Trước mỗi buổi chụp, việc trò chuyện cùng nhiếp ảnh gia về thói quen, sở thích và câu chuyện tình yêu giúp ekip định hình đúng tinh thần của bộ ảnh. Thay vì rập khuôn theo những công thức cũ, từng khung hình sẽ phản ánh đúng cá tính riêng của hai bạn.

${photoBlocks[0] || ''}

## Nghệ Thuật Chọn Ánh Sáng Và Không Gian Phù Hợp

Ánh sáng tự nhiên luôn là người kể chuyện dịu dàng nhất trong nhiếp ảnh cưới cao cấp. Dù chụp tại phim trường kiến trúc tối giản hay ngoài trời, việc canh đúng khung giờ vàng đầu sáng hoặc cuối chiều giúp làn da trong trẻo, chiều sâu không gian hài hòa và cảm xúc thêm phần lắng đọng.

### Gợi ý chuẩn bị trang phục đồng điệu bối cảnh

- Ưu tiên phom dáng váy cưới và suit vừa vặn, dễ di chuyển để từng bước đi hay cái nắm tay đều mềm mại.
- Chọn bảng màu trung tính như trắng kem, be, champagne hoặc đen cổ điển để bộ ảnh không bị lỗi mốt theo thời gian.
- Mang theo giày đế thấp dự phòng để giữ năng lượng thoải mái suốt lịch trình.

${photoBlocks[1] || ''}

## Lộ Trình Buổi Chụp Nhẹ Nhàng Không Mệt Mỏi

Một buổi chụp ảnh cưới trọn vẹn cần có nhịp nghỉ hợp lý để cặp đôi luôn giữ được sự tươi tắn. Bạn có thể tham khảo thêm các câu chuyện thực tế trong [Bộ sưu tập ảnh cưới PlusMoments](/bo-suu-tap)${
        featuredAlbum ? ` — đặc biệt là album [${featuredAlbum.title}](/bo-suu-tap/${featuredAlbum.slug})` : ''
      } để hình dung rõ hơn nhịp kể chuyện phóng sự tự nhiên.

${photoBlocks[2] || ''}

## Sẵn Sàng Cho Bộ Ảnh Mang Dấu Ấn Riêng Của Hai Bạn

Dù hai bạn yêu thích phong cách tối giản tinh tế hay phóng sự giàu cảm xúc, đội ngũ **PlusMoments** luôn đồng hành từ khâu lên ý tưởng, chọn trang phục đến hoàn thiện từng ấn phẩm cưới. Khám phá [Các gói dịch vụ chụp ảnh cưới](/bang-gia) hoặc [Đặt lịch tư vấn concept riêng](/lien-he) để trò chuyện trực tiếp cùng ekip của chúng tôi.

${photoBlocks[3] || ''}`,
    };
  }

  // 5. Finalize fields, enforce inline images/links, guarantee unique slug
  const finalTitle = String(parsed.title || '').trim().slice(0, 120);
  const rawSlug = slugifyVietnamese(String(parsed.slug || finalTitle)) || `blog-${dateStr}`;
  let finalSlug = rawSlug;
  const existingWithSlug = await prisma.blogPost.findUnique({ where: { slug: finalSlug }, select: { id: true } });
  if (existingWithSlug) {
    finalSlug = `${rawSlug}-${dateStr}-${Math.floor(100 + Math.random() * 900)}`;
  }

  const finalContent = sanitizeRoboticCaptionsInMarkdown(
    ensureInlineImagesAndInternalLinks(
      String(parsed.content || ''),
      inlinePhotos,
      featuredAlbum
    )
  );

  const wordCount = finalContent.split(/\s+/).filter(Boolean).length;
  const computedReadingMinutes = Math.max(
    4,
    Math.min(12, Number(parsed.readingMinutes) || Math.round(wordCount / 180))
  );

  const finalKeywords: string[] = Array.isArray(parsed.keywords)
    ? Array.from(new Set(parsed.keywords.map((k: any) => String(k || '').trim()).filter(Boolean))).slice(0, 8)
    : selectedKeywords;

  const shouldPublish =
    options?.autoPublishOverride !== undefined ? Boolean(options.autoPublishOverride) : Boolean(config.autoPublish);

  const postImagesData = inlinePhotos.map((p, idx) => ({
    url: p.url,
    alt: p.alt,
    caption: p.caption,
    orderIndex: idx,
  }));

  const relatedAlbumIds = Array.from(
    new Set([...uniqueMedia.relatedAlbumIds, ...chosenAlbums.map((a) => a.id)].filter(Boolean))
  );

  const created = await prisma.blogPost.create({
    data: {
      title: finalTitle,
      slug: finalSlug,
      summary: String(parsed.summary || finalTitle).trim(),
      content: finalContent,
      coverImage: coverPhoto.url,
      author: 'PlusMoments Editorial Team',
      category: normalizeBlogCategory(parsed.category || chosenAngle.category, finalTitle),
      readingMinutes: computedReadingMinutes,
      published: shouldPublish,
      publishedAt: new Date(),
      metaTitle: String(parsed.metaTitle || finalTitle).trim().slice(0, 70),
      metaDescription: String(parsed.metaDescription || parsed.summary || finalTitle).trim().slice(0, 165),
      keywords: finalKeywords,
      relatedAlbumIds,
      isAutoGenerated: true,
      indexStatus: 'PENDING',
      ...(linkedPackage?.id ? { package: { connect: { id: linkedPackage.id } } } : {}),
      galleryImages: postImagesData,
      images: postImagesData.length > 0 ? { create: postImagesData } : undefined,
    },
    include: {
      images: { orderBy: { orderIndex: 'asc' } },
      package: true,
    },
  });

  // 6. Persist 14-day media usage tracking for Blog cover & inline images + Revalidate Next.js cache
  await markMediaFilesUsed([coverPhoto.url, ...inlinePhotos.map((p) => p.url)]);
  try {
    revalidateTag('blogs');
    revalidatePath('/');
    revalidatePath('/blog');
    revalidatePath(`/blog/${created.slug}`);
    revalidatePath('/blog/[slug]', 'page');
    revalidatePath('/sitemap.xml');
    await regenerateLlmsTxt().catch(() => {});
  } catch (err) {
    console.warn('[BLOG_AUTOPILOT] Revalidation warning:', err);
  }

  const publicUrl = `${baseUrl}/blog/${created.slug}`;
  let indexResult: Awaited<ReturnType<typeof requestGoogleUrlIndex>> | null = null;
  let queuedSocialPostId: string | null = null;

  if (shouldPublish) {
    try {
      indexResult = await requestGoogleUrlIndex(publicUrl, baseUrl);
      const nowTime = new Date();
      await Promise.all([
        prisma.blogPost.update({
          where: { id: created.id },
          data: {
            indexStatus: indexResult.status,
            lastIndexedAt: indexResult.ok ? nowTime : null,
          },
        }),
        prisma.urlIndexStatus.upsert({
          where: { url: publicUrl },
          create: {
            url: publicUrl,
            category: 'BLOG',
            title: created.title,
            isIndexed: false,
            verdict: 'UNKNOWN',
            lastRequestedAt: nowTime,
          },
          update: {
            title: created.title,
            lastRequestedAt: nowTime,
          },
        }),
      ]);
      console.log(
        `[BLOG_INDEX_SIGNAL] ${publicUrl} -> ${indexResult.status} at ${nowTime.toISOString()}`
      );
    } catch (err) {
      console.warn('[BLOG_AUTOPILOT] Google Indexing API ping warning:', err);
    }

    // 7. Auto-Queue Blog Post to Social Auto-Pilot strictly within configured postsPerDay & time slots
    //    (Never creates overflow slots > postsPerDay; rolls over to next day's first available slot if today is full)
    if (config.autoShareToFanpage) {
      try {
        const nextSlot = await findNextAvailableSocialSlot({
          preferFutureOnStartDay: true,
        });
        const shareImages = Array.from(
          new Set([coverPhoto.url, ...inlinePhotos.map((p) => p.url)].filter(Boolean))
        );
        const generatedSocial = await generateBlogToSocialPostWithGemini({
          title: created.title,
          summary: created.summary,
          content: created.content,
          category: created.category,
          keywords: finalKeywords,
          url: publicUrl,
          imageUrls: shareImages,
          slotIndex: nextSlot.slotIndex,
          scheduledFor: nextSlot.scheduledFor,
          refreshPhotos: true,
        });
        const socialCaption = stripLinksFromFacebookCaption(generatedSocial.caption);
        const socialFirstComment = generatedSocial.firstComment;
        const finalShareImages =
          generatedSocial.imageUrls.length > 0 ? generatedSocial.imageUrls : shareImages;

        const chunkMatchProof = await buildChunkMatchProofForUrls({
          urls: finalShareImages,
          contextTitle: created.title,
          contextBody: socialCaption,
          keywords: finalKeywords,
        });
        await markMediaFilesUsed(finalShareImages);

        const queued = await prisma.scheduledSocialPost.create({
          data: {
            albumId: null,
            albumTitle: `[Blog SEO] ${created.title}`,
            albumSlug: null,
            slotIndex: nextSlot.slotIndex,
            scheduledFor: nextSlot.scheduledFor,
            caption: socialCaption,
            firstComment: socialFirstComment,
            imageUrls: finalShareImages,
            chunksUsed: [
              `__ALBUM_SOURCE__:${generatedSocial.albumOrFolderName}`,
              created.category,
              ...finalKeywords.slice(0, 3),
            ],
            chunkMatchProof: chunkMatchProof as any,
            styleLabel: `Blog SEO • ${generatedSocial.angleLabel}`,
            status: 'READY',
            triggerSource: 'CRON',
          },
        });
        queuedSocialPostId = queued.id;
        console.log(
          `[BLOG_SOCIAL_QUEUE] Queued Blog "${created.slug}" -> Social Post ${queued.id} (Slot #${nextSlot.slotIndex} • ${nextSlot.dateStr} ${nextSlot.slotTime} VN)`
        );
      } catch (err) {
        console.warn('[BLOG_AUTOPILOT] Auto-queue to Social Auto-Pilot warning:', err);
      }
    }
  }

  return {
    post: {
      ...created,
      indexStatus: indexResult?.status || created.indexStatus,
    },
    publicUrl,
    gscInspectUrl: buildGscInspectUrl(publicUrl, baseUrl),
    indexResult,
    queuedSocialPostId,
    chunksUsedCount: sampledChunks.length,
    inlineImagesCount: inlinePhotos.length,
    wordCount,
  };
}

/**
 * Daily cron runner for Blog SEO Auto-Pilot (1–2 editorial posts/day with Human-Like Jitter)
 */
export async function runDailyBlogAutopilotTick(options?: {
  ignoreEnabledFlag?: boolean;
  ignoreScheduleTime?: boolean;
  forceGenerate?: boolean;
  autoPublishOverride?: boolean;
  customKeyword?: string;
}) {
  await ensureBlogCoversDeduplicatedOnce();

  const config = await getOrCreateBlogAutoConfig();
  const { dateStr, startUtc, endUtc } = getVietnamDayBounds();
  // Hard cap at 2 posts/day to protect domain from Google Scaled Content Abuse
  const envLimit = Number(process.env.BLOG_DAILY_LIMIT || 0);
  const dailyLimit = Math.min(2, Math.max(1, Number(config.dailyLimit) || envLimit || 1));

  const quotaWait = await getActiveQuotaWaitStatus('BLOG_GENERATE');
  if (quotaWait.isWaiting) {
    return {
      skipped: true,
      waitingQuota: true,
      retryAfter: quotaWait.nextRetryAt,
      nextRetryTimeVn: quotaWait.nextRetryTimeVn,
      reason: `⏳ Đang chờ hồi Token Gemini (tự chạy lại lúc ${quotaWait.nextRetryTimeVn})`,
      vietnamDate: dateStr,
      dailyLimit,
      todayAutoCount: 0,
      generated: false,
    };
  }

  if (!config.isEnabled && !options?.ignoreEnabledFlag && !options?.forceGenerate) {
    return {
      skipped: true,
      reason: 'Blog SEO Auto-Pilot đang tắt trong cấu hình.',
      vietnamDate: dateStr,
      dailyLimit,
      todayAutoCount: 0,
      generated: false,
    };
  }

  // Count auto-generated blog posts created today (Asia/Ho_Chi_Minh)
  const todayPosts = await prisma.blogPost.findMany({
    where: {
      isAutoGenerated: true,
      createdAt: { gte: startUtc, lte: endUtc },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, slug: true, published: true, publishedAt: true },
  });
  const todayAutoCount = todayPosts.length;

  if (!options?.forceGenerate && todayAutoCount >= dailyLimit) {
    console.log(
      `[BLOG_CADENCE_CAP] ${dateStr}: đã đạt hạn mức ${todayAutoCount}/${dailyLimit} bài/ngày — bỏ qua an toàn.`
    );
    return {
      skipped: true,
      reason: `Hôm nay (${dateStr}) đã xuất bản đủ hạn mức ${todayAutoCount}/${dailyLimit} bài Blog SEO tự động.`,
      vietnamDate: dateStr,
      dailyLimit,
      todayAutoCount,
      generated: false,
      existingPost: todayPosts[0] || null,
    };
  }

  // Check human-like jittered slot time (Slot 1: 09:03–09:18; Slot 2: 15:05–15:22)
  if (!options?.ignoreScheduleTime && !options?.forceGenerate) {
    const nextSlot: 1 | 2 = todayAutoCount === 0 ? 1 : 2;
    const { timeHHMM, scheduledDate } = getJitteredBlogSlotTime(
      dateStr,
      nextSlot,
      config.publishTime || '09:00'
    );
    if (Date.now() < scheduledDate.getTime()) {
      return {
        skipped: true,
        reason: `Chưa đến khung giờ tự nhiên cho Bài #${nextSlot}/${dailyLimit} hôm nay (${timeHHMM} giờ VN).`,
        vietnamDate: dateStr,
        dailyLimit,
        todayAutoCount,
        nextSlotTime: timeHHMM,
        generated: false,
      };
    }
  }

  const generated = await generateDailyBlogPost({
    autoPublishOverride: options?.autoPublishOverride,
    customKeyword: options?.customKeyword,
  });

  return {
    skipped: false,
    vietnamDate: dateStr,
    dailyLimit,
    todayAutoCount: todayAutoCount + 1,
    generated: true,
    ...generated,
  };
}

/**
 * Rewrites an existing short BlogPost into a 1,600–2,200 word E-E-A-T expert article
 * while STRICTLY preserving post.slug (zero broken SEO links) and ensuring unique real images.
 */
export async function upgradeExistingBlogPostToExpertSeo(postId: string) {
  const [post, setting] = await Promise.all([
    prisma.blogPost.findUnique({
      where: { id: postId },
      include: { images: { orderBy: { orderIndex: 'asc' } } },
    }),
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
  ]);

  if (!post) {
    throw new Error('Không tìm thấy bài viết cần nâng cấp.');
  }

  const oldWordCount = (post.content || '').split(/\s+/).filter(Boolean).length;
  const primaryKeyword =
    (Array.isArray(post.keywords) && post.keywords[0]) || post.category || 'chụp ảnh cưới cao cấp';

  // Check if current coverImage is duplicated by an older post
  const duplicateCoverCount = post.coverImage
    ? await prisma.blogPost.count({
        where: {
          coverImage: post.coverImage,
          id: { not: post.id },
        },
      })
    : 1;

  const uniqueMedia = await selectUniqueBlogMedia({
    title: post.title,
    category: post.category,
    keywords: Array.isArray(post.keywords) ? post.keywords : [primaryKeyword],
    inlineCount: 3,
  });

  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
  if (!apiKey) {
    throw new Error('Chưa cấu hình GEMINI_API_KEY để nâng cấp bài viết bằng AI.');
  }

  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();

  const finalCoverUrl =
    !post.coverImage || duplicateCoverCount > 0 ? uniqueMedia.coverPhoto.url : post.coverImage;
  const rawInlinePhotos = uniqueMedia.inlinePhotos
    .filter((p) => p.url !== finalCoverUrl)
    .slice(0, 3);
  const inlinePhotos = await analyzeInlinePhotosWithGeminiVision(rawInlinePhotos, {
    apiKey,
    preferredModel,
  });
  const featuredAlbum = uniqueMedia.featuredAlbum;

  const effectiveAddress =
    setting?.studioAddress?.trim() || setting?.address?.trim() || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';
  const effectiveHotline = setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901577993';

  const systemInstruction = `Bạn là Tổng Biên Tập tạp chí cưới cao cấp & Giám đốc Sáng tạo của PlusMoments Wedding Studio (${effectiveAddress} — Hotline/Zalo: ${effectiveHotline}).
Nhiệm vụ của bạn là NÂNG CẤP & VIẾT LẠI CHUYÊN SÂU một bài Blog Cẩm Nang Cưới hiện có thành phiên bản chuẩn chuyên gia E-E-A-T & Long-Form SEO đạt **1.600 – 2.200 từ**, giữ đúng tinh thần chủ đề gốc nhưng đào sâu chuyên môn thực chiến gấp nhiều lần.

TIÊU CHUẨN BẮT BUỘC:
1. ĐỘ DÀI: **1.600 – 2.200 từ** bằng tiếng Việt trầm ấm, tinh tế, thực chiến (ánh sáng giờ vàng TP.HCM 06h00–08h00 & 16h00–17h30, chất liệu vải áo dài/váy cưới, xử lý thời tiết, tâm lý dâu rể).
2. CẤU TRÚC 7 TẦNG TRONG "content" (Markdown chuẩn):
   - Đoạn mở bài 120–150 từ chạm đúng trăn trở của cặp đôi, lồng ghép tự nhiên từ khóa "${primaryKeyword}" trong 100 chữ đầu.
   - Tối thiểu **5–6 thẻ \`##\` (H2)** và **8–10 thẻ \`###\` (H3)** chi tiết.
   - Ít nhất **1 Bảng đối chiếu / Lịch trình gợi ý (Markdown Table \`| ... | ... |\`)** gồm 3–4 cột, 4–6 hàng.
   - Ít nhất **2 Hộp Lời Khuyên Chuyên Gia (Blockquote \`> **Lời khuyên từ Nhiếp ảnh gia trưởng PlusMoments:** ...\`)**.
   - Chèn đầy đủ **2–3 ảnh minh họa thực tế** vào ĐÚNG MỤC \`##\` KHỚP 100% VỚI NỘI DUNG THỊ GIÁC THỰC TẾ CỦA TỪNG ẢNH theo cú pháp \`![Alt SEO khớp khung hình](URL)\` + đúng 1 câu chú thích tạp chí độc bản in nghiêng \`*...*\` (15–28 từ, giọng nhiếp ảnh gia, kết thúc bằng \`(Tên Album)\`). CẤM tuyệt đối tiền tố máy móc như "Chú thích ánh sáng & cảm xúc —", "Hình ảnh minh họa cho...", "Ảnh trích từ...".
   - Mục \`## Câu Hỏi Thường Gặp\` gồm **3–4 câu hỏi \`###\`** trả lời súc tích 2–4 câu (tối ưu Featured Snippets & FAQPage JSON-LD).
   - Lồng ghép tự nhiên 3 liên kết nội bộ tới: \`/bo-suu-tap\`, \`/bang-gia\`, \`/lich-cuoi\`, \`/thiep-cuoi\`.
3. TUYỆT ĐỐI KHÔNG NÊU GIÁ SỐ (VNĐ, triệu đồng, % giảm giá) và CẤM sáo ngữ AI: ${EDITORIAL_CLICHE_BLACKLIST.map((x) => `"${x}"`).join(', ')}.
4. CHỈ TRẢ VỀ JSON HỢP LỆ theo đúng schema.`;

  const userPrompt = `Hãy nâng cấp bài viết sau lên chuẩn chuyên gia E-E-A-T (1.600 – 2.200 từ):

=== THÔNG TIN BÀI GỐC (GIỮ ĐÚNG CHỦ ĐỀ, KHÔNG ĐỔI SLUG) ===
- Tiêu đề hiện tại: "${post.title}"
- Chuyên mục: "${post.category}"
- Từ khóa chính: "${primaryKeyword}"
- Sapo hiện tại: "${post.summary}"
- Nội dung hiện tại (${oldWordCount} từ):
${(post.content || '').slice(0, 2500)}

=== ẢNH THẬT ĐÃ PHÂN TÍCH THỊ GIÁC (BẮT BUỘC KHỚP 100% NGỮ CẢNH ĐOẠN VĂN VỚI TỪNG ẢNH) ===
${inlinePhotos
  .map(
    (p, idx) =>
      `${idx + 1}. URL: ${p.url}
   - Bộ sưu tập: "${p.albumTitle}" (${p.coupleNames} | ${p.concept} | ${p.location})
   - Nội dung thực tế nhìn thấy trong ảnh (Gemini Vision): ${p.visualSummary || p.alt}
   - Chủ đề H2 / đoạn văn phù hợp nhất: ${p.recommendedTopic || p.concept}
   - Gợi ý Alt SEO: "${p.alt}"
   - Chú thích tạp chí đề xuất (15–28 từ): "${p.caption}"`
  )
  .join('\n')}

=== ĐỊNH DẠNG JSON TRẢ VỀ ===
{
  "title": "Tiêu đề chuẩn tạp chí 55–65 ký tự (giữ sát chủ đề gốc)",
  "summary": "Sapo biên tập tinh tế 2–3 câu giàu cảm xúc",
  "metaTitle": "Meta Title 55–60 ký tự chuẩn SEO",
  "metaDescription": "Meta Description 145–155 ký tự chuẩn SEO",
  "keywords": ["${primaryKeyword}", "từ khóa 2", "từ khóa 3", "từ khóa 4"],
  "readingMinutes": 9,
  "content": "Nội dung Markdown chuyên sâu 1.600 – 2.200 từ đủ 5–6 H2, 8–10 H3, 1 bảng Markdown, 2 blockquote chuyên gia, 2–3 ảnh khớp 100% ngữ cảnh kèm chú thích tạp chí độc bản, mục ## Câu Hỏi Thường Gặp (3–4 H3) và liên kết nội bộ."
}`;

  const candidateModels = [
    preferredModel,
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
  ].filter(
    (m, idx, arr) =>
      m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx
  );

  let parsed: Record<string, any> | null = null;
  for (const modelName of candidateModels) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        modelName
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.72,
            maxOutputTokens: 8192,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(90000),
      });

      const raw = await res.json().catch(() => null);
      const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      if (res.ok && textOut) {
        const obj = extractJsonObject(textOut);
        if (obj && typeof obj.content === 'string' && obj.content.length > 900) {
          parsed = obj;
          break;
        }
      }
    } catch (err: any) {
      console.warn(`[BLOG_SEO_UPGRADE] Model ${modelName} failed:`, err?.message);
    }
  }

  if (!parsed) {
    throw new Error('Không thể gọi Gemini AI để nâng cấp bài viết lúc này. Vui lòng thử lại.');
  }

  const finalContent = sanitizeRoboticCaptionsInMarkdown(
    ensureInlineImagesAndInternalLinks(
      String(parsed.content || ''),
      inlinePhotos,
      featuredAlbum
    )
  );
  const newWordCount = finalContent.split(/\s+/).filter(Boolean).length;
  const computedReadingMinutes = Math.max(
    7,
    Math.min(15, Number(parsed.readingMinutes) || Math.round(newWordCount / 180))
  );

  const finalKeywords: string[] = Array.isArray(parsed.keywords)
    ? Array.from(new Set(parsed.keywords.map((k: any) => String(k || '').trim()).filter(Boolean))).slice(0, 8)
    : post.keywords;

  const updated = await prisma.blogPost.update({
    where: { id: post.id },
    data: {
      // Strictly keep post.slug unchanged to preserve SEO URL!
      title: String(parsed.title || post.title).trim().slice(0, 120),
      summary: String(parsed.summary || post.summary).trim(),
      content: finalContent,
      coverImage: finalCoverUrl,
      metaTitle: String(parsed.metaTitle || post.metaTitle || post.title).trim().slice(0, 70),
      metaDescription: String(parsed.metaDescription || post.metaDescription || post.summary).trim().slice(0, 165),
      keywords: finalKeywords,
      readingMinutes: computedReadingMinutes,
      ...(inlinePhotos.length > 0
        ? {
            images: {
              deleteMany: {},
              create: inlinePhotos.map((p, idx) => ({
                url: p.url,
                alt: p.alt,
                caption: p.caption,
                orderIndex: idx,
              })),
            },
          }
        : {}),
    },
  });

  try {
    revalidateTag('blogs');
    revalidatePath('/blog');
    revalidatePath(`/blog/${post.slug}`);
    revalidatePath('/');
    revalidatePath('/admin/blog');
  } catch {}

  return {
    post: updated,
    slug: post.slug,
    oldWordCount,
    newWordCount,
    coverReplaced: finalCoverUrl !== post.coverImage,
  };
}

/**
 * Batch-upgrades short published/draft BlogPosts (< minWords) up to maxCount per run,
 * preserving every post's slug and preventing image duplication.
 */
export async function upgradeShortBlogPostsBatch(minWords = 900, maxCount = 3) {
  const allPosts = await prisma.blogPost.findMany({
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    select: { id: true, slug: true, title: true, content: true },
  });

  const shortPosts = allPosts.filter((p) => {
    const words = (p.content || '').split(/\s+/).filter(Boolean).length;
    return words < minWords;
  });

  const batch = shortPosts.slice(0, Math.max(1, Math.min(10, maxCount)));
  const upgraded: Array<{ id: string; slug: string; title: string; oldWordCount: number; newWordCount: number }> = [];
  const failed: Array<{ id: string; slug: string; error: string }> = [];

  for (const p of batch) {
    try {
      const res = await upgradeExistingBlogPostToExpertSeo(p.id);
      upgraded.push({
        id: p.id,
        slug: p.slug,
        title: res.post.title,
        oldWordCount: res.oldWordCount,
        newWordCount: res.newWordCount,
      });
    } catch (err: any) {
      failed.push({ id: p.id, slug: p.slug, error: err?.message || 'Lỗi nâng cấp' });
    }
  }

  return {
    totalShortFound: shortPosts.length,
    processedCount: batch.length,
    remainingShortCount: Math.max(0, shortPosts.length - upgraded.length),
    upgraded,
    failed,
  };
}

/**
 * Scans existing BlogPosts containing robotic/template photo captions (or a specific postId),
 * uses Gemini Vision to inspect every inline photo inside the post, and rewrites bespoke
 * 15–28 word magazine captions matching the actual pixels (strictly preserving post.slug).
 */
export async function fixExistingBlogCaptionsWithVision(options?: {
  postId?: string;
  maxCount?: number;
}) {
  const [setting, albums] = await Promise.all([
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    prisma.album.findMany({
      select: {
        id: true,
        title: true,
        slug: true,
        coupleNames: true,
        concept: true,
        location: true,
        coverImage: true,
        media: { select: { url: true } },
      },
    }),
  ]);

  const urlToAlbum = new Map<
    string,
    { id: string; title: string; slug: string; coupleNames: string; concept: string; location: string }
  >();
  for (const a of albums) {
    if (a.coverImage) urlToAlbum.set(a.coverImage.trim(), a);
    for (const m of a.media || []) {
      if (m.url) urlToAlbum.set(m.url.trim(), a);
    }
  }

  const posts = options?.postId
    ? await prisma.blogPost.findMany({
        where: { id: options.postId },
        include: { images: { orderBy: { orderIndex: 'asc' } } },
      })
    : await prisma.blogPost.findMany({
        orderBy: { publishedAt: 'desc' },
        include: { images: { orderBy: { orderIndex: 'asc' } } },
      });

  const roboticPattern =
    /chú thích ánh sáng\s*(?:&|và)\s*cảm xúc|trích từ bộ sưu tập|hình ảnh minh họa cho|ảnh trích từ/i;

  const targetPosts = options?.postId
    ? posts
    : posts
        .filter(
          (p) =>
            roboticPattern.test(p.content || '') ||
            (p.images || []).some((img) => roboticPattern.test(img.caption || ''))
        )
        .slice(0, Math.max(1, Math.min(20, options?.maxCount ?? 10)));

  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();

  const fixedPosts: Array<{ id: string; slug: string; title: string; fixedImagesCount: number }> = [];

  for (const post of targetPosts) {
    const mdImgRegex = /!\[([^\]]*)\]\(([^)\s]+)\)(?:\s*\n\s*\*([^*\n]+)\*)?/g;
    const foundUrls: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = mdImgRegex.exec(post.content || '')) !== null) {
      if (match[2]) foundUrls.push(match[2].trim());
    }
    for (const img of post.images || []) {
      if (img.url && !foundUrls.includes(img.url.trim())) {
        foundUrls.push(img.url.trim());
      }
    }

    const uniqueUrls = Array.from(new Set(foundUrls)).slice(0, 6);
    const candidates = uniqueUrls.map((url) => {
      const alb = urlToAlbum.get(url);
      return {
        url,
        alt: post.title,
        caption: '',
        albumId: alb?.id || null,
        albumTitle: alb?.title || 'PlusMoments Editorial',
        albumSlug: alb?.slug || '',
        coupleNames: alb?.coupleNames || 'Cặp đôi PlusMoments',
        concept: alb?.concept || post.category || 'Phóng sự cưới',
        location: alb?.location || 'TP. Hồ Chí Minh',
        width: null,
        height: null,
        source: 'album' as const,
      };
    });

    const analyzed = await analyzeInlinePhotosWithGeminiVision(candidates, {
      apiKey,
      preferredModel,
    });
    const visionMap = new Map(analyzed.map((a) => [a.url, a]));

    let newContent = (post.content || '').replace(
      /!\[([^\]]*)\]\(([^)\s]+)\)(?:\s*\n\s*\*([^*\n]+)\*)?/g,
      (_full, oldAlt: string, url: string, oldCap?: string) => {
        const cleanUrl = url.trim();
        const v = visionMap.get(cleanUrl);
        const finalAlt = v?.alt || oldAlt || post.title;
        const finalCap =
          v?.caption || sanitizeEditorialCaption(oldCap, v?.albumTitle);
        return finalCap
          ? `![${finalAlt}](${cleanUrl})\n*${finalCap}*`
          : `![${finalAlt}](${cleanUrl})`;
      }
    );
    newContent = sanitizeRoboticCaptionsInMarkdown(newContent);

    await prisma.blogPost.update({
      where: { id: post.id },
      data: { content: newContent },
    });

    for (const img of post.images || []) {
      const v = visionMap.get(img.url.trim());
      const nextCap = v?.caption || sanitizeEditorialCaption(img.caption, v?.albumTitle);
      if (nextCap && nextCap !== img.caption) {
        await prisma.postImage.update({
          where: { id: img.id },
          data: {
            caption: nextCap,
            ...(v?.alt ? { alt: v.alt } : {}),
          },
        });
      }
    }

    try {
      revalidateTag('blogs');
      revalidatePath('/blog');
      revalidatePath(`/blog/${post.slug}`, 'page');
    } catch {}

    fixedPosts.push({
      id: post.id,
      slug: post.slug,
      title: post.title,
      fixedImagesCount: analyzed.length,
    });
  }

  return {
    scannedCount: posts.length,
    matchedRoboticCount: targetPosts.length,
    fixedCount: fixedPosts.length,
    fixedPosts,
  };
}
