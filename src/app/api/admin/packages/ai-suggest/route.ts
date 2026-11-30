import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession, assertRole } from '@/lib/auth';
import { AdminRole } from '@prisma/client';

export const dynamic = 'force-dynamic';

function extractJsonFromText(text: string): any {
  if (!text) return null;
  try {
    return JSON.parse(text.trim());
  } catch {}

  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch && jsonMatch[1]) {
    try {
      return JSON.parse(jsonMatch[1].trim());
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

// Interleaving helper: luân phiên xen kẽ ảnh dọc & ảnh ngang/toàn cảnh để nhịp thị giác tự nhiên
function interleavePhotoPool(
  photos: Array<{ url: string; orientation: string; filename: string }>,
  targetCoverUrl: string
): string[] {
  // 1. Tấm cover mục tiêu luôn ở vị trí #1
  const others = photos.filter((p) => p.url !== targetCoverUrl);

  const portraits = others.filter((p) => p.orientation.includes('portrait'));
  const landscapes = others.filter((p) => !p.orientation.includes('portrait'));

  const result: string[] = [targetCoverUrl];
  let pIdx = 0;
  let lIdx = 0;

  // Vì ảnh bìa #1 thường là ảnh dọc, ảnh tiếp theo ưu tiên ảnh ngang để tạo nhịp điệu thị giác
  let preferLandscape = true;

  while (pIdx < portraits.length || lIdx < landscapes.length) {
    if (preferLandscape) {
      if (lIdx < landscapes.length) {
        result.push(landscapes[lIdx++].url);
      } else if (pIdx < portraits.length) {
        result.push(portraits[pIdx++].url);
      }
      preferLandscape = false;
    } else {
      if (pIdx < portraits.length) {
        result.push(portraits[pIdx++].url);
      } else if (lIdx < landscapes.length) {
        result.push(landscapes[lIdx++].url);
      }
      preferLandscape = true;
    }
  }

  return result;
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.ADMIN, AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const body = await request.json();
    const {
      name,
      category,
      subtitle,
      inclusions,
      currentCoverImage,
      demoImages = [],
      albumIds = [],
    } = body;

    // 1. Lọc danh sách ảnh truyền lên từ client
    const rawDemoUrls: string[] = (Array.isArray(demoImages) ? demoImages : [])
      .map((u: any) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u: string) => u.startsWith('http://') || u.startsWith('https://') || u.startsWith('/') || u.startsWith('data:image/'));

    // Giữ đúng thứ tự và loại bỏ duplicate (nếu có)
    const userImageUrls = Array.from(new Set(rawDemoUrls));
    const hasUserImages = userImageUrls.length > 0;

    let candidateUrls: string[] = [];
    let autoFetchedFromDb = false;

    if (hasUserImages) {
      // QUY TẮC BẮT BUỘC: Nếu gói đang có N ảnh (N > 0), BẮT BUỘC GIỮ NGUYÊN 100% ĐỦ N ẢNH ĐÓ!
      // Không cắt bớt (slice), không xóa, không thêm ảnh lạ ngoài danh sách người dùng.
      candidateUrls = [...userImageUrls];
      autoFetchedFromDb = false;
    } else {
      // N === 0: Tự động truy vấn 6-8 ảnh từ DB (Albums & MediaFiles)
      const albums = await prisma.album.findMany({
        where: {
          OR: [
            ...(Array.isArray(albumIds) && albumIds.length > 0 ? [{ id: { in: albumIds } }] : []),
            ...(category ? [{ concept: { contains: category, mode: 'insensitive' as const } }] : []),
            ...(name ? [{ title: { contains: name.slice(0, 10), mode: 'insensitive' as const } }] : []),
            { published: true },
          ],
        },
        select: {
          coverImage: true,
          media: {
            select: { url: true, altText: true },
            take: 12,
          },
        },
        take: 4,
      });

      const albumPhotoUrls: string[] = [];
      albums.forEach((alb) => {
        if (alb.coverImage) albumPhotoUrls.push(alb.coverImage);
        alb.media.forEach((m) => {
          if (m.url) albumPhotoUrls.push(m.url);
        });
      });

      const mediaFiles = await prisma.mediaFile.findMany({
        where: {
          format: { in: ['WEBP', 'webp', 'JPG', 'jpg', 'PNG', 'png'] },
          OR: [
            { chunkStatus: 'CHUNKED' },
            { folder: { name: { not: 'Bảng giá Plus Moments' } } },
          ],
        },
        select: {
          url: true,
          width: true,
          height: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });

      const dbPhotoUrls = mediaFiles.map((m) => m.url);
      const mergedPool = Array.from(new Set([...albumPhotoUrls, ...dbPhotoUrls])).filter(
        (u) => u && (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('/'))
      );

      if (mergedPool.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: 'Chưa tìm thấy ảnh nào trong Kho Media hoặc Album để AI tuyển chọn. Vui lòng tải ảnh lên Kho Media trước!',
          },
          { status: 400 }
        );
      }

      // Tuyển chọn 6-8 ảnh đa dạng từ DB
      candidateUrls = mergedPool.slice(0, 8);
      autoFetchedFromDb = true;
    }

    // 2. Truy xuất metadata của candidateUrls từ MediaFile
    const matchedFiles = await prisma.mediaFile.findMany({
      where: {
        url: { in: candidateUrls },
      },
      select: {
        url: true,
        width: true,
        height: true,
        aiContextChunk: true,
        chunkTitle: true,
      },
    });

    const fileMap = new Map<string, any>();
    matchedFiles.forEach((f) => fileMap.set(f.url, f));

    const photoMetaList = candidateUrls.map((url, idx) => {
      const match = fileMap.get(url);
      const chunk = (match?.aiContextChunk as any) || {};
      const width = match?.width || 0;
      const height = match?.height || 0;
      const orientation =
        width && height
          ? height >= width
            ? 'portrait (dọc 4:5/3:4)'
            : 'landscape (ngang 16:9/3:2)'
          : url.toLowerCase().includes('portrait') || idx === 0
          ? 'portrait (dọc 4:5/3:4)'
          : 'landscape (ngang)';

      return {
        id: `img_${idx + 1}`,
        url,
        orientation,
        chunkTitle: match?.chunkTitle || chunk?.chunkName || '',
        subject: chunk?.subject || '',
        tags: Array.isArray(chunk?.tags) ? chunk.tags.slice(0, 5).join(', ') : '',
        filename: url.split('/').pop()?.split('?')[0] || `photo_${idx + 1}`,
      };
    });

    // Xác định ảnh ứng viên làm Bìa (Cover):
    // Ưu tiên currentCoverImage nếu có trong candidateUrls, hoặc ảnh chân dung dọc đầu tiên
    const portraitCandidates = photoMetaList.filter((p) => p.orientation.includes('portrait'));
    const defaultCoverUrl =
      currentCoverImage && candidateUrls.includes(currentCoverImage.trim())
        ? currentCoverImage.trim()
        : portraitCandidates[0]?.url || candidateUrls[0];

    // 3. Cấu hình Gemini AI
    const setting = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
    });
    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';

    const candidateModels = [
      (setting?.geminiModel || 'gemini-3.1-flash-lite').replace(/^models\//, '').trim(),
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.8-flash',
    ].filter((m, idx, arr) => m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx);

    let parsedResult: any = null;

    if (apiKey) {
      const systemInstruction = `Bạn là Giám đốc Nghệ thuật & Biên tập Triển lãm (Art Director & Photo Curator) hàng đầu của PlusMoments Studio.
Nhiệm vụ: Sắp xếp lại thứ tự của ĐÚNG TOÀN BỘ ${candidateUrls.length} ảnh demo của Gói Dịch Vụ Cưới theo mạch cảm xúc điện ảnh và nguyên tắc Xen Kẽ Đa Dạng Khung Hình (Interleaving).

QUY TẮC BẮT BUỘC:
1. Vị trí #1 (Ảnh Bìa Đại Diện - Tỷ lệ dọc 4:5 / 3:4):
   - Đưa tấm ảnh đắt giá nhất của cô dâu / cặp đôi làm vị trí #1 để đồng bộ làm Ảnh Bìa Đại Diện của gói dịch vụ.
2. Xen kẽ đa dạng khung hình (Interleaving Flow):
   - Tuyệt đối KHÔNG xếp các ảnh có cùng góc chụp, cùng tỷ lệ hoặc tên file gần giống nhau đứng cạnh nhau.
   - Luân phiên xen kẽ nhịp nhàng: Ảnh chân dung đôi / cô dâu -> Ảnh khoảnh khắc nghi lễ / tương tác -> Ảnh toàn cảnh không gian / tập thể -> Ảnh kết thúc cảm xúc.
3. BẢO TOÀN 100% DANH SÁCH ẢNH:
   - Danh sách trả về BẮT BUỘC phải chứa đủ ${candidateUrls.length} URL ảnh ban đầu, không được xóa bớt, không cắt bớt và không thêm URL ngoài.
4. Đề xuất kiểu bố cục (galleryLayout):
   - 'editorial-masonry': Bộ ảnh đan xen nhịp nhàng giữa ảnh dọc & ngang chuẩn tạp chí.
   - 'magazine-grid': Bộ ảnh chân dung thanh lịch, đồng nhất 3 cột chuẩn mực.
   - 'cinematic-showcase': Bộ ảnh phóng sự cưới hoặc ngoại cảnh có nhiều khung hình ngang điện ảnh.`;

      const userPrompt = `Phân tích và sắp xếp ${candidateUrls.length} ảnh của Gói Dịch Vụ Cưới:
- Tên gói dịch vụ: "${name || 'Gói Dịch Vụ Cưới'}"
- Phân loại / Concept: "${category || 'PRE_WEDDING'}"
${currentCoverImage ? `- Ảnh bìa hiện tại: "${currentCoverImage}"` : ''}

Danh sách ${candidateUrls.length} ảnh:
${JSON.stringify(photoMetaList, null, 2)}

Hãy trả về JSON thuần túy (không kèm markdown):
{
  "recommendedCoverUrl": "${defaultCoverUrl}",
  "orderedDemoImages": [
    "...URL ảnh #1 (bìa)...",
    "...URL ảnh #2...",
    ...đủ ${candidateUrls.length} URL...
  ],
  "galleryLayout": "editorial-masonry" | "magazine-grid" | "cinematic-showcase",
  "layoutReason": "Lý do ngắn gọn đề xuất bố cục"
}`;

      for (const modelName of candidateModels) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const payload = {
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.2 },
          };

          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(15000),
          });

          const data = await res.json().catch(() => null);
          const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (candidateText) {
            const extracted = extractJsonFromText(candidateText);
            if (extracted && Array.isArray(extracted.orderedDemoImages) && extracted.orderedDemoImages.length > 0) {
              parsedResult = extracted;
              break;
            }
          }
        } catch (err: any) {
          console.warn(`[GEMINI_PACKAGE_AI_WARN] Model ${modelName} failed: ${err.message}`);
        }
      }
    }

    // 4. CHUẨN HÓA & BẢO TOÀN 100% ẢNH CỦA NGƯỜI DÙNG
    const candidateSet = new Set(candidateUrls);
    let orderedUrls: string[] = [];

    // Lấy các URL từ kết quả AI nếu hợp lệ
    if (parsedResult && Array.isArray(parsedResult.orderedDemoImages)) {
      const seen = new Set<string>();
      for (const item of parsedResult.orderedDemoImages) {
        const u = typeof item === 'string' ? item.trim() : (item?.url ? String(item.url).trim() : '');
        if (candidateSet.has(u) && !seen.has(u)) {
          orderedUrls.push(u);
          seen.add(u);
        }
      }
    }

    // Xác định Cover URL mục tiêu
    const targetCover =
      parsedResult?.recommendedCoverUrl && candidateSet.has(parsedResult.recommendedCoverUrl.trim())
        ? parsedResult.recommendedCoverUrl.trim()
        : defaultCoverUrl;

    // Nếu AI thiếu ảnh hoặc AI không chạy, dùng thuật toán Interleaving đảm bảo 100% ảnh không bị mất
    if (orderedUrls.length < candidateUrls.length) {
      const missingUrls = candidateUrls.filter((u) => !orderedUrls.includes(u));
      if (orderedUrls.length === 0) {
        // AI không phản hồi: chạy thuật toán xen kẽ toàn bộ
        orderedUrls = interleavePhotoPool(
          photoMetaList.map((p) => ({
            url: p.url,
            orientation: p.orientation,
            filename: p.filename,
          })),
          targetCover
        );
      } else {
        // AI chỉ trả về một phần: bổ sung toàn bộ ảnh còn thiếu
        orderedUrls.push(...missingUrls);
      }
    }

    // BẮT BUỘC: Đưa targetCover lên VỊ TRÍ #1
    const coverIdx = orderedUrls.indexOf(targetCover);
    if (coverIdx > 0) {
      orderedUrls.splice(coverIdx, 1);
      orderedUrls.unshift(targetCover);
    } else if (coverIdx === -1 && candidateSet.has(targetCover)) {
      orderedUrls.unshift(targetCover);
    }

    // Đảm bảo không trùng và số lượng chính xác 100%
    orderedUrls = Array.from(new Set(orderedUrls)).filter((u) => candidateSet.has(u));

    // Bất kỳ ảnh nào vô tình còn thiếu trong candidateUrls, lập tức bổ sung ở cuối
    for (const u of candidateUrls) {
      if (!orderedUrls.includes(u)) {
        orderedUrls.push(u);
      }
    }

    const finalCoverUrl = orderedUrls[0] || targetCover;

    return NextResponse.json({
      success: true,
      autoFetchedFromDb,
      recommendedCoverUrl: finalCoverUrl,
      recommendedCoverReason: 'Ảnh bìa chân dung nổi bật nhất đã được đưa lên vị trí #1.',
      orderedDemoImages: orderedUrls,
      galleryLayout: parsedResult?.galleryLayout || 'editorial-masonry',
      layoutReason: parsedResult?.layoutReason || 'Bố cục đa dạng nhịp điệu thị giác.',
    });
  } catch (error: any) {
    console.error('Package AI Suggest Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi xử lý AI tối ưu bộ ảnh.' },
      { status: 500 }
    );
  }
}
