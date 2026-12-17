import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner } from '@/lib/rbac';
import { callGeminiPartsWithFallback } from '@/lib/gemini-config';
import { buildPhotographerPersonaPrompt } from '@/lib/ai-persona';
import { resolveMetaAdsCredentials } from '@/lib/meta-ads-copilot';
import { enforcePlusMomentsBrandFooter, resolvePageAccessToken } from '@/lib/social-autopilot';
import { loadAdImageBuffer } from '@/lib/ad-overlay-compositor';
import { markMediaFilesUsed } from '@/lib/media-usage-guard';
import { stripLinksFromFacebookCaption } from '@/lib/facebook-editorial-engine';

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

      const [setting, candidates] = await Promise.all([
        prisma.systemSetting.findUnique({ where: { id: 'default' } }).catch(() => null),
        prisma.mediaFile.findMany({
          where: {
            format: 'WEBP',
            NOT: [{ url: { contains: 'invitation-' } }],
          },
          include: {
            folder: { select: { id: true, name: true } },
          },
          orderBy: [
            { isAdWorthy: 'desc' },
            { isBestHero: 'desc' },
            { aestheticScore: 'desc' },
            { createdAt: 'desc' },
          ],
          take: 250,
        }),
      ]);

      const disallowedSubjects = new Set(['FAMILY_GUESTS', 'BRIDESMAIDS_GROOMSMEN']);
      const filtered = candidates.filter(
        (m) => !disallowedSubjects.has(String(m.mainSubjects || ''))
      );
      const adWorthyPool = filtered.filter((m) => Boolean(m.isAdWorthy) && Number(m.aestheticScore || 0) >= 82);
      const activePool = adWorthyPool.length >= 5 ? adWorthyPool : filtered;

      // Group by folderId for same-album visual cohesion (5–8 flagship shots)
      const folderGroups = new Map<string, { name: string; items: typeof activePool; avgScore: number }>();
      for (const item of activePool) {
        const key = item.folderId || item.folder?.name || 'signature';
        const name = item.folder?.name || item.chunkGroup || 'PlusMoments Signature';
        const grp = folderGroups.get(key);
        if (grp) {
          grp.items.push(item);
        } else {
          folderGroups.set(key, { name, items: [item], avgScore: 0 });
        }
      }

      const rankedGroups = Array.from(folderGroups.values())
        .map((g) => {
          const top = g.items.slice(0, 8);
          const avg =
            top.reduce((s, it) => s + Number(it.aestheticScore || 75) + (it.isAdWorthy ? 20 : 0), 0) /
            Math.max(1, top.length);
          return { ...g, avgScore: avg + (g.items.length >= 5 ? 15 : 0) };
        })
        .sort((a, b) => b.avgScore - a.avgScore);

      const bestGroup = rankedGroups[0];
      const chosenPhotos = bestGroup
        ? bestGroup.items.slice(0, Math.min(8, Math.max(5, bestGroup.items.length)))
        : activePool.slice(0, 6);

      const albumName = bestGroup?.name || 'PlusMoments Signature';
      const photoDescriptions = chosenPhotos
        .map(
          (p, i) =>
            `${i + 1}. ${(p.chunkSummary || p.aiContext || p.chunkTitle || p.name).slice(0, 140)}`
        )
        .join('\n');

      const effectiveAddress =
        setting?.studioAddress?.trim() ||
        setting?.address?.trim() ||
        '32/35 Cao Thắng, Phường Bàn Cờ, TP. Hồ Chí Minh';
      const effectiveHotline =
        setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '0901 577 993';

      const systemInstruction = `${buildPhotographerPersonaPrompt({
        channel: 'SOCIAL',
        address: effectiveAddress,
        hotline: effectiveHotline,
      })}

NHIỆM VỤ ĐẶC BIỆT — VIẾT "BÀI VIẾT ĐINH" (CORE FLAGSHIP POST) ĐỂ GHIM ĐẦU FANPAGE & CHẠY QUẢNG CÁO TĂNG TƯƠNG TÁC:
1. Hook mở đầu cực mạnh (1–2 câu viết hoa đầu câu chuẩn chính tả tiếng Việt), chạm đúng nỗi trăn trở hoặc khát khao thật của các cặp đôi chuẩn bị cưới về việc lưu giữ cảm xúc tự nhiên không diễn xuất.
2. Thân bài (3 đoạn ngắn thoáng mắt, tổng 140–190 từ): kể câu chuyện phía sau bộ ảnh "${albumName}" và triết lý chụp phóng sự cưới / màu phim điện ảnh bền vững 10–20 năm của PlusMoments.
3. Kết bài bằng 1 câu hỏi mở giàu sức gợi để người đọc tự nhiên thả tim, bình luận hoặc tag người thương.
4. TUYỆT ĐỐI KHÔNG gắn đường link website (Zero-Link) trong caption để tối ưu reach tự nhiên và điểm chất lượng quảng cáo.`;

      const userPrompt = `BỘ ẢNH SIGNATURE ĐÃ TUYỂN CHỌN (${chosenPhotos.length} ảnh — Bộ: "${albumName}"):
${photoDescriptions}
${customDirection ? `\nĐỊNH HƯỚNG BỔ SUNG TỪ SUPER ADMIN:\n${customDirection}` : ''}

Hãy viết trực tiếp nội dung Bài Viết Đinh hoàn chỉnh (plain text, không bọc JSON, không markdown).`;

      const aiRes = await callGeminiPartsWithFallback({
        parts: [{ text: userPrompt }],
        systemInstruction,
        temperature: 0.82,
        maxOutputTokens: 2048,
        priority: 'high',
        executionMode: 'interactive',
      });

      const cleanCaption = enforcePlusMomentsBrandFooter(
        stripLinksFromFacebookCaption(aiRes.text),
        effectiveAddress,
        effectiveHotline,
        '#PlusMoments #PhongSuCuoi #ChupAnhCuoiTPHCM #HauteCoutureWedding'
      );

      return NextResponse.json({
        success: true,
        albumName,
        caption: cleanCaption,
        model: aiRes.modelUsed,
        photos: chosenPhotos.map((p) => ({
          id: p.id,
          url: p.url,
          name: p.name,
          folderName: p.folder?.name || albumName,
          aestheticScore: Number(p.aestheticScore || 0),
          isAdWorthy: Boolean(p.isAdWorthy),
          shotRole: p.shotRole || null,
        })),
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
