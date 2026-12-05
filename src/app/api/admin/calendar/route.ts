import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import {
  getTodayVietnamParts,
  normalizeDemandLevel,
} from '@/lib/wedding-calendar';
import { getWeddingCalendarMonthData } from '@/lib/wedding-calendar-server';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const session = await getAdminSession();
  if (!session || (session.role !== 'SUPER_ADMIN' && session.role !== 'ADMIN')) {
    return null;
  }
  return session;
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const today = getTodayVietnamParts();

    const yearParam = Number(searchParams.get('year') || today.year);
    const monthParam = Number(searchParams.get('month') || today.month);

    const year = Number.isInteger(yearParam) && yearParam >= 2024 && yearParam <= 2035 ? yearParam : today.year;
    const month = Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 12 ? monthParam : today.month;

    const data = await getWeddingCalendarMonthData({
      year,
      month,
      includeAdminDetails: true,
    });

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('[GET /api/admin/calendar] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to load admin wedding calendar.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const dateKey = typeof body.dateKey === 'string' ? body.dateKey.trim() : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return NextResponse.json(
        { success: false, error: 'Định dạng ngày không hợp lệ (YYYY-MM-DD).' },
        { status: 400 }
      );
    }

    const demandLevel = normalizeDemandLevel(body.demandLevel);
    if (!demandLevel) {
      return NextResponse.json(
        { success: false, error: 'Cấp độ lịch không hợp lệ (HIGH, MEDIUM, LOW, FULL).' },
        { status: 400 }
      );
    }

    const parsedMaxSlots = Number(body.maxSlots);
    const maxSlots =
      Number.isFinite(parsedMaxSlots) && parsedMaxSlots >= 0 && parsedMaxSlots <= 20
        ? Math.floor(parsedMaxSlots)
        : 3;

    const customLabel =
      typeof body.customLabel === 'string' && body.customLabel.trim()
        ? body.customLabel.trim().slice(0, 120)
        : null;

    const adminNote =
      typeof body.adminNote === 'string' && body.adminNote.trim()
        ? body.adminNote.trim().slice(0, 1000)
        : null;

    const override = await prisma.calendarDayOverride.upsert({
      where: { dateKey },
      create: {
        dateKey,
        demandLevel,
        customLabel,
        maxSlots,
        adminNote,
      },
      update: {
        demandLevel,
        customLabel,
        maxSlots,
        adminNote,
      },
    });

    return NextResponse.json({
      success: true,
      override,
    });
  } catch (error) {
    console.error('[POST /api/admin/calendar] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể lưu cấu hình ngày.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireAdmin();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const dateKey = (searchParams.get('dateKey') || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return NextResponse.json(
        { success: false, error: 'Thiếu dateKey hợp lệ.' },
        { status: 400 }
      );
    }

    await prisma.calendarDayOverride
      .delete({
        where: { dateKey },
      })
      .catch(() => null);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[DELETE /api/admin/calendar] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể khôi phục mặc định cho ngày này.' },
      { status: 500 }
    );
  }
}
