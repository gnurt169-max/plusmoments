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
    let candidateUrls: string[] = (Array.isArray(demoImages) ? demoImages : [])
      .map((u: any) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u: string) => u.startsWith('http://') || u.startsWith('https://') || u.startsWith('/uploads/'));

    if (currentCoverImage && typeof currentCoverImage === 'string' && currentCoverImage.trim()) {
      candidateUrls.unshift(currentCoverImage.trim());
    }
    candidateUrls = Array.from(new Set(candidateUrls));

    let autoFetchedFromDb = false;

    // 2. NẾU GÓI CÓ 0 ẢNH HOẶC CHỈ CÓ 1 ẢNH: Tự động truy vấn từ DB (Albums & MediaFiles)
    if (candidateUrls.length < 2) {
      const searchTerms = [
        name,
        category,
        'ngày cưới',
        'cưới',
        'pre-wedding',
        'studio',
        'phóng sự',
        'classic',
        'luxury',
      ].filter(Boolean);

      // 2.1 Tìm ảnh từ các Album gắn kèm hoặc Album có concept/title khớp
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

      // 2.2 Tìm thêm ảnh từ MediaFile trong kho lưu trữ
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
          chunkTitle: true,
          aiContextChunk: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });

      const dbPhotoUrls = mediaFiles.map((m) => m.url);

      // Hợp nhất các nguồn ảnh
      const mergedPool = Array.from(
        new Set([...candidateUrls, ...albumPhotoUrls, ...dbPhotoUrls])
      ).filter((u) => u && (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('/uploads/')));

      if (mergedPool.length > 0) {
        // Lấy tối đa 12 ảnh đa dạng để AI phân tích và tuyển chọn 6-8 ảnh
        candidateUrls = mergedPool.slice(0, 16);
        autoFetchedFromDb = true;
      }
    }

    if (candidateUrls.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Chưa tìm thấy ảnh nào trong Kho Media hoặc Album để AI tuyển chọn. Vui lòng tải ảnh lên Kho Media trước!',
        },
        { status: 400 }
      );
    }

    // 3. Truy xuất metadata và chunk AI từ MediaFile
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
        width && height ? (height >= width ? 'portrait (dọc 4:5/3:4)' : 'landscape (ngang 16:9/3:2)') : 'portrait (dọc)';

      return {
        id: `img_${idx + 1}`,
        url,
        orientation,
        chunkTitle: match?.chunkTitle || chunk?.chunkName || '',
        composition: chunk?.composition || '',
        lighting: chunk?.lighting || '',
        subject: chunk?.subject || '',
        tags: Array.isArray(chunk?.tags) ? chunk.tags.slice(0, 5).join(', ') : '',
      };
    });

    // 4. Cấu hình Gemini AI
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

    let cleanModel = candidateModels[0] || 'gemini-3.1-flash-lite';

    const systemInstruction = `Bạn là Giám đốc Nghệ thuật & Biên tập Triển lãm (Art Director & Photo Curator) hàng đầu của PlusMoments Studio.
Nhiệm vụ: Tuyển chọn bộ ảnh demo thực tế từ 6 đến 8 tấm ảnh đắt giá nhất, sắp xếp theo đúng mạch tự sự điện ảnh (Cinematic Narrative Flow), gán nhãn vai trò từng ảnh và đề xuất bố cục hiển thị tối ưu cho Gói Dịch Vụ Cưới.

Quy tắc biên tập nghệ thuật ảnh cưới:
1. Ảnh Bìa Đại Diện (Cover Image - Tỷ lệ 4:5): Chọn 01 tấm ảnh chân dung dọc (portrait) ấn tượng nhất, ánh sáng nghệ thuật, cảm xúc thăng hoa làm bìa đại diện.
2. Mạch tự sự điện ảnh chuẩn (Narrative Flow):
   - Vị trí #1: "Mở đầu toàn cảnh" (Establishing / Concept Shot - Khung cảnh hoặc khoảnh khắc ấn tượng dẫn dắt).
   - Vị trí #2–#3: "Khoảnh khắc nghi lễ" / "Tương tác dâu rể" (Key Ritual / Couple Moments - Cảm xúc chân thực, ánh mắt, nụ cười).
   - Vị trí #4–#5: "Cận cảnh chi tiết" (Detail Shots - Nhẫn cưới, váy hoa, góc nghiêng điện ảnh, phụ kiện).
   - Vị trí #6–#8: "Kết thúc cảm xúc" (Emotional Finale - Nụ hôn hạnh phúc, cái ôm sâu lắng, hoàng hôn lãng mạn).
3. Đề xuất kiểu bố cục (galleryLayout):
   - 'editorial-masonry': Bộ ảnh đan xen nhịp nhàng giữa ảnh dọc & ảnh ngang như tạp chí thời trang (Vogue/Elle).
   - 'magazine-grid': Bộ ảnh studio/chân dung thanh lịch, đồng nhất 3 cột chuẩn mực.
   - 'cinematic-showcase': Bộ ảnh phóng sự cưới hoặc ngoại cảnh có nhiều khung hình ngang điện ảnh rộng lớn.`;

    const userPrompt = `Phân tích danh sách ${photoMetaList.length} ảnh ứng viên của Gói Dịch Vụ Cưới:
- Tên gói dịch vụ: "${name || 'Gói Dịch Vụ Cưới'}"
- Phân loại / Concept: "${category || 'PRE_WEDDING'}"
- Lời tựa: "${subtitle || ''}"
${inclusions ? `- Quyền lợi cam kết: "${inclusions}"` : ''}

Danh sách ảnh ứng viên:
${JSON.stringify(photoMetaList, null, 2)}

Hãy phân tích và thực hiện:
1. Đề xuất 01 ảnh làm Ảnh Bìa Đại Diện (Tỷ lệ 4:5).
2. Tuyển chọn 6 đến 8 tấm ảnh xuất sắc và đa dạng nhất, sắp xếp theo đúng mạch tự sự điện ảnh (#1 Mở đầu $\rightarrow$ #2 Khoảnh khắc $\rightarrow$ #3 Cận cảnh $\rightarrow$ #4 Kết thúc).
3. Gán nhãn vai trò ngắn gọn (2-4 từ) cho từng ảnh: VD: "Toàn cảnh", "Khoảnh khắc", "Nghi lễ", "Cận cảnh", "Kết thúc".
4. Chọn kiểu bố cục hiển thị phù hợp nhất ('editorial-masonry' | 'magazine-grid' | 'cinematic-showcase').

BẮT BUỘC TRẢ VỀ JSON THUẦN TÚY CÓ CẤU TRÚC:
{
  "recommendedCoverUrl": "...URL ảnh bìa...",
  "recommendedCoverReason": "...Lý do chọn làm ảnh bìa 4:5...",
  "curatedPhotos": [
    {
      "url": "...URL ảnh...",
      "role": "Mở đầu toàn cảnh" | "Khoảnh khắc dâu rể" | "Nghi lễ chính" | "Cận cảnh chi tiết" | "Kết thúc cảm xúc",
      "order": 1
    }
  ],
  "galleryLayout": "editorial-masonry" | "magazine-grid" | "cinematic-showcase",
  "layoutReason": "...Lý do đề xuất bố cục...",
  "curationNotes": "...Ghi chú ngắn về mạch cảm xúc bộ ảnh..."
}`;

    let parsedResult: any = null;

    if (apiKey) {
      for (const modelName of candidateModels) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const payload = {
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.3 },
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
            if (extracted && (extracted.curatedPhotos || extracted.orderedDemoImages)) {
              parsedResult = extracted;
              break;
            }
          }
        } catch (err: any) {
          console.warn(`[GEMINI_PACKAGE_AI_WARN] Model ${modelName} failed: ${err.message}`);
        }
      }
    }

    // Heuristic Deterministic Fallback if AI offline or timeout
    const defaultRoles = [
      'Mở đầu toàn cảnh',
      'Khoảnh khắc dâu rể',
      'Nghi lễ chính',
      'Cận cảnh chi tiết',
      'Tương tác tự nhiên',
      'Kết thúc cảm xúc',
      'Ánh sáng nghệ thuật',
      'Khung hình biểu tượng',
    ];

    if (!parsedResult) {
      const portraitPhotos = photoMetaList.filter((p) => p.orientation.includes('portrait'));
      const recommendedCover = currentCoverImage || portraitPhotos[0]?.url || candidateUrls[0];
      const selectedPool = candidateUrls.slice(0, 8);

      parsedResult = {
        recommendedCoverUrl: recommendedCover,
        recommendedCoverReason: 'Ảnh chân dung có bố cục dọc tập trung, ánh sáng tương phản tốt chuẩn tỷ lệ 4:5.',
        curatedPhotos: selectedPool.map((url, idx) => ({
          url,
          role: defaultRoles[idx] || 'Khoảnh khắc',
          order: idx + 1,
        })),
        galleryLayout: 'editorial-masonry',
        layoutReason: 'Bố cục Editorial Masonry tạo nhịp điệu thị giác tự nhiên, đan xen ảnh dọc và ngang chuẩn tạp chí.',
        curationNotes: 'Bộ ảnh được chọn lọc theo mạch từ bao quát bối cảnh đến cảm xúc cận cảnh.',
      };
    }

    // Chuẩn hóa danh sách ảnh trả về
    let finalCurated: Array<{ url: string; role: string; order: number }> = [];

    if (Array.isArray(parsedResult.curatedPhotos) && parsedResult.curatedPhotos.length > 0) {
      finalCurated = parsedResult.curatedPhotos
        .filter((item: any) => item && typeof item.url === 'string' && item.url.trim().length > 0)
        .map((item: any, idx: number) => ({
          url: item.url.trim(),
          role: item.role || defaultRoles[idx] || 'Khoảnh khắc',
          order: idx + 1,
        }));
    } else if (Array.isArray(parsedResult.orderedDemoImages)) {
      finalCurated = parsedResult.orderedDemoImages
        .filter((u: any) => typeof u === 'string' && u.trim().length > 0)
        .map((u: string, idx: number) => ({
          url: u.trim(),
          role: defaultRoles[idx] || 'Khoảnh khắc',
          order: idx + 1,
        }));
    }

    // Đảm bảo có ít nhất 4-8 ảnh nếu ứng viên dồi dào
    if (finalCurated.length < 6 && candidateUrls.length >= 6) {
      const existingUrls = new Set(finalCurated.map((c) => c.url));
      for (const u of candidateUrls) {
        if (!existingUrls.has(u)) {
          finalCurated.push({
            url: u,
            role: defaultRoles[finalCurated.length] || 'Khoảnh khắc',
            order: finalCurated.length + 1,
          });
          existingUrls.add(u);
          if (finalCurated.length >= 8) break;
        }
      }
    }

    const orderedUrls = finalCurated.map((c) => c.url);
    const finalCover = parsedResult.recommendedCoverUrl && candidateUrls.includes(parsedResult.recommendedCoverUrl)
      ? parsedResult.recommendedCoverUrl
      : (currentCoverImage || orderedUrls[0] || candidateUrls[0]);

    return NextResponse.json({
      success: true,
      autoFetchedFromDb,
      recommendedCoverUrl: finalCover,
      recommendedCoverReason: parsedResult.recommendedCoverReason || 'Ảnh có bố cục chân dung chuẩn tỉ lệ 4:5.',
      orderedDemoImages: orderedUrls,
      curatedPhotos: finalCurated,
      galleryLayout: parsedResult.galleryLayout || 'editorial-masonry',
      layoutReason: parsedResult.layoutReason || 'Bố cục tự nhiên chuẩn tạp chí.',
      curationNotes: parsedResult.curationNotes || '',
    });
  } catch (error: any) {
    console.error('Package AI Suggest Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi xử lý AI tối ưu bộ ảnh.' },
      { status: 500 }
    );
  }
}
