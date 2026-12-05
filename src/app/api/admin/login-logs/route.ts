import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/login-logs
 * EXCLUSIVELY accessible by Super Admin "trunglnm".
 * Every other account (including secondary ADMIN accounts) receives HTTP 403.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await getFreshAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }

    if (session.username.trim().toLowerCase() !== 'trunglnm') {
      return NextResponse.json(
        { success: false, error: 'Chỉ Super Admin trunglnm mới có quyền xem nhật ký đăng nhập.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get('page') || 1) || 1);
    const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit') || 25) || 25));
    const usernameFilter = (searchParams.get('username') || '').trim();
    const statusFilter = (searchParams.get('status') || 'ALL').trim().toUpperCase();

    const where: any = {};
    if (usernameFilter) {
      where.OR = [
        { username: { contains: usernameFilter, mode: 'insensitive' } },
        { fullName: { contains: usernameFilter, mode: 'insensitive' } },
      ];
    }

    if (statusFilter === 'SUCCESS') {
      where.status = 'SUCCESS';
    } else if (statusFilter === 'FAILED') {
      where.status = { in: ['FAILED_PASSWORD', 'USER_NOT_FOUND', 'BLOCKED'] };
    } else if (['FAILED_PASSWORD', 'USER_NOT_FOUND', 'BLOCKED'].includes(statusFilter)) {
      where.status = statusFilter;
    }

    const [logs, total, totalSuccess, totalFailed] = await Promise.all([
      prisma.loginLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.loginLog.count({ where }),
      prisma.loginLog.count({ where: { status: 'SUCCESS' } }),
      prisma.loginLog.count({
        where: { status: { in: ['FAILED_PASSWORD', 'USER_NOT_FOUND', 'BLOCKED'] } },
      }),
    ]);

    return NextResponse.json({
      success: true,
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      stats: {
        totalSuccess,
        totalFailed,
      },
    });
  } catch (error: any) {
    console.error('[GET_LOGIN_LOGS_ERROR]', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải nhật ký đăng nhập.' },
      { status: 500 }
    );
  }
}
