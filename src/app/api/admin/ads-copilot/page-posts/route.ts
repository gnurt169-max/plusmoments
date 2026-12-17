import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner } from '@/lib/rbac';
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
