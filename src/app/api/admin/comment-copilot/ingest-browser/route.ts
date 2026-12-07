import { NextResponse } from 'next/server';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import {
  getGroupReaderCookieConfig,
  ingestBrowserGroupPosts,
  type BrowserIngestPostItem,
} from '@/lib/comment-copilot';

export const dynamic = 'force-dynamic';

const ALLOWED_ORIGINS = new Set([
  'https://www.facebook.com',
  'https://m.facebook.com',
  'https://mbasic.facebook.com',
  'https://web.facebook.com',
  'https://plusmoments.vn',
  'https://www.plusmoments.vn',
  'http://localhost:3000',
]);

function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  const isAllowed =
    ALLOWED_ORIGINS.has(origin) ||
    origin.endsWith('.facebook.com') ||
    origin.startsWith('chrome-extension://');

  const headers: Record<string, string> = {
    'Access-Control-Allow-Origin': isAllowed ? origin : 'https://www.facebook.com',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-ingest-key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };

  if (isAllowed && (origin.startsWith('chrome-extension://') || origin.includes('plusmoments.vn') || origin.includes('localhost'))) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return headers;
}

export async function OPTIONS(request: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}

/**
 * POST /api/admin/comment-copilot/ingest-browser
 * Receives real Facebook Group posts extracted directly from the user's open browser tab
 * via the 1-Click Bookmarklet (authenticated via PlusMoments secret ingestKey),
 * runs Gemini AI intent scoring + real plusmoments.vn URL matching, and saves qualified leads.
 */
export async function POST(request: Request) {
  const corsHeaders = buildCorsHeaders(request);

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Payload JSON không hợp lệ.' },
        { status: 400, headers: corsHeaders }
      );
    }

    const providedKey = String(
      request.headers.get('x-ingest-key') || body.ingestKey || ''
    ).trim();

    const { ingestKey } = await getGroupReaderCookieConfig();
    let authorized = Boolean(providedKey && providedKey === ingestKey);
    if (!authorized) {
      const session = await getFreshAdminSession();
      if (
        session &&
        (hasModulePermission(session, 'ADMIN_ONLY') ||
          hasModulePermission(session, 'CONTACT') ||
          hasModulePermission(session, 'BLOG'))
      ) {
        authorized = true;
      }
    }

    if (!authorized) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Mã khóa Bookmarklet/Extension (ingestKey) không hợp lệ hoặc chưa đăng nhập /admin. Vui lòng copy lại mã mới trên /admin/comment-copilot.',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    const rawPosts = Array.isArray(body.posts) ? body.posts : [];
    const posts: BrowserIngestPostItem[] = rawPosts
      .filter((p: any) => p && typeof p.postText === 'string' && p.postText.trim().length >= 15)
      .map((p: any) => ({
        authorName: typeof p.authorName === 'string' ? p.authorName.trim() : undefined,
        postText: String(p.postText).trim(),
        postUrl: typeof p.postUrl === 'string' ? p.postUrl.trim() : undefined,
        groupName: typeof p.groupName === 'string' ? p.groupName.trim() : undefined,
      }));

    if (posts.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Không tìm thấy bài viết hợp lệ nào trên màn hình Group hiện tại. Hãy cuộn xuống để Facebook tải bài viết rồi bấm lại Bookmarklet.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    const result = await ingestBrowserGroupPosts({
      posts,
      defaultGroupName: typeof body.groupName === 'string' ? body.groupName.trim() : undefined,
      defaultGroupUrl: typeof body.groupUrl === 'string' ? body.groupUrl.trim() : undefined,
    });

    const message =
      result.savedCount > 0
        ? `✓ Đã gửi ${result.receivedCount} bài & AI lọc được ${result.savedCount} bài khách tiềm năng về PlusMoments!`
        : result.skippedDuplicates > 0
          ? `✓ Đã kiểm tra ${result.receivedCount} bài (${result.skippedDuplicates} bài đã có sẵn trên PlusMoments).`
          : `✓ Đã gửi ${result.receivedCount} bài về PlusMoments AI — chưa thấy bài nào có nhu cầu tìm chụp ảnh cưới rõ ràng.`;

    return NextResponse.json(
      {
        success: true,
        receivedCount: result.receivedCount,
        savedCount: result.savedCount,
        skippedDuplicates: result.skippedDuplicates,
        filteredOutCount: result.filteredOutCount,
        message,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[INGEST_BROWSER_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý dữ liệu từ Bookmarklet.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
