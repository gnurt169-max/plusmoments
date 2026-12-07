import { NextResponse } from 'next/server';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import {
  getGroupReaderCookieConfig,
  ingestBrowserGroupPosts,
  recordRadarHeartbeat,
  type BrowserIngestPostItem,
} from '@/lib/comment-copilot';

export const dynamic = 'force-dynamic';

function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  const isAllowed =
    origin.startsWith('chrome-extension://') ||
    origin.endsWith('.facebook.com') ||
    origin === 'https://www.facebook.com' ||
    origin === 'https://plusmoments.vn' ||
    origin === 'https://www.plusmoments.vn' ||
    origin === 'http://localhost:3000';

  const headers: Record<string, string> = {
    'Access-Control-Allow-Origin': isAllowed ? origin : 'https://plusmoments.vn',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-ingest-key',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };

  if (isAllowed) {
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
 * POST /api/admin/comment-copilot/ingest-realtime
 * Receives real-time Facebook Group posts streamed from the PlusMoments Chrome Extension
 * (MutationObserver + Background Alarm Radar), deduplicates, scores with Gemini AI (intentScore >= 5),
 * matches 1 real plusmoments.vn Blog/Album URL, drafts a natural reply, and persists to DB.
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
      request.headers.get('x-ingest-key') || body.ingestKey || body.syncToken || ''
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
            'Chưa xác thực quyền gửi bài real-time. Vui lòng kiểm tra lại Mã Đồng Bộ Nhanh trên Extension.',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    const sourceInfo = body.sourceInfo && typeof body.sourceInfo === 'object' ? body.sourceInfo : {};
    recordRadarHeartbeat({
      mode: typeof sourceInfo.mode === 'string' ? sourceInfo.mode : 'REALTIME_INGEST',
      groupName: typeof sourceInfo.groupName === 'string' ? sourceInfo.groupName : undefined,
    });

    const rawPosts = Array.isArray(body.posts) ? body.posts : [];
    const posts: BrowserIngestPostItem[] = rawPosts
      .filter((p: any) => p && typeof p.postText === 'string' && p.postText.trim().length >= 20)
      .map((p: any) => ({
        authorName: typeof p.authorName === 'string' ? p.authorName.trim() : undefined,
        postText: String(p.postText).trim(),
        postUrl: typeof p.postUrl === 'string' ? p.postUrl.trim() : undefined,
        groupName:
          typeof p.groupName === 'string'
            ? p.groupName.trim()
            : typeof sourceInfo.groupName === 'string'
              ? sourceInfo.groupName.trim()
              : undefined,
        groupUrl:
          typeof p.groupUrl === 'string'
            ? p.groupUrl.trim()
            : typeof sourceInfo.groupUrl === 'string'
              ? sourceInfo.groupUrl.trim()
              : undefined,
      }));

    if (posts.length === 0) {
      return NextResponse.json(
        {
          success: true,
          received: 0,
          saved: 0,
          skippedDuplicates: 0,
          message: 'Không có bài viết hợp lệ mới để phân tích.',
        },
        { status: 200, headers: corsHeaders }
      );
    }

    const result = await ingestBrowserGroupPosts({
      posts,
      defaultGroupName: typeof sourceInfo.groupName === 'string' ? sourceInfo.groupName : undefined,
      defaultGroupUrl: typeof sourceInfo.groupUrl === 'string' ? sourceInfo.groupUrl : undefined,
      minScore: 5,
      saveAll: Boolean(body.saveAll),
    });

    const message =
      result.savedCount > 0
        ? `✦ Đã nhận ${result.receivedCount} bài & AI lọc được ${result.savedCount} bài tiềm năng mới!`
        : result.skippedDuplicates > 0
          ? `Đã kiểm tra ${result.receivedCount} bài (${result.skippedDuplicates} bài đã có trên hệ thống).`
          : `Đã nhận ${result.receivedCount} bài — chưa có bài nào có nhu cầu cưới hỏi rõ ràng (điểm ≥ 5).`;

    return NextResponse.json(
      {
        success: true,
        received: result.receivedCount,
        saved: result.savedCount,
        skippedDuplicates: result.skippedDuplicates,
        filteredOutCount: result.filteredOutCount,
        message,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[INGEST_REALTIME_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý luồng bài đăng real-time.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
