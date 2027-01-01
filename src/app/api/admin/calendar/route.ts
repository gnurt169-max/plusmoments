import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import {
  getTodayVietnamParts,
  normalizeDemandLevel,
  parseFlexibleDateKey,
} from '@/lib/wedding-calendar';
import {
  CALENDAR_MAX_YEAR,
  CALENDAR_MIN_YEAR,
  bulkUpsertCalendarOverrides,
  enrichCalendarMonthAnalyticsWithPromoInsight,
  getWeddingCalendarMonthData,
  parseDateKeyParts,
  validateBulkCalendarOverrideInput,
  type BulkCalendarOverrideInput,
} from '@/lib/wedding-calendar-server';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };

function withNoStore(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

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

function validateStrictIsoDateKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const normalized = parseFlexibleDateKey(trimmed);
  if (normalized !== trimmed) return null;
  const { year } = parseDateKeyParts(normalized);
  if (year < CALENDAR_MIN_YEAR || year > CALENDAR_MAX_YEAR) return null;
  return normalized;
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requirePermission('CONTACT');
    if (!auth.authorized) return withNoStore(auth.response);

    const { searchParams } = new URL(request.url);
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
          { status: 400, headers: NO_STORE_HEADERS }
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
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      month = parsedMonth.value;
    }

    const includeAnalyticsRaw = (searchParams.get('includeAnalytics') || '')
      .trim()
      .toLowerCase();
    const includeAnalytics =
      includeAnalyticsRaw === 'true' || includeAnalyticsRaw === '1';

    const data = await getWeddingCalendarMonthData({
      year,
      month,
      includeAdminDetails: true,
    });

    if (includeAnalytics) {
      const analytics = await enrichCalendarMonthAnalyticsWithPromoInsight(data);
      return NextResponse.json(
        {
          success: true,
          data,
          analytics,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('[GET /api/admin/calendar] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải dữ liệu lịch cưới quản trị.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePermission('CONTACT');
    if (!auth.authorized) return withNoStore(auth.response);

    let body: Record<string, unknown>;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return NextResponse.json(
          { success: false, error: 'Dữ liệu JSON không hợp lệ.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { success: false, error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const dateKey = validateStrictIsoDateKey(body.dateKey);
    if (!dateKey) {
      return NextResponse.json(
        {
          success: false,
          error: `Định dạng ngày không hợp lệ hoặc ngoài phạm vi (${CALENDAR_MIN_YEAR}–${CALENDAR_MAX_YEAR}, chuẩn YYYY-MM-DD).`,
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const demandLevel = normalizeDemandLevel(
      typeof body.demandLevel === 'string' ? body.demandLevel : null
    );
    if (!demandLevel) {
      return NextResponse.json(
        {
          success: false,
          error: 'Cấp độ lịch không hợp lệ (HIGH, MEDIUM, LOW, FULL).',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const parsedMaxSlots = Number(body.maxSlots);
    const maxSlots =
      Number.isFinite(parsedMaxSlots) &&
      parsedMaxSlots >= 0 &&
      parsedMaxSlots <= 20
        ? Math.floor(parsedMaxSlots)
        : 3;

    const effectiveDemandLevel = maxSlots === 0 ? 'FULL' : demandLevel;

    const customLabel =
      typeof body.customLabel === 'string' && body.customLabel.trim()
        ? body.customLabel.replace(/[✦✨★☆🌟]/g, '').trim().slice(0, 120) || null
        : null;

    const rawNote =
      body.adminNote !== undefined ? body.adminNote : body.note;
    const adminNote =
      typeof rawNote === 'string' && rawNote.trim()
        ? rawNote.trim().slice(0, 1000)
        : null;

    const override = await prisma.calendarDayOverride.upsert({
      where: { dateKey },
      create: {
        dateKey,
        demandLevel: effectiveDemandLevel,
        customLabel,
        maxSlots,
        adminNote,
      },
      update: {
        demandLevel: effectiveDemandLevel,
        customLabel,
        maxSlots,
        adminNote,
      },
    });

    return NextResponse.json(
      {
        success: true,
        override,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('[POST /api/admin/calendar] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể lưu cấu hình ngày.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requirePermission('CONTACT');
    if (!auth.authorized) return withNoStore(auth.response);

    let body: BulkCalendarOverrideInput;
    try {
      const parsed = await request.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return NextResponse.json(
          { success: false, error: 'Dữ liệu JSON không hợp lệ.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      body = parsed as BulkCalendarOverrideInput;
    } catch {
      return NextResponse.json(
        { success: false, error: 'Dữ liệu JSON không hợp lệ.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Separate pure business validation (HTTP 400) from database execution (HTTP 500)
    try {
      validateBulkCalendarOverrideInput(body);
    } catch (validationError) {
      const message =
        validationError instanceof Error
          ? validationError.message
          : 'Dữ liệu cập nhật hàng loạt không hợp lệ.';
      return NextResponse.json(
        { success: false, error: message },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await bulkUpsertCalendarOverrides(body);

    return NextResponse.json(
      {
        success: true,
        data: result,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('[PATCH /api/admin/calendar] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Không thể cập nhật hàng loạt cấu hình lịch cưới.',
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requirePermission('CONTACT');
    if (!auth.authorized) return withNoStore(auth.response);

    const { searchParams } = new URL(request.url);
    const dateKey = validateStrictIsoDateKey(searchParams.get('dateKey'));
    if (!dateKey) {
      return NextResponse.json(
        { success: false, error: 'Thiếu hoặc sai định dạng dateKey (YYYY-MM-DD).' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    await prisma.calendarDayOverride.deleteMany({
      where: { dateKey },
    });

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('[DELETE /api/admin/calendar] Error:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể khôi phục mặc định cho ngày này.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
