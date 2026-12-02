import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import {
  AttireContext,
  classifyAttireContext,
  getAttireDisplayLabel,
  hasAttireHallucination,
  isChunkAllowedForAttire,
  loadClusterVisionParts,
} from '@/lib/facebook-attire-context';

export const dynamic = 'force-dynamic';

function extractJsonObject(text: string): any {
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
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    } catch {}
  }
  return null;
}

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
      attireContext: explicitAttireContext,
      detectedAttire: detectedAttireHint,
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

    // 4. SMART 4-PHOTO SELECTION (Facebook Grid Rules)
    const curatedPhotos = curateFacebookPhotos(
      rawImages,
      coverImage || albumInDb?.coverImage,
      matchedMediaChunks
    );

    // Determine exact photos belonging to THIS post/cluster
    const targetClusterUrls: string[] =
      Array.isArray(selectedImages) && selectedImages.length > 0
        ? selectedImages.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
        : curatedPhotos.map((p) => p.url);
    const clusterImageSet = new Set<string>(targetClusterUrls);

    // Filter media chunks strictly to THIS cluster's photos when available (prevents cross-cluster contamination)
    const activeClusterMediaChunks =
      clusterImageSet.size > 0
        ? matchedMediaChunks.filter((m) => clusterImageSet.has(m.url))
        : matchedMediaChunks;
    const chunksForInsights =
      activeClusterMediaChunks.length > 0 ? activeClusterMediaChunks : matchedMediaChunks;

    // 5. EXTRACT VISUAL INSIGHTS STRICTLY FROM ACTIVE CLUSTER PHOTOS
    const rawClusterTextParts: string[] = [];
    let detectedCostumes: string[] = [];
    let detectedProps: string[] = [];
    let detectedScenes: string[] = [];

    chunksForInsights.forEach((m) => {
      if (m.chunkTitle) rawClusterTextParts.push(m.chunkTitle);
      if (m.aiContext) rawClusterTextParts.push(m.aiContext);

      const chunkData = m.aiContextChunk as any;
      if (chunkData && typeof chunkData === 'object') {
        if (chunkData.visualDescription) rawClusterTextParts.push(chunkData.visualDescription);
        if (chunkData.mainSubject) rawClusterTextParts.push(chunkData.mainSubject);
        if (Array.isArray(chunkData.tags)) {
          chunkData.tags.forEach((t: string) => {
            const tl = t.toLowerCase();
            if (tl.includes('áo dài') || tl.includes('váy') || tl.includes('vest') || tl.includes('mấn') || tl.includes('soiree') || tl.includes('voan')) {
              detectedCostumes.push(t);
            } else if (tl.includes('hoa') || tl.includes('quạt') || tl.includes('nhẫn') || tl.includes('lì xì')) {
              detectedProps.push(t);
            } else if (tl.includes('vu quy') || tl.includes('gia tiên') || tl.includes('rạp') || tl.includes('studio') || tl.includes('ngoại cảnh') || tl.includes('tiệc') || tl.includes('lễ đường')) {
              detectedScenes.push(t);
            }
          });
        }
      }
    });

    // STRICT ATTIRE CONTEXT CLASSIFICATION (GOWN_SUIT vs AO_DAI_TRADITIONAL)
    const initialAttireContext: AttireContext = classifyAttireContext({
      explicitAttire: explicitAttireContext,
      clusterPhotosText: `${rawClusterTextParts.join(' ')} ${detectedCostumes.join(' ')}`,
      clusterTitle: clusterTheme || '',
      clusterAngle: clusterAngle || '',
      detectedAttireHint: detectedAttireHint || '',
      albumTitle: title || albumInDb?.title || '',
      albumConcept: conceptName || '',
      albumDescription: `${summary || ''} ${description || ''} ${albumInDb?.description || ''}`,
    });

    // Filter extracted costumes/scenes so badge never contradicts attireContext
    detectedCostumes = Array.from(new Set(detectedCostumes)).filter((c) =>
      isChunkAllowedForAttire(c, initialAttireContext)
    );
    detectedProps = Array.from(new Set(detectedProps)).filter((p) =>
      isChunkAllowedForAttire(p, initialAttireContext)
    );
    detectedScenes = Array.from(new Set(detectedScenes)).filter((s) =>
      isChunkAllowedForAttire(s, initialAttireContext)
    );

    // If request only asks for curation without copywriting generation, return immediately
    if (onlyCuration) {
      const safePreviewChunks = chunksForInsights
        .map((m) => m.chunkTitle || m.aiContext)
        .filter((s): s is string => Boolean(s && isChunkAllowedForAttire(s, initialAttireContext)))
        .slice(0, 5);

      return NextResponse.json({
        success: true,
        postContent: '',
        curatedPhotos,
        chunksUsed: safePreviewChunks,
        detectedCostumes,
        attireContext: initialAttireContext,
        attireLabel: getAttireDisplayLabel(initialAttireContext),
        contact: {
          hotline: effectiveHotline,
          address: effectiveAddress,
          brandName: effectiveBrandName,
        },
      });
    }

    // 6. HARD-FILTERED SEMANTIC KNOWLEDGE CHUNK RETRIEVAL (ZERO CROSS-ATTIRE CONTAMINATION)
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
      take: 50,
      orderBy: { updatedAt: 'desc' },
    });

    const scoredSemanticChunks: Array<{ text: string; score: number }> = [];

    // 1) Active cluster's own photo chunks (strictly filtered by attireContext)
    chunksForInsights.forEach((m) => {
      const chunkObj = m.aiContextChunk as any;
      const snippet = [m.chunkTitle, m.aiContext || chunkObj?.visualDescription]
        .filter(Boolean)
        .join(' — ')
        .trim();
      if (!snippet || !isChunkAllowedForAttire(snippet, initialAttireContext)) return;

      const lower = snippet.toLowerCase();
      let score = clusterImageSet.has(m.url) ? 12 : 4;
      semanticTokens.forEach((tok) => {
        if (lower.includes(tok)) score += 2;
      });
      scoredSemanticChunks.push({ text: snippet, score });
    });

    // 2) Additional DB Knowledge Chunks — HARD EXCLUDE any chunk from opposite attire context!
    generalDbChunks.forEach((gc) => {
      const snippet = [gc.chunkTitle || gc.chunkGroup, gc.aiContext]
        .filter(Boolean)
        .join(' — ')
        .trim();
      if (!snippet || !isChunkAllowedForAttire(snippet, initialAttireContext)) return;

      const lower = snippet.toLowerCase();
      let score = 0;
      semanticTokens.forEach((tok) => {
        if (lower.includes(tok)) score += 2;
      });
      if (score >= 4) {
        scoredSemanticChunks.push({ text: snippet, score });
      }
    });

    if (relevantConceptTaxonomy?.name && isChunkAllowedForAttire(relevantConceptTaxonomy.name, initialAttireContext)) {
      scoredSemanticChunks.push({
        text: `Concept chính thức tại PlusMoments Studio: ${relevantConceptTaxonomy.name}`,
        score: 6,
      });
    }
    if (albumInDb?.seoArticle && isChunkAllowedForAttire(String(albumInDb.seoArticle), initialAttireContext)) {
      scoredSemanticChunks.push({
        text: `Bài viết Editorial Album: ${String(albumInDb.seoArticle).slice(0, 320)}`,
        score: 5,
      });
    }
    if (setting?.brandBio && isChunkAllowedForAttire(setting.brandBio, initialAttireContext)) {
      scoredSemanticChunks.push({
        text: `Tuyên ngôn thương hiệu PlusMoments: ${setting.brandBio}`,
        score: 6,
      });
    }

    scoredSemanticChunks.sort((a, b) => b.score - a.score);
    const finalChunkHighlights = Array.from(
      new Set(scoredSemanticChunks.map((c) => c.text))
    ).slice(0, 8);

    const isTraditionalOrAoDai = initialAttireContext === 'AO_DAI_TRADITIONAL';
    const isStudioMinimalist =
      `${title || ''} ${conceptName || ''} ${clusterTheme || ''}`.toLowerCase().match(/studio|editorial|đen trắng|monochrome/) !== null;

    // 7. LOAD 3–5 ACTUAL CLUSTER PHOTOS FOR MULTIMODAL VISION INSPECTION
    const visionParts = await loadClusterVisionParts(targetClusterUrls, 4);

    // 8. BUILD MULTIMODAL GEMINI PROMPT WITH STRICT NEGATIVE CONSTRAINTS
    const effectiveTitle = title || albumInDb?.title || 'Bộ Sưu Tập Cưới Nghệ Thuật';
    const effectiveCouple = coupleNames || albumInDb?.coupleNames || 'Hai Bạn Uyên Ương';
    const effectiveConcept = conceptName || albumInDb?.concept || (isTraditionalOrAoDai ? 'Lễ Vu Quy Truyền Thống' : 'Chụp Ảnh Cưới Cao Cấp');
    const effectiveLocation = location || albumInDb?.location || (isTraditionalOrAoDai ? 'Tư Gia & Studio' : 'Studio & Tiệc Cưới');
    const effectiveStory = (summary || description || albumInDb?.subtitle || albumInDb?.description || '').trim();
    const postUrl = `https://plusmoments.vn/${type === 'PACKAGE' ? 'bang-gia' : type === 'BLOG' ? 'blog' : 'bo-suu-tap'}/${slug || albumInDb?.slug || ''}`;

    let toneInstruction = '';
    if (tone === 'ROMANTIC') {
      toneInstruction = 'Lãng mạn, ngọt ngào, thơ mộng, tập trung vào ánh mắt trao nhau và lời hẹn ước trăm năm.';
    } else if (tone === 'MODERN') {
      toneInstruction = 'Trẻ trung, hiện đại, tươi vui, bắt trend dâu rể thế hệ mới, tự nhiên không gượng gạo.';
    } else if (tone === 'CONCISE') {
      toneInstruction = 'Súc tích, trực diện, nhấn mạnh cảm xúc cô đọng và lời kêu gọi inbox tư vấn.';
    } else {
      toneInstruction = 'Sang trọng (Luxury), đậm chất điện ảnh (Cinematic Art), ngôn từ tinh tế, đẳng cấp vượt thời gian.';
    }

    const groundTruthChunksText =
      finalChunkHighlights.length > 0
        ? finalChunkHighlights.map((c, i) => `• Chunk ${i + 1}: ${c}`).join('\n')
        : '• Tập trung mô tả trực tiếp theo hình ảnh đính kèm và phong cách thương hiệu PlusMoments Studio (Luxury, Minimalist, Cinematic Art).';

    const seriesClusterSection = clusterTheme
      ? `\n=== NGỮ CẢNH CỤM BÀI TRONG CHUỖI BỀN VỮNG (BÀI #${clusterIndex || 1}${totalClusters ? `/${totalClusters}` : ''}) ===
- Chủ đề cụm hiện tại: "${clusterTheme}"
${clusterAngle ? `- Góc khai thác ngữ nghĩa: "${clusterAngle}"` : ''}
- Số lượng ảnh trong cụm này: ${targetClusterUrls.length} ảnh (đã tối ưu 5 ảnh đầu theo lưới Facebook).
${
  Array.isArray(previousThemes) && previousThemes.length > 0
    ? `- Các chủ đề khác trong chuỗi (KHÔNG viết trùng ý/mở bài): ${previousThemes.slice(0, 8).join(' | ')}`
    : ''
}
⚠️ BẮT BUỘC: Nếu tên chủ đề hoặc góc khai thác cũ bên trên bị ghi sai trang phục so với ẢNH THẬT bạn nhìn thấy, hãy TỰ ĐỘNG SỬA LẠI trong trường "updatedThemeTitle" và "updatedSemanticAngle" cho khớp 100% với trang phục thật trong ảnh!`
      : `\n⚠️ LƯU Ý KINH DOANH: Tuyệt đối KHÔNG nêu con số giá tiền VNĐ hay phần trăm giảm giá, chỉ mời khách hàng inbox nhận tư vấn riêng.`;

    const costumeInstruction = isTraditionalOrAoDai
      ? '⚠️ NGỮ CẢNH TRANG PHỤC DỰ KIẾN: AO_DAI_TRADITIONAL (Áo dài & Lễ Vu Quy / Gia Tiên). Nếu ảnh đính kèm thực sự là áo dài truyền thống, tập trung ca ngợi tà áo dài & nghi lễ ấm cúng, CẤM nhắc váy cưới soiree/đuôi cá. (Tuy nhiên nếu nhìn ảnh thật thấy váy cưới trắng & vest thì PHẢI tuân theo ẢNH THẬT và đổi detectedAttire thành GOWN_SUIT!)'
      : '⚠️ NGỮ CẢNH TRANG PHỤC DỰ KIẾN: GOWN_SUIT (Váy cưới Soiree & Vest chú rể). BẮT BUỘC mô tả đúng váy cưới trắng, khăn voan, bó hoa cưới, vest chú rể và không gian studio/tiệc cưới. CẤM TUYỆT ĐỐI nhắc tới "áo dài", "lễ Vu Quy", "lễ gia tiên", "mấn", "lễ hỏi", "mâm quả"! (Chỉ đổi sang AO_DAI_TRADITIONAL nếu nhìn trực tiếp ảnh thật thấy rõ áo dài truyền thống.)';

    const systemInstruction = `Bạn là Giám đốc Sáng tạo và Trưởng bộ phận Copywriting Fanpage Facebook của PlusMoments Wedding Studio (${effectiveAddress} - Hotline/Zalo: ${effectiveHotline}).
Tôn chỉ thương hiệu: Sang trọng (Luxury), Tinh tế, Giàu cảm xúc, Ngôn ngữ ánh sáng điện ảnh (Cinematic Art).

LUẬT CẤM TUYỆT ĐỐI (NEGATIVE CONSTRAINT):
TUYỆT ĐỐI mô tả đúng trang phục và bối cảnh nhìn thấy trong ảnh & dữ liệu album. Nếu là váy cưới và vest, CẤM nhắc tới áo dài, lễ Vu Quy hay lễ gia tiên (và ngược lại). Không sao chép ví dụ minh họa từ Knowledge Chunks nếu khác loại trang phục. TUYỆT ĐỐI không ghi số tiền VNĐ hay phần trăm giảm giá.`;

    const userPrompt = `${
      visionParts.length > 0
        ? `BƯỚC 1 — QUAN SÁT TRỰC TIẾP ${visionParts.length} ẢNH THỰC TẾ ĐÍNH KÈM CỦA CỤM BÀI NÀY:
Hãy quan sát kỹ trang phục thật cô dâu & chú rể đang mặc trong ảnh (váy cưới trắng cúp ngực/trễ vai, khăn voan, hoa cưới cầm tay, vest đen/be hay áo dài đỏ/trắng; bối cảnh lễ đường/tiệc cưới/studio hay nhà gia tiên). MỌI chi tiết miêu tả trong bài viết PHẢI KHỚP 100% với những gì nhìn thấy trong ảnh thật!`
        : 'BƯỚC 1 — BÁM SÁT ĐÚNG NGỮ CẢNH TRANG PHỤC & KNOWLEDGE CHUNKS ĐÃ LỌC BÊN DƯỚI.'
    }

=== THÔNG TIN ALBUM / BỘ ẢNH ===
- Tiêu đề album: "${effectiveTitle}"
- Dâu & Rể: "${effectiveCouple}"
- Concept: "${effectiveConcept}"
- Địa điểm: "${effectiveLocation}"
${effectiveStory ? `- Lời tựa: "${effectiveStory.slice(0, 300)}"` : ''}
- Phong cách giọng văn yêu cầu: ${toneInstruction}

=== KNOWLEDGE CHUNKS ĐÃ LỌC THEO ĐÚNG NGỮ CẢNH TRANG PHỤC ===
${groundTruthChunksText}
${detectedCostumes.length > 0 ? `- Trang phục ghi nhận: ${detectedCostumes.join(', ')}` : ''}
${detectedProps.length > 0 ? `- Chi tiết & phụ kiện: ${detectedProps.join(', ')}` : ''}
${detectedScenes.length > 0 ? `- Bối cảnh: ${detectedScenes.join(', ')}` : ''}
${seriesClusterSection}

${costumeInstruction}

=== BỐ CỤC BÀI ĐĂNG FACEBOOK BẮT BUỘC (TRONG TRƯỜNG "postContent") ===
1. Tiêu đề: 1 icon cảm xúc phù hợp + Tiêu đề truyền cảm hứng IN HOA (dưới 15 từ, ĐÚNG trang phục thực tế).
2. Thân bài (2–3 đoạn tự sự điện ảnh): Kể câu chuyện tình yêu của ${effectiveCouple}, tái hiện chân thực cảm xúc, ánh sáng và đúng trang phục nhìn thấy trong ảnh.
3. Khung thông tin bộ ảnh & CTA:
📸 Thông tin bộ ảnh:
• Dâu & Rể: ${effectiveCouple}
• Concept: ${effectiveConcept}
• Nhiếp ảnh & Hậu kỳ: PlusMoments Team
• Địa điểm: ${effectiveLocation}

👉 Inbox ngay cho PlusMoments để cùng chúng mình thiết kế concept cưới độc bản dành riêng cho hai bạn trong mùa cưới này nhé! ✨
4. Chữ ký Studio & 6-7 Hashtags chuẩn SEO khớp đúng trang phục:
---
💍 ${effectiveBrandName}
Hotline / Zalo: ${effectiveHotline}
Địa chỉ: ${effectiveAddress}
Website: ${postUrl}

(Chèn 6-7 hashtags phù hợp: nếu là váy cưới & vest dùng #PlusMoments #StudioAnhCuoi #AnhCuoiLuxury #ChupAnhCuoiTPHCM #VayCuoi #PreWeddingEditorial #PhongSuNgayCuoi; nếu là áo dài mới dùng #AoDaiCuoi #LeVuQuy)

=== ĐỊNH DẠNG ĐẦU RA DUY NHẤT (JSON HỢP LỆ) ===
{
  "detectedAttire": "GOWN_SUIT hoặc AO_DAI_TRADITIONAL (dựa trên trang phục THẬT nhìn thấy trong ảnh)",
  "updatedThemeTitle": "Tên chủ đề cụm bài ngắn gọn 5-10 từ khớp 100% trang phục thật trong ảnh",
  "updatedSemanticAngle": "1 câu góc khai thác cảm xúc & hình ảnh khớp 100% trang phục thật trong ảnh",
  "postContent": "Toàn bộ nội dung bài đăng Facebook hoàn chỉnh theo đúng 4 phần bên trên"
}
Chỉ trả về JSON thuần túy, không kèm văn bản giải thích bên ngoài JSON.`;

    // 9. CALL GEMINI MULTIMODAL API WITH MULTI-MODEL FALLBACK
    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
    const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite').replace(/^models\//, '').trim();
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

    let generatedPostContent = '';
    let finalAttireContext: AttireContext = initialAttireContext;
    let updatedThemeTitle: string | undefined = undefined;
    let updatedSemanticAngle: string | undefined = undefined;
    let usedModel = '';

    const requestParts: any[] = [...visionParts, { text: userPrompt }];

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
              contents: [{ role: 'user', parts: requestParts }],
              generationConfig: {
                temperature: setting?.geminiTemperature ?? 0.65,
                responseMimeType: 'application/json',
              },
            }),
            signal: AbortSignal.timeout(22000),
          });

          const data = await res.json().catch(() => null);
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
          if (res.ok && rawText) {
            const parsed = extractJsonObject(rawText);
            if (parsed && typeof parsed.postContent === 'string' && parsed.postContent.trim()) {
              generatedPostContent = parsed.postContent.trim();
              if (
                visionParts.length > 0 &&
                (parsed.detectedAttire === 'GOWN_SUIT' || parsed.detectedAttire === 'AO_DAI_TRADITIONAL')
              ) {
                finalAttireContext = parsed.detectedAttire;
              }
              if (typeof parsed.updatedThemeTitle === 'string' && parsed.updatedThemeTitle.trim()) {
                updatedThemeTitle = parsed.updatedThemeTitle.trim();
              }
              if (typeof parsed.updatedSemanticAngle === 'string' && parsed.updatedSemanticAngle.trim()) {
                updatedSemanticAngle = parsed.updatedSemanticAngle.trim();
              }
            } else {
              generatedPostContent = rawText;
            }
            usedModel = modelName;
            break;
          }
        } catch (err: any) {
          console.warn(`[FACEBOOK_RAG_GEMINI] Model ${modelName} failed:`, err.message);
        }
      }
    }

    // 10. POST-VALIDATION ANTI-HALLUCINATION GUARD
    if (generatedPostContent && hasAttireHallucination(generatedPostContent, finalAttireContext)) {
      console.warn(
        `[FACEBOOK_ATTIRE_GUARD] Detected attire mismatch against ${finalAttireContext}, falling back to clean template.`
      );
      generatedPostContent = '';
    }
    if (updatedThemeTitle && hasAttireHallucination(updatedThemeTitle, finalAttireContext)) {
      updatedThemeTitle = undefined;
    }
    if (updatedSemanticAngle && hasAttireHallucination(updatedSemanticAngle, finalAttireContext)) {
      updatedSemanticAngle = undefined;
    }

    const finalIsAoDai = finalAttireContext === 'AO_DAI_TRADITIONAL';
    const finalAttireLabel = getAttireDisplayLabel(finalAttireContext);

    // 11. HIGH-QUALITY ATTIRE-SAFE DETERMINISTIC FALLBACK
    if (!generatedPostContent) {
      const safeThemeTitle =
        updatedThemeTitle ||
        (clusterTheme && !hasAttireHallucination(clusterTheme, finalAttireContext) ? clusterTheme : '');
      const safeAngle =
        updatedSemanticAngle ||
        (clusterAngle && !hasAttireHallucination(clusterAngle, finalAttireContext) ? clusterAngle : '');

      const hookText = finalIsAoDai
        ? `“Hạnh phúc ngày Vu Quy đong đầy trong nét duyên dáng của tà áo dài truyền thống, nơi từng ánh mắt trao nhau và nụ cười rạng rỡ của ${effectiveCouple} trở thành những hồi ức vô giá.”\n\nKhông gian gia tiên ấm cúng, trọn vẹn từng nghi thức thiêng liêng được PlusMoments nâng niu ghi lại bằng ngôn ngữ ánh sáng tự nhiên và cảm xúc chân thật nhất.`
        : tone === 'ROMANTIC'
        ? `“Có những khoảnh khắc chỉ diễn ra trong một cái chớp mắt, nhưng đủ để khiến hai trái tim rung động suốt cả cuộc đời.”\n\nTrong sắc trắng tinh khôi của chiếc váy cưới thanh lịch cùng bộ vest chỉn chu, tình yêu của ${effectiveCouple} tựa như một bản tình ca điện ảnh dịu êm được PlusMoments nâng niu ghi lại.`
        : tone === 'MODERN'
        ? `Tự nhiên, tinh tế và đậm chất riêng – đó chính là tinh thần mà ${effectiveCouple} cùng PlusMoments gửi gắm trong bộ ảnh cưới này tại ${effectiveLocation}!\n\nTừng chi tiết khăn voan, bó hoa cưới cầm tay và ánh nhìn hạnh phúc trong trang phục váy cưới & vest tạo nên những khung hình sang trọng không gượng gạo.`
        : `Một câu chuyện tình yêu mang đậm dấu ấn điện ảnh và vẻ đẹp vượt thời gian của ${effectiveCouple}.\n\nKhông cần phô trương, sự sang trọng toát lên từ phom dáng váy cưới tinh tế, bộ vest lịch lãm và những ánh nhìn trao nhau đầy rung cảm dưới lăng kính nghệ thuật của PlusMoments.`;

      const fallbackHashtags = finalIsAoDai
        ? '#PlusMoments #AnhCuoiLuxury #LeVuQuy #LeGiaTien #AoDaiCuoi #PhongSuNgayCuoi #StudioAnhCuoi'
        : '#PlusMoments #StudioAnhCuoi #AnhCuoiLuxury #PreWeddingEditorial #ChupAnhCuoiTPHCM #VayCuoi #PhongSuNgayCuoi';

      const fallbackHeadline = safeThemeTitle
        ? `${finalIsAoDai ? '🕊️' : '💍'} ${safeThemeTitle.toUpperCase()} | ${effectiveCouple.toUpperCase()}`
        : `${finalIsAoDai ? '🕊️' : '💍'} ${effectiveTitle.toUpperCase()}`;

      const angleParagraph = safeAngle ? `\n${safeAngle}\n` : '';

      generatedPostContent = `${fallbackHeadline}

${hookText}${angleParagraph}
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

${fallbackHashtags}`;
    }

    return NextResponse.json({
      success: true,
      postContent: generatedPostContent,
      curatedPhotos,
      chunksUsed: finalChunkHighlights.slice(0, 6),
      detectedCostumes: [finalAttireLabel],
      attireContext: finalAttireContext,
      attireLabel: finalAttireLabel,
      updatedThemeTitle: updatedThemeTitle || null,
      updatedSemanticAngle: updatedSemanticAngle || null,
      visionImagesAnalyzed: visionParts.length,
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
