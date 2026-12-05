import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getTodayVietnamParts } from '@/lib/wedding-calendar';
import { getWeddingCalendarMonthData } from '@/lib/wedding-calendar-server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const today = getTodayVietnamParts();

    const yearParam = Number(searchParams.get('year') || today.year);
    const monthParam = Number(searchParams.get('month') || today.month);

    const year = Number.isInteger(yearParam) && yearParam >= 2024 && yearParam <= 2035 ? yearParam : today.year;
    const month = Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 12 ? monthParam : today.month;

    const data = await getWeddingCalendarMonthData({
      year,
      month,
      includeAdminDetails: false,
    });

    return NextResponse.json(
      {
        success: true,
        data,
      },
      {
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (error) {
    console.error('[GET /api/calendar] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải dữ liệu Lịch Đỏ - Lịch Xanh.' },
      { status: 500 }
    );
  }
}
