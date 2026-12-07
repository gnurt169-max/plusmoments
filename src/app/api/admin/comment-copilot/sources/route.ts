import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import {
  getGroupReaderCookieConfig,
  recordRadarHeartbeat,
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
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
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
 * GET /api/admin/comment-copilot/sources
 * Returns active MonitoredSocialSource Facebook Groups so the Chrome Extension
 * Real-Time Group Radar can automatically sync which Groups to monitor.
 */
export async function GET(request: Request) {
  const corsHeaders = buildCorsHeaders(request);

  try {
    const url = new URL(request.url);
    const providedKey = String(
      request.headers.get('x-ingest-key') || url.searchParams.get('syncToken') || ''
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
          error: 'Chưa xác thực quyền đồng bộ. Kiểm tra lại Mã Đồng Bộ Nhanh trên Extension.',
        },
        { status: 401, headers: corsHeaders }
      );
    }

    recordRadarHeartbeat({ mode: 'SOURCES_SYNC' });

    const sources = await prisma.monitoredSocialSource.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        pageUrl: true,
        isActive: true,
      },
    });

    return NextResponse.json(
      {
        success: true,
        sources,
        serverTime: new Date().toISOString(),
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[GET_COPILOT_SOURCES_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi tải danh sách Group theo dõi.' },
      { status: 500, headers: corsHeaders }
    );
  }
}
