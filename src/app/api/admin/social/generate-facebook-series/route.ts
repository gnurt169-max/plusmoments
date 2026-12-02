import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import {
  AttireContext,
  classifyAttireContext,
  getAttireDisplayLabel,
  hasAttireHallucination,
  isChunkAllowedForAttire,
} from '@/lib/facebook-attire-context';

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
  attireContext: AttireContext;
  attireLabel: string;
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
  tags: string[];
  width: number;
  height: number;
  semanticBucket: string;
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

function detectSemanticBucket(text: string): string {
  const lower = text.toLowerCase();
  if (
    lower.includes('gia tiên') ||
    lower.includes('vu quy') ||
    lower.includes('bê tráp') ||
    lower.includes('mâm quả') ||
    lower.includes('rước dâu') ||
    lower.includes('lễ đính hôn') ||
    lower.includes('nghi lễ')
  ) {
    return 'nghi-le-gia-tien';
  }
  if (lower.includes('áo dài') || lower.includes('mấn') || lower.includes('truyền thống')) {
    return 'ao-dai-truyen-thong';
  }
  if (
    lower.includes('gia đình') ||
    lower.includes('bố mẹ') ||
    lower.includes('ba mẹ') ||
    lower.includes('bạn thân') ||
    lower.includes('phù dâu') ||
    lower.includes('phù rể') ||
    lower.includes('chúc phúc') ||
    lower.includes('người thân')
  ) {
    return 'gia-dinh-ban-than';
  }
  if (
    lower.includes('nhẫn') ||
    lower.includes('hoa cưới') ||
    lower.includes('hoa cầm tay') ||
    lower.includes('phụ kiện') ||
    lower.includes('giày') ||
    lower.includes('chi tiết') ||
    lower.includes('voan')
  ) {
    return 'chi-tiet-phu-kien';
  }
  if (
    lower.includes('cận cảnh') ||
    lower.includes('ánh mắt') ||
    lower.includes('nụ cười') ||
    lower.includes('hôn') ||
    lower.includes('tình tứ') ||
    lower.includes('chân dung')
  ) {
    return 'can-canh-cam-xuc';
  }
  if (
    lower.includes('tiệc') ||
    lower.includes('sảnh') ||
    lower.includes('rượu') ||
    lower.includes('khiêu vũ') ||
    lower.includes('first dance') ||
    lower.includes('pháo') ||
    lower.includes('sân khấu')
  ) {
    return 'tiec-cuoi-vo-oa';
  }
  if (
    lower.includes('kiến trúc') ||
    lower.includes('toàn cảnh') ||
    lower.includes('ngoại cảnh') ||
    lower.includes('hoàng hôn') ||
    lower.includes('biển') ||
    lower.includes('rừng') ||
    lower.includes('cinematic') ||
    lower.includes('điện ảnh')
  ) {
    return 'cinematic-toan-canh';
  }
  return 'khac';
}

/**
 * Determine optimal number of posts K for N images so each post has 5–8 photos
 * (targeting 10–15 posts for 50–100+ photo albums)
 */
function computeOptimalClusterCount(totalPhotos: number, preferredSize = 6): number {
  if (totalPhotos <= 8) return 1;
  if (totalPhotos < 10) return 1; // Cannot split into 2 posts of >= 5 each

  const minK = Math.max(1, Math.ceil(totalPhotos / 8));
  const maxK = Math.max(1, Math.floor(totalPhotos / 5));

  if (minK > maxK) {
    // e.g. 9 photos -> 1 post or 2 posts (5 + 4); prefer 1 post if <=9, else minK
    return totalPhotos <= 9 ? 1 : minK;
  }

  let targetK = Math.round(totalPhotos / Math.min(8, Math.max(5, preferredSize)));
  // For large albums (50-100+ photos), naturally bias into 10-15 range when possible
  if (totalPhotos >= 50 && totalPhotos <= 120) {
    const idealLow = Math.max(minK, 10);
    const idealHigh = Math.min(maxK, 15);
    if (idealLow <= idealHigh) {
      targetK = Math.min(idealHigh, Math.max(idealLow, targetK));
    }
  }

  return Math.min(maxK, Math.max(minK, targetK));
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
        slotLabel: idx === 0 ? '#1 Khung lớn trên' : '#2 Khung lớn trên',
        reason: 'Khung hình tiêu điểm mở đầu bài đăng Facebook',
        chunkTitle: i.chunkTitle || null,
      })),
    };
  }

  const scoreForTopHero = (item: MediaMeta): number => {
    let score = 0;
    const text = `${item.chunkTitle} ${item.aiContext} ${item.tags.join(' ')}`.toLowerCase();
    if (coverImage && item.url === coverImage) score += 50;
    // Prefer landscape or balanced ratio for top 2 horizontal/large slots on Facebook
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
      text.includes('nổi bật') ||
      text.includes('bìa')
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
      text.includes('cảm xúc') ||
      text.includes('tình tứ')
    ) {
      score += 24;
    }
    if (item.width > 0 && item.height > 0) {
      const ratio = item.width / item.height;
      // Square or gentle portrait fits Facebook bottom 3 square tiles nicely
      if (ratio >= 0.65 && ratio <= 1.25) score += 14;
    }
    return score;
  };

  const remaining = [...items];

  // Pick Top #1 and Top #2 (largest hero impact)
  remaining.sort((a, b) => scoreForTopHero(b) - scoreForTopHero(a) || a.originalIndex - b.originalIndex);
  const hero1 = remaining.shift()!;
  const hero2 = remaining.shift()!;

  // Pick #3, #4, #5 (emotional close-ups & details for bottom 3 square slots)
  remaining.sort(
    (a, b) => scoreForCloseUpSquare(b) - scoreForCloseUpSquare(a) || a.originalIndex - b.originalIndex
  );
  const gridSlots = remaining.splice(0, Math.min(3, remaining.length));

  // Remaining (#6..#8) keep chronological narrative flow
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

const DEFAULT_EDITORIAL_THEMES_TRADITIONAL = [
  { title: 'Nét Duyên Áo Dài & Nghi Lễ Gia Tiên', angle: 'Tôn vinh vẻ đẹp truyền thống, sắc áo dài duyên dáng và không khí trang trọng thiêng liêng ngày Vu Quy.' },
  { title: 'Ánh Mắt Tình Tự & Cảm Xúc Thuần Khiết', angle: 'Khai thác những ánh nhìn trao nhau dịu dàng, nụ cười hạnh phúc tự nhiên của hai bạn.' },
  { title: 'Khoảnh Khắc Rạng Rỡ Bên Gia Đình & Người Thân', angle: 'Lưu giữ cái ôm ấm áp, lời chúc phúc thiêng liêng từ đấng sinh thành và bạn thân.' },
  { title: 'Nghệ Thuật Ánh Sáng & Chất Điện Ảnh Cinematic', angle: 'Nhấn mạnh bố cục tạp chí, ánh sáng tự nhiên và sắc màu điện ảnh sang trọng.' },
  { title: 'Từng Chi Tiết Nhỏ Dệt Nên Ngày Trọng Đại', angle: 'Cận cảnh hoa cưới, mâm quả, nhẫn cưới và những cử chỉ chăm chút tinh tế.' },
  { title: 'Hành Trình Rước Dâu & Niềm Vui Vỡ Òa', angle: 'Nhịp điệu phóng sự chân thực theo từng bước chân hân hoan trong ngày chung đôi.' },
  { title: 'Vẻ Đẹp Thanh Lịch Vượt Thời Gian', angle: 'Tập trung vào thần thái tự tin, phong thái tinh tế và nét đẹp không bị phai mờ theo năm tháng.' },
  { title: 'Lời Hẹn Ước Trăm Năm Giữa Không Gian Ấm Cúng', angle: 'Khắc họa khoảnh khắc trao nhẫn, lời thề nguyện và niềm hạnh phúc trọn vẹn.' },
  { title: 'Góc Nhìn Phóng Sự Tự Nhiên Không Kịch Bản', angle: 'Những khung hình bắt trọn cảm xúc thật mà không cần tạo dáng gượng gạo.' },
  { title: 'Sắc Màu Hạnh Phúc & Dư Âm Ngọt Ngào', angle: 'Những khoảnh khắc tương tác đầy năng lượng tích cực, tràn ngập tiếng cười.' },
  { title: 'Chân Dung Cô Dâu Duyên Dáng Ngày Trọng Đại', angle: 'Tôn vinh vẻ đẹp rạng ngời, dịu dàng và khí chất riêng của cô dâu.' },
  { title: 'Đồng Hành Cùng Nhau Bước Vào Chương Mới', angle: 'Cái nắm tay siết chặt khởi đầu hành trình hôn nhân viên mãn.' },
  { title: 'Bản Giao Hưởng Cảm Xúc Trong Từng Khung Hình', angle: 'Kết nối nhịp nhàng giữa góc rộng không gian và cận cảnh biểu cảm tinh tế.' },
  { title: 'Ký Ức Vô Giá Dành Cho Mười Năm Sau Nhìn Lại', angle: 'Giá trị lưu giữ ký ức bền vững mà PlusMoments gửi gắm qua từng thước ảnh.' },
  { title: 'Khép Lại Hành Trình Yêu Đầy Cảm Hứng', angle: 'Tổng hòa những khoảnh khắc đẹp nhất và lời mời cặp đôi thiết kế concept riêng.' },
];

const DEFAULT_EDITORIAL_THEMES_MODERN = [
  { title: 'Dấu Ấn Điện Ảnh & Concept Cưới Độc Bản', angle: 'Mở màn bằng những khung hình ấn tượng nhất, tôn vinh phong cách sang trọng và cá tính riêng của cặp đôi.' },
  { title: 'Ánh Mắt Tình Tự & Cảm Xúc Chân Thật', angle: 'Tập trung vào những khoảnh khắc tương tác ngọt ngào, ánh nhìn say đắm không gượng gạo.' },
  { title: 'Ngôn Ngữ Ánh Sáng & Bố Cục Tạp Chí Luxury', angle: 'Phân tích nghệ thuật xử lý ánh sáng, đường nét kiến trúc và thần thái chuẩn Editorial.' },
  { title: 'Nét Đẹp Trang Phục & Phụ Kiện Tinh Tế', angle: 'Tôn vinh phom dáng váy cưới/vest chỉn chu cùng hoa cưới và từng chi tiết được chăm chút.' },
  { title: 'Khoảnh Khắc Rạng Rỡ Bên Gia Đình & Bạn Thân', angle: 'Ghi lại những nụ cười chúc phúc, năng lượng ấm áp và gắn kết đầy yêu thương.' },
  { title: 'Chất Thơ Lãng Mạn Trong Từng Cái Nắm Tay', angle: 'Khắc họa sự dịu dàng, bình yên khi hai người đồng hành bên nhau.' },
  { title: 'Phong Thái Tự Nhiên — Đẹp Nhất Khi Là Chính Mình', angle: 'Tinh thần chụp ảnh cưới thoải mái, không áp lực tạo dáng tại PlusMoments Studio.' },
  { title: 'Góc Máy Phóng Sự Giàu Nhịp Điệu Cảm Xúc', angle: 'Bắt trọn từng chuyển động tự nhiên, từ nụ cười khẽ đến cái ôm siết chặt.' },
  { title: 'Chân Dung Cô Dâu & Chú Rể Đậm Chất Nghệ Thuật', angle: 'Những khung hình chân dung sắc nét, lưu giữ thanh xuân rạng ngời nhất.' },
  { title: 'Không Gian & Bối Cảnh Chạm Tới Rung Cảm', angle: 'Sự hòa quyện giữa trang phục, màu sắc không gian và tinh thần bộ ảnh.' },
  { title: 'Kể Chuyện Tình Yêu Bằng Từng Khung Hình', angle: 'Mỗi bức ảnh là một lát cắt cảm xúc chân thật tạo nên cuốn phim kỷ niệm.' },
  { title: 'Sự Tinh Giản Tạo Nên Đẳng Cấp Bền Vững', angle: 'Phong cách Minimalist thanh lịch giúp bộ ảnh luôn đẹp vượt thời gian.' },
  { title: 'Khoảnh Khắc Vỡ Òa & Dư Âm Hạnh Phúc', angle: 'Những giây phút thăng hoa cảm xúc trọn vẹn nhất trong suốt buổi chụp.' },
  { title: 'Hậu Trường Tận Tâm & Trải Nghiệm Chụp Riêng Biệt', angle: 'Chia sẻ cảm giác thư thái khi được ekip PlusMoments đồng hành chăm chút từng chi tiết.' },
  { title: 'Khép Lại Bộ Sưu Tập — Khởi Đầu Hành Trình Mới', angle: 'Điểm lại dư âm đẹp nhất và lời mời tư vấn thiết kế bộ ảnh riêng cho hai bạn.' },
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
      targetPhotosPerPost = 6,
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

    // 2. Fetch Knowledge Chunks from Prisma (MediaFile visual chunks + Brand/Concept context)
    const [mediaFiles, generalChunks, setting] = await Promise.all([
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
        take: 25,
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    ]);

    const mediaMap = new Map<string, (typeof mediaFiles)[0]>();
    mediaFiles.forEach((m) => mediaMap.set(m.url, m));

    const effectiveTitle = title || albumInDb?.title || 'Bộ Sưu Tập Cưới';
    const effectiveConcept = concept || category || albumInDb?.concept || 'Chụp Ảnh Cưới Cao Cấp';
    const effectiveCouple = coupleNames || albumInDb?.coupleNames || 'Cô Dâu & Chú Rể';
    const effectiveLocation = location || albumInDb?.location || 'PlusMoments Studio';
    const effectiveStory = summary || description || albumInDb?.description || '';

    // 3. Build MediaMeta for every photo
    const metaList: MediaMeta[] = allUrls.map((url, originalIndex) => {
      const mf = mediaMap.get(url);
      const chunkObj = (mf?.aiContextChunk || {}) as any;
      const chunkTitle = mf?.chunkTitle || chunkObj?.mainSubject || '';
      const chunkGroup = mf?.chunkGroup || '';
      const aiContext = mf?.aiContext || chunkObj?.visualDescription || '';
      const tags: string[] = Array.isArray(chunkObj?.tags) ? chunkObj.tags : [];
      const semanticBucket =
        chunkGroup ||
        detectSemanticBucket(`${chunkTitle} ${aiContext} ${tags.join(' ')}`);

      return {
        url,
        originalIndex,
        chunkTitle,
        chunkGroup,
        aiContext,
        tags,
        width: mf?.width || 0,
        height: mf?.height || 0,
        semanticBucket,
      };
    });

    // 4. Semantic Photo Clustering into K clusters (each 5–8 photos, 0 duplicates, 0 dropped)
    const K = computeOptimalClusterCount(metaList.length, Number(targetPhotosPerPost) || 6);
    const hasRichChunks = metaList.filter((m) => m.chunkTitle || m.aiContext).length >= Math.min(4, metaList.length);

    let orderedPool: MediaMeta[];
    if (hasRichChunks) {
      // Group photos by semantic bucket (preserving each bucket's earliest appearance order in album)
      const bucketOrder = new Map<string, number>();
      metaList.forEach((m) => {
        if (!bucketOrder.has(m.semanticBucket)) {
          bucketOrder.set(m.semanticBucket, m.originalIndex);
        }
      });
      orderedPool = [...metaList].sort((a, b) => {
        const orderA = bucketOrder.get(a.semanticBucket) ?? 9999;
        const orderB = bucketOrder.get(b.semanticBucket) ?? 9999;
        if (orderA !== orderB) return orderA - orderB;
        return a.originalIndex - b.originalIndex;
      });
    } else {
      // Preserve natural album chronological story flow
      orderedPool = [...metaList];
    }

    // Partition into K balanced clusters of 5–8 photos each
    const baseSize = Math.floor(orderedPool.length / K);
    const remainder = orderedPool.length % K;
    const rawClusters: MediaMeta[][] = [];
    let cursor = 0;

    for (let i = 0; i < K; i++) {
      const size = baseSize + (i < remainder ? 1 : 0);
      rawClusters.push(orderedPool.slice(cursor, cursor + size));
      cursor += size;
    }

    // 5. Optimize 5-Photo Facebook Grid & classify attireContext PER CLUSTER (zero cross-contamination)
    const optimizedClusters = rawClusters.map((items, idx) => {
      const { orderedUrls, photoRoles } = optimizeFacebook5PhotoGrid(
        items,
        coverImage || albumInDb?.coverImage
      );

      const clusterRawText = items
        .map((m) => `${m.chunkTitle} ${m.chunkGroup} ${m.aiContext} ${m.tags.join(' ')}`)
        .join(' ');

      const attireContext: AttireContext = classifyAttireContext({
        clusterPhotosText: clusterRawText,
        albumTitle: effectiveTitle,
        albumConcept: effectiveConcept,
        albumDescription: effectiveStory,
      });

      // Extract real Knowledge Chunks belonging strictly to photos in THIS cluster & matching attireContext
      const clusterChunkSnippets = Array.from(
        new Set(
          items
            .map((m) => [m.chunkTitle, m.aiContext].filter(Boolean).join(': '))
            .filter((s) => s.length > 3 && isChunkAllowedForAttire(s, attireContext))
        )
      ).slice(0, 6);

      return {
        index: idx + 1,
        items,
        attireContext,
        attireLabel: getAttireDisplayLabel(attireContext),
        orderedUrls,
        photoRoles,
        clusterChunkSnippets,
      };
    });

    // 6. Generate Unique Semantic Theme Titles & Storytelling Angles via Gemini AI (with attire-safe fallback)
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
            c.clusterChunkSnippets.length > 0
              ? c.clusterChunkSnippets.slice(0, 3).join(' | ')
              : `Cụm ${c.index}/${K} (${c.orderedUrls.length} ảnh)`;
          return `- Bài #${c.index} (${c.orderedUrls.length} ảnh | TRANG PHỤC BẮT BUỘC: ${c.attireLabel}): ${snippetText}`;
        })
        .join('\n');

      // Only pass general chunks that don't inject áo dài if all clusters are GOWN_SUIT
      const hasAnyAoDaiCluster = optimizedClusters.some((c) => c.attireContext === 'AO_DAI_TRADITIONAL');
      const filteredGeneralChunks = hasAnyAoDaiCluster
        ? generalChunks
        : generalChunks.filter((gc) =>
            isChunkAllowedForAttire(`${gc.chunkTitle || ''} ${gc.aiContext || ''}`, 'GOWN_SUIT')
          );

      const dbKnowledgeContext = filteredGeneralChunks
        .slice(0, 8)
        .map((gc) => `• ${gc.chunkTitle || gc.chunkGroup || 'Chunk'}: ${(gc.aiContext || '').slice(0, 140)}`)
        .join('\n');

      const prompt = `Bạn là Giám đốc Nội dung Fanpage của PlusMoments Wedding Studio (Luxury, Minimalist, Cinematic Art).
Chúng tôi đang chia album cưới "${effectiveTitle}" (Cặp đôi: ${effectiveCouple}, Concept: ${effectiveConcept}, Địa điểm: ${effectiveLocation}) thành đúng ${K} bài đăng Fanpage Facebook bền vững rải rác trong 2–3 tuần (mỗi bài 5–8 ảnh).

THÔNG TIN CÁC CỤM ẢNH ĐÃ GOM (KÈM TRANG PHỤC THỰC TẾ CỦA TỪNG CỤM):
${clusterBriefs}

KNOWLEDGE CHUNKS ĐÃ LỌC TỪ HỆ THỐNG:
${dbKnowledgeContext || '(Sử dụng thông tin concept chính thức của album)'}

QUY TẮC BẮT BUỘC:
1. Đặt tên chủ đề ("themeTitle") và góc khai thác ngữ nghĩa ("semanticAngle") RIÊNG BIỆT, KHÔNG TRÙNG LẶP cho từng bài từ Bài #1 đến Bài #${K}.
2. LUẬT CẤM TRANG PHỤC TUYỆT ĐỐI:
   - Với các bài có nhãn "Váy cưới & Vest": CẤM TUYỆT ĐỐI nhắc tới "áo dài", "lễ Vu Quy", "lễ gia tiên", "mấn", "mâm quả"! Chỉ mô tả váy cưới soiree, khăn voan, hoa cưới, vest chú rể, lễ đường/tiệc cưới/studio.
   - Với các bài có nhãn "Áo dài truyền thống": CẤM nhắc tới "váy cưới soiree" hay "đuôi cá".
3. Tuyệt đối không nhắc giá tiền số.
4. Trả về DUY NHẤT JSON dạng:
{
  "clusters": [
    { "index": 1, "themeTitle": "Tên chủ đề ngắn gọn 5-10 từ (không cần lặp chữ Bài #1)", "semanticAngle": "1 câu mô tả góc khai thác cảm xúc & hình ảnh riêng của cụm này" }
  ]
}
Đảm bảo mảng "clusters" có đúng ${K} phần tử.`;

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

    // 7. Assemble final series clusters with attire-verified themes, filtered chunks, and 2-day schedule
    const series: FacebookSeriesCluster[] = optimizedClusters.map((c, idx) => {
      const clusterFallbackPool =
        c.attireContext === 'AO_DAI_TRADITIONAL'
          ? DEFAULT_EDITORIAL_THEMES_TRADITIONAL
          : DEFAULT_EDITORIAL_THEMES_MODERN;
      const fbTheme = clusterFallbackPool[idx % clusterFallbackPool.length];
      const aiTheme = aiThemes[idx];

      // Post-validate AI theme against this cluster's attireContext
      const rawTitle = (aiTheme?.themeTitle || '').trim();
      const rawAngle = (aiTheme?.semanticAngle || '').trim();
      const cleanThemeTitle =
        rawTitle && !hasAttireHallucination(rawTitle, c.attireContext) ? rawTitle : fbTheme.title;
      const cleanAngle =
        rawAngle && !hasAttireHallucination(rawAngle, c.attireContext) ? rawAngle : fbTheme.angle;

      const dateInfo = formatDateOffset(idx * 2); // Spaced every 2 days

      // Collect semantically matched chunks STRICTLY allowed for this cluster's attireContext
      const themeTokens = `${cleanThemeTitle} ${cleanAngle}`
        .toLowerCase()
        .split(/[\s,;:.!?&()\-–]+/)
        .filter((w) => w.length >= 3);

      const matchedFromGeneral = generalChunks
        .filter((gc) => {
          const txt = `${gc.chunkTitle || ''} ${gc.aiContext || ''}`;
          if (!isChunkAllowedForAttire(txt, c.attireContext)) return false;
          const lower = txt.toLowerCase();
          return themeTokens.some((tok) => lower.includes(tok));
        })
        .map((gc) => gc.chunkTitle || (gc.aiContext || '').slice(0, 80))
        .filter(Boolean);

      const matchedChunks = Array.from(
        new Set([...c.clusterChunkSnippets, ...matchedFromGeneral])
      ).slice(0, 5);

      return {
        id: `post-${idx + 1}`,
        index: idx + 1,
        themeTitle: cleanThemeTitle,
        semanticAngle: cleanAngle,
        attireContext: c.attireContext,
        attireLabel: c.attireLabel,
        suggestedDate: dateInfo.iso,
        suggestedDateLabel: dateInfo.label,
        images: c.orderedUrls,
        photoRoles: c.photoRoles,
        matchedChunks,
        status: 'DRAFT',
        postContent: '', // Blank by default until Admin clicks AI Write or types manually
      };
    });

    return NextResponse.json({
      success: true,
      totalPhotos: allUrls.length,
      totalPosts: series.length,
      chunksFoundCount: mediaFiles.length + generalChunks.length,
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
