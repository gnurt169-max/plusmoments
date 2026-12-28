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
import {
  clearResolvedQuotaJobs,
  getActiveQuotaWaitStatus,
  recordAiJobWaitingQuota,
} from '@/lib/ai-job-queue';
import {
  callGeminiPartsWithFallback,
  extractGeminiJson,
  isGeminiQuotaExceededErrorInstance,
} from '@/lib/gemini-config';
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
import { sanitizeBlogMarkdownContent } from '@/lib/blog-markdown';
import {
  buildPhotographerPersonaPrompt,
  detectClicheViolation,
  PHOTOGRAPHER_CLICHE_BLACKLIST,
} from '@/lib/ai-persona';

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
    ...PHOTOGRAPHER_CLICHE_BLACKLIST,
    'Trong cuộc sống hiện đại ngày nay',
    'Ngày nay,',
    'ngày nay',
    'Hãy cùng chúng tôi tìm hiểu qua bài viết dưới đây',
    'Trong bài viết này, chúng ta sẽ cùng khám phá',
    'Tóm lại',
    'Kết luận lại',
    'Nhìn chung',
    'Không thể phủ nhận rằng',
    'Một trong những yếu tố quan trọng nhất không thể không nhắc đến',
    'Lưu giữ thanh xuân',
    'Bắt trọn khoảnh khắc',
    'Tuyệt vời nhất',
    'Đẳng cấp vượt trội',
    'Khi những bước chân đầu tiên',
  ])
);

const HEADLINE_BLUEPRINTS = [
  {
    id: 'CRAFT_INSIDER',
    label: 'Góc nhìn kỹ thuật từ sau ống kính',
    guidance:
      'Đặt tiêu đề như một bài viết chuyên sâu trên Vogue Weddings / Kinfolk: nêu thẳng 1 bí mật ánh sáng, góc máy hoặc chất liệu vải. VD: "Ánh Sáng Lễ Gia Tiên Nhà Phố Sài Gòn: 5 Chi Tiết Quyết Định Nước Ảnh Trong Trẻo". CẤM mở đầu kiểu "Chụp Ảnh Cưới TPHCM: ..." hay nhồi cụm "Từ Studio Chụp Ảnh Cưới Đẹp".',
  },
  {
    id: 'TIME_CHECKLIST',
    label: 'Kịch bản & Lịch trình thực chiến có con số',
    guidance:
      'Đặt tiêu đề dạng lịch trình hoặc số lượng cụ thể giàu tính ứng dụng. VD: "Lịch Trình 6 Giờ Lễ Gia Tiên Không Vội Vã: Cách Chia Nhịp Để Trọn Cảm Xúc". CẤM nhồi từ khóa cứng nhắc ở đầu tiêu đề.',
  },
  {
    id: 'DEEP_COMPARISON',
    label: 'So sánh chuyên sâu giúp dâu rể ra quyết định',
    guidance:
      'Đặt tiêu đề kiểu đối chiếu thông minh giữa 2 lựa chọn khiến cô dâu chú rể phân vân nhất. VD: "Phóng Sự Cưới Hay Chụp Truyền Thống? Cách Phối Hai Góc Máy Cho Đám Cưới Việt".',
  },
  {
    id: 'MISTAKES_FIX',
    label: 'Chỉ ra sai lầm tốn kém & cách xử lý ngay',
    guidance:
      'Đặt tiêu đề đánh trúng nỗi lo có thật của dâu rể bằng con số sai lầm cụ thể. VD: "7 Lỗi Ánh Sáng Và Trang Phục Khiến Ảnh Tiệc Cưới Tối Bị Ám Màu".',
  },
  {
    id: 'QUIET_LUXURY_WHY',
    label: 'Câu hỏi "Vì sao" khơi tò mò thẩm mỹ',
    guidance:
      'Đặt tiêu đề dạng câu hỏi chuyên môn khơi gợi trí tò mò. VD: "Vì Sao Váy Cưới Satin Tối Giản Lại Bắt Sáng Khó Hơn Ren Dưới Nắng Chiều?".',
  },
  {
    id: 'EMOTIONAL_GUIDE',
    label: 'Thấu cảm tâm lý cặp đôi thực tế',
    guidance:
      'Đặt tiêu đề trực diện vào trải nghiệm tâm lý của cô dâu chú rể. VD: "Dẫn Dắt Cặp Đôi Ngại Ống Kính: Cách Tạo Chuyển Động Tự Nhiên Trong 15 Phút Đầu".',
  },
];

export interface BlogSeoQualityReport {
  score: number;
  wordCount: number;
  h2Count: number;
  h3Count: number;
  inlineImagesCount: number;
  hasDiptych: boolean;
  hasTable: boolean;
  blockquoteCount: number;
  faqCount: number;
  internalLinksCount: number;
  blogClusterLinksCount: number;
  clicheViolations: string[];
  stagesExecuted: number;
}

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
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

/**
 * Guards against corrupted vowel-stripped slugs (e.g. "ngh-thut-phi-mu-...")
 * by verifying vowel density and falling back to slugifyVietnamese(title).
 */
export function resolveSafeVietnameseSlug(
  candidateSlug: string | undefined,
  fallbackTitle: string,
  dateStr: string
): string {
  const fromCandidate = slugifyVietnamese(candidateSlug || '');
  const fromTitle = slugifyVietnamese(fallbackTitle || '');

  const isHealthySlug = (s: string) => {
    if (!s || s.length < 12) return false;
    const letters = s.replace(/[^a-z]/g, '');
    if (letters.length < 10) return false;
    const vowels = (letters.match(/[aeiouy]/g) || []).length;
    // Healthy Vietnamese latinized slugs normally have 35%-55% vowels
    return vowels / letters.length >= 0.28;
  };

  if (isHealthySlug(fromCandidate)) return fromCandidate;
  if (isHealthySlug(fromTitle)) return fromTitle;
  return fromTitle || fromCandidate || `cam-nang-cuoi-${dateStr}`;
}

export function countInlineImagesInContent(content: string | null | undefined): number {
  if (!content) return 0;
  const mdMatches = content.match(/!\[[^\]]*\]\([^)\s]+\)/g) || [];
  const htmlMatches = content.match(/<img\b[^>]*src=["'][^"']+["']/gi) || [];
  const scMatches = content.match(/\[image:\d+\]/g) || [];
  return mdMatches.length + htmlMatches.length + scMatches.length;
}

export function evaluateBlogSeoQuality(params: {
  content: string;
  inlinePhotos: Array<{ url: string }>;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  stagesExecuted?: number;
}): BlogSeoQualityReport {
  const md = params.content || '';
  const plain = md
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*|`_-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const wordCount = plain ? plain.split(' ').length : 0;
  const h2Count = (md.match(/^##\s+/gm) || []).length;
  const h3Count = (md.match(/^###\s+/gm) || []).length;
  const inlineImagesCount = countInlineImagesInContent(md);
  const hasDiptych =
    /!\[[^\]]*\]\([^)\s]+\)(?:\s*\n\s*\*[^*\n]+\*)?\s*\n\s*\n?\s*!\[[^\]]*\]\([^)\s]+\)/.test(md);
  const hasTable = /^\s*\|.*\|\s*\n\s*\|(?:\s*:?-{3,}:?\s*\|)+/m.test(md);
  const blockquoteCount = (md.match(/^>\s+/gm) || []).length;

  // Count FAQs inside Câu Hỏi Thường Gặp section
  const faqSectionMatch = md.match(/^##\s+[^\n]*(?:câu hỏi thường gặp|faq|giải đáp)[\s\S]*$/im);
  const faqCount = faqSectionMatch ? (faqSectionMatch[0].match(/^###\s+/gm) || []).length : 0;

  const internalLinkMatches = md.match(/\]\(\/(?:bo-suu-tap|bang-gia|lich-cuoi|thiep-cuoi|lien-he|blog)[^)]*\)/g) || [];
  const internalLinksCount = internalLinkMatches.length;
  const blogClusterLinksCount = (md.match(/\]\(\/blog\/[^)]+\)/g) || []).length;

  const lower = md.toLowerCase();
  const clichéCheck = detectClicheViolation(plain);
  const extraCliches = EDITORIAL_CLICHE_BLACKLIST.filter(
    (phrase) => phrase.length >= 6 && lower.includes(phrase.toLowerCase())
  );
  const clicheViolations = Array.from(new Set([...clichéCheck.reasons, ...extraCliches]));

  // Weighted 0–100 Editorial & Technical SEO score
  let score = 0;
  score += wordCount >= 1800 ? 22 : wordCount >= 1500 ? 16 : wordCount >= 1100 ? 10 : 4;
  score += inlineImagesCount >= 6 ? 18 : inlineImagesCount >= 4 ? 13 : inlineImagesCount >= 2 ? 7 : 0;
  score += h2Count >= 5 ? 10 : h2Count >= 3 ? 6 : 2;
  score += h3Count >= 8 ? 8 : h3Count >= 5 ? 5 : 2;
  score += hasTable ? 8 : 0;
  score += blockquoteCount >= 2 ? 7 : blockquoteCount >= 1 ? 4 : 0;
  score += faqCount >= 4 ? 8 : faqCount >= 3 ? 6 : 0;
  score += internalLinksCount >= 4 ? 7 : internalLinksCount >= 2 ? 4 : 0;
  score += blogClusterLinksCount >= 1 ? 4 : 0;
  score += params.metaTitle.length >= 45 && params.metaTitle.length <= 65 ? 4 : 2;
  score += params.metaDescription.length >= 130 && params.metaDescription.length <= 162 ? 4 : 2;
  score -= Math.min(18, clicheViolations.length * 4);
  score = Math.max(0, Math.min(100, score));

  return {
    score,
    wordCount,
    h2Count,
    h3Count,
    inlineImagesCount,
    hasDiptych,
    hasTable,
    blockquoteCount,
    faqCount,
    internalLinksCount,
    blogClusterLinksCount,
    clicheViolations,
    stagesExecuted: params.stagesExecuted ?? 4,
  };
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
  lightingNote?: string;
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
  featuredAlbum: { title: string; slug: string } | null,
  relatedBlogCluster: Array<{ title: string; slug: string; category: string }> = []
): string {
  let out = (markdown || '').trim();

  // 1. Ensure EVERY selected inline photo URL (up to 6) appears rhythmically across H2 sections
  //    (Never piles all missing photos at the bottom; distributes evenly & pairs a clean Diptych when >= 2 remain)
  const missingPhotos = inlinePhotos.filter((p) => !out.includes(p.url));
  if (missingPhotos.length > 0) {
    const sections = out.split(/\n(?=##\s+)/);
    // Avoid injecting photos inside the FAQ section (usually the last H2)
    const faqSectionIdx = sections.findIndex((s) =>
      /^##\s+[^\n]*(?:câu hỏi thường gặp|faq|giải đáp)/i.test(s.trim())
    );
    const eligibleIndices: number[] = [];
    for (let i = 1; i < sections.length; i++) {
      if (faqSectionIdx >= 0 && i >= faqSectionIdx) continue;
      eligibleIndices.push(i);
    }

    if (eligibleIndices.length > 0) {
      // Spread missing photos cleanly across eligible H2 sections; if more missing photos than sections,
      // pair two consecutive images into an Editorial Diptych in the visual climax section!
      missingPhotos.forEach((photo, idx) => {
        const targetSectionIdx = eligibleIndices[idx % eligibleIndices.length];
        const figureBlock = `\n\n![${photo.alt}](${photo.url})\n*${photo.caption}*`;
        sections[targetSectionIdx] = `${sections[targetSectionIdx].trimEnd()}${figureBlock}`;
      });
      out = sections.join('\n\n');
    } else {
      const appended = missingPhotos
        .map((photo) => `\n\n![${photo.alt}](${photo.url})\n*${photo.caption}*`)
        .join('');
      out = `${out}${appended}`;
    }
  }

  // 2. Ensure required natural internal links exist (key conversion routes + Blog-to-Blog SEO cluster)
  const missingLinks: string[] = [];
  if (!out.includes('](/bo-suu-tap')) {
    missingLinks.push(
      featuredAlbum
        ? `[Bộ sưu tập ${featuredAlbum.title}](/bo-suu-tap/${featuredAlbum.slug}) và [thư viện ảnh cưới PlusMoments](/bo-suu-tap)`
        : `[Bộ sưu tập ảnh cưới PlusMoments](/bo-suu-tap)`
    );
  }
  if (!out.includes('](/bang-gia')) {
    missingLinks.push(`[các gói dịch vụ chụp ảnh cưới Bespoke](/bang-gia)`);
  }
  if (!out.includes('](/lich-cuoi')) {
    missingLinks.push(`[công cụ tra cứu Lịch Đỏ – Lịch Xanh ngày cưới đẹp](/lich-cuoi)`);
  }
  if (!out.includes('](/thiep-cuoi')) {
    missingLinks.push(`[bộ sưu tập Thiệp cưới Online cao cấp](/thiep-cuoi)`);
  }

  // Add 1–2 Blog-to-Blog cluster links if missing
  if (!out.includes('](/blog/') && relatedBlogCluster.length > 0) {
    const clusterLinks = relatedBlogCluster
      .slice(0, 2)
      .map((b) => `[${b.title}](/blog/${b.slug})`)
      .join(' và ');
    missingLinks.push(`bài viết liên quan như ${clusterLinks}`);
  }

  if (missingLinks.length > 0) {
    out += `\n\n---\n\n> **Góc đọc thêm từ PlusMoments:** Nếu hai bạn đang chuẩn bị lịch trình ngày cưới, có thể tham khảo thêm ${missingLinks.join(', ')} hoặc [đặt lịch trao đổi trực tiếp cùng nhiếp ảnh gia](/lien-he).`;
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

export interface FourStageBlogEngineInput {
  mode: 'create' | 'upgrade';
  primaryKeyword: string;
  secondaryKeywords: string[];
  category: string;
  editorialAngle: string;
  forbiddenTitles: string[];
  relatedBlogCluster: Array<{ title: string; slug: string; category: string }>;
  sampledChunks: string[];
  featuredAlbum: { title: string; slug: string } | null;
  effectiveAddress: string;
  effectiveHotline: string;
  executionMode: 'interactive' | 'background';
  existingPost?: {
    title: string;
    summary: string;
    content: string;
    slug: string;
  };
  /**
   * Callback executed between Stage 1 (SEO Blueprint) and Stage 3 (Long-Form Draft)
   * so Stage 2 selects & runs Gemini Vision on 6 inline photos matched directly
   * to the finalized Stage 1 title & semantic keywords.
   */
  resolveStage2Media: (blueprint: {
    title: string;
    semanticKeywords: string[];
    category: string;
  }) => Promise<{
    coverPhoto: InlinePhotoCandidate;
    inlinePhotos: InlinePhotoCandidate[];
    featuredAlbum: { title: string; slug: string } | null;
    relatedAlbumIds: string[];
  }>;
}

export interface FourStageBlogEngineOutput {
  title: string;
  slug: string;
  summary: string;
  content: string;
  metaTitle: string;
  metaDescription: string;
  category: string;
  keywords: string[];
  readingMinutes: number;
  coverPhoto: InlinePhotoCandidate;
  inlinePhotos: InlinePhotoCandidate[];
  featuredAlbum: { title: string; slug: string } | null;
  relatedAlbumIds: string[];
  seoQualityReport: BlogSeoQualityReport;
}

/**
 * 4-STAGE EDITORIAL NEWSROOM PIPELINE (10-Key Multi-Key Pool):
 * - Stage 1: SEO Strategist & Storyboard Architect (High-CTR title, semantic LSI keywords,
 *            concrete Saigon opening scene, 6 H2 / 10–12 H3 craft blueprint, table & 4–5 PAA FAQs)
 * - Stage 2: Album-Diverse 6+1 Photo Selection + Real Multimodal Gemini Vision (batches of 3)
 * - Stage 3: Long-Form Photographer-Editor Draft (2.000–2.600 words, Diptych spread, 6 Vision photos,
 *            Blog-to-Blog cluster links, comparison table, 2–3 expert blockquotes, 4–5 FAQs)
 * - Stage 4: Editor-in-Chief Critic & SEO Polish Pass (cliché purge, depth upgrade, meta/caption QA,
 *            guarded by evaluateBlogSeoQuality so polish can never degrade quality)
 */
async function runFourStageBlogEditorialEngine(
  input: FourStageBlogEngineInput
): Promise<FourStageBlogEngineOutput> {
  const priority = input.executionMode === 'interactive' ? 'high' : 'normal';
  const headlineBlueprint =
    HEADLINE_BLUEPRINTS[Math.floor(Math.random() * HEADLINE_BLUEPRINTS.length)];
  const clicheListStr = EDITORIAL_CLICHE_BLACKLIST.map((x) => `"${x}"`).join(', ');
  const photographerPersona = buildPhotographerPersonaPrompt({ channel: 'BLOG' });

  const clusterListText =
    input.relatedBlogCluster.length > 0
      ? input.relatedBlogCluster
          .slice(0, 10)
          .map((b, i) => `${i + 1}. "${b.title}" -> /blog/${b.slug} [${b.category}]`)
          .join('\n')
      : '(Chưa có bài viết cùng chuyên mục)';

  // =========================================================================
  // STAGE 1: SEO STRATEGIST & STORYBOARD ARCHITECT
  // =========================================================================
  const stage1System = `Bạn là Giám Đốc Chiến Lược SEO & Thư Ký Tòa Soạn của tạp chí cưới cao cấp PlusMoments (${input.effectiveAddress}).
Nhiệm vụ của bạn ở Bước 1 là thiết kế BẢN THIẾT KẾ NỘI DUNG & CHIẾN LƯỢC SEO (Editorial SEO Blueprint) vượt xa các bài viết AI đại trà:
- Tiêu đề phải cuốn hút tự nhiên như tạp chí Vogue Weddings / Kinfolk Việt Nam (52–64 ký tự), tuân thủ khung tiêu đề được giao. TUYỆT ĐỐI KHÔNG nhồi từ khóa thô kiểu "Chụp Ảnh Cưới TPHCM: ..." hay "Từ Studio Chụp Ảnh Cưới Đẹp".
- Chọn 6–8 từ khóa ngữ nghĩa liên quan (Semantic LSI Keywords) mà dâu rể TP.HCM thực sự tìm trên Google.
- Nghĩ ra 1 CẢNH MỞ ĐẦU CỤ THỂ ĐẦY CẢM GIÁC (concrete sensory scene hook tại Sài Gòn — ví dụ ánh nắng 6h30 rọi qua khung cửa gỗ Lễ Gia Tiên, hay khoảnh khắc cô dâu đứng trước gương lúc 5h sáng) để bài viết cuốn ngay từ câu đầu tiên.
- Thiết kế đúng 6 mục H2 lớn kèm 10–12 tiểu mục H3 giàu thông số nghề thực chiến (khung giờ nắng, chất liệu vải, ống kính/ánh sáng, timeline phút-by-phút, cách xử lý rủi ro).
- Thiết kế 1 bảng đối chiếu / lịch trình hữu ích thực tế và 4–5 câu hỏi People Also Ask (PAA) đúng điều dâu rể hay tra Google.
- KHÔNG nêu giá tiền số (VNĐ, triệu đồng, %). CẤM tuyệt đối sáo ngữ: ${clicheListStr}.
- CHỈ trả về JSON hợp lệ.`;

  const stage1User =
    input.mode === 'upgrade' && input.existingPost
      ? `Hãy lập BẢN THIẾT KẾ NÂNG CẤP CHUYÊN SÂU (Stage 1) cho bài Blog hiện có sau (giữ sát chủ đề cốt lõi để tương thích tuyệt đối với URL cũ /blog/${input.existingPost.slug}):
- Tiêu đề hiện tại: "${input.existingPost.title}"
- Chuyên mục: "${input.category}"
- Từ khóa chính: "${input.primaryKeyword}"
- Khung tiêu đề tham khảo: ${headlineBlueprint.label} — ${headlineBlueprint.guidance}
- Sapo cũ: "${input.existingPost.summary}"
- Nội dung cũ trích đoạn:
${input.existingPost.content.slice(0, 2200)}

=== BÀI VIẾT LIÊN QUAN HIỆN CÓ TRÊN PLUSMOMENTS (CHỌN 2 BÀI PHÙ HỢP NHẤT ĐỂ INTERNAL LINK) ===
${clusterListText}

=== CHẤT LIỆU THỰC TẾ TỪ STUDIO ===
${input.sampledChunks.map((c, i) => `• ${i + 1}. ${c}`).join('\n') || '• Kinh nghiệm thực chiến từ ekip PlusMoments tại TP.HCM.'}

TRẢ VỀ JSON CHUẨN:
{
  "title": "Tiêu đề tạp chí chuẩn SEO 52–64 ký tự (không nhồi từ khóa thô)",
  "slug": "${input.existingPost.slug}",
  "primaryKeyword": "${input.primaryKeyword}",
  "semanticKeywords": ["từ khóa chính", "LSI 2", "LSI 3", "LSI 4", "LSI 5", "LSI 6"],
  "openingSceneHook": "Mô tả 1 cảnh mở bài thực tế đầy hình ảnh và cảm xúc tại TP.HCM (2–3 câu)",
  "quickTakeaways": ["Đúc kết giá trị 1 (1 câu sắc gọn)", "Đúc kết 2", "Đúc kết 3", "Đúc kết 4"],
  "h2Plan": [
    { "h2": "Tiêu đề H2 cụ thể", "h3s": ["Tiêu đề H3 chi tiết 1", "Tiêu đề H3 chi tiết 2"], "practicalFocus": "Thông số thực chiến cần đưa vào" }
  ],
  "tableBlueprint": "Tên bảng + 3–4 cột dữ liệu thực chiến cần lập",
  "faqQuestions": ["Câu hỏi PAA 1?", "Câu hỏi PAA 2?", "Câu hỏi PAA 3?", "Câu hỏi PAA 4?"],
  "selectedBlogLinks": ["/blog/slug-1", "/blog/slug-2"]
}`
      : `Hãy lập BẢN THIẾT KẾ CHIẾN LƯỢC SEO & DÀN Ý BÀI BÁO (Stage 1) cho 1 bài Cẩm Nang Cưới hoàn toàn mới:
- Từ khóa chính: "${input.primaryKeyword}"
- Từ khóa bổ trợ: ${input.secondaryKeywords.map((k) => `"${k}"`).join(', ')}
- Chuyên mục: "${input.category}"
- Góc tiếp cận chuyên gia: ${input.editorialAngle}
- KHUNG TIÊU ĐỀ BẮT BUỘC: ${headlineBlueprint.label} — ${headlineBlueprint.guidance}

=== 30 BÀI VIẾT ĐÃ CÓ (TUYỆT ĐỐI KHÔNG TRÙNG Ý TƯỞNG HAY CẤU TRÚC TIÊU ĐỀ) ===
${input.forbiddenTitles.length > 0 ? input.forbiddenTitles.map((t, i) => `${i + 1}. ${t}`).join('\n') : '(Chưa có bài viết trước đó)'}

=== BÀI VIẾT LIÊN QUAN HIỆN CÓ TRÊN PLUSMOMENTS (CHỌN 2 BÀI PHÙ HỢP NHẤT ĐỂ INTERNAL LINK) ===
${clusterListText}

=== CHẤT LIỆU THỰC TẾ TỪ STUDIO ===
${input.sampledChunks.map((c, i) => `• ${i + 1}. ${c}`).join('\n') || '• Kinh nghiệm thực chiến từ ekip PlusMoments tại TP.HCM.'}

TRẢ VỀ JSON CHUẨN:
{
  "title": "Tiêu đề tạp chí chuẩn SEO 52–64 ký tự, khác biệt hoàn toàn 30 bài cũ, không nhồi từ khóa thô",
  "slug": "slug-tieng-viet-khong-dau-sach-se",
  "primaryKeyword": "${input.primaryKeyword}",
  "semanticKeywords": ["từ khóa chính", "LSI 2", "LSI 3", "LSI 4", "LSI 5", "LSI 6", "LSI 7"],
  "openingSceneHook": "Mô tả 1 cảnh mở bài thực tế đầy hình ảnh và cảm xúc tại TP.HCM (2–3 câu)",
  "quickTakeaways": ["Đúc kết giá trị 1", "Đúc kết 2", "Đúc kết 3", "Đúc kết 4"],
  "h2Plan": [
    { "h2": "Tiêu đề H2 cụ thể", "h3s": ["Tiêu đề H3 chi tiết 1", "Tiêu đề H3 chi tiết 2"], "practicalFocus": "Thông số thực chiến cần đưa vào" }
  ],
  "tableBlueprint": "Tên bảng + 3–4 cột dữ liệu thực chiến cần lập",
  "faqQuestions": ["Câu hỏi PAA 1?", "Câu hỏi PAA 2?", "Câu hỏi PAA 3?", "Câu hỏi PAA 4?", "Câu hỏi PAA 5?"],
  "selectedBlogLinks": ["/blog/slug-1", "/blog/slug-2"]
}`;

  let stage1Blueprint: Record<string, any> = {};
  let stagesExecuted = 0;

  try {
    const s1Res = await callGeminiPartsWithFallback({
      parts: [{ text: stage1User }],
      systemInstruction: stage1System,
      temperature: 0.72,
      maxOutputTokens: 3072,
      responseMimeType: 'application/json',
      timeoutMs: 60000,
      priority,
      executionMode: input.executionMode,
    });
    const parsedS1 = extractGeminiJson(s1Res.text) || extractJsonObject(s1Res.text);
    if (parsedS1 && typeof parsedS1 === 'object') {
      stage1Blueprint = parsedS1;
      stagesExecuted += 1;
    }
  } catch (err: any) {
    if (isGeminiQuotaExceededErrorInstance(err)) {
      throw err;
    }
    console.warn('[BLOG_STAGE1_WARN] Proceeding with direct blueprint fallback:', err?.message || err);
  }

  const plannedTitle =
    String(stage1Blueprint.title || input.existingPost?.title || '').trim() ||
    `Cẩm Nang ${input.category}: ${input.primaryKeyword}`;
  const plannedKeywords: string[] = Array.from(
    new Set(
      [
        input.primaryKeyword,
        ...input.secondaryKeywords,
        ...(Array.isArray(stage1Blueprint.semanticKeywords)
          ? stage1Blueprint.semanticKeywords.map((k: any) => String(k || '').trim())
          : []),
      ].filter(Boolean)
    )
  ).slice(0, 8);

  // =========================================================================
  // STAGE 2: ALBUM-DIVERSE 6+1 PHOTOS + MULTIMODAL GEMINI VISION (10-KEY POOL)
  // =========================================================================
  const stage2Media = await input.resolveStage2Media({
    title: plannedTitle,
    semanticKeywords: plannedKeywords,
    category: input.category,
  });
  stagesExecuted += 1;

  const { coverPhoto, inlinePhotos, relatedAlbumIds } = stage2Media;
  const featuredAlbum = stage2Media.featuredAlbum || input.featuredAlbum;

  // Build Vision Photo Dossier for Stage 3 (supporting up to 6 unique studio photos + 1 Editorial Diptych)
  const photoDossierText = inlinePhotos
    .map((p, idx) => {
      const slotHint =
        inlinePhotos.length >= 5 && (idx === 2 || idx === 3)
          ? 'CHÈN THÀNH CẶP ẢNH ĐÔI (DIPTYCH) — đặt Ảnh #3 và Ảnh #4 liên tiếp nhau (chỉ cách nhau 1 dòng trống, không chèn chữ xen giữa) để trang tự dàn 2 cột song song cực đẹp!'
          : 'Ảnh đơn khổ lớn đặt cuối đoạn văn khớp chủ đề';
      return `${idx + 1}. [ẢNH #${idx + 1}] URL: ${p.url}
   - Vai trò dàn trang: ${slotHint}
   - Bộ sưu tập: "${p.albumTitle}" (Cặp đôi: ${p.coupleNames} | Concept: ${p.concept} | Bối cảnh: ${p.location})
   - Gemini Vision nhìn thấy thực tế: ${p.visualSummary || p.alt}
   - Kỹ thuật ánh sáng/góc máy: ${p.lightingNote || 'Ánh sáng tự nhiên giữ sắc độ da trung thực'}
   - Mục H2 phù hợp nhất: ${p.recommendedTopic || p.concept}
   - Gợi ý Alt SEO: "${p.alt}"
   - Chú thích tạp chí đề xuất (15–28 từ, kết thúc bằng (${p.albumTitle})): "${p.caption}"`;
    })
    .join('\n\n');

  const h2PlanText = Array.isArray(stage1Blueprint.h2Plan) && stage1Blueprint.h2Plan.length > 0
    ? stage1Blueprint.h2Plan
        .map((item: any, idx: number) => {
          const h3List = Array.isArray(item.h3s) ? item.h3s.map((h: string) => `   + H3: ${h}`).join('\n') : '';
          return `${idx + 1}. H2: ${item.h2}\n${h3List}${item.practicalFocus ? `\n   * Trọng tâm thực chiến: ${item.practicalFocus}` : ''}`;
        })
        .join('\n')
    : 'Xây dựng 6 mục H2 & 10–12 tiểu mục H3 theo mạch: Tư duy thẩm mỹ -> Ánh sáng & Bối cảnh -> Chất liệu & Phối hợp -> Kinh nghiệm thực chiến ekip -> Sai lầm phổ biến & Bảng đối chiếu -> Câu Hỏi Thường Gặp.';

  const chosenClusterBlogs = input.relatedBlogCluster.slice(0, 6);

  // =========================================================================
  // STAGE 3: LONG-FORM PHOTOGRAPHER-EDITOR DRAFT (2.000 – 2.600 WORDS)
  // =========================================================================
  const stage3System = `${photographerPersona}

BẠN LÀ TỔNG BIÊN TẬP TẠP CHÍ CƯỚI CAO CẤP (Vogue Weddings / Kinfolk Việt Nam) kiêm Nhiếp ảnh gia trưởng của PlusMoments Wedding Studio (${input.effectiveAddress} — Hotline/Zalo: ${input.effectiveHotline}).
Nhiệm vụ của bạn ở Bước 3 là viết bản thảo hoàn chỉnh đạt **2.000 – 2.600 từ** bằng tiếng Việt giàu chất văn học, sâu sắc, chân thật và cực kỳ hữu ích về mặt thực chiến — đọc lên phải cảm nhận được mùi nắng sớm Sài Gòn, tiếng chạm ly sảnh tiệc, chất vải lụa trên tay và kinh nghiệm cầm máy thật nhiều năm của người trong nghề.

QUY CHUẨN KỸ THUẬT & SEO BẮT BUỘC:
1. **ĐỘ DÀI & CHIỀU SÂU (2.000 – 2.600 TỪ):**
   - Mỗi tiểu mục \`###\` (H3) phải dài **120–180 từ** chứa chi tiết thực chiến cụ thể (giờ nắng 06h00–07h45 & 16h15–17h30 tại Quận 1/Thảo Điền/Thủ Thiêm, độ phản sáng của lụa tơ tằm/satin/mikado/ren Pháp, cách phối ánh sáng đèn Tungsten và đèn sân khấu, khoảng đệm 15–20 phút trong timeline gia tiên, lỗi hay gặp và cách xử lý cụ thể).
   - TUYỆT ĐỐI KHÔNG viết gạch đầu dòng sơ sài kiểu liệt kê AI. Viết thành đoạn văn có nhịp thở, câu ngắn dài đan xen, giàu hình ảnh.
2. **CẤU TRÚC TẠP CHÍ 7 TẦNG (MARKDOWN CHUẨN):**
   - **Mở bài (140–170 từ):** Mở thẳng bằng cảnh thực tế đầy cảm giác (KHÔNG mở kiểu "Trong cuộc sống...", "Khi những bước chân đầu tiên...", "Nhiều cặp đôi..."). Lồng ghép tự nhiên từ khóa chính "${input.primaryKeyword}" trong 90 chữ đầu tiên.
   - **Hộp Đúc Kết Nhanh (Quick Takeaways):** Ngay sau đoạn mở bài, đặt 1 blockquote tóm tắt 3–4 điểm cốt lõi (\`> **Tóm lược nhanh từ Nhiếp ảnh gia trưởng PlusMoments:** ...\`) giúp người đọc bận rộn nắm ngay giá trị & tối ưu Google Featured Snippet.
   - **6 thẻ \`##\` (H2) và 10–12 thẻ \`###\` (H3)** bám sát Dàn Ý Chiến Lược Bước 1.
   - **CHÈN ĐẦY ĐỦ TẤT CẢ ${inlinePhotos.length} ẢNH THỰC TẾ ĐƯỢC CUNG CẤP** (không bỏ sót bất kỳ ảnh nào!), đặt đúng vào các mục H2 khớp 100% nội dung thị giác mà Gemini Vision đã quan sát:
     * Cú pháp bắt buộc:
       \`![Alt SEO mô tả chính xác ảnh](URL_CHINH_XAC)\`
       \`*Chú thích tạp chí 1 câu 15–28 từ, giọng nhiếp ảnh gia, kết thúc bằng (Tên Album)*\`
     * **BỐ CỤC TẠP CHÍ DIPTYCH (ẢNH ĐÔI SONG SONG):** Nếu có từ 5 ảnh trở lên, hãy đặt **ẢNH #3 và ẢNH #4 liền kề nhau** (chỉ cách nhau 1 dòng trống, không chèn chữ xen giữa) trong mục cao trào thị giác — trang web sẽ tự động dàn 2 ảnh thành cặp ảnh đôi tạp chí cực sang trọng!
     * **CẤM TUYỆT ĐỐI** lặp cấu trúc chú thích giữa các ảnh và cấm các tiền tố máy móc ("Chú thích ánh sáng & cảm xúc —", "Hình ảnh minh họa cho...", "Ảnh trích từ...").
   - **Ít nhất 1 Bảng Đối Chiếu / Lịch Trình Thực Chiến** (Markdown Table \`| ... | ... |\`, 3–4 cột, 5–7 dòng giàu thông số cụ thể).
   - **Ít nhất 2–3 Hộp Lời Khuyên Chuyên Gia** (Markdown Blockquote \`> **Góc nhìn từ sau ống kính PlusMoments:** ...\`).
   - **Mục \`## Câu Hỏi Thường Gặp Về ...\`** gồm **4–5 câu hỏi \`###\`** (mỗi câu hỏi trên 1 dòng riêng có dòng trống trước và sau, KHÔNG gộp chung đoạn văn), câu trả lời trực diện 3–4 câu tối ưu Featured Snippets & FAQPage JSON-LD.
   - **5–6 LIÊN KẾT NỘI BỘ TỰ NHIÊN (INTERNAL LINKING)** trải đều trong mạch văn:
     * Trỏ tới **2 bài Blog liên quan** trong danh sách \`/blog/[slug]\` được cung cấp (tạo Topic Cluster cực mạnh cho Google SEO).
     * Trỏ tới [Bộ sưu tập ảnh cưới PlusMoments](/bo-suu-tap)${featuredAlbum ? ` và [${featuredAlbum.title}](/bo-suu-tap/${featuredAlbum.slug})` : ''}.
     * Trỏ tới [các gói dịch vụ chụp ảnh cưới Bespoke](/bang-gia), [Lịch Đỏ – Lịch Xanh ngày cưới đẹp](/lich-cuoi), [Thiệp cưới Online cao cấp](/thiep-cuoi) hoặc [đặt lịch tư vấn riêng](/lien-he).
3. **KỶ LUẬT TỐI THƯỢNG:**
   - TUYỆT ĐỐI KHÔNG NÊU GIÁ TIỀN SỐ (cấm VNĐ, triệu đồng, % giảm giá).
   - TUYỆT ĐỐI KHÔNG DÙNG bất kỳ từ nào trong danh sách cấm: ${clicheListStr}.
   - CHỈ TRẢ VỀ JSON HỢP LỆ.`;

  const stage3User = `Hãy viết hoàn chỉnh bài Cẩm Nang Cưới chuyên sâu **2.000 – 2.600 từ** theo đúng Bản Thiết Kế Bước 1 và Bộ Ảnh Đã Phân Tích Thị Giác Bước 2:

=== THÔNG TIN & DÀN Ý BƯỚC 1 ===
- Tiêu đề mục tiêu: "${plannedTitle}"
- Chuyên mục: "${input.category}"
- Từ khóa chính: "${input.primaryKeyword}"
- Bộ từ khóa ngữ nghĩa (Semantic LSI): ${plannedKeywords.map((k) => `"${k}"`).join(', ')}
- Cảnh mở bài đề xuất: ${stage1Blueprint.openingSceneHook || input.editorialAngle}
- Điểm đúc kết nhanh: ${Array.isArray(stage1Blueprint.quickTakeaways) ? stage1Blueprint.quickTakeaways.join(' | ') : 'Đúc kết 3–4 kinh nghiệm thực chiến sắc gọn'}
- Dàn ý 6 H2 & H3:
${h2PlanText}
- Thiết kế bảng đối chiếu/lịch trình: ${stage1Blueprint.tableBlueprint || 'Bảng phân bổ khung giờ ánh sáng / so sánh chi tiết 4 cột x 6 hàng'}
- Danh sách câu hỏi FAQ cần giải đáp: ${Array.isArray(stage1Blueprint.faqQuestions) ? stage1Blueprint.faqQuestions.join(' | ') : '4–5 câu hỏi thực tế dâu rể hay tìm trên Google'}

=== BÀI VIẾT LIÊN QUAN TRÊN PLUSMOMENTS ĐỂ GẮN LINK NỘI BỘ (CHỌN 2 BÀI PHÙ HỢP NHẤT) ===
${chosenClusterBlogs.length > 0 ? chosenClusterBlogs.map((b, i) => `${i + 1}. [${b.title}](/blog/${b.slug}) — chuyên mục ${b.category}`).join('\n') : '(Chưa có bài blog liên quan)'}

=== CHẤT LIỆU THỰC TẾ TỪ KNOWLEDGE CHUNKS ===
${input.sampledChunks.map((c, i) => `• ${i + 1}. ${c}`).join('\n') || '• Kinh nghiệm thực chiến từ ekip PlusMoments tại TP.HCM.'}

=== ${inlinePhotos.length} ẢNH THẬT ĐÃ PHÂN TÍCH BẰNG GEMINI VISION (BẮT BUỘC CHÈN ĐỦ CẢ ${inlinePhotos.length} ẢNH, KHỚP 100% NGỮ CẢNH) ===
${photoDossierText}

=== ĐỊNH DẠNG JSON ĐẦU RA BẮT BUỘC ===
{
  "title": "${plannedTitle}",
  "slug": "${input.mode === 'upgrade' && input.existingPost ? input.existingPost.slug : stage1Blueprint.slug || ''}",
  "summary": "Sapo tạp chí tinh tế 2–3 câu giàu sức gợi (150–210 ký tự)",
  "metaTitle": "Meta Title chuẩn Google SEO 52–60 ký tự, hấp dẫn click, chứa từ khóa chính tự nhiên",
  "metaDescription": "Meta Description chuẩn Google SEO 142–158 ký tự, giàu cảm xúc và kích thích đọc ngay",
  "category": "${input.category}",
  "keywords": ${JSON.stringify(plannedKeywords)},
  "readingMinutes": 11,
  "content": "Bài viết Markdown hoàn chỉnh 2.000 – 2.600 từ gồm: mở bài 140–170 từ, blockquote đúc kết nhanh, 6 thẻ ## H2, 10–12 thẻ ### H3 sâu sắc, đủ cả ${inlinePhotos.length} ảnh thật (trong đó Ảnh #3 và Ảnh #4 đặt kề nhau thành cặp Diptych), 1 bảng Markdown 5–7 dòng, 2–3 blockquote nhiếp ảnh gia, mục ## Câu Hỏi Thường Gặp với 4–5 câu hỏi ### và 5–6 liên kết nội bộ tự nhiên."
}`;

  let stage3Parsed: Record<string, any> | null = null;
  try {
    const s3Res = await callGeminiPartsWithFallback({
      parts: [{ text: stage3User }],
      systemInstruction: stage3System,
      temperature: 0.78,
      maxOutputTokens: 12288,
      responseMimeType: 'application/json',
      timeoutMs: 110000,
      priority,
      executionMode: input.executionMode,
    });
    const obj = extractGeminiJson(s3Res.text) || extractJsonObject(s3Res.text);
    if (obj && typeof obj.content === 'string' && obj.content.length > 1000) {
      stage3Parsed = obj;
      stagesExecuted += 1;
    }
  } catch (err: any) {
    if (isGeminiQuotaExceededErrorInstance(err)) {
      throw err;
    }
    throw new Error(
      `Không thể hoàn tất Bước 3 (viết bài Blog chuyên sâu) cho "${input.primaryKeyword}": ${err?.message || err}`
    );
  }

  if (!stage3Parsed) {
    throw new Error(
      `AI trả về bản thảo Bước 3 chưa đủ độ dài hoặc sai JSON cho "${input.primaryKeyword}" (từ chối dùng văn mẫu tĩnh).`
    );
  }

  // Normalize & score Stage 3 draft
  const buildCandidatePayload = (raw: Record<string, any>, stages: number) => {
    const title = String(raw.title || plannedTitle).trim().slice(0, 120);
    const metaTitle = String(raw.metaTitle || title).trim().slice(0, 70);
    const summary = String(raw.summary || title).trim();
    const metaDescription = String(raw.metaDescription || summary).trim().slice(0, 165);
    const keywords: string[] = Array.isArray(raw.keywords)
      ? Array.from(
          new Set(
            [...raw.keywords, ...plannedKeywords]
              .map((k: any) => String(k || '').trim())
              .filter(Boolean)
          )
        ).slice(0, 8)
      : plannedKeywords;

    const cleanedContent = sanitizeBlogMarkdownContent(
      sanitizeRoboticCaptionsInMarkdown(
        ensureInlineImagesAndInternalLinks(
          String(raw.content || ''),
          inlinePhotos,
          featuredAlbum,
          chosenClusterBlogs
        )
      )
    );

    const report = evaluateBlogSeoQuality({
      content: cleanedContent,
      inlinePhotos,
      metaTitle,
      metaDescription,
      keywords,
      stagesExecuted: stages,
    });

    return {
      title,
      slug: String(raw.slug || stage1Blueprint.slug || '').trim(),
      summary,
      content: cleanedContent,
      metaTitle,
      metaDescription,
      category: normalizeBlogCategory(raw.category || input.category, title),
      keywords,
      readingMinutes: Math.max(
        6,
        Math.min(16, Number(raw.readingMinutes) || Math.round(report.wordCount / 185))
      ),
      report,
    };
  };

  let bestDraft = buildCandidatePayload(stage3Parsed, stagesExecuted);

  // =========================================================================
  // STAGE 4: EDITOR-IN-CHIEF CRITIC & SEO POLISH PASS
  // =========================================================================
  const auditIssues: string[] = [];
  if (bestDraft.report.wordCount < 1950) {
    auditIssues.push(
      `Độ dài hiện tại mới đạt ${bestDraft.report.wordCount} từ — hãy đào sâu thêm ví dụ thực chiến, kỹ thuật ánh sáng và kinh nghiệm xử lý hiện trường để đạt 2.100–2.500 từ (không viết lan man).`
    );
  }
  if (bestDraft.report.clicheViolations.length > 0) {
    auditIssues.push(
      `Phát hiện từ/cụm sáo ngữ cần viết lại hoàn toàn tự nhiên: ${bestDraft.report.clicheViolations.join(', ')}.`
    );
  }
  if (bestDraft.report.inlineImagesCount < inlinePhotos.length) {
    auditIssues.push(
      `Bài viết cần giữ đủ tất cả ${inlinePhotos.length} URL ảnh thật kèm chú thích tạp chí độc bản 15–28 từ (không lặp cấu trúc chú thích).`
    );
  }
  if (!bestDraft.report.hasDiptych && inlinePhotos.length >= 5) {
    auditIssues.push(
      `Hãy đặt 2 ảnh liên tiếp nhau (chỉ cách 1 dòng trống, không chữ xen giữa) ở phần cao trào thị giác để tạo bố cục cặp ảnh đôi Diptych tạp chí.`
    );
  }
  if (bestDraft.report.blogClusterLinksCount < 1 && chosenClusterBlogs.length > 0) {
    auditIssues.push(
      `Cần lồng ghép tự nhiên 2 liên kết Blog-to-Blog tới: ${chosenClusterBlogs.slice(0, 2).map((b) => `[${b.title}](/blog/${b.slug})`).join(' và ')}.`
    );
  }
  if (bestDraft.metaTitle.length < 48 || bestDraft.metaTitle.length > 62) {
    auditIssues.push(
      `Chỉnh lại metaTitle (hiện ${bestDraft.metaTitle.length} ký tự) về đúng chuẩn 52–60 ký tự, giàu sức hút click.`
    );
  }
  if (bestDraft.metaDescription.length < 138 || bestDraft.metaDescription.length > 160) {
    auditIssues.push(
      `Chỉnh lại metaDescription (hiện ${bestDraft.metaDescription.length} ký tự) về đúng chuẩn 142–158 ký tự.`
    );
  }
  if (bestDraft.report.faqCount < 4) {
    auditIssues.push(
      `Bổ sung đủ 4–5 câu hỏi thực tế dạng ### trong mục ## Câu Hỏi Thường Gặp.`
    );
  }

  const stage4System = `Bạn là Tổng Biên Tập (Editor-in-Chief) khó tính của tạp chí cưới Vogue Weddings / Kinfolk Việt Nam kiêm Chuyên gia Kiểm Duyệt SEO Technical.
Nhiệm vụ của bạn ở Bước 4 là ĐỌC DUYỆT & NÂNG TẦM CHẤT LƯỢNG VĂN CHƯƠNG + SEO cho bản thảo Bước 3:
1. Nâng cấp câu chữ: sửa những đoạn còn mang hơi hướng AI cứng nhắc thành giọng văn trầm ấm, có nhịp điệu, giàu hình ảnh giác quan của nhiếp ảnh gia thực chiến Sài Gòn.
2. Xử lý triệt để toàn bộ các lỗi kiểm duyệt được liệt kê bên dưới.
3. BẢO TOÀN 100% độ dài (KHÔNG ĐƯỢC cắt ngắn bài; nếu dưới 2.000 từ phải mở rộng thêm chiều sâu chuyên môn) và BẢO TOÀN 100% toàn bộ ${inlinePhotos.length} URL ảnh \`![alt](url)\` kèm chú thích 15–28 từ khác biệt nhau hoàn toàn.
4. TUYỆT ĐỐI KHÔNG thêm giá tiền số (VNĐ, triệu đồng, %) và KHÔNG để sót sáo ngữ AI.
5. CHỈ TRẢ VỀ JSON HỢP LỆ theo đúng cấu trúc.`;

  const stage4User = `Hãy biên tập hoàn thiện bản thảo sau (điểm kiểm định Bước 3: ${bestDraft.report.score}/100, ${bestDraft.report.wordCount} từ, ${bestDraft.report.inlineImagesCount} ảnh):

=== DANH SÁCH HẠNG MỤC CẦN NÂNG TẦM & SỬA TRIỆT ĐỂ ===
${auditIssues.length > 0 ? auditIssues.map((it, i) => `${i + 1}. ${it}`).join('\n') : '1. Chuốt lại nhịp văn đầu bài và từng đoạn chuyển tiếp cho thật tinh tế, sang trọng, sắc nét và chuẩn cảm xúc nhiếp ảnh gia PlusMoments.\n2. Rà soát lại từng chú thích ảnh đảm bảo không có 2 chú thích nào mở đầu giống nhau.\n3. Tối ưu metaTitle (52–60 ký tự) và metaDescription (142–158 ký tự) đạt CTR cao nhất trên Google.'}

=== BẢN THẢO BƯỚC 3 ===
Tiêu đề: ${bestDraft.title}
Meta Title: ${bestDraft.metaTitle}
Meta Description: ${bestDraft.metaDescription}
Sapo: ${bestDraft.summary}
Nội dung Markdown:
${bestDraft.content}

=== ĐỊNH DẠNG JSON TRẢ VỀ (ĐẦY ĐỦ TOÀN BÀI, KHÔNG RÚT GỌN) ===
{
  "title": "Tiêu đề đã chuốt (52–64 ký tự)",
  "slug": "${input.mode === 'upgrade' && input.existingPost ? input.existingPost.slug : bestDraft.slug}",
  "summary": "Sapo tạp chí đã chuốt tinh tế (150–210 ký tự)",
  "metaTitle": "Meta Title chuẩn SEO 52–60 ký tự",
  "metaDescription": "Meta Description chuẩn SEO 142–158 ký tự",
  "category": "${bestDraft.category}",
  "keywords": ${JSON.stringify(bestDraft.keywords)},
  "readingMinutes": ${bestDraft.readingMinutes},
  "content": "Toàn văn bài viết Markdown sau khi Tổng Biên Tập chuốt lại (đạt 2.000–2.600 từ, giữ nguyên đủ ${inlinePhotos.length} URL ảnh thật kèm chú thích độc bản, bảng Markdown, blockquotes, 4–5 FAQ và 5–6 internal links)."
}`;

  try {
    const s4Res = await callGeminiPartsWithFallback({
      parts: [{ text: stage4User }],
      systemInstruction: stage4System,
      temperature: 0.55,
      maxOutputTokens: 12288,
      responseMimeType: 'application/json',
      timeoutMs: 110000,
      priority,
      executionMode: input.executionMode,
    });
    const parsedS4 = extractGeminiJson(s4Res.text) || extractJsonObject(s4Res.text);
    if (parsedS4 && typeof parsedS4.content === 'string' && parsedS4.content.length > 1000) {
      const candidateS4 = buildCandidatePayload(parsedS4, stagesExecuted + 1);
      // Safety guard: only adopt Stage 4 content if it does NOT truncate Stage 3 and improves/matches quality
      const preservedLength = candidateS4.report.wordCount >= Math.floor(bestDraft.report.wordCount * 0.9);
      const improvedQuality =
        candidateS4.report.score >= bestDraft.report.score ||
        candidateS4.report.clicheViolations.length < bestDraft.report.clicheViolations.length;
      if (preservedLength && improvedQuality) {
        bestDraft = candidateS4;
      } else {
        // Still adopt polished metadata if valid while keeping longer Stage 3 content
        bestDraft = {
          ...bestDraft,
          metaTitle:
            candidateS4.metaTitle.length >= 45 && candidateS4.metaTitle.length <= 65
              ? candidateS4.metaTitle
              : bestDraft.metaTitle,
          metaDescription:
            candidateS4.metaDescription.length >= 130 && candidateS4.metaDescription.length <= 162
              ? candidateS4.metaDescription
              : bestDraft.metaDescription,
          summary: candidateS4.summary.length >= 80 ? candidateS4.summary : bestDraft.summary,
          report: { ...bestDraft.report, stagesExecuted: stagesExecuted + 1 },
        };
      }
    }
  } catch (err: any) {
    if (isGeminiQuotaExceededErrorInstance(err)) {
      console.warn('[BLOG_STAGE4_QUOTA_WARN] Keeping verified Stage 3 draft due to quota:', err.message);
    } else {
      console.warn('[BLOG_STAGE4_WARN] Keeping verified Stage 3 draft:', err?.message || err);
    }
  }

  console.log(
    `[BLOG_4STAGE_COMPLETE] "${bestDraft.title}" | Score=${bestDraft.report.score}/100 | Words=${bestDraft.report.wordCount} | Images=${bestDraft.report.inlineImagesCount} (Diptych=${bestDraft.report.hasDiptych}) | FAQs=${bestDraft.report.faqCount} | ClusterLinks=${bestDraft.report.blogClusterLinksCount} | Cliches=${bestDraft.report.clicheViolations.length}`
  );

  return {
    title: bestDraft.title,
    slug: bestDraft.slug,
    summary: bestDraft.summary,
    content: bestDraft.content,
    metaTitle: bestDraft.metaTitle,
    metaDescription: bestDraft.metaDescription,
    category: bestDraft.category,
    keywords: bestDraft.keywords,
    readingMinutes: bestDraft.readingMinutes,
    coverPhoto,
    inlinePhotos,
    featuredAlbum,
    relatedAlbumIds,
    seoQualityReport: bestDraft.report,
  };
}

export interface GenerateDailyBlogOptions {
  autoPublishOverride?: boolean;
  customKeyword?: string;
  executionMode?: 'interactive' | 'background';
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
  const executionMode = options?.executionMode || 'background';

  // Build baseline Knowledge Chunks (brand bio, testimonials, album stories, studio media chunks)
  const chunkPool: WeightedChunkItem[] = [];
  const sampleAlbumsForContext = pickRandomDistinct(publishedAlbums, Math.min(3, publishedAlbums.length));
  sampleAlbumsForContext.forEach((a) => {
    if (a.seoArticle) {
      a.seoArticle
        .split(/\n+/)
        .map((p) => p.replace(/^#+\s*/, '').trim())
        .filter((p) => p.length > 50)
        .slice(0, 3)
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
    if (txt) chunkPool.push({ text: txt.slice(0, 220), weight: 4 });
  });

  const sampledChunks = weightedSampleChunks(chunkPool, 5, 8);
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

  // Existing published blogs for Blog-to-Blog SEO Topic Cluster linking
  const relatedBlogCluster = recentBlogs
    .filter((b) => Boolean(b.slug && b.title))
    .slice(0, 12)
    .map((b) => ({
      title: b.title,
      slug: b.slug,
      category: b.category || 'Cẩm Nang Cưới',
    }));

  // 2. Execute 4-Stage Editorial Newsroom Engine via the 10-Key Multi-Key Pool
  let engineOutput: FourStageBlogEngineOutput;
  try {
    engineOutput = await runFourStageBlogEditorialEngine({
      mode: 'create',
      primaryKeyword,
      secondaryKeywords: selectedKeywords.slice(1),
      category: chosenAngle.category,
      editorialAngle: chosenAngle.angle,
      forbiddenTitles,
      relatedBlogCluster,
      sampledChunks,
      featuredAlbum: null,
      effectiveAddress,
      effectiveHotline,
      executionMode,
      resolveStage2Media: async ({ title, semanticKeywords, category }) => {
        const uniqueMedia = await selectUniqueBlogMedia({
          title,
          category,
          keywords: semanticKeywords,
          inlineCount: 6,
        });
        const visionAnalyzedInline = await analyzeInlinePhotosWithGeminiVision(
          uniqueMedia.inlinePhotos.slice(0, 6),
          {
            articleContext: title,
            executionMode,
          }
        );
        const matchedAlbums =
          uniqueMedia.relatedAlbumIds.length > 0
            ? publishedAlbums.filter((a) => uniqueMedia.relatedAlbumIds.includes(a.id))
            : pickRandomDistinct(publishedAlbums, Math.min(2, publishedAlbums.length));
        const resolvedFeatured =
          uniqueMedia.featuredAlbum ||
          (matchedAlbums[0] ? { title: matchedAlbums[0].title, slug: matchedAlbums[0].slug } : null);
        const resolvedAlbumIds = Array.from(
          new Set([...uniqueMedia.relatedAlbumIds, ...matchedAlbums.map((a) => a.id)].filter(Boolean))
        );
        return {
          coverPhoto: uniqueMedia.coverPhoto,
          inlinePhotos: visionAnalyzedInline,
          featuredAlbum: resolvedFeatured,
          relatedAlbumIds: resolvedAlbumIds,
        };
      },
    });
    await clearResolvedQuotaJobs('BLOG_GENERATE');
  } catch (err: any) {
    if (isGeminiQuotaExceededErrorInstance(err)) {
      await recordAiJobWaitingQuota({
        jobType: 'BLOG_GENERATE',
        label: `Tạo bài Blog SEO: ${primaryKeyword}`,
        payload: { primaryKeyword, category: chosenAngle.category },
        retryAfter: err.retryAfter,
        lastError: err.rawDetail,
      }).catch(() => {});
      throw err;
    }
    throw err;
  }

  const { dateStr } = getVietnamDayBounds();
  const { coverPhoto, inlinePhotos, relatedAlbumIds, seoQualityReport } = engineOutput;

  // 3. Finalize unique healthy Vietnamese slug
  const finalTitle = engineOutput.title;
  const rawSlug = resolveSafeVietnameseSlug(engineOutput.slug, finalTitle, dateStr);
  let finalSlug = rawSlug;
  const existingWithSlug = await prisma.blogPost.findUnique({ where: { slug: finalSlug }, select: { id: true } });
  if (existingWithSlug) {
    finalSlug = `${rawSlug}-${dateStr}-${Math.floor(100 + Math.random() * 900)}`;
  }

  const finalContent = engineOutput.content;
  const wordCount = seoQualityReport.wordCount;
  const computedReadingMinutes = engineOutput.readingMinutes;
  const finalKeywords = engineOutput.keywords;

  const shouldPublish =
    options?.autoPublishOverride !== undefined ? Boolean(options.autoPublishOverride) : Boolean(config.autoPublish);

  const postImagesData = inlinePhotos.map((p, idx) => ({
    url: p.url,
    alt: p.alt,
    caption: p.caption,
    orderIndex: idx,
  }));

  const created = await prisma.blogPost.create({
    data: {
      title: finalTitle,
      slug: finalSlug,
      summary: engineOutput.summary,
      content: finalContent,
      coverImage: coverPhoto.url,
      author: 'PlusMoments Editorial Team',
      category: engineOutput.category,
      readingMinutes: computedReadingMinutes,
      published: shouldPublish,
      publishedAt: new Date(),
      metaTitle: engineOutput.metaTitle,
      metaDescription: engineOutput.metaDescription,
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

  // 4. Persist 14-day media usage tracking for Blog cover & all 6 inline images + Revalidate Next.js cache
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
    seoQualityReport,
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
 * Rewrites an existing BlogPost through the 4-Stage Editorial Newsroom Pipeline
 * into a 2,000–2,600 word E-E-A-T expert article with 6 Vision-verified studio photos
 * while STRICTLY preserving post.slug (zero broken SEO links).
 */
export async function upgradeExistingBlogPostToExpertSeo(postId: string) {
  const [post, setting, otherBlogs, publishedAlbums, testimonials] = await Promise.all([
    prisma.blogPost.findUnique({
      where: { id: postId },
      include: { images: { orderBy: { orderIndex: 'asc' } } },
    }),
    prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    prisma.blogPost.findMany({
      where: { id: { not: postId }, published: true },
      orderBy: { publishedAt: 'desc' },
      take: 15,
      select: { title: true, slug: true, category: true },
    }),
    prisma.album.findMany({
      where: { published: true },
      select: { id: true, title: true, slug: true, coupleNames: true, concept: true, location: true, description: true },
    }),
    prisma.testimonial.findMany({
      where: { published: true },
      select: { coupleNames: true, quote: true },
      take: 6,
    }),
  ]);

  if (!post) {
    throw new Error('Không tìm thấy bài viết cần nâng cấp.');
  }

  const oldWordCount = (post.content || '').split(/\s+/).filter(Boolean).length;
  const oldInlineImagesCount = countInlineImagesInContent(post.content);
  const primaryKeyword =
    (Array.isArray(post.keywords) && post.keywords[0]) || post.category || 'chụp ảnh cưới cao cấp';

  // Check if current coverImage is duplicated by another post
  const duplicateCoverCount = post.coverImage
    ? await prisma.blogPost.count({
        where: {
          coverImage: post.coverImage,
          id: { not: post.id },
        },
      })
    : 1;

  const effectiveAddress =
    setting?.studioAddress?.trim() || setting?.address?.trim() || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';
  const effectiveHotline = setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901577993';

  const chunkPool: WeightedChunkItem[] = [];
  if (setting?.brandBio) {
    chunkPool.push({ text: `Triết lý thương hiệu PlusMoments: ${setting.brandBio}`, weight: 5 });
  }
  testimonials.forEach((t) => {
    if (t.quote) {
      chunkPool.push({ text: `Cảm nhận dâu rể ${t.coupleNames}: "${t.quote.trim().slice(0, 170)}"`, weight: 4 });
    }
  });
  pickRandomDistinct(publishedAlbums, Math.min(3, publishedAlbums.length)).forEach((a) => {
    if (a.description) {
      chunkPool.push({
        text: `Album "${a.title}" (${a.coupleNames} — ${a.concept}, ${a.location}): ${a.description.slice(0, 200)}`,
        weight: 6,
      });
    }
  });
  const sampledChunks = weightedSampleChunks(chunkPool, 4, 6);

  let engineOutput: FourStageBlogEngineOutput;
  let finalCoverUrl = post.coverImage;
  try {
    engineOutput = await runFourStageBlogEditorialEngine({
      mode: 'upgrade',
      primaryKeyword,
      secondaryKeywords: Array.isArray(post.keywords) ? post.keywords.slice(1) : [],
      category: normalizeBlogCategory(post.category, post.title),
      editorialAngle: `Nâng cấp chuyên sâu bài viết "${post.title}" lên chuẩn tạp chí cưới chuyên gia 2.000–2.600 từ & 6 ảnh thật đã phân tích thị giác.`,
      forbiddenTitles: otherBlogs.map((b) => b.title),
      relatedBlogCluster: otherBlogs.map((b) => ({
        title: b.title,
        slug: b.slug,
        category: b.category || 'Cẩm Nang Cưới',
      })),
      sampledChunks,
      featuredAlbum: null,
      effectiveAddress,
      effectiveHotline,
      executionMode: 'interactive',
      existingPost: {
        title: post.title,
        summary: post.summary,
        content: post.content,
        slug: post.slug,
      },
      resolveStage2Media: async ({ title, semanticKeywords, category }) => {
        const uniqueMedia = await selectUniqueBlogMedia({
          title,
          category,
          keywords: semanticKeywords,
          inlineCount: 6,
        });
        finalCoverUrl =
          !post.coverImage || duplicateCoverCount > 0 ? uniqueMedia.coverPhoto.url : post.coverImage;
        const rawInlinePhotos = uniqueMedia.inlinePhotos
          .filter((p) => p.url !== finalCoverUrl)
          .slice(0, 6);
        const visionInline = await analyzeInlinePhotosWithGeminiVision(rawInlinePhotos, {
          articleContext: title,
          executionMode: 'interactive',
        });
        const matchedAlbums =
          uniqueMedia.relatedAlbumIds.length > 0
            ? publishedAlbums.filter((a) => uniqueMedia.relatedAlbumIds.includes(a.id))
            : [];
        const resolvedAlbumIds = Array.from(
          new Set([...(post.relatedAlbumIds || []), ...uniqueMedia.relatedAlbumIds, ...matchedAlbums.map((a) => a.id)].filter(Boolean))
        );
        return {
          coverPhoto: { ...uniqueMedia.coverPhoto, url: finalCoverUrl },
          inlinePhotos: visionInline,
          featuredAlbum: uniqueMedia.featuredAlbum,
          relatedAlbumIds: resolvedAlbumIds,
        };
      },
    });
  } catch (err: any) {
    if (isGeminiQuotaExceededErrorInstance(err)) {
      await recordAiJobWaitingQuota({
        jobType: 'BLOG_GENERATE',
        label: `Nâng cấp bài Blog SEO: ${post.title}`,
        targetId: post.id,
        retryAfter: err.retryAfter,
        lastError: err.rawDetail,
      }).catch(() => {});
      throw err;
    }
    throw new Error(`Không thể gọi AI nâng cấp bài viết: ${err?.message || err}`);
  }

  const { inlinePhotos, seoQualityReport, relatedAlbumIds } = engineOutput;
  const newWordCount = seoQualityReport.wordCount;
  const newInlineImagesCount = seoQualityReport.inlineImagesCount;
  const postImagesData = inlinePhotos.map((p, idx) => ({
    url: p.url,
    alt: p.alt,
    caption: p.caption,
    orderIndex: idx,
  }));

  const updated = await prisma.blogPost.update({
    where: { id: post.id },
    data: {
      // Strictly keep post.slug unchanged to preserve SEO URL!
      title: engineOutput.title,
      summary: engineOutput.summary,
      content: engineOutput.content,
      coverImage: finalCoverUrl,
      metaTitle: engineOutput.metaTitle,
      metaDescription: engineOutput.metaDescription,
      keywords: engineOutput.keywords,
      readingMinutes: engineOutput.readingMinutes,
      relatedAlbumIds,
      ...(postImagesData.length > 0
        ? {
            galleryImages: postImagesData,
            images: {
              deleteMany: {},
              create: postImagesData,
            },
          }
        : {}),
    },
  });

  await markMediaFilesUsed([finalCoverUrl, ...inlinePhotos.map((p) => p.url)]);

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
    oldInlineImagesCount,
    newInlineImagesCount,
    coverReplaced: finalCoverUrl !== post.coverImage,
    seoQualityReport,
  };
}

/**
 * Batch-upgrades thin or under-illustrated BlogPosts (< minWords OR < minInlineImages)
 * up to maxCount per run using the 4-Stage Editorial Pipeline, strictly preserving slugs.
 */
export async function upgradeShortBlogPostsBatch(
  minWords = 1600,
  maxCount = 2,
  minInlineImages = 5
) {
  const allPosts = await prisma.blogPost.findMany({
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    select: { id: true, slug: true, title: true, content: true },
  });

  const shortPosts = allPosts.filter((p) => {
    const words = (p.content || '').split(/\s+/).filter(Boolean).length;
    const inlineCount = countInlineImagesInContent(p.content);
    return words < minWords || inlineCount < minInlineImages;
  });

  const batch = shortPosts.slice(0, Math.max(1, Math.min(6, maxCount)));
  const upgraded: Array<{
    id: string;
    slug: string;
    title: string;
    oldWordCount: number;
    newWordCount: number;
    oldInlineImagesCount: number;
    newInlineImagesCount: number;
    seoScore: number;
  }> = [];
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
        oldInlineImagesCount: res.oldInlineImagesCount,
        newInlineImagesCount: res.newInlineImagesCount,
        seoScore: res.seoQualityReport.score,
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
      articleContext: post.title,
      executionMode: 'interactive',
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
