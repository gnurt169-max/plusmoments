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
      promptOverride,
    } = body;

    // Filter valid URLs
    const rawUrls: string[] = (Array.isArray(demoImages) ? demoImages : [])
      .map((u: any) => (typeof u === 'string' ? u.trim() : ''))
      .filter((u: string) => u.startsWith('http://') || u.startsWith('https://'));

    // Include cover image if available
    const allCandidateUrls = Array.from(
      new Set(
        [
          currentCoverImage && typeof currentCoverImage === 'string' ? currentCoverImage.trim() : '',
          ...rawUrls,
        ].filter(Boolean)
      )
    );

    if (allCandidateUrls.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Chưa có ảnh nào trong bộ ảnh demo. Vui lòng thêm ít nhất 2 ảnh để AI phân tích và sắp xếp!',
        },
        { status: 400 }
      );
    }

    // 1. Fetch visual chunk context from DB for candidate URLs
    const matchedFiles = await prisma.mediaFile.findMany({
      where: {
        url: { in: allCandidateUrls },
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

    const photoMetaList = allCandidateUrls.map((url, idx) => {
      const match = fileMap.get(url);
      const chunk = (match?.aiContextChunk as any) || {};
      const width = match?.width || 0;
      const height = match?.height || 0;
      const orientation =
        width && height ? (height >= width ? 'portrait (dọc)' : 'landscape (ngang)') : 'unknown';

      return {
        index: idx + 1,
        url,
        orientation,
        chunkTitle: match?.chunkTitle || chunk?.chunkName || '',
        composition: chunk?.composition || '',
        lighting: chunk?.lighting || '',
        subject: chunk?.subject || '',
        keywords: Array.isArray(chunk?.tags) ? chunk.tags.slice(0, 5).join(', ') : '',
      };
    });

    // 2. Fetch system settings for Gemini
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
Nhiệm vụ của bạn là tuyển chọn và sắp xếp bộ ảnh demo cho gói dịch vụ cưới cao cấp để trình diễn trên website và ấn phẩm lookbook.

Quy tắc biên tập nghệ thuật ảnh cưới:
1. Ảnh Bìa Đại Diện (Cover Image - Tỷ lệ 4:5): Phải là bức ảnh có bố cục ấn tượng nhất, ánh sáng xuất sắc, cảm xúc ngập tràn, tôn vinh dâu rể hoặc vẻ đẹp trang phục/khung cảnh đặc trưng của gói. Ưu tiên ảnh chân dung dọc (portrait).
2. Trật tự dẫn dắt cảm xúc tự sự (Storytelling Order):
   - Mở đầu: Khung cảnh toàn cảnh (Establishing Shot) hoặc ảnh biểu tượng truyền cảm hứng.
   - Thân bài: Khoảnh khắc nghi lễ / tương tác chân thật / ánh mắt / nụ cười ngọt ngào của dâu rể.
   - Chi tiết: Cận cảnh nhẫn cưới, váy hoa, phụ kiện, góc nghiêng điện ảnh (Detail shots).
   - Kết thúc: Khung hình sâu lắng, tình tứ hoặc nụ hôn hạnh phúc (Emotional Finale).
3. Đề xuất kiểu bố cục hiển thị (galleryLayout):
   - 'editorial-masonry': Phù hợp nhất cho bộ ảnh phong phú xen kẽ giữa ảnh dọc & ảnh ngang, tạo nhịp điệu tạp chí hiện đại phá cách.
   - 'magazine-grid': Phù hợp cho bộ ảnh studio, chân dung thời trang chỉn chu, đồng đều nhịp nhàng 3 cột.
   - 'cinematic-showcase': Phù hợp cho phóng sự cưới hoặc ngoại cảnh rộng lớn với nhiều khung hình ngang điện ảnh có chiều sâu.`;

    const userPrompt = `Phân tích danh sách ${allCandidateUrls.length} ảnh demo của Gói Dịch Vụ Cưới:
- Tên gói: "${name || 'Gói Dịch Vụ Cưới'}"
- Phân loại: "${category || 'PRE_WEDDING'}"
- Lời tựa: "${subtitle || ''}"
${inclusions ? `- Quyền lợi chính: "${inclusions}"` : ''}

Danh sách hình ảnh hiện có:
${JSON.stringify(photoMetaList, null, 2)}

Hãy phân tích và thực hiện:
1. Đề xuất chọn 01 ảnh làm Ảnh Bìa Đại Diện (Tỷ lệ 4:5).
2. Sắp xếp lại toàn bộ các ảnh còn lại theo mạch tự sự điện ảnh lôi cuốn nhất.
3. Chọn kiểu bố cục hiển thị tối ưu nhất ('editorial-masonry' | 'magazine-grid' | 'cinematic-showcase') và giải thích lý do ngắn gọn.

BẮT BUỘC TRẢ VỀ JSON THUẦN TÚY CÓ CẤU TRÚC:
{
  "recommendedCoverUrl": "...URL của ảnh được chọn làm bìa...",
  "recommendedCoverReason": "...Lý do chọn làm ảnh bìa (1-2 câu ngắn gọn)...",
  "orderedDemoImages": [
    "...URL ảnh 1...",
    "...URL ảnh 2...",
    "...URL ảnh n..."
  ],
  "galleryLayout": "editorial-masonry" | "magazine-grid" | "cinematic-showcase",
  "layoutReason": "...Lý do đề xuất bố cục này (1-2 câu)...",
  "curationNotes": "...Ghi chú ngắn về mạch cảm xúc của bộ ảnh..."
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
            if (extracted && extracted.orderedDemoImages && Array.isArray(extracted.orderedDemoImages)) {
              parsedResult = extracted;
              break;
            }
          }
        } catch (err: any) {
          console.warn(`[GEMINI_PACKAGE_AI_WARN] Model ${modelName} failed: ${err.message}`);
        }
      }
    }

    // Heuristic deterministic fallback if Gemini unavailable or failed
    if (!parsedResult) {
      // Pick best portrait or first image as cover
      const portraitCandidate = photoMetaList.find((p) => p.orientation.includes('portrait')) || photoMetaList[0];
      const recommendedCover = currentCoverImage || portraitCandidate?.url || allCandidateUrls[0];
      const remainingUrls = allCandidateUrls.filter((u) => u !== recommendedCover);

      parsedResult = {
        recommendedCoverUrl: recommendedCover,
        recommendedCoverReason: 'Ảnh chân dung có bố cục tập trung, tương phản ánh sáng nổi bật và phù hợp khung tỉ lệ 4:5 chuẩn sang trọng.',
        orderedDemoImages: [recommendedCover, ...remainingUrls],
        galleryLayout: 'editorial-masonry',
        layoutReason: 'Bố cục Editorial Masonry giúp đan xen linh hoạt ảnh dọc và ảnh ngang tự nhiên như một trang lookbook tạp chí cưới.',
        curationNotes: 'Bộ ảnh được sắp xếp khởi đầu với khung hình ấn tượng nhất và tiếp nối theo nhịp điệu thị giác cân bằng.',
      };
    }

    // Ensure valid URLs only in orderedDemoImages
    const validOrderedUrls = (parsedResult.orderedDemoImages as string[])
      .filter((u) => typeof u === 'string' && (u.startsWith('http://') || u.startsWith('https://')));

    // Append any missing candidate URLs that weren't included in the AI list
    allCandidateUrls.forEach((url) => {
      if (!validOrderedUrls.includes(url)) {
        validOrderedUrls.push(url);
      }
    });

    const finalCover = parsedResult.recommendedCoverUrl && allCandidateUrls.includes(parsedResult.recommendedCoverUrl)
      ? parsedResult.recommendedCoverUrl
      : (currentCoverImage || allCandidateUrls[0]);

    return NextResponse.json({
      success: true,
      recommendedCoverUrl: finalCover,
      recommendedCoverReason: parsedResult.recommendedCoverReason || 'Ảnh có bố cục chân dung chuẩn tỉ lệ 4:5.',
      orderedDemoImages: validOrderedUrls,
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
