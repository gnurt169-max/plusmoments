import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import { getGroupReaderCookieConfig } from '@/lib/comment-copilot';

export const dynamic = 'force-dynamic';

function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  const isAllowed =
    origin.startsWith('chrome-extension://') ||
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
 * POST /api/admin/comment-copilot/sync-cookie
 * Receives full Facebook session cookies (including HttpOnly xs & c_user) from the
 * PlusMoments Chrome Extension, authenticates via EITHER active Admin session OR syncToken,
 * and saves to SocialAutoConfig.fbGroupReaderCookie (FACEBOOK_GROUP_READER_COOKIE).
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

    const { ingestKey } = await getGroupReaderCookieConfig();
    const providedToken = String(
      request.headers.get('x-ingest-key') || body.syncToken || body.ingestKey || ''
    ).trim();

    let authorized = Boolean(providedToken && providedToken === ingestKey);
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
            'Chưa xác thực quyền đồng bộ. Hãy đăng nhập /admin trên PlusMoments hoặc dán Mã Đồng Bộ Nhanh vào Extension.',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    const rawCookie = String(body.cookie || '')
      .replace(/[\r\n]+/g, ' ')
      .trim();

    if (!rawCookie || !/c_user=/i.test(rawCookie) || !/xs=/i.test(rawCookie)) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Chuỗi Cookie Facebook chưa đầy đủ (thiếu c_user hoặc xs). Hãy đảm bảo bạn đã đăng nhập Facebook trên trình duyệt Chrome này.',
        },
        { status: 400, headers: corsHeaders }
      );
    }

    await prisma.socialAutoConfig.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        fbGroupReaderCookie: rawCookie,
      },
      update: {
        fbGroupReaderCookie: rawCookie,
      },
    });

    const updated = await getGroupReaderCookieConfig();

    return NextResponse.json(
      {
        success: true,
        hasGroupReaderCookie: updated.hasCookie,
        groupReaderCookieHint: updated.cookieHint,
        message: '✓ Đã đồng bộ phiên Facebook thành công! Quay lại web bấm Quét Group ngay.',
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[SYNC_COOKIE_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi đồng bộ Cookie Facebook.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
