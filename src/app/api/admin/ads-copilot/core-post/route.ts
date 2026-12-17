import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner } from '@/lib/rbac';
import { callGeminiPartsWithFallback } from '@/lib/gemini-config';
import {
  buildPhotographerPersonaPrompt,
  detectClicheViolation,
  pickRandomCorePostHookStyle,
  PLUSMOMENTS_BRAND_IDENTITY,
} from '@/lib/ai-persona';
import { resolveMetaAdsCredentials } from '@/lib/meta-ads-copilot';
import { enforcePlusMomentsBrandFooter, resolvePageAccessToken } from '@/lib/social-autopilot';
import { loadAdImageBuffer } from '@/lib/ad-overlay-compositor';
import { markMediaFilesUsed } from '@/lib/media-usage-guard';
import { stripLinksFromFacebookCaption } from '@/lib/facebook-editorial-engine';
import {
  curateSingleAlbumMedia,
  findSingleReplacementPhotoInAlbum,
} from '@/lib/media-curator';

export const dynamic = 'force-dynamic';

const GRAPH_VERSION = 'v21.0';

async function uploadPhotoToPageUnpublished(
  pageId: string,
  pageAccessToken: string,
  buffer: Buffer,
  fileName: string
): Promise<{ mediaFbid?: string; error?: string }> {
  const form = new FormData();
  form.append('published', 'false');
  form.append('access_token', pageAccessToken);
  form.append('source', new Blob([new Uint8Array(buffer)], { type: 'image/jpeg' }), fileName);

  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(pageId)}/photos`,
    {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(25000),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.id) {
    return {
      error: data?.error?.message || `Upload ảnh thất bại (HTTP ${res.status}).`,
    };
  }
  return { mediaFbid: String(data.id) };
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập.' }, { status: 401 });
    }
    if (!isAdsCopilotOwner(session)) {
      return NextResponse.json(
        { success: false, error: '403 Forbidden — Chỉ dành riêng cho Super Admin.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    if (action === 'generate') {
      const customDirection = String(body.direction || '').trim();
      const excludeAlbumKeys = Array.isArray(body.excludeAlbumKeys)
        ? body.excludeAlbumKeys.map(String)
        : [];

      const [setting, curated] = await Promise.all([
        prisma.systemSetting.findUnique({ where: { id: 'default' } }).catch(() => null),
        curateSingleAlbumMedia({
          queryText: customDirection || 'phóng sự cưới lễ gia tiên tiệc cưới',
          minPhotos: 5,
          maxPhotos: 8,
          requireAdWorthy: true,
          enforceFourRoles: false,
          excludeAlbumKeys,
        }),
      ]);

      if (!curated.ok || curated.photos.length < 5) {
        return NextResponse.json(
          {
            success: false,
            error:
              curated.error ||
              'Chưa đủ 5 ảnh đã Chunk chuẩn 1-1 đạt chuẩn thương mại (isAdWorthy) trong cùng 1 Album để tạo Bài Viết Đinh — vui lòng chạy Re-Chunk hoặc chọn ảnh thủ công.',
          },
          { status: 400 }
        );
      }

      const chosenPhotos = curated.photos;
      const albumName = curated.albumName;
      const photoDescriptions = chosenPhotos
        .map(
          (p, i) =>
            `${i + 1}. [${p.shotRole || 'MOMENT'}] ${p.exactDescription.slice(0, 150)}`
        )
        .join('\n');

      const effectiveAddress =
        setting?.studioAddress?.trim() ||
        setting?.address?.trim() ||
        PLUSMOMENTS_BRAND_IDENTITY.address;
      const effectiveHotline =
        setting?.hotlineDisplay?.trim() ||
        setting?.hotline?.trim() ||
        PLUSMOMENTS_BRAND_IDENTITY.hotlineDisplay;

      const hookStyle = pickRandomCorePostHookStyle(
        typeof body.lastHookStyleId === 'string' ? body.lastHookStyleId : undefined
      );

      const systemInstruction = `${buildPhotographerPersonaPrompt({
        channel: 'SOCIAL',
        address: effectiveAddress,
        hotline: effectiveHotline,
      })}

NHIỆM VỤ ĐẶC BIỆT — VIẾT "BÀI VIẾT ĐINH" (CORE FLAGSHIP POST) ĐỂ GHIM ĐẦU FANPAGE & CHẠY QUẢNG CÁO TĂNG TƯƠNG TÁC:
1. BẮT BUỘC ÁP DỤNG ĐÚNG KIỂU MỞ BÀI SAU: [${hookStyle.label}]
   - Hướng dẫn: ${hookStyle.instruction}
2. KỶ LUẬT CẤM CỨNG (VI PHẠM SẼ BỊ TỪ CHỐI NGAY):
   - TUYỆT ĐỐI KHÔNG bắt đầu bằng: "Nhiều cặp đôi", "Các cặp đôi", "Mỗi cặp đôi", "Bạn có bao giờ", "Trong ngày trọng đại".
   - TUYỆT ĐỐI KHÔNG viết các cụm sáo rỗng: "mười hay hai mươi năm sau", "10–20 năm sau", "hạt sạn cảm xúc", "đóng khung trong các góc máy", "gượng gạo".
3. Thân bài (3 đoạn ngắn thoáng mắt, tổng 135–185 từ): kể câu chuyện bám sát 100% bối cảnh của ĐÚNG 1 bộ ảnh "${albumName}" (${curated.contextCategory}) bằng chi tiết thị giác cụ thể (ánh sáng, ánh mắt, cử chỉ). CẤM mô tả bối cảnh không có trong bộ ảnh này.
4. Kết bài bằng 1 câu hỏi mở đời thường, ngắn gọn để người đọc tự nhiên thả tim, bình luận hoặc tag người thương.
5. TUYỆT ĐỐI KHÔNG gắn đường link website (Zero-Link) trong caption để tối ưu reach tự nhiên và điểm chất lượng quảng cáo.`;

      const userPrompt = `BỘ ẢNH SIGNATURE ĐỒNG BỘ 1 ALBUM DUY NHẤT (${chosenPhotos.length} ảnh — Bộ: "${albumName}" — Ngữ cảnh: ${curated.contextCategory}):
${photoDescriptions}
${customDirection ? `\nĐỊNH HƯỚNG BỔ SUNG TỪ SUPER ADMIN:\n${customDirection}` : ''}

Hãy viết trực tiếp nội dung Bài Viết Đinh hoàn chỉnh theo kiểu mở bài [${hookStyle.label}] (plain text, không bọc JSON, không markdown).`;

      const aiRes = await callGeminiPartsWithFallback({
        parts: [{ text: userPrompt }],
        systemInstruction,
        temperature: 0.85,
        maxOutputTokens: 2048,
        priority: 'high',
        executionMode: 'interactive',
      });

      let draftText = stripLinksFromFacebookCaption(aiRes.text);
      let modelUsed = aiRes.modelUsed;

      // POST-GENERATION VALIDATOR: catch banned openings / industrial clichés and auto-rewrite immediately
      const validation = detectClicheViolation(draftText);
      if (validation.violated) {
        console.warn('[CORE_POST_CLICHE_REWRITE]', validation.reasons);
        const rewriteRes = await callGeminiPartsWithFallback({
          parts: [
            {
              text: `Bài viết dưới đây đã vi phạm kỷ luật văn phong (${validation.reasons.join('; ')}):

"""
${draftText}
"""

Hãy VIẾT LẠI hoàn chỉnh bài này theo đúng kiểu mở bài [${hookStyle.label}] (${hookStyle.instruction}):
- Xóa sạch mọi cụm bị cấm ("Nhiều cặp đôi", "Các cặp đôi", "Mỗi cặp đôi", "mười hay hai mươi năm sau", "hạt sạn cảm xúc", "đóng khung trong các góc máy", "gượng gạo").
- Mở đầu trực diện, sống động từ chi tiết thật của bộ ảnh "${albumName}".
- Giữ Zero-Link, plain text, không bọc JSON hay markdown.`,
            },
          ],
          systemInstruction,
          temperature: 0.82,
          maxOutputTokens: 2048,
          priority: 'high',
          executionMode: 'interactive',
        });
        draftText = stripLinksFromFacebookCaption(rewriteRes.text);
        modelUsed = rewriteRes.modelUsed;
      }

      const cleanCaption = enforcePlusMomentsBrandFooter(
        draftText,
        effectiveAddress,
        effectiveHotline,
        '#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM #HauteCoutureWedding'
      );

      return NextResponse.json({
        success: true,
        albumKey: curated.albumKey,
        albumName,
        contextCategory: curated.contextCategory,
        hookStyleId: hookStyle.id,
        hookStyleLabel: hookStyle.label,
        caption: cleanCaption,
        model: modelUsed,
        photos: chosenPhotos.map((p) => ({
          id: p.id,
          url: p.url,
          name: p.name,
          folderName: p.albumName,
          aestheticScore: p.aestheticScore,
          isAdWorthy: p.isAdWorthy,
          shotRole: p.shotRole || null,
        })),
      });
    }

    if (action === 'swap_photo') {
      const folderId = String(body.albumKey || body.folderId || '').trim();
      const keepPhotoIds = Array.isArray(body.keepPhotoIds) ? body.keepPhotoIds.map(String) : [];
      const excludePhotoIds = Array.isArray(body.excludePhotoIds)
        ? body.excludePhotoIds.map(String)
        : [];

      const swapped = await findSingleReplacementPhotoInAlbum({
        folderId,
        keepPhotoIds,
        excludePhotoIds,
        requireAdWorthy: true,
      });

      if (!swapped.ok || !swapped.photo) {
        return NextResponse.json(
          {
            success: false,
            error:
              swapped.error ||
              'Đã hết ảnh khác góc trong cùng Album này — bạn có thể bấm Bỏ ảnh.',
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        photo: {
          id: swapped.photo.id,
          url: swapped.photo.url,
          name: swapped.photo.name,
          folderName: swapped.photo.albumName,
          aestheticScore: swapped.photo.aestheticScore,
          isAdWorthy: swapped.photo.isAdWorthy,
          shotRole: swapped.photo.shotRole || null,
        },
      });
    }

    if (action === 'publish') {
      const caption = stripLinksFromFacebookCaption(String(body.caption || '').trim());
      const imageUrls: string[] = Array.isArray(body.imageUrls)
        ? body.imageUrls.map(String).filter(Boolean).slice(0, 8)
        : [];

      if (!caption) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng nhập nội dung Bài Viết Đinh trước khi đăng.' },
          { status: 400 }
        );
      }
      if (imageUrls.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Cần tối thiểu 1 ảnh cho Bài Viết Đinh.' },
          { status: 400 }
        );
      }

      const creds = await resolveMetaAdsCredentials();
      if (!creds.fbPageId) {
        return NextResponse.json(
          { success: false, error: 'Chưa cấu hình Facebook Page ID.' },
          { status: 400 }
        );
      }

      const tokenRes = await resolvePageAccessToken(
        creds.fbPageId,
        creds.fbPageToken || creds.accessToken
      );
      if (!tokenRes.ok || !tokenRes.effectiveToken) {
        return NextResponse.json(
          {
            success: false,
            error: tokenRes.error || 'Không thể lấy Page Access Token để đăng bài lên Fanpage.',
          },
          { status: 400 }
        );
      }

      const pageToken = tokenRes.effectiveToken;
      const mediaFbIds: string[] = [];

      for (let i = 0; i < imageUrls.length; i++) {
        const buf = await loadAdImageBuffer(imageUrls[i], creds.baseUrl);
        if (!buf) continue;
        const up = await uploadPhotoToPageUnpublished(
          creds.fbPageId,
          pageToken,
          buf,
          `plusmoments-core-${i + 1}.jpg`
        );
        if (up.mediaFbid) {
          mediaFbIds.push(up.mediaFbid);
        }
      }

      if (mediaFbIds.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Không thể tải ảnh lên Fanpage Facebook.' },
          { status: 400 }
        );
      }

      const feedRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(creds.fbPageId)}/feed`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: caption,
            attached_media: mediaFbIds.map((id) => ({ media_fbid: id })),
            access_token: pageToken,
          }),
          signal: AbortSignal.timeout(25000),
        }
      );
      const feedData = await feedRes.json().catch(() => ({}));
      if (!feedRes.ok || !feedData?.id) {
        return NextResponse.json(
          {
            success: false,
            error:
              feedData?.error?.message ||
              `Không thể đăng Bài Viết Đinh lên Fanpage (HTTP ${feedRes.status}).`,
          },
          { status: 400 }
        );
      }

      const rawId = String(feedData.id);
      const postId = rawId.includes('_') ? rawId : `${creds.fbPageId}_${rawId}`;

      // Fetch real permalink_url
      let permalinkUrl = `https://www.facebook.com/${postId}`;
      try {
        const metaRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
            postId
          )}?fields=permalink_url&access_token=${encodeURIComponent(pageToken)}`,
          { signal: AbortSignal.timeout(10000) }
        );
        const metaJson = await metaRes.json().catch(() => ({}));
        if (metaRes.ok && metaJson?.permalink_url) {
          permalinkUrl = String(metaJson.permalink_url);
        }
      } catch {}

      // Attempt auto-pin on Fanpage; gracefully fall back to 1-click manual link if Meta restricts pin permission
      let pinned = false;
      let pinNote = 'Đã đăng & ghim đầu trang Fanpage thành công!';
      try {
        const pinRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(postId)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              is_pinned: true,
              access_token: pageToken,
            }),
            signal: AbortSignal.timeout(12000),
          }
        );
        const pinJson = await pinRes.json().catch(() => ({}));
        if (pinRes.ok && pinJson?.success) {
          pinned = true;
        } else {
          pinNote =
            'Đã đăng bài công khai thành công! Meta API giới hạn quyền ghim tự động — bạn bấm nút bên dưới để mở bài và chọn "Ghim bài viết" trong 1 chạm.';
        }
      } catch {
        pinNote =
          'Đã đăng bài công khai thành công! Bạn bấm nút bên dưới để mở bài trên Facebook và bấm Ghim đầu trang.';
      }

      await markMediaFilesUsed(imageUrls);

      return NextResponse.json({
        success: true,
        postId,
        permalinkUrl,
        pinned,
        pinNote,
        uploadedPhotoCount: mediaFbIds.length,
      });
    }

    return NextResponse.json({ success: false, error: 'Action không hợp lệ.' }, { status: 400 });
  } catch (err: any) {
    console.error('[ADS_COPILOT_CORE_POST_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi xử lý Bài Viết Đinh.' },
      { status: 500 }
    );
  }
}
