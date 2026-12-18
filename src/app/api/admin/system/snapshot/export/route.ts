import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import { SNAPSHOT_SCHEMA_VERSION, SNAPSHOT_TABLES } from '@/lib/db-snapshot';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập.' }, { status: 401 });
    }
    if (!isSuperAdminUser(session) && !isAdsCopilotOwner(session)) {
      return NextResponse.json(
        { success: false, error: '403 Forbidden — Chỉ dành riêng cho Super Admin.' },
        { status: 403 }
      );
    }

    const prismaAny = prisma as unknown as Record<string, any>;
    const data: Record<string, any[]> = {};
    const counts: Record<string, number> = {};

    for (const table of SNAPSHOT_TABLES) {
      const delegate = prismaAny[table.delegate];
      if (!delegate || typeof delegate.findMany !== 'function') {
        data[table.key] = [];
        counts[table.key] = 0;
        continue;
      }
      try {
        const rows = await delegate.findMany();
        data[table.key] = rows;
        counts[table.key] = rows.length;
      } catch (err: any) {
        console.warn(`[SNAPSHOT_EXPORT_TABLE_WARN] ${table.key}:`, err?.message || err);
        data[table.key] = [];
        counts[table.key] = 0;
      }
    }

    const host = request.headers.get('host') || 'plusmoments.vn';
    const now = new Date();
    const vn = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${vn.getUTCFullYear()}${pad(vn.getUTCMonth() + 1)}${pad(vn.getUTCDate())}-${pad(
      vn.getUTCHours()
    )}${pad(vn.getUTCMinutes())}`;

    const snapshot = {
      schemaVersion: SNAPSHOT_SCHEMA_VERSION,
      exportedAt: now.toISOString(),
      sourceHost: host,
      counts,
      data,
    };

    const jsonString = JSON.stringify(snapshot);
    const filename = `plusmoments-snapshot-${stamp}.json`;

    return new NextResponse(jsonString, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('[SNAPSHOT_EXPORT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể xuất file snapshot dữ liệu.' },
      { status: 500 }
    );
  }
}
