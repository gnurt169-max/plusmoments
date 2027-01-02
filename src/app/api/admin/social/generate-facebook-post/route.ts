import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import {
  AI_CLICHE_BLACKLIST,
  loadClusterVisionParts,
  pickEditorialStyle,
  stripLinksFromFacebookCaption,
  weightedSampleChunks,
  WeightedChunkItem,
} from '@/lib/facebook-editorial-engine';
import { generateContextFirstCommentWithGemini } from '@/lib/social-autopilot';

export const dynamic = 'force-dynamic';

export interface CuratedPhotoResult {
  url: string;
  role: string;
  label: string;
  reason: string;
}

function extractJsonObject(text: string): any {
  if (!text) return null;
  try {
    return JSON.parse(text.trim());
  } catch { }
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (match && match[1]) {
    try {
      return JSON.parse(match[1].trim());
    } catch { }
  }
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    } catch { }
  }
  return null;
}

// -----------------------------------------------------------------------------
// SMART 4-PHOTO SELECTION ALGORITHM (Facebook Single-Post Grid Rules)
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
            ? 'Lưới #2 • Khoảnh khắc tự nhiên'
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
              : 'Toàn cảnh khép lại câu chuyện',
    }));
  }

  const chunkMap = new Map<string, (typeof mediaChunks)[0]>();
  for (const m of mediaChunks) {
    chunkMap.set(m.url, m);
  }

  const selectedSet = new Set<string>();
  const results: CuratedPhotoResult[] = [];

  let coverUrl = coverImage && allImages.includes(coverImage) ? coverImage : allImages[0];
  selectedSet.add(coverUrl);
  results.push({
    url: coverUrl,
    role: 'Bìa #1',
    label: 'Bìa #1 • Toàn cảnh ấn tượng',
    reason: 'Khung hình tiêu điểm nổi bật mở đầu bài đăng.',
  });

  const pickAt = (ratio: number, role: string, label: string, reason: string) => {
    const startIdx = Math.max(1, Math.floor((allImages.length - 1) * ratio));
    let chosen = '';
    for (let offset = 0; offset < allImages.length; offset++) {
      const candidate = allImages[(startIdx + offset) % allImages.length];
      if (!selectedSet.has(candidate)) {
        chosen = candidate;
        break;
      }
    }
    if (chosen) {
      selectedSet.add(chosen);
      results.push({ url: chosen, role, label, reason });
    }
  };

  pickAt(0.3, 'Lưới #2', 'Lưới #2 • Nhịp điệu cảm xúc', 'Khoảnh khắc tương tác tự nhiên tiếp nối mạch truyện.');
  pickAt(0.62, 'Lưới #3', 'Lưới #3 • Cận cảnh vi mô', 'Cận cảnh ánh mắt, nụ cười và cử chỉ tinh tế.');
  pickAt(0.92, 'Lưới #4', 'Lưới #4 • Dư âm kết thúc', 'Khung hình giàu cảm xúc khép lại bài đăng.');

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
      coverImage,
      images = [],
      selectedImages = [],
      tone = 'LUXURY',
      hotline: customHotline,
      address: customAddress,
      brandName: customBrandName,
      onlyCuration = false,
      // Series cluster & anti-template parameters
      clusterIndex,
      totalClusters,
      clusterTheme,
      clusterAngle,
      previousThemes = [],
      lastEditorialStyleId,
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

    // 3. Load Album & MediaFile Knowledge Chunks from Prisma
    let matchedMediaChunks: Array<{
      url: string;
      chunkTitle: string | null;
      aiContext: string | null;
      aiContextChunk: any;
      width: number | null;
      height: number | null;
    }> = [];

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

    const conceptName = concept || albumInDb?.concept || category || '';

    // 4. Curate Single-Post Photos
    const curatedPhotos = curateFacebookPhotos(
      rawImages,
      coverImage || albumInDb?.coverImage,
      matchedMediaChunks
    );

    const targetClusterUrls: string[] =
      Array.isArray(selectedImages) && selectedImages.length > 0
        ? selectedImages.filter((u: unknown): u is string => typeof u === 'string' && u.trim().length > 0)
        : curatedPhotos.map((p) => p.url);
    const clusterImageSet = new Set<string>(targetClusterUrls);

    if (onlyCuration) {
      const previewChunks = matchedMediaChunks
        .filter((m) => clusterImageSet.size === 0 || clusterImageSet.has(m.url))
        .map((m) => m.chunkTitle || m.aiContext)
        .filter((s): s is string => Boolean(s))
        .slice(0, 4);

      return NextResponse.json({
        success: true,
        postContent: '',
        curatedPhotos,
        chunksUsed: previewChunks,
        contact: {
          hotline: effectiveHotline,
          address: effectiveAddress,
          brandName: effectiveBrandName,
        },
      });
    }

    // 5. WEIGHTED RANDOM SAMPLING OF 3–5 KNOWLEDGE CHUNKS (FRESH MATERIAL PER POST)
    const [generalDbChunks, testimonials, relevantConcept] = await Promise.all([
      prisma.mediaFile.findMany({
        where: { chunkStatus: 'CHUNKED', aiContext: { not: null } },
        select: { url: true, chunkTitle: true, chunkGroup: true, aiContext: true },
        take: 35,
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.testimonial.findMany({
        where: { published: true },
        select: { coupleNames: true, quote: true },
        take: 10,
      }),
      conceptName
        ? prisma.albumConcept.findFirst({
          where: { name: { contains: conceptName, mode: 'insensitive' } },
        })
        : Promise.resolve(null),
    ]);

    const chunkPool: WeightedChunkItem[] = [];

    // A. Chunks belonging directly to the selected photos of THIS cluster (highest weight)
    matchedMediaChunks
      .filter((m) => clusterImageSet.has(m.url))
      .forEach((m) => {
        const chunkObj = m.aiContextChunk as any;
        const snippet = [m.chunkTitle, m.aiContext || chunkObj?.visualDescription]
          .filter(Boolean)
          .join(' — ')
          .trim();
        if (snippet) {
          chunkPool.push({ text: snippet, weight: 10 });
        }
      });

    // B. Brand philosophy, lighting, emotion, and customer experience chunks
    if (setting?.brandBio) {
      chunkPool.push({
        text: `Triết lý nghệ thuật PlusMoments: ${setting.brandBio}`,
        weight: 5,
      });
    }
    if (relevantConcept?.name) {
      chunkPool.push({
        text: `Tinh thần concept: ${relevantConcept.name}`,
        weight: 4,
      });
    }
    if (albumInDb?.seoArticle) {
      const paragraphs = String(albumInDb.seoArticle)
        .split(/\n+/)
        .map((p) => p.replace(/^#+\s*/, '').trim())
        .filter((p) => p.length > 45);
      paragraphs.slice(0, 6).forEach((p) => {
        chunkPool.push({ text: p.slice(0, 240), weight: 4.5 });
      });
    }
    testimonials.forEach((t) => {
      if (t.quote && t.quote.trim().length > 20) {
        chunkPool.push({
          text: `Trải nghiệm khách hàng (${t.coupleNames || 'Dâu Rể'}): "${t.quote.trim().slice(0, 160)}"`,
          weight: 3,
        });
      }
    });

    // C. Semantically overlapping general chunks (moderate weight for fresh inspiration)
    const queryTokens = `${clusterTheme || ''} ${clusterAngle || ''} ${conceptName || ''}`
      .toLowerCase()
      .split(/[\s,;:.!?&()\-–/]+/)
      .filter((w) => w.length >= 3);

    generalDbChunks.forEach((gc) => {
      if (clusterImageSet.has(gc.url)) return;
      const snippet = [gc.chunkTitle || gc.chunkGroup, gc.aiContext]
        .filter(Boolean)
        .join(' — ')
        .trim();
      if (!snippet) return;
      const lower = snippet.toLowerCase();
      let overlap = 0;
      queryTokens.forEach((tok) => {
        if (lower.includes(tok)) overlap += 1;
      });
      if (overlap >= 2) {
        chunkPool.push({ text: snippet.slice(0, 200), weight: 2 + overlap });
      }
    });

    // Randomly sample 3–5 fresh Knowledge Chunks using weighted distribution
    const sampledChunks = weightedSampleChunks(chunkPool, 3, 5);

    // 6. PICK 1 OF 6 ANTI-TEMPLATE EDITORIAL STORYTELLING STRUCTURES
    const editorialStyle = pickEditorialStyle(
      typeof clusterIndex === 'number' ? clusterIndex : undefined,
      lastEditorialStyleId || null
    );

    // 7. LOAD UP TO 5 ACTUAL CLUSTER PHOTOS FOR DIRECT MULTIMODAL VISION INSPECTION
    const visionParts = await loadClusterVisionParts(targetClusterUrls, 5);

    // 8. BUILD HUMAN-LIKE EDITORIAL PROMPT (NO FORCED ATTIRE TEMPLATE, STRICT CLICHÉ BLACKLIST)
    const effectiveTitle = title || albumInDb?.title || 'Bộ Sưu Tập Cưới Nghệ Thuật';
    const effectiveCouple = coupleNames || albumInDb?.coupleNames || 'Hai Bạn Uyên Ương';
    const effectiveConcept = conceptName || albumInDb?.concept || 'Chụp Ảnh Cưới Cao Cấp';
    const effectiveLocation = location || albumInDb?.location || 'PlusMoments Studio';
    const effectiveStory = (summary || description || albumInDb?.subtitle || albumInDb?.description || '').trim();
    const postUrl = `https://plusmoments.vn/${type === 'PACKAGE' ? 'bang-gia' : type === 'BLOG' ? 'blog' : 'bo-suu-tap'
      }/${slug || albumInDb?.slug || ''}`;

    let toneInstruction = '';
    if (tone === 'ROMANTIC') {
      toneInstruction = 'Lãng mạn tinh tế, mềm mại, sâu lắng như những dòng ghi chép tình yêu có thật.';
    } else if (tone === 'MODERN') {
      toneInstruction = 'Trẻ trung, tự nhiên, hiện đại, gần gũi với cặp đôi thế hệ mới.';
    } else if (tone === 'CONCISE') {
      toneInstruction = 'Súc tích, gãy gọn, giàu sức gợi hình trong từng câu ngắn, đi thẳng vào cảm xúc.';
    } else {
      toneInstruction = 'Sang trọng (Luxury Editorial), có chiều sâu điện ảnh, tiết chế mỹ từ, viết tự nhiên như biên tập viên tạp chí cưới.';
    }

    const chunksText =
      sampledChunks.length > 0
        ? sampledChunks.map((c, i) => `• Chất liệu ${i + 1}: ${c}`).join('\n')
        : '• Dựa trực tiếp vào cảm nhận thị giác từ các bức ảnh thực tế đính kèm và tinh thần thương hiệu PlusMoments.';

    const seriesContextBlock = clusterTheme
      ? `\n=== BỐI CẢNH BÀI ĐĂNG TRONG CHUỖI (BÀI #${clusterIndex || 1}${totalClusters ? `/${totalClusters}` : ''}) ===
- Chủ đề gợi ý: "${clusterTheme}"
${clusterAngle ? `- Góc khai thác: "${clusterAngle}"` : ''}
- Số lượng ảnh thực tế của bài này: ${targetClusterUrls.length} ảnh.
${Array.isArray(previousThemes) && previousThemes.length > 0
        ? `- Chủ đề các bài khác trong chuỗi (TUYỆT ĐỐI không lặp ý hay cách mở bài): ${previousThemes.slice(0, 8).join(' | ')}`
        : ''
      }
Nếu nhìn ảnh thật thấy bối cảnh khác chủ đề gợi ý, hãy cập nhật lại "updatedThemeTitle" và "updatedSemanticAngle" cho sát 100% với ảnh thật.`
      : '';

    const systemInstruction = `Bạn là nhiếp ảnh gia chính kiêm Creative Copywriter viết tay cho Fanpage Facebook của PlusMoments Wedding Studio (${effectiveAddress} • Hotline/Zalo: ${effectiveHotline}).
Văn phong của bạn gần gũi, đời thật, sắc gọn và giàu quan sát từ phía sau ống kính — KHÔNG viết văn luận án, KHÔNG sến súa, KHÔNG bịa thông tin.

QUY TẮC TỐI THƯỢNG:
1. QUAN SÁT TRỰC TIẾP ẢNH THẬT ĐÍNH KÈM: Chỉ miêu tả đúng bối cảnh, ánh sáng, biểu cảm, cử chỉ và trang phục thực sự nhìn thấy trong ảnh. CẤM bịa địa chỉ studio ("Cao Thắng") gắn làm nhà cô dâu hay bối cảnh buổi lễ.
2. HOOK 3 GIÂY (DÒNG 1 <= 16 TỪ): Dòng 1 đứng riêng 1 dòng, ngắn gọn, sắc bén khiến người lướt Facebook dừng lại bấm "Xem thêm", viết chuẩn chính tả tiếng Việt (viết hoa đầu câu & tên riêng, KHÔNG viết hoa toàn bộ tiêu đề).
3. VIẾT SỐ TỰ NHIÊN (6h30, 15 phút, 1.5m) — CẤM đánh vần thông số thành chữ ("ba mươi lăm milimét", "hai mét rưỡi"). Mỗi đoạn chỉ 1–3 câu ngắn (<= 45 từ/đoạn).
4. BLACKLIST SÁO NGỮ CẤM TUYỆT ĐỐI:
${AI_CLICHE_BLACKLIST.map((phrase) => `   - "${phrase}"`).join('\n')}
5. TUYỆT ĐỐI KHÔNG NÊU GIÁ TIỀN SỐ (VNĐ, triệu đồng, % giảm giá) và KHÔNG chèn URL vào caption chính.`;

    const userPrompt = `${visionParts.length > 0
      ? `Hãy quan sát thật kỹ ${visionParts.length} tấm ảnh thực tế đính kèm của cụm bài này — chú ý ánh mắt, nụ cười, cử chỉ tay, nguồn sáng, màu sắc và không gian thật trong ảnh rồi mới đặt bút viết.`
      : 'Hãy bám sát thông tin bộ ảnh và các chất liệu tham khảo bên dưới để viết tự nhiên, giàu quan sát.'
      }

=== LỐI VIẾT & CẤU TRÚC MỞ BÀI BẮT BUỘC CHO BÀI NÀY ===
- Lối viết được chọn: ${editorialStyle.label} (${editorialStyle.shortName})
- Hướng dẫn triển khai: ${editorialStyle.promptGuide}
- Giọng văn: ${toneInstruction}

=== THÔNG TIN BỘ ẢNH ===
- Album: "${effectiveTitle}"
- Cặp đôi: "${effectiveCouple}"
- Concept: "${effectiveConcept}"
- Địa điểm: "${effectiveLocation}"
${effectiveStory ? `- Ghi chú album: "${effectiveStory.slice(0, 260)}"` : ''}
${seriesContextBlock}

=== CHẤT LIỆU KNOWLEDGE CHUNKS LẤY MẪU NGẪU NHIÊN (${sampledChunks.length} CHUNKS — CHỈ DÙNG LÀM CẢM HỨNG CÂU CHỮ, KHÔNG SAO CHÉP NẾU KHÁC ẢNH THẬT) ===
${chunksText}

=== BỐ CỤC CAPTION FACEBOOK CHUẨN HIGH-ENGAGEMENT (95 – 155 TỪ, TRONG TRƯỜNG "postContent") ===
1. Dòng 1 (Hook 3 giây): ĐÚNG 1 câu ngắn <= 16 từ đứng riêng 1 dòng (theo công thức "${editorialStyle.shortName}"), viết chuẩn chính tả tiếng Việt (viết hoa đầu câu & tên riêng; KHÔNG viết hoa toàn bộ tiêu đề, KHÔNG mở đầu kiểu "Gửi [Tên]..." hay "Nhiều cặp đôi...").
2. 2–3 đoạn siêu thoáng (mỗi đoạn 1–3 câu, <= 45 từ) kể cảm xúc thật của ${effectiveCouple} và không khí buổi chụp tại ${effectiveLocation}. KHÔNG liệt kê thông số kiểu "• Cặp đôi: ...".
3. Kết thân bài bằng ĐÚNG 1 câu hỏi mở rất ngắn, tự nhiên, dính chặt câu chuyện vừa kể (cấm hỏi sáo kiểu "thích màu truyền thống hay hiện đại").
4. Chân bài tối giản đúng 2 dòng + 3–4 hashtag CamelCase chuẩn (KHÔNG có "---", KHÔNG chèn bất kỳ URL nào trong caption chính):
PlusMoments — Wedding Pictures & Films
${effectiveAddress} • Zalo/Hotline: ${effectiveHotline}
#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM

=== ĐỊNH DẠNG ĐẦU RA DUY NHẤT (JSON HỢP LỆ) ===
{
  "updatedThemeTitle": "Tên chủ đề ngắn gọn 5-10 từ phản ánh đúng nhất ảnh thực tế của cụm này",
  "updatedSemanticAngle": "1 câu mô tả góc khai thác cảm xúc & bối cảnh thực tế của cụm này",
  "postContent": "Toàn bộ nội dung caption Facebook hoàn chỉnh (KHÔNG chứa URL)"
}
Chỉ trả về JSON thuần túy, không kèm văn bản nào bên ngoài JSON.`;

    // 9. CALL GEMINI MULTIMODAL WITH TEMPERATURE = 0.85 FOR NATURAL LEXICAL VARIETY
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

    let generatedPostContent = '';
    let updatedThemeTitle: string | undefined;
    let updatedSemanticAngle: string | undefined;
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
                temperature: 0.85,
                responseMimeType: 'application/json',
              },
            }),
            signal: AbortSignal.timeout(24000),
          });

          const data = await res.json().catch(() => null);
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
          if (res.ok && rawText) {
            const parsed = extractJsonObject(rawText);
            if (parsed && typeof parsed.postContent === 'string' && parsed.postContent.trim()) {
              generatedPostContent = parsed.postContent.trim();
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

    // 10. HUMAN-LIKE FALLBACK BY 3-SECOND HOOK STYLE (ZERO CLICHÉS, ZERO LINKS IN CAPTION)
    if (!generatedPostContent) {
      const styleOpeners: Record<string, string> = {
        MICRO_MOMENT: `Có những khoảnh khắc trong buổi chụp cùng ${effectiveCouple} mà cả ekip bấm máy cũng phải lặng đi vài giây. Chỉ một cái siết tay khẽ và ánh mắt cong lên khi cười, nhưng đủ giữ trọn vẹn cảm xúc thật nhất.`,
        RELATABLE_TRUTH: `Nhiều cặp đôi hay hỏi PlusMoments: Làm sao để chụp ảnh cưới mà không bị gượng? Câu trả lời nằm ngay ở cách ${effectiveCouple} thoải mái trò chuyện và quên hẳn sự hiện diện của ống kính giữa ${effectiveLocation}.`,
        TAG_A_FRIEND: `Thanh xuân rực rỡ nhất chính là lúc được đứng cạnh người thương và những người bạn thân nhất trong ngày trọng đại. Nhìn lại bộ ảnh "${effectiveTitle}" của ${effectiveCouple}, từng khung hình đều đầy ắp tiếng cười tự nhiên.`,
        BEHIND_THE_LENS: `Không cần tạo dáng cầu kỳ hay kịch bản gò bó — chỉ cần chọn đúng nhịp ánh sáng tự nhiên tại ${effectiveLocation} để ${effectiveCouple} bước chậm lại bên nhau, cảm xúc sẽ tự dẫn lối cho cả bộ ảnh.`,
      };

      const bodyLead = styleOpeners[editorialStyle.id] || styleOpeners.MICRO_MOMENT;
      const angleLine = updatedSemanticAngle || clusterAngle || '';

      generatedPostContent = `${bodyLead}${angleLine ? `\n\n${angleLine}` : ''}

Còn bạn, bạn thích bộ ảnh cưới của mình mang không khí rộn ràng bên hội bạn thân hay ấm cúng, riêng tư chỉ có hai người?

PlusMoments — Wedding Pictures & Films
32/35 Cao Thắng, Q.3, TP.HCM • Zalo tư vấn: ${effectiveHotline}
#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM`;
    }

    generatedPostContent = stripLinksFromFacebookCaption(generatedPostContent);
    const firstCommentText = await generateContextFirstCommentWithGemini({
      caption: generatedPostContent,
      type: postUrl.includes('/blog/') ? 'blog' : 'album',
      url: postUrl,
      title: effectiveTitle,
      coupleNames: effectiveCouple,
      location: effectiveLocation,
    });

    return NextResponse.json({
      success: true,
      postContent: generatedPostContent,
      firstCommentText,
      curatedPhotos,
      chunksUsed: sampledChunks,
      editorialStyleId: editorialStyle.id,
      editorialStyleLabel: editorialStyle.label,
      updatedThemeTitle: updatedThemeTitle || null,
      updatedSemanticAngle: updatedSemanticAngle || null,
      visionImagesAnalyzed: visionParts.length,
      modelUsed: usedModel || 'editorial-fallback',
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
