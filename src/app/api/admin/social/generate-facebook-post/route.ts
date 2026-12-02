import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export interface CuratedPhotoResult {
  url: string;
  role: string;
  label: string;
  reason: string;
}

// -----------------------------------------------------------------------------
// SMART 4-PHOTO SELECTION ALGORITHM (Based on Facebook 4-Photo Grid Rules)
// -----------------------------------------------------------------------------
function curateFacebookPhotos(
  allImages: string[],
  coverImage: string | undefined,
  mediaChunks: Array<{
    url: string;
    chunkTitle?: string | null;
    aiContext?: string | null;
    aiContextChunk?: any;
    width?: number | null;
    height?: number | null;
  }>
): CuratedPhotoResult[] {
  if (allImages.length === 0) return [];
  if (allImages.length <= 4) {
    return allImages.map((url, idx) => ({
      url,
      role: idx === 0 ? 'Bìa #1' : `Lưới #${idx + 1}`,
      label:
        idx === 0
          ? 'Bìa #1 • Bìa chính ấn tượng'
          : idx === 1
          ? 'Lưới #2 • Khoảnh khắc nghi lễ'
          : idx === 2
          ? 'Lưới #3 • Cận cảnh cảm xúc'
          : 'Lưới #4 • Góc rộng kết thúc',
      reason:
        idx === 0
          ? 'Ảnh bìa đại diện của bộ sưu tập'
          : idx === 1
          ? 'Khoảnh khắc tương tác tự nhiên'
          : idx === 2
          ? 'Cận cảnh nụ cười và ánh mắt hạnh phúc'
          : 'Toàn cảnh ấm cúng khép lại câu chuyện',
    }));
  }

  const chunkMap = new Map<string, (typeof mediaChunks)[0]>();
  for (const m of mediaChunks) {
    chunkMap.set(m.url, m);
  }

  const selectedSet = new Set<string>();
  const results: CuratedPhotoResult[] = [];

  // 1. VỊ TRÍ 1: BÌA #1 (Cover Photo - Khung hình toàn cảnh / chân dung bắt mắt nhất)
  let coverUrl = coverImage && allImages.includes(coverImage) ? coverImage : '';
  if (!coverUrl) {
    // Tìm ảnh có tỉ lệ đẹp hoặc context dâu rể
    for (const url of allImages) {
      const info = chunkMap.get(url);
      const text = `${info?.chunkTitle || ''} ${info?.aiContext || ''}`.toLowerCase();
      if (text.includes('cô dâu chú rể') || text.includes('hai bạn') || text.includes('toàn cảnh')) {
        coverUrl = url;
        break;
      }
    }
  }
  if (!coverUrl) coverUrl = allImages[0];
  selectedSet.add(coverUrl);
  results.push({
    url: coverUrl,
    role: 'Bìa #1',
    label: 'Bìa #1 • Toàn cảnh ấn tượng',
    reason: 'Khung hình toàn cảnh/chân dung nổi bật của dâu rể, bố cục chuẩn tỷ lệ mở đầu bài đăng.',
  });

  // 2. VỊ TRÍ 2: LƯỚI #2 (Nghi lễ / Mạch cảm xúc - 1/3 đầu album)
  let photo2Url = '';
  const firstThird = allImages.slice(1, Math.max(2, Math.floor(allImages.length * 0.45)));
  for (const url of firstThird) {
    if (selectedSet.has(url)) continue;
    const info = chunkMap.get(url);
    const text = `${info?.chunkTitle || ''} ${info?.aiContext || ''}`.toLowerCase();
    if (
      text.includes('nghi lễ') ||
      text.includes('gia tiên') ||
      text.includes('vu quy') ||
      text.includes('phụ dâu') ||
      text.includes('bê tráp') ||
      text.includes('trao nhẫn') ||
      text.includes('bạn trẻ')
    ) {
      photo2Url = url;
      break;
    }
  }
  if (!photo2Url) {
    const fallbackIdx = Math.max(1, Math.floor((allImages.length - 1) * 0.33));
    photo2Url = allImages[fallbackIdx] || allImages[1];
  }
  selectedSet.add(photo2Url);
  results.push({
    url: photo2Url,
    role: 'Lưới #2',
    label: 'Lưới #2 • Khoảnh khắc nghi lễ',
    reason: 'Ghi lại khoảnh khắc trang trọng, nghi lễ hôn phối hoặc tương tác tự nhiên đầy cảm xúc.',
  });

  // 3. VỊ TRÍ 3: LƯỚI #3 (Cận cảnh cảm xúc - giữa album)
  let photo3Url = '';
  const midRange = allImages.slice(
    Math.floor(allImages.length * 0.3),
    Math.max(3, Math.floor(allImages.length * 0.75))
  );
  for (const url of midRange) {
    if (selectedSet.has(url)) continue;
    const info = chunkMap.get(url);
    const text = `${info?.chunkTitle || ''} ${info?.aiContext || ''}`.toLowerCase();
    if (
      text.includes('cận cảnh') ||
      text.includes('ánh mắt') ||
      text.includes('nụ cười') ||
      text.includes('hôn') ||
      text.includes('quạt') ||
      text.includes('chi tiết') ||
      text.includes('tình tứ') ||
      text.includes('áo dài')
    ) {
      photo3Url = url;
      break;
    }
  }
  if (!photo3Url) {
    const fallbackIdx = Math.max(2, Math.floor((allImages.length - 1) * 0.66));
    photo3Url = allImages[fallbackIdx] || allImages[2];
  }
  selectedSet.add(photo3Url);
  results.push({
    url: photo3Url,
    role: 'Lưới #3',
    label: 'Lưới #3 • Cận cảnh cảm xúc',
    reason: 'Cận cảnh ánh mắt hạnh phúc, nụ cười rạng rỡ và chi tiết trang phục tinh tế.',
  });

  // 4. VỊ TRÍ 4: LƯỚI #4 (Góc rộng kết thúc / Hậu trường / Chúc phúc - cuối album)
  let photo4Url = '';
  const lastSection = allImages.slice(Math.floor(allImages.length * 0.6));
  for (const url of lastSection) {
    if (selectedSet.has(url)) continue;
    const info = chunkMap.get(url);
    const text = `${info?.chunkTitle || ''} ${info?.aiContext || ''}`.toLowerCase();
    if (
      text.includes('chúc phúc') ||
      text.includes('pháo') ||
      text.includes('người thân') ||
      text.includes('ôm') ||
      text.includes('toàn cảnh') ||
      text.includes('nắm tay') ||
      text.includes('kết thúc')
    ) {
      photo4Url = url;
      break;
    }
  }
  if (!photo4Url) {
    const fallbackIdx = allImages.length - 1;
    photo4Url = allImages[fallbackIdx] || allImages[3];
  }
  selectedSet.add(photo4Url);
  results.push({
    url: photo4Url,
    role: 'Lưới #4',
    label: 'Lưới #4 • Góc rộng kết thúc',
    reason: 'Góc máy toàn cảnh hoặc khoảnh khắc chúc phúc trọn vẹn, khép lại câu chuyện tình yêu.',
  });

  return results;
}

// -----------------------------------------------------------------------------
// POST /api/admin/social/generate-facebook-post
// -----------------------------------------------------------------------------
export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      albumId,
      slug,
      title,
      type = 'ALBUM',
      concept,
      category,
      coupleNames,
      location,
      summary,
      description,
      content,
      coverImage,
      images = [],
      selectedImages = [],
      tone = 'LUXURY',
      hotline: customHotline,
      address: customAddress,
      brandName: customBrandName,
      onlyCuration = false,
      // Series cluster-specific fields
      clusterIndex,
      totalClusters,
      clusterTheme,
      clusterAngle,
      previousThemes = [],
    } = body;

    // 1. Fetch System Settings & Studio Identity
    const setting = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
    });

    const effectiveHotline =
      customHotline?.trim() ||
      setting?.hotlineDisplay?.trim() ||
      setting?.hotline?.trim() ||
      '0901577993';

    const effectiveAddress =
      customAddress?.trim() ||
      setting?.studioAddress?.trim() ||
      setting?.address?.trim() ||
      '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';

    const effectiveBrandName =
      customBrandName?.trim() ||
      'PLUS MOMENTS - WEDDING PICTURES & FILMS';

    // 2. Gather All Images
    const rawImages: string[] = [];
    if (coverImage && coverImage.trim()) rawImages.push(coverImage.trim());
    if (Array.isArray(images)) {
      for (const img of images) {
        const u = typeof img === 'string' ? img : img?.url;
        if (u && u.trim() && !rawImages.includes(u.trim())) {
          rawImages.push(u.trim());
        }
      }
    }

    // 3. RETRIEVE KNOWLEDGE CHUNKS (RAG) FROM DATABASE
    let matchedMediaChunks: Array<{
      url: string;
      chunkTitle: string | null;
      aiContext: string | null;
      aiContextChunk: any;
      width: number | null;
      height: number | null;
    }> = [];

    // Query MediaFiles corresponding to these image URLs
    if (rawImages.length > 0) {
      matchedMediaChunks = await prisma.mediaFile.findMany({
        where: { url: { in: rawImages } },
        select: {
          url: true,
          chunkTitle: true,
          aiContext: true,
          aiContextChunk: true,
          width: true,
          height: true,
        },
      });
    }

    // If albumId or slug is present, also look up Album and its concepts
    let albumInDb: any = null;
    if (slug || albumId) {
      albumInDb = await prisma.album.findFirst({
        where: {
          OR: [{ id: albumId || undefined }, { slug: slug || undefined }].filter(Boolean),
        },
        include: {
          media: { orderBy: { orderIndex: 'asc' } },
          package: true,
        },
      });
      if (albumInDb?.media?.length) {
        const dbUrls = albumInDb.media.map((m: any) => m.url);
        for (const u of dbUrls) {
          if (!rawImages.includes(u)) rawImages.push(u);
        }
        // Query additional media chunks if not already loaded
        const missingUrls = dbUrls.filter(
          (u: string) => !matchedMediaChunks.some((mc) => mc.url === u)
        );
        if (missingUrls.length > 0) {
          const moreChunks = await prisma.mediaFile.findMany({
            where: { url: { in: missingUrls } },
            select: {
              url: true,
              chunkTitle: true,
              aiContext: true,
              aiContextChunk: true,
              width: true,
              height: true,
            },
          });
          matchedMediaChunks.push(...moreChunks);
        }
      }
    }

    // Query relevant concept chunks if matching
    const conceptName = concept || albumInDb?.concept || category || '';
    const relevantConceptTaxonomy = conceptName
      ? await prisma.albumConcept.findFirst({
          where: { name: { contains: conceptName, mode: 'insensitive' } },
        })
      : null;

    // Semantic Knowledge Chunk matching for cluster themes (RAG retrieval across DB chunks)
    const clusterImageSet = new Set<string>(
      Array.isArray(selectedImages)
        ? selectedImages.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
        : []
    );

    const semanticQueryText = `${clusterTheme || ''} ${clusterAngle || ''} ${title || ''} ${conceptName || ''}`.toLowerCase();
    const semanticTokens = Array.from(
      new Set(
        semanticQueryText
          .split(/[\s,;:.!?&()\-–/]+/)
          .filter((w) => w.length >= 3)
      )
    );

    const generalDbChunks = await prisma.mediaFile.findMany({
      where: {
        chunkStatus: 'CHUNKED',
        aiContext: { not: null },
      },
      select: {
        url: true,
        chunkTitle: true,
        chunkGroup: true,
        aiContext: true,
        aiContextChunk: true,
      },
      take: 40,
      orderBy: { updatedAt: 'desc' },
    });

    const scoredSemanticChunks: Array<{ text: string; score: number }> = [];

    // 1. Prioritize chunks from the exact photos in THIS cluster/post
    matchedMediaChunks.forEach((m) => {
      const chunkObj = m.aiContextChunk as any;
      const snippet = [m.chunkTitle, m.aiContext || chunkObj?.visualDescription]
        .filter(Boolean)
        .join(' — ')
        .trim();
      if (!snippet) return;
      const lower = snippet.toLowerCase();
      let score = clusterImageSet.size > 0 && clusterImageSet.has(m.url) ? 10 : 3;
      semanticTokens.forEach((tok) => {
        if (lower.includes(tok)) score += 2;
      });
      scoredSemanticChunks.push({ text: snippet, score });
    });

    // 2. Match additional Knowledge Chunks from DB by semantic overlap with clusterTheme/clusterAngle
    generalDbChunks.forEach((gc) => {
      const snippet = [gc.chunkTitle || gc.chunkGroup, gc.aiContext]
        .filter(Boolean)
        .join(' — ')
        .trim();
      if (!snippet) return;
      const lower = snippet.toLowerCase();
      let score = 0;
      semanticTokens.forEach((tok) => {
        if (lower.includes(tok)) score += 2;
      });
      if (score >= 4) {
        scoredSemanticChunks.push({ text: snippet, score });
      }
    });

    if (relevantConceptTaxonomy?.name) {
      scoredSemanticChunks.push({
        text: `Concept chính thức tại PlusMoments Studio: ${relevantConceptTaxonomy.name}`,
        score: 6,
      });
    }
    if (albumInDb?.seoArticle) {
      scoredSemanticChunks.push({
        text: `Bài viết Editorial Album: ${String(albumInDb.seoArticle).slice(0, 320)}`,
        score: 5,
      });
    }
    if (setting?.brandBio) {
      scoredSemanticChunks.push({
        text: `Tuyên ngôn thương hiệu PlusMoments: ${setting.brandBio}`,
        score: 4,
      });
    }

    scoredSemanticChunks.sort((a, b) => b.score - a.score);
    const rankedSemanticChunks = Array.from(
      new Set(scoredSemanticChunks.map((c) => c.text))
    ).slice(0, 8);

    // 4. SMART 4-PHOTO SELECTION (Facebook Grid Rules)
    const curatedPhotos = curateFacebookPhotos(
      rawImages,
      coverImage || albumInDb?.coverImage,
      matchedMediaChunks
    );

    // If request only asks for curation without copywriting generation, return immediately
    if (onlyCuration) {
      return NextResponse.json({
        success: true,
        postContent: '',
        curatedPhotos,
        chunksUsed: matchedMediaChunks
          .map((m) => m.chunkTitle || m.aiContext)
          .filter(Boolean)
          .slice(0, 5),
        detectedCostumes: [],
        contact: {
          hotline: effectiveHotline,
          address: effectiveAddress,
          brandName: effectiveBrandName,
        },
      });
    }

    // 5. EXTRACT VISUAL INSIGHTS FROM CHUNKS FOR GROUND TRUTH CONTEXT
    const chunkHighlights: string[] = [];
    let detectedCostumes: string[] = [];
    let detectedProps: string[] = [];
    let detectedScenes: string[] = [];

    matchedMediaChunks.forEach((m) => {
      if (m.chunkTitle) chunkHighlights.push(m.chunkTitle);
      if (m.aiContext) chunkHighlights.push(m.aiContext);

      const chunkData = m.aiContextChunk as any;
      if (chunkData && typeof chunkData === 'object') {
        if (chunkData.visualDescription) chunkHighlights.push(chunkData.visualDescription);
        if (chunkData.mainSubject) chunkHighlights.push(chunkData.mainSubject);
        if (Array.isArray(chunkData.tags)) {
          chunkData.tags.forEach((t: string) => {
            const tl = t.toLowerCase();
            if (tl.includes('áo dài') || tl.includes('váy') || tl.includes('vest') || tl.includes('mấn')) {
              detectedCostumes.push(t);
            } else if (tl.includes('hoa') || tl.includes('quạt') || tl.includes('nhẫn') || tl.includes('lì xì')) {
              detectedProps.push(t);
            } else if (tl.includes('vu quy') || tl.includes('gia tiên') || tl.includes('rạp') || tl.includes('studio') || tl.includes('ngoại cảnh')) {
              detectedScenes.push(t);
            }
          });
        }
      }
    });

    detectedCostumes = Array.from(new Set(detectedCostumes));
    detectedProps = Array.from(new Set(detectedProps));
    detectedScenes = Array.from(new Set(detectedScenes));

    // Determine primary costume context to prevent hallucinating wrong clothes
    const allContextText = `${title} ${conceptName} ${summary || ''} ${description || ''} ${chunkHighlights.join(' ')}`.toLowerCase();
    const isTraditionalOrAoDai =
      allContextText.includes('áo dài') ||
      allContextText.includes('vu quy') ||
      allContextText.includes('gia tiên') ||
      allContextText.includes('truyền thống') ||
      allContextText.includes('đính hôn');

    const isStudioMinimalist =
      allContextText.includes('studio') ||
      allContextText.includes('editorial') ||
      allContextText.includes('đen trắng') ||
      allContextText.includes('monochrome');

    // 6. BUILD GEMINI PROMPT WITH RAG GROUND TRUTH
    const effectiveTitle = title || albumInDb?.title || 'Bộ Sưu Tập Cưới Nghệ Thuật';
    const effectiveCouple = coupleNames || albumInDb?.coupleNames || 'Hai Bạn Uyên Ương';
    const effectiveConcept = conceptName || albumInDb?.concept || (isTraditionalOrAoDai ? 'Lễ Vu Quy Truyền Thống' : 'Pre-Wedding Luxury');
    const effectiveLocation = location || albumInDb?.location || (isTraditionalOrAoDai ? 'Tư Gia & Studio' : 'Studio & Ngoại Cảnh');
    const effectiveStory = (summary || description || albumInDb?.subtitle || albumInDb?.description || '').trim();
    const postUrl = `https://plusmoments.vn/${type === 'PACKAGE' ? 'bang-gia' : type === 'BLOG' ? 'blog' : 'bo-suu-tap'}/${slug || albumInDb?.slug || ''}`;

    let toneInstruction = '';
    if (tone === 'ROMANTIC') {
      toneInstruction = 'Lãng mạn, ngọt ngào, thơ mộng, tập trung vào ánh mắt trao nhau và lời hẹn ước trăm năm.';
    } else if (tone === 'MODERN') {
      toneInstruction = 'Trẻ trung, hiện đại, tươi vui, bắt trend dâu rể thế hệ mới, tự nhiên không gượng gạo.';
    } else if (tone === 'CONCISE') {
      toneInstruction = 'Súc tích, trực diện, nhấn mạnh cảm xúc cô đọng và lời kêu gọi inbox nhận ưu đãi.';
    } else {
      // LUXURY (Default)
      toneInstruction = 'Sang trọng (Luxury), đậm chất điện ảnh (Cinematic Art), ngôn từ tinh tế, đẳng cấp vượt thời gian.';
    }

    const finalChunkHighlights =
      rankedSemanticChunks.length > 0 ? rankedSemanticChunks : chunkHighlights;

    const groundTruthChunksText =
      finalChunkHighlights.length > 0
        ? finalChunkHighlights.slice(0, 8).map((c, i) => `• Chunk ${i + 1}: ${c}`).join('\n')
        : '• Không có dữ liệu chunks thị giác chi tiết (Dựa vào thông tin concept chính thức)';

    const seriesClusterSection = clusterTheme
      ? `\n=== NGỮ CẢNH CỤM BÀI TRONG CHUỖI BỀN VỮNG (BÀI #${clusterIndex || 1}${totalClusters ? `/${totalClusters}` : ''}) ===
- Chủ đề trọng tâm RIÊNG của bài này: "${clusterTheme}"
${clusterAngle ? `- Góc khai thác ngữ nghĩa & cảm xúc bắt buộc: "${clusterAngle}"` : ''}
- Số lượng ảnh đăng kèm cụm này: ${clusterImageSet.size || rawImages.length} ảnh (đã tối ưu 5 ảnh đầu theo lưới Facebook).
${
  Array.isArray(previousThemes) && previousThemes.length > 0
    ? `- Các chủ đề khác trong chuỗi (TUYỆT ĐỐI KHÔNG VIẾT LẶP LẠI Ý HOẶC MỞ BÀI GIỐNG CÁC BÀI NÀY): ${previousThemes.slice(0, 8).join(' | ')}`
    : ''
}
⚠️ BẮT BUỘC: Toàn bộ tiêu đề và thân bài phải xoay sâu vào đúng chủ đề "${clusterTheme}", không viết chung chung giới thiệu toàn album như bài đại trà! Tuyệt đối KHÔNG nêu con số giá tiền VNĐ.`
      : `\n⚠️ LƯU Ý KINH DOANH: Tuyệt đối KHÔNG nêu con số giá tiền VNĐ hay phần trăm giảm giá, chỉ mời khách hàng inbox nhận tư vấn riêng.`;

    const costumeInstruction = isTraditionalOrAoDai
      ? '⚠️ RÀNG BUỘC TRANG PHỤC: Bộ ảnh này là LỄ VU QUY / LỄ GIA TIÊN / ÁO DÀI TRUYỀN THỐNG. Hãy tập trung ca ngợi nét duyên dáng, đoan trang của tà áo dài truyền thống và không khí ấm cúng của nghi lễ gia tiên. TUYỆT ĐỐI KHÔNG tự bịa hoặc dùng cụm từ "tà váy cưới kiêu sa", "váy trắng bồng bềnh"!'
      : isStudioMinimalist
      ? '⚠️ RÀNG BUỘC TRANG PHỤC: Bộ ảnh này mang phong cách Studio Editorial / Minimalist. Hãy tập trung ca ngợi vẻ đẹp thần thái, ánh sáng điện ảnh và trang phục cưới thanh lịch, tinh tế.'
      : '⚠️ RÀNG BUỘC TRANG PHỤC: Miêu tả trang phục cưới chỉn chu, phù hợp với concept Pre-Wedding / Wedding Day thực tế.';

    const hashtags = isTraditionalOrAoDai
      ? '#PlusMoments #AnhCuoiLuxury #LeVuQuy #LeGiaTien #AoDaiCuoi #PhongSuNgayCuoi #StudioAnhCuoi'
      : '#PlusMoments #StudioAnhCuoi #AnhCuoiLuxury #PreWeddingEditorial #ChupAnhCuoiTPHCM #PhongSuNgayCuoi #WeddingPhotography';

    const systemInstruction = `Bạn là Giám đốc Sáng tạo và Trưởng bộ phận Copywriting Fanpage Facebook của PlusMoments Wedding Studio (${effectiveAddress} - Hotline/Zalo: ${effectiveHotline}).
Tôn chỉ thương hiệu: Sang trọng (Luxury), Tinh tế, Giàu cảm xúc, Ngôn ngữ ánh sáng điện ảnh (Cinematic Art). 
Tôn vinh tình yêu đôi lứa bằng những khung hình chân thật, không gượng gạo.`;

    const userPrompt = `Hãy viết một bài đăng Fanpage Facebook hoàn chỉnh, giàu cảm xúc, chạm đến trái tim người xem và tối ưu tỷ lệ nhắn tin (inbox) cho bài đăng này.

=== THÔNG TIN ALBUM / BỘ ẢNH ===
- Tiêu đề: "${effectiveTitle}"
- Dâu & Rể: "${effectiveCouple}"
- Concept: "${effectiveConcept}"
- Địa điểm: "${effectiveLocation}"
${effectiveStory ? `- Lời tựa / Câu chuyện: "${effectiveStory.slice(0, 300)}"` : ''}
- Phong cách giọng văn yêu cầu: ${toneInstruction}

=== KNOWLEDGE CHUNKS THỰC TẾ TRÍCH XUẤT TỪ HỆ THỐNG (GROUND TRUTH) ===
${groundTruthChunksText}
${detectedCostumes.length > 0 ? `- Trang phục thực tế ghi nhận: ${detectedCostumes.join(', ')}` : ''}
${detectedProps.length > 0 ? `- Chi tiết & phụ kiện: ${detectedProps.join(', ')}` : ''}
${detectedScenes.length > 0 ? `- Bối cảnh: ${detectedScenes.join(', ')}` : ''}
${seriesClusterSection}

${costumeInstruction}

=== BỐ CỤC BÀI ĐĂNG FACEBOOK BẮT BUỘC (4 PHẦN CHUẨN MỰC) ===
1. Tiêu đề: Icon cảm xúc (${isTraditionalOrAoDai ? '🕊️' : '💍'}) + Tiêu đề giật tít truyền cảm hứng IN HOA (dưới 15 từ).
2. Thân bài (2–3 đoạn tự sự điện ảnh): Kể câu chuyện tình yêu của hai bạn, tái hiện chân thực cảm xúc, không gian ánh sáng và nét đẹp trang phục bám sát các Knowledge Chunks thực tế (không sáo rỗng, đúng trang phục).
3. Khung thông tin bộ ảnh & Kêu gọi hành động:
📸 Thông tin bộ ảnh:
• Dâu & Rể: ${effectiveCouple}
• Concept: ${effectiveConcept}
• Nhiếp ảnh & Hậu kỳ: PlusMoments Team
• Địa điểm: ${effectiveLocation}

👉 Inbox ngay cho PlusMoments để cùng chúng mình thiết kế concept cưới độc bản dành riêng cho hai bạn trong mùa cưới này nhé! ✨
4. Chữ ký Studio & 6-7 Hashtags chuẩn SEO:
---
💍 ${effectiveBrandName}
Hotline / Zalo: ${effectiveHotline}
Địa chỉ: ${effectiveAddress}
Website: ${postUrl}

${hashtags}

Chỉ trả về trực tiếp toàn bộ nội dung bài đăng Facebook hoàn chỉnh, sẵn sàng copy đăng ngay, không kèm bất kỳ lời dẫn hay ghi chú giải thích nào của AI.`;

    // 7. CALL GEMINI API WITH MULTI-MODEL FALLBACK
    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
    const preferredModel = (setting?.geminiModel || 'gemini-3.5-flash').replace(/^models\//, '').trim();
    const candidateModels = [
      preferredModel,
      'gemini-3.5-flash',
      'gemini-3.1-flash-lite',
      'gemini-3-flash-preview',
      'gemini-3.8-flash',
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

    let generatedPostContent = '';
    let usedModel = '';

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
              system_instruction: {
                parts: [{ text: systemInstruction }],
              },
              contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
              generationConfig: {
                temperature: setting?.geminiTemperature ?? 0.7,
              },
            }),
            signal: AbortSignal.timeout(16000),
          });

          const data = await res.json().catch(() => null);
          if (res.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
            generatedPostContent = data.candidates[0].content.parts[0].text.trim();
            usedModel = modelName;
            break;
          }
        } catch (err: any) {
          console.warn(`[FACEBOOK_RAG_GEMINI] Model ${modelName} failed:`, err.message);
        }
      }
    }

    // 8. HIGH-QUALITY DETERMINISTIC FALLBACK (IF GEMINI FAILS OR NO KEY)
    if (!generatedPostContent) {
      const hookText = isTraditionalOrAoDai
        ? `“Hạnh phúc ngày Vu Quy đong đầy trong sắc đỏ duyên dáng của tà áo dài truyền thống, nơi từng ánh mắt trao nhau và nụ cười rạng rỡ của ${effectiveCouple} trở thành những hồi ức vô giá.”\n\nKhông gian gia tiên ấm cúng, trọn vẹn từng nghi thức thiêng liêng được PlusMoments nâng niu ghi lại bằng ngôn ngữ ánh sáng tự nhiên và cảm xúc chân thật nhất.`
        : tone === 'ROMANTIC'
        ? `“Có những khoảnh khắc chỉ diễn ra trong một cái chớp mắt, nhưng đủ để khiến hai trái tim rung động suốt cả cuộc đời.”\n\nTình yêu của ${effectiveCouple} tựa như một bản tình ca êm dịu, ngọt ngào và ngập tràn ánh mắt yêu thương được PlusMoments ghi lại trọn vẹn từng nhịp đập cảm xúc.`
        : tone === 'MODERN'
        ? `Tự nhiên, tinh tế và đậm chất riêng – đó chính là tinh thần mà ${effectiveCouple} cùng PlusMoments gửi gắm trong bộ ảnh cưới này tại ${effectiveLocation}!\n\nKhông cần gò bó tạo dáng, từng khung hình đều toát lên năng lượng rạng ngời và nụ cười hạnh phúc nhất của ngày trọng đại.`
        : `Một câu chuyện tình yêu mang đậm dấu ấn điện ảnh và vẻ đẹp vượt thời gian của ${effectiveCouple}.\n\nKhông cần phô trương, sự sang trọng toát lên từ những ánh nhìn trao nhau tinh tế, phong thái thanh lịch và từng khung hình được chăm chút tỉ mỉ dưới lăng kính nghệ thuật của PlusMoments.`;

      const hashtags = `#PlusMoments #StudioAnhCuoi #AnhCuoiLuxury #PreWeddingEditorial #ChupAnhCuoiTPHCM #PhongSuNgayCuoi${
        isTraditionalOrAoDai ? ' #AoDaiCuoi #LeVuQuy #LeGiaTien' : ' #PreWedding #StudioEditorial'
      }`;

      const fallbackHeadline = clusterTheme
        ? `${isTraditionalOrAoDai ? '🕊️' : '💍'} ${clusterTheme.toUpperCase()} | ${effectiveCouple.toUpperCase()}`
        : `${isTraditionalOrAoDai ? '🕊️' : '💍'} ${effectiveTitle.toUpperCase()}`;

      const angleParagraph = clusterAngle ? `\n${clusterAngle}\n` : '';

      generatedPostContent = `${fallbackHeadline}

${hookText}${angleParagraph}
${effectiveStory ? `\n💭 "${effectiveStory.slice(0, 240)}..."\n` : ''}
📸 Thông tin bộ ảnh:
• Dâu & Rể: ${effectiveCouple}
• Concept: ${effectiveConcept}
• Nhiếp ảnh & Hậu kỳ: PlusMoments Team
• Địa điểm: ${effectiveLocation}

👉 Inbox ngay cho PlusMoments để cùng chúng mình thiết kế concept cưới độc bản dành riêng cho hai bạn trong mùa cưới này nhé! ✨

---
💍 ${effectiveBrandName}
Hotline / Zalo: ${effectiveHotline}
Địa chỉ: ${effectiveAddress}
Website: ${postUrl}

${hashtags}`;
    }

    return NextResponse.json({
      success: true,
      postContent: generatedPostContent,
      curatedPhotos,
      chunksUsed: finalChunkHighlights.slice(0, 6),
      detectedCostumes,
      modelUsed: usedModel || 'deterministic-fallback',
      contact: {
        hotline: effectiveHotline,
        address: effectiveAddress,
        brandName: effectiveBrandName,
      },
    });
  } catch (error: any) {
    console.error('[GENERATE_FACEBOOK_POST_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Lỗi khi xử lý bài đăng Facebook.',
      },
      { status: 500 }
    );
  }
}
