import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import { resolveMetaAdsCredentials } from '@/lib/meta-ads-copilot';
import { resolvePageAccessToken } from '@/lib/social-autopilot';

export const dynamic = 'force-dynamic';

const GRAPH_VERSION = 'v21.0';

export async function GET() {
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

    const creds = await resolveMetaAdsCredentials();
    if (!creds.fbPageId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Chưa cấu hình Facebook Page ID trong Cài đặt Auto-Post hoặc Meta Ads.',
        },
        { status: 400 }
      );
    }

    const tokenRes = await resolvePageAccessToken(creds.fbPageId, creds.fbPageToken || creds.accessToken);
    if (!tokenRes.ok || !tokenRes.effectiveToken) {
      return NextResponse.json(
        {
          success: false,
          error: tokenRes.error || 'Không thể xác thực Page Access Token để đọc bài viết trên Fanpage.',
        },
        { status: 400 }
      );
    }

    const fields =
      'id,message,created_time,full_picture,permalink_url,is_popular,likes.summary(true),comments.summary(true),shares';
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
      creds.fbPageId
    )}/posts?fields=${encodeURIComponent(fields)}&limit=20&access_token=${encodeURIComponent(
      tokenRes.effectiveToken
    )}`;

    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    const json = await res.json().catch(() => ({}));

    if (!res.ok || json.error) {
      return NextResponse.json(
        {
          success: false,
          error:
            json?.error?.message ||
            `Không thể tải danh sách bài viết Fanpage (HTTP ${res.status}).`,
        },
        { status: 400 }
      );
    }

    const rawPosts: any[] = Array.isArray(json.data) ? json.data : [];
    const posts = rawPosts.map((p) => {
      const fullId = String(p.id || '');
      const message = String(p.message || '').trim();
      const firstLine =
        message
          .split('\n')
          .map((l) => l.trim())
          .find(Boolean) || '(Bài viết hình ảnh / không có nội dung chữ)';
      return {
        postId: fullId.includes('_') ? fullId : `${creds.fbPageId}_${fullId}`,
        message,
        excerpt: firstLine.slice(0, 140),
        createdTime: p.created_time || null,
        fullPicture: p.full_picture || null,
        permalinkUrl:
          p.permalink_url || `https://www.facebook.com/${fullId}`,
        isPopular: Boolean(p.is_popular),
        likesCount: Number(p.likes?.summary?.total_count || 0),
        commentsCount: Number(p.comments?.summary?.total_count || 0),
        sharesCount: Number(p.shares?.count || 0),
      };
    });

    return NextResponse.json({
      success: true,
      pageId: creds.fbPageId,
      posts,
    });
  } catch (err: any) {
    console.error('[ADS_COPILOT_PAGE_POSTS_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi tải bài viết Fanpage.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập.' }, { status: 401 });
    }
    if (!isAdsCopilotOwner(session) && !isSuperAdminUser(session)) {
      return NextResponse.json(
        { success: false, error: '403 Forbidden — Chỉ Super Admin mới có quyền xóa bài viết Fanpage.' },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const rawIds: string[] = Array.isArray(body.postIds)
      ? body.postIds.map((id: any) => String(id || '').trim()).filter(Boolean)
      : [];
    const permalinkMap: Record<string, string> =
      body.permalinkMap && typeof body.permalinkMap === 'object' ? body.permalinkMap : {};

    const uniqueIds = Array.from(new Set(rawIds));
    if (uniqueIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng chọn ít nhất 1 bài viết cần xóa.' },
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
          error: tokenRes.error || 'Không thể lấy Page Access Token để xóa bài trên Fanpage.',
        },
        { status: 400 }
      );
    }

    const pageToken = tokenRes.effectiveToken;
    const deletedIds: string[] = [];
    const failedItems: Array<{ postId: string; reason: string; permalinkUrl: string }> = [];

    for (const postId of uniqueIds) {
      const fallbackUrl = permalinkMap[postId] || `https://www.facebook.com/${postId}`;
      try {
        const delRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/${encodeURIComponent(
            postId
          )}?access_token=${encodeURIComponent(pageToken)}`,
          {
            method: 'DELETE',
            signal: AbortSignal.timeout(15000),
          }
        );
        const delJson = await delRes.json().catch(() => ({}));

        if (delRes.ok && delJson?.success) {
          deletedIds.push(postId);
          // Sync internal DB records cleanly
          const rawShortId = postId.includes('_') ? postId.split('_')[1] : postId;
          await prisma.scheduledSocialPost
            .updateMany({
              where: {
                OR: [{ fbPostId: postId }, { fbPostId: rawShortId }],
              },
              data: {
                status: 'DELETED',
              },
            })
            .catch(() => {});
        } else {
          const metaErr =
            delJson?.error?.error_user_msg ||
            delJson?.error?.message ||
            `Meta từ chối xóa bài qua API (HTTP ${delRes.status}).`;
          failedItems.push({
            postId,
            reason: metaErr,
            permalinkUrl: fallbackUrl,
          });
        }
      } catch (err: any) {
        failedItems.push({
          postId,
          reason: err?.message || 'Lỗi kết nối khi xóa bài viết.',
          permalinkUrl: fallbackUrl,
        });
      }
    }

    return NextResponse.json({
      success: true,
      deletedIds,
      failedItems,
      message:
        failedItems.length === 0
          ? `Đã xóa vĩnh viễn ${deletedIds.length} bài viết khỏi Fanpage Facebook.`
          : `Đã xóa ${deletedIds.length}/${uniqueIds.length} bài. Có ${failedItems.length} bài Meta API không cho phép xóa tự động (bạn có thể mở trực tiếp trên Facebook để xóa tay trong 1 click).`,
    });
  } catch (err: any) {
    console.error('[ADS_COPILOT_DELETE_POSTS_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi xóa bài viết Fanpage.' },
      { status: 500 }
    );
  }
}
