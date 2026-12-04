import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import {
  AI_CLICHE_BLACKLIST,
  weightedSampleChunks,
  WeightedChunkItem,
} from '@/lib/facebook-editorial-engine';
import {
  buildVietnamScheduledDate,
  getVietnamDayBounds,
} from '@/lib/social-autopilot';
import {
  buildGscInspectUrl,
  getCanonicalBaseUrl,
  requestGoogleUrlIndex,
} from '@/lib/google-indexing';
import { regenerateLlmsTxt } from '@/lib/llms-generator';

export const DEFAULT_BLOG_TARGET_KEYWORDS = [
  'chụp ảnh cưới',
  'chụp ảnh cưới cao cấp',
  'chụp ảnh cưới TPHCM',
  'kinh nghiệm chụp ảnh cưới',
  'phóng sự cưới',
  'studio chụp ảnh cưới đẹp',
];

const EDITORIAL_ANGLE_TEMPLATES = [
  {
    id: 'light-and-timing',
    category: 'Kinh nghiệm chụp ảnh cưới',
    angle:
      'Góc nhìn chuyên sâu về nghệ thuật đón ánh sáng tự nhiên (giờ vàng, ánh sáng kiến trúc) và cách lên lịch trình buổi chụp mượt mà không mệt mỏi cho cô dâu chú rể.',
  },
  {
    id: 'authentic-emotion',
    category: 'Cẩm nang cưới',
    angle:
      'Bí quyết giữ cảm xúc chân thật, tự nhiên trước ống kính cho những cặp đôi ngại tạo dáng — chuyển từ chụp diễn sang kể chuyện phóng sự tinh tế.',
  },
  {
    id: 'concept-and-styling',
    category: 'Ý tưởng & Concept cưới',
    angle:
      'Cách định hình phong cách cá nhân, phối hợp trang phục (váy cưới tối giản, áo dài truyền thống, suit cổ điển) hài hòa với không gian bối cảnh.',
  },
  {
    id: 'documentary-wedding-day',
    category: 'Phóng sự cưới',
    angle:
      'Nghệ thuật ghi lại trọn vẹn mạch cảm xúc ngày trọng đại từ lễ gia tiên ấm cúng đến tiệc tối sang trọng — những khoảnh khắc đắt giá thường bị bỏ lỡ.',
  },
  {
    id: 'saigon-locations-and-mood',
    category: 'Địa điểm chụp ảnh cưới',
    angle:
      'Cảm hứng chọn bối cảnh chụp ảnh cưới tinh tế tại TP.HCM và ngoại cảnh: từ kiến trúc Đông Dương, studio ánh sáng tối giản đến thiên nhiên giàu chất thơ.',
  },
  {
    id: 'heirloom-album-preservation',
    category: 'Cẩm nang cưới',
    angle:
      'Giá trị của một bộ ảnh cưới vượt thời gian: vì sao bố cục tối giản, màu sắc bền vững và câu chuyện thật luôn đẹp nguyên vẹn sau 10–20 năm.',
  },
];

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
        publishTime: '09:00',
        autoPublish: true,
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

  // 2. Ensure required natural internal links exist
  const missingLinks: string[] = [];
  if (!out.includes('](/bo-suu-tap')) {
    missingLinks.push(
      featuredAlbum
        ? `[Bộ sưu tập ${featuredAlbum.title}](/bo-suu-tap/${featuredAlbum.slug}) và [thư viện ảnh cưới PlusMoments](/bo-suu-tap)`
        : `[Bộ sưu tập ảnh cưới PlusMoments](/bo-suu-tap)`
    );
  }
  if (!out.includes('](/bang-gia')) {
    missingLinks.push(`[Các gói dịch vụ chụp ảnh cưới](/bang-gia)`);
  }
  if (!out.includes('](/lien-he')) {
    missingLinks.push(`[Đặt lịch tư vấn concept riêng](/lien-he)`);
  }

  if (missingLinks.length > 0) {
    out += `\n\n---\n\n> Khám phá thêm cảm hứng cưới thực tế tại ${missingLinks.join(', ')} cùng đội ngũ biên tập & nhiếp ảnh **PlusMoments** để chuẩn bị trọn vẹn cho ngày trọng đại của hai bạn.`;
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
        slug: true,
        keywords: true,
        coverImage: true,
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

  // 2. Choose 1–2 Published Albums & select 1 landscape Cover + 3–4 Inline Photos
  const recentCovers = new Set(recentBlogs.slice(0, 5).map((b) => b.coverImage));
  const albumsWithPhotos = publishedAlbums.filter(
    (a) => (a.media && a.media.length > 0) || Boolean(a.coverImage)
  );
  const freshAlbums = albumsWithPhotos.filter((a) => !recentCovers.has(a.coverImage));
  const albumPool = freshAlbums.length > 0 ? freshAlbums : albumsWithPhotos;
  const chosenAlbums = pickRandomDistinct(albumPool, Math.min(2, albumPool.length));

  // Lookup MediaFile dimensions & AI context for selected album photos
  const candidateUrls = Array.from(
    new Set(
      chosenAlbums.flatMap((a) => [
        ...(a.coverImage ? [a.coverImage] : []),
        ...(a.media || []).map((m) => m.url),
      ])
    )
  );
  const mediaMetaList =
    candidateUrls.length > 0
      ? await prisma.mediaFile.findMany({
          where: { url: { in: candidateUrls } },
          select: {
            url: true,
            width: true,
            height: true,
            chunkTitle: true,
            aiContext: true,
          },
        })
      : [];
  const mediaMetaMap = new Map(mediaMetaList.map((m) => [m.url, m]));

  const allPhotoCandidates: InlinePhotoCandidate[] = [];
  const seenUrl = new Set<string>();

  for (const album of chosenAlbums) {
    const albumUrls = [
      ...(album.coverImage ? [{ url: album.coverImage, alt: album.title, width: null as number | null, height: null as number | null, caption: null as string | null }] : []),
      ...(album.media || []).map((m) => ({
        url: m.url,
        alt: m.altText || album.title,
        width: m.width ?? null,
        height: m.height ?? null,
        caption: m.caption ?? null,
      })),
    ];

    for (const item of albumUrls) {
      if (!item.url || seenUrl.has(item.url)) continue;
      seenUrl.add(item.url);
      const meta = mediaMetaMap.get(item.url);
      const seoAlt =
        meta?.chunkTitle ||
        item.alt ||
        `${primaryKeyword} - ${album.coupleNames} (${album.concept} tại ${album.location})`;
      const baseContext = (meta?.aiContext?.slice(0, 110) || item.caption || '').trim();
      const magazineCaption = baseContext
        ? `${baseContext} — Trích từ bộ sưu tập "${album.title}" (PlusMoments).`
        : `Khoảnh khắc trong bộ sưu tập "${album.title}" — Thực hiện bởi PlusMoments.`;

      allPhotoCandidates.push({
        url: item.url,
        alt: seoAlt,
        caption: magazineCaption,
        albumTitle: album.title,
        albumSlug: album.slug,
        coupleNames: album.coupleNames,
        concept: album.concept,
        location: album.location,
        width: meta?.width ?? item.width ?? null,
        height: meta?.height ?? item.height ?? null,
      });
    }
  }

  // Fallback if database has no albums yet: grab from MediaFile table
  if (allPhotoCandidates.length === 0) {
    const fallbackMedia = await prisma.mediaFile.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      select: { url: true, name: true, aiContext: true, width: true, height: true },
    });
    fallbackMedia.forEach((m, idx) => {
      allPhotoCandidates.push({
        url: m.url,
        alt: `${primaryKeyword} - PlusMoments Studio #${idx + 1}`,
        caption: m.aiContext?.slice(0, 140) || 'Khung hình cưới tinh tế thực hiện bởi PlusMoments Wedding Studio.',
        albumTitle: 'Bộ Sưu Tập PlusMoments',
        albumSlug: '',
        coupleNames: 'Cặp đôi PlusMoments',
        concept: 'Editorial & Phóng sự cưới',
        location: 'TP. Hồ Chí Minh',
        width: m.width,
        height: m.height,
      });
    });
  }

  // Pick best landscape photo for coverImage
  const landscapeCandidates = allPhotoCandidates.filter(
    (p) => p.width && p.height && p.width >= p.height
  );
  const coverPhoto =
    landscapeCandidates[0] ||
    allPhotoCandidates[0] || {
      url: '/images/hero-wedding.jpg',
      alt: `${primaryKeyword} - PlusMoments`,
      caption: 'Nghệ thuật kể chuyện bằng ánh sáng tại PlusMoments Wedding Studio.',
      albumTitle: 'PlusMoments Editorial',
      albumSlug: '',
      coupleNames: 'PlusMoments',
      concept: 'Fine-Art Wedding',
      location: 'TP. Hồ Chí Minh',
    };

  // Pick 3–4 distinct inline photos (different from coverImage when available)
  const remainingCandidates = allPhotoCandidates.filter((p) => p.url !== coverPhoto.url);
  const inlinePhotos = pickRandomDistinct(
    remainingCandidates.length >= 3 ? remainingCandidates : allPhotoCandidates,
    Math.min(4, Math.max(3, remainingCandidates.length))
  ).slice(0, 4);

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
  const chosenAngle =
    EDITORIAL_ANGLE_TEMPLATES[Math.floor(Math.random() * EDITORIAL_ANGLE_TEMPLATES.length)];
  const featuredAlbum = chosenAlbums[0]
    ? { title: chosenAlbums[0].title, slug: chosenAlbums[0].slug }
    : null;
  const linkedPackage = packages.length > 0 ? packages[Math.floor(Math.random() * packages.length)] : null;

  const effectiveAddress =
    setting?.studioAddress?.trim() || setting?.address?.trim() || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';
  const effectiveHotline = setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901577993';
  const baseUrl = getCanonicalBaseUrl(setting?.canonicalBaseUrl);

  const forbiddenTitles = recentBlogs.map((b) => b.title).filter(Boolean);

  // 4. Call Gemini 3.x for 800–1,200 word Editorial Wedding Blog Post
  const systemInstruction = `Bạn là Tổng Biên Tập tạp chí cưới cao cấp & Chuyên gia SEO của PlusMoments Wedding Studio (${effectiveAddress} — Hotline/Zalo: ${effectiveHotline}).
Nhiệm vụ của bạn là biên tập một bài Blog Cẩm Nang Cưới chuyên sâu (800 – 1.200 từ), giọng văn ấm áp, sang trọng, giàu kinh nghiệm thực chiến từ phim trường & lễ cưới thật — tuyệt đối không sáo rỗng hay viết kiểu AI công nghiệp.

NGUYÊN TẮC BẮT BUỘC:
1. KHÔNG TRÙNG LẶP CHỦ ĐỀ với danh sách 30 bài Blog đã đăng gần đây.
2. ĐỘ DÀI & CẤU TRÚC CHUẨN EDITORIAL BLOG (800 – 1.200 từ):
   - Tiêu đề (title & metaTitle): Dưới 65 ký tự, tự nhiên, cuốn hút, chứa từ khóa SEO chính "${primaryKeyword}".
   - Sapo (summary) & metaDescription: 2–3 câu chạm cảm xúc cặp đôi chuẩn bị cưới (metaDescription dưới 155 ký tự).
   - Thân bài (content, định dạng Markdown thuần): Chia rõ 3–4 mục lớn \`##\` (H2) và các tiểu mục \`###\` (H3) với lời khuyên thực tế, sâu sắc, hữu ích cho cô dâu chú rể.
   - BẮT BUỘC CHÈN TẤT CẢ ẢNH MINH HỌA ĐƯỢC CUNG CẤP vào giữa các phần \`##\` theo đúng cú pháp Markdown:
     \`![Mô tả ảnh chuẩn SEO giàu cảm xúc](URL_CHINH_XAC)\`
     Ngay dòng dưới mỗi ảnh viết 1 dòng chú thích tạp chí in nghiêng CÓ TRÍCH NGUỒN TÊN BỘ SƯU TẬP THỰC TẾ (VD: Khoảnh khắc trong bộ sưu tập "Tên Album" — Thực hiện bởi PlusMoments): \`*Chú thích tinh tế gắn với bối cảnh thật...*\`
   - BẮT BUỘC LỒNG GHÉP TỰ NHIÊN 3 LIÊN KẾT NỘI BỘ (Internal Links) trong văn mạch:
     * [Bộ sưu tập ảnh cưới PlusMoments](/bo-suu-tap)${featuredAlbum ? ` (và nhắc tới [${featuredAlbum.title}](/bo-suu-tap/${featuredAlbum.slug}))` : ''}
     * [Các gói dịch vụ chụp ảnh cưới](/bang-gia)
     * [Đặt lịch tư vấn concept riêng](/lien-he)
3. RÀNG BUỘC THƯƠNG HIỆU & CẤM SÁO NGỮ:
   - TUYỆT ĐỐI KHÔNG NÊU GIÁ TIỀN SỐ (không nhắc VNĐ, triệu đồng, % giảm giá).
   - TUYỆT ĐỐI KHÔNG DÙNG các cụm sáo ngữ AI: ${AI_CLICHE_BLACKLIST.map((x) => `"${x}"`).join(', ')}.
4. CHỈ TRẢ VỀ JSON HỢP LỆ theo đúng schema được yêu cầu.`;

  const userPrompt = `Hãy biên tập 1 bài Blog Cẩm Nang Cưới hoàn chỉnh (800 – 1.200 từ) dựa trên dữ liệu thực tế sau:

=== TỪ KHÓA SEO MỤC TIÊU ===
- Từ khóa chính: "${primaryKeyword}"
- Từ khóa bổ trợ: ${selectedKeywords.map((k) => `"${k}"`).join(', ')}
- Góc tiếp cận biên tập: ${chosenAngle.angle}
- Chuyên mục gợi ý: "${chosenAngle.category}"

=== 30 TIÊU ĐỀ ĐÃ CÓ (TUYỆT ĐỐI KHÔNG LẶP Ý TƯỞNG) ===
${forbiddenTitles.length > 0 ? forbiddenTitles.map((t, i) => `${i + 1}. ${t}`).join('\n') : '(Chưa có bài viết trước đó)'}

=== CHẤT LIỆU CHUYÊN MÔN TỪ KNOWLEDGE CHUNKS (${sampledChunks.length} CHUNKS) ===
${sampledChunks.length > 0 ? sampledChunks.map((c, i) => `• ${i + 1}. ${c}`).join('\n') : '• Chia sẻ từ kinh nghiệm thực chiến chụp ảnh cưới cao cấp & phóng sự cưới của đội ngũ PlusMoments.'}

=== HÌNH ẢNH THẬT TỪ ALBUM PLUSMOMENTS CẦN CHÈN XEN KẼ TRONG BÀI ===
${inlinePhotos
  .map(
    (p, idx) =>
      `${idx + 1}. URL: ${p.url}
   - Album: "${p.albumTitle}" (Cặp đôi: ${p.coupleNames} | Concept: ${p.concept} | Địa điểm: ${p.location})
   - Gợi ý Alt SEO: "${p.alt}"
   - Ngữ cảnh ảnh: "${p.caption}"`
  )
  .join('\n')}

=== ĐỊNH DẠNG JSON TRẢ VỀ BẮT BUỘC ===
{
  "title": "Tiêu đề SEO hấp dẫn dưới 65 ký tự, chứa từ khóa chính",
  "slug": "slug-tieng-viet-khong-dau-gan-tu-khoa",
  "summary": "Đoạn Sapo dẫn dắt 2–3 câu giàu cảm xúc",
  "metaTitle": "Meta Title chuẩn SEO dưới 65 ký tự",
  "metaDescription": "Meta Description chuẩn SEO 130–155 ký tự",
  "category": "${chosenAngle.category}",
  "keywords": ["${primaryKeyword}", "từ khóa liên quan 2", "từ khóa liên quan 3", "từ khóa liên quan 4"],
  "readingMinutes": 6,
  "content": "Nội dung bài Blog Markdown đầy đủ 800–1200 từ gồm các thẻ ## H2, ### H3, hình ảnh ![alt](url) kèm *chú thích nghiêng*, và các liên kết nội bộ /bo-suu-tap, /bang-gia, /lien-he."
}`;

  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();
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
              temperature: 0.78,
              responseMimeType: 'application/json',
            },
          }),
          signal: AbortSignal.timeout(45000),
        });

        const raw = await res.json().catch(() => null);
        const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
        if (res.ok && textOut) {
          const obj = extractJsonObject(textOut);
          if (obj && typeof obj.title === 'string' && typeof obj.content === 'string' && obj.content.length > 400) {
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
  const rawSlug = slugifyVietnamese(String(parsed.slug || finalTitle)) || `cam-nang-cuoi-${dateStr}`;
  let finalSlug = rawSlug;
  const existingWithSlug = await prisma.blogPost.findUnique({ where: { slug: finalSlug }, select: { id: true } });
  if (existingWithSlug) {
    finalSlug = `${rawSlug}-${dateStr}-${Math.floor(100 + Math.random() * 900)}`;
  }

  const finalContent = ensureInlineImagesAndInternalLinks(
    String(parsed.content || ''),
    inlinePhotos,
    featuredAlbum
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

  const relatedAlbumIds = Array.from(new Set(chosenAlbums.map((a) => a.id).filter(Boolean)));

  const created = await prisma.blogPost.create({
    data: {
      title: finalTitle,
      slug: finalSlug,
      summary: String(parsed.summary || finalTitle).trim(),
      content: finalContent,
      coverImage: coverPhoto.url,
      author: 'PlusMoments Editorial Team',
      category: String(parsed.category || chosenAngle.category || 'Cẩm nang cưới').trim(),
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

  // 6. Revalidate Next.js cache, Sitemap.xml, llms.txt & ping Google Indexing API
  try {
    revalidateTag('blogs');
    revalidatePath('/blog');
    revalidatePath(`/blog/${created.slug}`);
    revalidatePath('/cam-nang-cuoi');
    revalidatePath(`/cam-nang-cuoi/${created.slug}`);
    revalidatePath('/sitemap.xml');
    await regenerateLlmsTxt().catch(() => {});
  } catch (err) {
    console.warn('[BLOG_AUTOPILOT] Revalidation warning:', err);
  }

  const publicUrl = `${baseUrl}/blog/${created.slug}`;
  let indexResult: Awaited<ReturnType<typeof requestGoogleUrlIndex>> | null = null;

  if (shouldPublish) {
    try {
      indexResult = await requestGoogleUrlIndex(publicUrl, baseUrl);
      await prisma.blogPost.update({
        where: { id: created.id },
        data: {
          indexStatus: indexResult.status,
          lastIndexedAt: indexResult.ok ? new Date() : null,
        },
      });
    } catch (err) {
      console.warn('[BLOG_AUTOPILOT] Google Indexing API ping warning:', err);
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
    chunksUsedCount: sampledChunks.length,
    inlineImagesCount: inlinePhotos.length,
    wordCount,
  };
}

/**
 * Daily cron runner for Blog SEO Auto-Pilot (1 editorial post / day)
 */
export async function runDailyBlogAutopilotTick(options?: {
  ignoreEnabledFlag?: boolean;
  ignoreScheduleTime?: boolean;
  forceGenerate?: boolean;
  autoPublishOverride?: boolean;
  customKeyword?: string;
}) {
  const config = await getOrCreateBlogAutoConfig();
  const { dateStr, startUtc, endUtc } = getVietnamDayBounds();

  if (!config.isEnabled && !options?.ignoreEnabledFlag && !options?.forceGenerate) {
    return {
      skipped: true,
      reason: 'Blog SEO Auto-Pilot đang tắt trong cấu hình.',
      vietnamDate: dateStr,
      generated: false,
    };
  }

  // Check if an auto-generated blog post already exists today (Vietnam time)
  if (!options?.forceGenerate) {
    const existingToday = await prisma.blogPost.findFirst({
      where: {
        isAutoGenerated: true,
        createdAt: { gte: startUtc, lte: endUtc },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, title: true, slug: true, published: true, publishedAt: true },
    });

    if (existingToday) {
      return {
        skipped: true,
        reason: `Hôm nay (${dateStr}) đã có bài Blog SEO tự động: "${existingToday.title}".`,
        vietnamDate: dateStr,
        generated: false,
        existingPost: existingToday,
      };
    }
  }

  // Check Vietnam publishTime (default 09:00)
  if (!options?.ignoreScheduleTime && !options?.forceGenerate) {
    const scheduledTime = buildVietnamScheduledDate(config.publishTime || '09:00', dateStr);
    if (Date.now() < scheduledTime.getTime()) {
      return {
        skipped: true,
        reason: `Chưa đến giờ đăng Blog hôm nay (${config.publishTime || '09:00'} giờ VN).`,
        vietnamDate: dateStr,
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
    generated: true,
    ...generated,
  };
}
