import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  getTodayVietnamParts,
  parseFlexibleDateKey,
} from '@/lib/wedding-calendar';
import {
  CALENDAR_MAX_YEAR,
  CALENDAR_MIN_YEAR,
  checkWeddingDateAvailability,
  getCalendarMonthCommerceBundle,
  getWeddingCalendarMonthData,
  parseDateKeyParts,
} from '@/lib/wedding-calendar-server';

export const dynamic = 'force-dynamic';

const PUBLIC_MONTH_CACHE_HEADER =
  'public, max-age=0, s-maxage=30, stale-while-revalidate=60';

function parseStrictIntParam(
  raw: string | null,
  min: number,
  max: number,
  label: string
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = (raw ?? '').trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return { ok: false, error: `Tham số ${label} phải là số nguyên hợp lệ.` };
  }
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < min || value > max) {
    return {
      ok: false,
      error: `Tham số ${label} phải nằm trong khoảng ${min}–${max}.`,
    };
  }
  return { ok: true, value };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Branch 1: Single-date real-time availability check (?date=YYYY-MM-DD)
    if (searchParams.has('date')) {
      const rawDate = (searchParams.get('date') ?? '').trim();
      const dateKey = parseFlexibleDateKey(rawDate);
      if (!dateKey) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Ngày không hợp lệ. Vui lòng dùng định dạng YYYY-MM-DD hoặc DD/MM/YYYY.',
          },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      const { year: dateYear } = parseDateKeyParts(dateKey);
      if (dateYear < CALENDAR_MIN_YEAR || dateYear > CALENDAR_MAX_YEAR) {
        return NextResponse.json(
          {
            success: false,
            error: `Ngày ${dateKey} nằm ngoài phạm vi hỗ trợ (${CALENDAR_MIN_YEAR}–${CALENDAR_MAX_YEAR}).`,
          },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      let suggestLimit = 3;
      if (searchParams.has('suggestLimit')) {
        const parsedLimit = parseStrictIntParam(
          searchParams.get('suggestLimit'),
          1,
          10,
          'suggestLimit'
        );
        if (!parsedLimit.ok) {
          return NextResponse.json(
            { success: false, error: parsedLimit.error },
            { status: 400, headers: { 'Cache-Control': 'no-store' } }
          );
        }
        suggestLimit = parsedLimit.value;
      }

      let windowDays = 14;
      if (searchParams.has('windowDays')) {
        const parsedWindow = parseStrictIntParam(
          searchParams.get('windowDays'),
          1,
          30,
          'windowDays'
        );
        if (!parsedWindow.ok) {
          return NextResponse.json(
            { success: false, error: parsedWindow.error },
            { status: 400, headers: { 'Cache-Control': 'no-store' } }
          );
        }
        windowDays = parsedWindow.value;
      }

      const includeRecsRaw = (searchParams.get('includeRecommendations') || '')
        .trim()
        .toLowerCase();
      const includeRecommendations =
        includeRecsRaw !== 'false' && includeRecsRaw !== '0';

      const availability = await checkWeddingDateAvailability(dateKey, {
        suggestLimit,
        windowDays,
        includeRecommendations,
      });

      // Explicitly strip any admin-only fields so customer PII can never leak
      const {
        bookings: _ignoredBookings,
        adminNote: _ignoredAdminNote,
        ...publicDay
      } = availability.day;

      return NextResponse.json(
        {
          success: true,
          data: {
            ...availability,
            day: publicDay,
          },
        },
        {
          headers: {
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    // Branch 2: Monthly public calendar (?year=YYYY&month=M)
    const today = getTodayVietnamParts();

    let year = today.year;
    if (searchParams.has('year')) {
      const parsedYear = parseStrictIntParam(
        searchParams.get('year'),
        CALENDAR_MIN_YEAR,
        CALENDAR_MAX_YEAR,
        'year'
      );
      if (!parsedYear.ok) {
        return NextResponse.json(
          { success: false, error: parsedYear.error },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      year = parsedYear.value;
    }

    let month = today.month;
    if (searchParams.has('month')) {
      const parsedMonth = parseStrictIntParam(
        searchParams.get('month'),
        1,
        12,
        'month'
      );
      if (!parsedMonth.ok) {
        return NextResponse.json(
          { success: false, error: parsedMonth.error },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      month = parsedMonth.value;
    }

    const includeCommerceRaw = (searchParams.get('includeCommerce') || '')
      .trim()
      .toLowerCase();
    const includeCommerce =
      includeCommerceRaw === 'true' || includeCommerceRaw === '1';

    const [data, commerce] = await Promise.all([
      getWeddingCalendarMonthData({
        year,
        month,
        includeAdminDetails: false,
      }),
      includeCommerce
        ? getCalendarMonthCommerceBundle(month)
        : Promise.resolve(null),
    ]);

    const hasActiveHolds = data.days.some((d) => (d.activeHoldCount ?? 0) > 0);

    return NextResponse.json(
      includeCommerce
        ? {
            success: true,
            data,
            commerce,
          }
        : {
            success: true,
            data,
          },
      {
        headers: {
          'Cache-Control': hasActiveHolds ? 'no-store' : PUBLIC_MONTH_CACHE_HEADER,
        },
      }
    );
  } catch (error) {
    console.error('[GET /api/calendar] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Không thể tải dữ liệu lịch cưới từ hệ thống.',
      },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }
}
