import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import {
  EDITORIAL_STYLES,
  pickEditorialStyle,
  weightedSampleChunks,
  WeightedChunkItem,
} from '@/lib/facebook-editorial-engine';

export const dynamic = 'force-dynamic';

export interface SeriesPhotoItem {
  url: string;
  slotIndex: number;
  slotRole: 'TOP_HERO_1' | 'TOP_HERO_2' | 'GRID_3' | 'GRID_4' | 'GRID_5' | 'EXTRA';
  slotLabel: string;
  reason: string;
  chunkTitle?: string | null;
}

export interface FacebookSeriesCluster {
  id: string;
  index: number; // 1-based
  themeTitle: string;
  semanticAngle: string;
  editorialStyleId: string;
  editorialStyleLabel: string;
  suggestedDate: string; // YYYY-MM-DD
  suggestedDateLabel: string; // e.g. "04/12/2026"
  images: string[];
  photoRoles: SeriesPhotoItem[];
  matchedChunks: string[];
  status: 'DRAFT' | 'PUBLISHED';
  postContent: string;
}

interface MediaMeta {
  url: string;
  originalIndex: number;
  chunkTitle: string;
  chunkGroup: string;
  aiContext: string;
  colorMood: string;
  tags: string[];
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait' | 'square';
  sceneKey: string;
}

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
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket) && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    } catch {}
  }
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    try {
      return JSON.parse(text.substring(firstBracket, lastBracket + 1));
    } catch {}
  }
  return null;
}

function inferSceneKey(chunkGroup: string, chunkTitle: string, aiContext: string, colorMood: string): string {
  if (chunkGroup.trim()) return chunkGroup.trim().toLowerCase();
  const text = `${chunkTitle} ${aiContext}`.toLowerCase();
  if (text.includes('gia tiên') || text.includes('nghi lễ') || text.includes('lễ đường') || text.includes('trao nhẫn')) {
    return 'ceremony';
  }
  if (text.includes('gia đình') || text.includes('bố mẹ') || text.includes('bạn thân') || text.includes('chúc phúc')) {
    return 'family-friends';
  }
  if (text.includes('cận cảnh') || text.includes('ánh mắt') || text.includes('nụ cười') || text.includes('hôn') || text.includes('siết tay')) {
    return 'intimate-emotion';
  }
  if (text.includes('chi tiết') || text.includes('hoa') || text.includes('nhẫn') || text.includes('phụ kiện')) {
    return 'micro-details';
  }
  if (text.includes('tiệc') || text.includes('sảnh') || text.includes('khiêu vũ') || text.includes('nâng ly') || text.includes('pháo')) {
    return 'celebration';
  }
  if (text.includes('toàn cảnh') || text.includes('kiến trúc') || text.includes('ngoại cảnh') || text.includes('hoàng hôn') || text.includes('cinematic')) {
    return 'cinematic-wide';
  }
  if (colorMood.trim()) return `mood-${colorMood.trim().toLowerCase().slice(0, 18)}`;
  return 'story-flow';
}

/**
 * Dynamic Variable Context-Based Clustering (5–8 photos per post, NEVER fixed equal 7-photo splits!)
 * - Respects real scene/context/colorMood boundaries when a scene naturally spans 5–8 photos
 * - Uses organic varied editorial rhythm (e.g., 5, 8, 6, 7, 5, 7, 8, 6...) when splitting larger chapters
 * - Guarantees 100% of photos assigned once, 0 duplicates, 0 dropped photos
 * - Naturally lands in 10–15 posts for 50–100+ photo albums
 */
function buildVariableContextClusters(orderedPool: MediaMeta[]): MediaMeta[][] {
  const N = orderedPool.length;
  if (N <= 8) return [orderedPool];
  if (N === 9) return [orderedPool];

  // Determine ideal target post count K in valid [ceil(N/8), floor(N/5)]
  const minK = Math.max(2, Math.ceil(N / 8));
  const maxK = Math.max(minK, Math.floor(N / 5));

  let targetK = Math.round(N / 6.4);
  if (N >= 50 && N <= 120) {
    const low = Math.max(minK, 10);
    const high = Math.min(maxK, 15);
    if (low <= high) {
      targetK = Math.min(high, Math.max(low, targetK));
    }
  }
  targetK = Math.min(maxK, Math.max(minK, targetK));

  // Organic varied cadence templates (5..8) so consecutive posts feel like curated chapters
  const cadencePatterns = [
    [5, 8, 6, 7, 5, 7, 8, 6, 5, 8, 6, 7, 5, 7, 6],
    [6, 8, 5, 7, 6, 8, 5, 7, 6, 5, 8, 7, 5, 8, 6],
    [5, 7, 8, 6, 5, 8, 7, 5, 6, 8, 5, 7, 8, 6, 5],
  ];
  const pattern = cadencePatterns[Math.floor(Math.random() * cadencePatterns.length)];

  const clusters: MediaMeta[][] = [];
  let cursor = 0;
  let prevSize = -1;

  for (let slot = 0; slot < targetK; slot++) {
    const remaining = N - cursor;
    const slotsLeft = targetK - slot;

    if (slotsLeft === 1) {
      clusters.push(orderedPool.slice(cursor));
      break;
    }

    // Feasibility bounds for THIS cluster so all remaining slots can stay within [5, 8]
    const minFeasible = Math.max(5, remaining - (slotsLeft - 1) * 8);
    const maxFeasible = Math.min(8, remaining - (slotsLeft - 1) * 5);

    if (minFeasible >= maxFeasible) {
      clusters.push(orderedPool.slice(cursor, cursor + minFeasible));
      cursor += minFeasible;
      prevSize = minFeasible;
      continue;
    }

    // 1. Check for a natural scene/context/orientation boundary inside [minFeasible, maxFeasible]
    let chosenSize: number | null = null;
    const startScene = orderedPool[cursor]?.sceneKey;
    const boundaryCandidates: number[] = [];

    for (let s = minFeasible; s <= maxFeasible; s++) {
      const lastInCluster = orderedPool[cursor + s - 1];
      const firstInNext = orderedPool[cursor + s];
      if (!lastInCluster || !firstInNext) continue;

      const sceneChanged =
        startScene !== 'story-flow' && lastInCluster.sceneKey !== firstInNext.sceneKey;
      const moodChanged =
        Boolean(lastInCluster.colorMood && firstInNext.colorMood) &&
        lastInCluster.colorMood !== firstInNext.colorMood;

      if (sceneChanged || moodChanged) {
        boundaryCandidates.push(s);
      }
    }

    if (boundaryCandidates.length > 0) {
      // Prefer a natural boundary whose size differs from the previous cluster's size
      chosenSize =
        boundaryCandidates.find((s) => s !== prevSize) ?? boundaryCandidates[0];
    }

    // 2. Otherwise use our organic varied editorial rhythm, avoiding flat repetition
    if (chosenSize === null) {
      const desired = pattern[slot % pattern.length];
      let clamped = Math.min(maxFeasible, Math.max(minFeasible, desired));

      // If clamped equals prevSize, nudge by +1 or -1 within [minFeasible, maxFeasible]
      if (clamped === prevSize) {
        const alternatives: number[] = [];
        for (let s = minFeasible; s <= maxFeasible; s++) {
          if (s !== prevSize) alternatives.push(s);
        }
        if (alternatives.length > 0) {
          // Pick closest alternative to desired
          alternatives.sort((a, b) => Math.abs(a - desired) - Math.abs(b - desired));
          clamped = alternatives[0];
        }
      }
      chosenSize = clamped;
    }

    clusters.push(orderedPool.slice(cursor, cursor + chosenSize));
    cursor += chosenSize;
    prevSize = chosenSize;
  }

  return clusters;
}

/**
 * Optimize photo ordering inside each 5–8 photo cluster for Facebook's 5-Photo Grid:
 * - #1, #2: Top 2 large hero frames (best landscape / wide / couple hero shots)
 * - #3, #4, #5: Bottom 3 square frames (intimate close-ups / emotional expressions / details)
 * - #6–#8: Expandable (+N) story continuation frames
 */
function optimizeFacebook5PhotoGrid(
  items: MediaMeta[],
  coverImage?: string | null
): { orderedUrls: string[]; photoRoles: SeriesPhotoItem[] } {
  if (items.length <= 2) {
    return {
      orderedUrls: items.map((i) => i.url),
      photoRoles: items.map((i, idx) => ({
        url: i.url,
        slotIndex: idx,
        slotRole: idx === 0 ? 'TOP_HERO_1' : 'TOP_HERO_2',
        slotLabel: idx === 0 ? '#1 Khung lớn trái' : '#2 Khung lớn phải',
        reason: 'Khung hình tiêu điểm mở đầu bài đăng Facebook',
        chunkTitle: i.chunkTitle || null,
      })),
    };
  }

  const scoreForTopHero = (item: MediaMeta): number => {
    let score = 0;
    const text = `${item.chunkTitle} ${item.aiContext} ${item.tags.join(' ')}`.toLowerCase();
    if (coverImage && item.url === coverImage) score += 50;
    if (item.width > 0 && item.height > 0) {
      const ratio = item.width / item.height;
      if (ratio >= 1.15 && ratio <= 1.85) score += 22;
      else if (ratio >= 0.72 && ratio <= 1.15) score += 12;
    }
    if (
      text.includes('toàn cảnh') ||
      text.includes('cô dâu chú rể') ||
      text.includes('hai bạn') ||
      text.includes('cinematic') ||
      text.includes('nổi bật')
    ) {
      score += 18;
    }
    if (item.originalIndex === 0) score += 10;
    return score;
  };

  const scoreForCloseUpSquare = (item: MediaMeta): number => {
    let score = 0;
    const text = `${item.chunkTitle} ${item.aiContext} ${item.tags.join(' ')}`.toLowerCase();
    if (
      text.includes('cận cảnh') ||
      text.includes('ánh mắt') ||
      text.includes('nụ cười') ||
      text.includes('hôn') ||
      text.includes('nhẫn') ||
      text.includes('hoa') ||
      text.includes('chi tiết') ||
      text.includes('cảm xúc')
    ) {
      score += 24;
    }
    if (item.width > 0 && item.height > 0) {
      const ratio = item.width / item.height;
      if (ratio >= 0.65 && ratio <= 1.25) score += 14;
    }
    return score;
  };

  const remaining = [...items];
  remaining.sort((a, b) => scoreForTopHero(b) - scoreForTopHero(a) || a.originalIndex - b.originalIndex);
  const hero1 = remaining.shift()!;
  const hero2 = remaining.shift()!;

  remaining.sort(
    (a, b) => scoreForCloseUpSquare(b) - scoreForCloseUpSquare(a) || a.originalIndex - b.originalIndex
  );
  const gridSlots = remaining.splice(0, Math.min(3, remaining.length));

  remaining.sort((a, b) => a.originalIndex - b.originalIndex);
  const orderedItems = [hero1, hero2, ...gridSlots, ...remaining];

  const photoRoles: SeriesPhotoItem[] = orderedItems.map((item, idx) => {
    if (idx === 0) {
      return {
        url: item.url,
        slotIndex: 0,
        slotRole: 'TOP_HERO_1',
        slotLabel: '#1 Khung lớn trái',
        reason: 'Ảnh tiêu điểm #1 hiển thị khung lớn phía trên Facebook',
        chunkTitle: item.chunkTitle || null,
      };
    }
    if (idx === 1) {
      return {
        url: item.url,
        slotIndex: 1,
        slotRole: 'TOP_HERO_2',
        slotLabel: '#2 Khung lớn phải',
        reason: 'Ảnh tiêu điểm #2 cân đối khung lớn phía trên Facebook',
        chunkTitle: item.chunkTitle || null,
      };
    }
    if (idx >= 2 && idx <= 4) {
      return {
        url: item.url,
        slotIndex: idx,
        slotRole: idx === 2 ? 'GRID_3' : idx === 3 ? 'GRID_4' : 'GRID_5',
        slotLabel: `#${idx + 1} Ô vuông dưới`,
        reason: 'Cận cảnh cảm xúc & chi tiết nổi bật cho hàng 3 ô vuông phía dưới',
        chunkTitle: item.chunkTitle || null,
      };
    }
    return {
      url: item.url,
      slotIndex: idx,
      slotRole: 'EXTRA',
      slotLabel: `#${idx + 1} Ảnh mở rộng (+N)`,
      reason: 'Mạch kể chuyện nối tiếp khi khách bấm xem thêm trên Facebook',
      chunkTitle: item.chunkTitle || null,
    };
  });

  return {
    orderedUrls: orderedItems.map((i) => i.url),
    photoRoles,
  };
}

function formatDateOffset(daysFromNow: number): { iso: string; label: string } {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return {
    iso: `${yyyy}-${mm}-${dd}`,
    label: `${dd}/${mm}/${yyyy}`,
  };
}

// Attire-neutral, deeply varied creative angles (zero cliché, works with any real wedding scene)
const CREATIVE_STORY_CHAPTERS = [
  { title: 'Khung Hình Mở Màn & Nhịp Đập Đầu Tiên', angle: 'Kể từ góc nhìn người cầm máy về giây phút mở đầu đầy hứng khởi của buổi chụp.' },
  { title: 'Cái Siết Tay Nhẹ & Ánh Nhìn Không Lời', angle: 'Xoay quanh những chi tiết vi mô đầy trìu mến giữa hai nhân vật chính.' },
  { title: 'Nơi Nụ Cười Tự Nhiên Nhất Được Giữ Lại', angle: 'Tôn vinh tinh thần phóng khoáng, thoải mái không gượng gạo tạo dáng.' },
  { title: 'Bản Giao Hưởng Của Ánh Sáng & Chuyển Động', angle: 'Tập trung vào cách ánh sáng thực tế tôn lên thần thái và đường nét cảm xúc.' },
  { title: 'Những Người Thương Yêu Trong Ngày Chung Đôi', angle: 'Ghi lại những cái ôm, lời chúc phúc và ánh mắt tự hào từ gia đình, bạn bè.' },
  { title: 'Lặng Im Một Nhịp Để Nghe Trái Tim Lên Tiếng', angle: 'Một đoạn tự sự ngắn lắng đọng về sự bình yên khi tìm thấy đúng người.' },
  { title: 'Khoảnh Khắc Vỡ Òa Không Có Trong Kịch Bản', angle: 'Nhấn mạnh năng lượng sống động và niềm vui bùng nổ bất ngờ trong cụm ảnh.' },
  { title: 'Chân Dung Thanh Xuân Rạng Rỡ Nhất', angle: 'Chậm rãi ngắm nhìn thần thái tự tin và vẻ đẹp rạng ngời của cô dâu chú rể.' },
  { title: 'Từng Chi Tiết Nhỏ Viết Nên Câu Chuyện Lớn', angle: 'Góc máy cận cảnh những chi tiết tinh tế gắn liền với kỷ niệm ngày cưới.' },
  { title: 'Nhịp Điệu Điện Ảnh Giữa Đời Thực', angle: 'Cách PlusMoments biến những bước đi bình dị thành thước phim giàu chiều sâu.' },
  { title: 'Bức Thư Gửi Cho Hai Bạn Của Mười Năm Sau', angle: 'Giá trị của bức ảnh cưới chân thật: càng lùi xa thời gian, cảm xúc càng rõ nét.' },
  { title: 'Khi Cảm Xúc Dẫn Lối Cho Từng Góc Máy', angle: 'Chia sẻ câu chuyện hậu trường về sự ăn ý tự nhiên giữa cặp đôi và ekip.' },
  { title: 'Nét Tinh Giản Tạo Nên Dư Âm Dài Lâu', angle: 'Vẻ đẹp thanh lịch đến từ bố cục gọn gàng và biểu cảm chân thành.' },
  { title: 'Một Chương Mới Bắt Đầu Bằng Nụ Cười', angle: 'Khoảnh khắc hai người cùng hướng về phía trước với niềm hân hoan trọn vẹn.' },
  { title: 'Khép Lại Hành Trình Ảnh Đầy Cảm Hứng', angle: 'Tổng hòa dư âm đẹp nhất của bộ ảnh và lời mời hẹn tư vấn concept riêng.' },
];

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      albumId,
      slug,
      title,
      concept,
      category,
      coupleNames,
      location,
      summary,
      description,
      coverImage,
      images = [],
    } = body;

    // 1. Collect all unique album images
    const allUrls: string[] = [];
    const pushUrl = (u?: string | null) => {
      if (u && typeof u === 'string' && u.trim() && !allUrls.includes(u.trim())) {
        allUrls.push(u.trim());
      }
    };

    pushUrl(coverImage);
    if (Array.isArray(images)) {
      images.forEach((item: any) => pushUrl(typeof item === 'string' ? item : item?.url));
    }

    let albumInDb: any = null;
    if (albumId || slug) {
      albumInDb = await prisma.album.findFirst({
        where: {
          OR: [albumId ? { id: albumId } : undefined, slug ? { slug } : undefined].filter(Boolean) as any,
        },
        include: {
          media: { orderBy: { orderIndex: 'asc' } },
        },
      });
      if (albumInDb?.coverImage) pushUrl(albumInDb.coverImage);
      if (Array.isArray(albumInDb?.media)) {
        albumInDb.media.forEach((m: any) => pushUrl(m.url));
      }
    }

    if (allUrls.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Album chưa có hình ảnh nào để chia chuỗi bài đăng.' },
        { status: 400 }
      );
    }

    // 2. Fetch Knowledge Chunks & Studio Editorial Context from Prisma
    const [mediaFiles, generalChunks, testimonials, setting] = await Promise.all([
      prisma.mediaFile.findMany({
        where: { url: { in: allUrls } },
        select: {
          url: true,
          chunkTitle: true,
          chunkGroup: true,
          aiContext: true,
          aiContextChunk: true,
          width: true,
          height: true,
        },
      }),
      prisma.mediaFile.findMany({
        where: { chunkStatus: 'CHUNKED', aiContext: { not: null } },
        select: { chunkTitle: true, chunkGroup: true, aiContext: true },
        take: 30,
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.testimonial.findMany({
        where: { published: true },
        select: { coupleNames: true, quote: true },
        take: 8,
      }),
      prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    ]);

    const mediaMap = new Map<string, (typeof mediaFiles)[0]>();
    mediaFiles.forEach((m) => mediaMap.set(m.url, m));

    const effectiveTitle = title || albumInDb?.title || 'Bộ Sưu Tập Cưới';
    const effectiveConcept = concept || category || albumInDb?.concept || 'Chụp Ảnh Cưới Cao Cấp';
    const effectiveCouple = coupleNames || albumInDb?.coupleNames || 'Cô Dâu & Chú Rể';
    const effectiveLocation = location || albumInDb?.location || 'PlusMoments Studio';

    // 3. Build MediaMeta for every photo
    const metaList: MediaMeta[] = allUrls.map((url, originalIndex) => {
      const mf = mediaMap.get(url);
      const chunkObj = (mf?.aiContextChunk || {}) as any;
      const chunkTitle = mf?.chunkTitle || chunkObj?.mainSubject || '';
      const chunkGroup = mf?.chunkGroup || '';
      const aiContext = mf?.aiContext || chunkObj?.visualDescription || '';
      const colorMood = typeof chunkObj?.colorMood === 'string' ? chunkObj.colorMood : '';
      const tags: string[] = Array.isArray(chunkObj?.tags) ? chunkObj.tags : [];
      const width = mf?.width || 0;
      const height = mf?.height || 0;
      const orientation: 'landscape' | 'portrait' | 'square' =
        width > 0 && height > 0
          ? width > height * 1.12
            ? 'landscape'
            : height > width * 1.12
            ? 'portrait'
            : 'square'
          : 'landscape';

      const sceneKey = inferSceneKey(chunkGroup, chunkTitle, aiContext, colorMood);

      return {
        url,
        originalIndex,
        chunkTitle,
        chunkGroup,
        aiContext,
        colorMood,
        tags,
        width,
        height,
        orientation,
        sceneKey,
      };
    });

    // 4. Dynamic Context-Based Photo Clustering (5–8 photos variable, NEVER equal fixed 7 photos)
    const hasRichChunks =
      metaList.filter((m) => m.chunkTitle || m.aiContext).length >= Math.min(4, metaList.length);

    let orderedPool: MediaMeta[];
    if (hasRichChunks) {
      const sceneOrder = new Map<string, number>();
      metaList.forEach((m) => {
        if (!sceneOrder.has(m.sceneKey)) {
          sceneOrder.set(m.sceneKey, m.originalIndex);
        }
      });
      orderedPool = [...metaList].sort((a, b) => {
        const orderA = sceneOrder.get(a.sceneKey) ?? 9999;
        const orderB = sceneOrder.get(b.sceneKey) ?? 9999;
        if (orderA !== orderB) return orderA - orderB;
        return a.originalIndex - b.originalIndex;
      });
    } else {
      orderedPool = [...metaList];
    }

    const rawClusters = buildVariableContextClusters(orderedPool);
    const K = rawClusters.length;

    // 5. Build shared brand/editorial Knowledge Chunk pool for weighted random sampling per post
    const sharedBrandChunkPool: WeightedChunkItem[] = [];
    if (setting?.brandBio) {
      sharedBrandChunkPool.push({
        text: `Triết lý PlusMoments: ${setting.brandBio}`,
        weight: 5,
      });
    }
    if (albumInDb?.seoArticle) {
      const paras = String(albumInDb.seoArticle)
        .split(/\n+/)
        .map((p) => p.replace(/^#+\s*/, '').trim())
        .filter((p) => p.length > 40);
      paras.slice(0, 6).forEach((p) => {
        sharedBrandChunkPool.push({ text: p.slice(0, 200), weight: 4 });
      });
    }
    testimonials.forEach((t) => {
      if (t.quote && t.quote.trim().length > 20) {
        sharedBrandChunkPool.push({
          text: `Cảm nhận cặp đôi ${t.coupleNames || ''}: "${t.quote.trim().slice(0, 140)}"`,
          weight: 2.5,
        });
      }
    });
    generalChunks.forEach((gc) => {
      const text = [gc.chunkTitle || gc.chunkGroup, gc.aiContext].filter(Boolean).join(': ').trim();
      if (text.length > 10) {
        sharedBrandChunkPool.push({ text: text.slice(0, 180), weight: 1.8 });
      }
    });

    // 6. Optimize 5-Photo Facebook Grid & pick distinct Editorial Style + randomized 3–5 chunks per cluster
    const optimizedClusters = rawClusters.map((items, idx) => {
      const { orderedUrls, photoRoles } = optimizeFacebook5PhotoGrid(
        items,
        coverImage || albumInDb?.coverImage
      );

      const editorialStyle = pickEditorialStyle(idx + 1);

      const clusterPool: WeightedChunkItem[] = [
        ...items
          .map((m) => ({
            text: [m.chunkTitle, m.aiContext].filter(Boolean).join(': ').trim(),
            weight: 8,
          }))
          .filter((c) => c.text.length > 4),
        ...sharedBrandChunkPool,
      ];

      const sampledChunks = weightedSampleChunks(clusterPool, 3, 5);

      return {
        index: idx + 1,
        items,
        editorialStyle,
        orderedUrls,
        photoRoles,
        sampledChunks,
      };
    });

    // 7. Ask Gemini AI to craft completely distinct editorial themes & angles (temperature: 0.85)
    let aiThemes: Array<{ themeTitle: string; semanticAngle: string }> = [];

    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
    if (apiKey) {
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

      const clusterBriefs = optimizedClusters
        .map((c) => {
          const snippetText =
            c.sampledChunks.length > 0
              ? c.sampledChunks.slice(0, 2).join(' | ')
              : `Diễn biến tự nhiên cụm ${c.index}/${K}`;
          return `- Bài #${c.index} (${c.orderedUrls.length} ảnh | Lối viết: ${c.editorialStyle.label}): ${snippetText}`;
        })
        .join('\n');

      const prompt = `Bạn là Creative Copywriter của PlusMoments Wedding Studio — biên tập nội dung Fanpage theo phong cách tạp chí cưới tinh tế, tự nhiên như người thật viết tay.
Album: "${effectiveTitle}" — Cặp đôi: ${effectiveCouple} — Concept: ${effectiveConcept} — Địa điểm: ${effectiveLocation}.
Chúng tôi đã chia album thành ${K} bài đăng có số lượng ảnh biến thiên tự nhiên (5–8 ảnh/bài) đăng rải rác 2–3 tuần.

DANH SÁCH CÁC CỤM BÀI:
${clusterBriefs}

QUY TẮC BẮT BUỘC:
1. Mỗi bài từ #1 đến #${K} phải có tên chủ đề ("themeTitle") và góc khai thác ("semanticAngle") HOÀN TOÀN KHÁC NHAU — tuyệt đối không lặp ý giữa 2 bài liên tiếp.
2. Không áp đặt hay tự bịa chi tiết trang phục không chắc chắn; tập trung vào cảm xúc, ánh mắt, cử chỉ, ánh sáng, không gian và mạch câu chuyện của từng cụm.
3. Tránh mọi sáo ngữ AI như "Trong không gian ấm cúng", "Ánh sáng dịu nhẹ lan tỏa", "Không cần phô trương", "Từng nhịp thở".
4. Tuyệt đối không nhắc giá tiền số.
5. Trả về DUY NHẤT JSON dạng:
{
  "clusters": [
    { "index": 1, "themeTitle": "Tên chủ đề ngắn gọn 5-10 từ giàu sức gợi", "semanticAngle": "1 câu mô tả góc nhìn cảm xúc/hình ảnh riêng biệt của bài này" }
  ]
}
Mảng "clusters" phải có đúng ${K} phần tử.`;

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
                temperature: 0.85,
                maxOutputTokens: 2048,
                responseMimeType: 'application/json',
              },
            }),
            signal: AbortSignal.timeout(15000),
          });

          const raw = await res.json().catch(() => null);
          const textOut = raw?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const parsed = extractJson(textOut);
          const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.clusters) ? parsed.clusters : [];
          if (arr.length > 0) {
            aiThemes = arr.map((item: any) => ({
              themeTitle: String(item?.themeTitle || '').replace(/^Bài\s*#?\d+\s*[:\-–]\s*/i, '').trim(),
              semanticAngle: String(item?.semanticAngle || '').trim(),
            }));
            break;
          }
        } catch (err: any) {
          console.warn(`[FB_SERIES_GEMINI] Model ${modelName} failed:`, err?.message);
        }
      }
    }

    // 8. Assemble final series with 2-day spacing schedule
    const series: FacebookSeriesCluster[] = optimizedClusters.map((c, idx) => {
      const fbTheme = CREATIVE_STORY_CHAPTERS[idx % CREATIVE_STORY_CHAPTERS.length];
      const aiTheme = aiThemes[idx];
      const dateInfo = formatDateOffset(idx * 2);

      return {
        id: `post-${idx + 1}`,
        index: idx + 1,
        themeTitle: (aiTheme?.themeTitle || fbTheme.title).trim(),
        semanticAngle: (aiTheme?.semanticAngle || fbTheme.angle).trim(),
        editorialStyleId: c.editorialStyle.id,
        editorialStyleLabel: c.editorialStyle.label,
        suggestedDate: dateInfo.iso,
        suggestedDateLabel: dateInfo.label,
        images: c.orderedUrls,
        photoRoles: c.photoRoles,
        matchedChunks: c.sampledChunks,
        status: 'DRAFT',
        postContent: '',
      };
    });

    return NextResponse.json({
      success: true,
      totalPhotos: allUrls.length,
      totalPosts: series.length,
      photoCountDistribution: series.map((s) => s.images.length),
      chunksFoundCount: mediaFiles.length + generalChunks.length,
      editorialStylesCount: EDITORIAL_STYLES.length,
      series,
    });
  } catch (error: any) {
    console.error('[GENERATE_FACEBOOK_SERIES_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi chia chuỗi bài đăng Facebook.' },
      { status: 500 }
    );
  }
}
