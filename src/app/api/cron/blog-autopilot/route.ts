import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { runDailyBlogAutopilotTick } from '@/lib/blog-autopilot';

export const dynamic = 'force-dynamic';

function isAuthorizedCron(req: NextRequest): boolean {
  const configuredSecret =
    process.env.CRON_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    'plusmoments_autopilot_cron_2026';

  const { searchParams } = new URL(req.url);
  const querySecret = searchParams.get('secret')?.trim();
  const headerSecret = req.headers.get('x-cron-secret')?.trim();
  const authHeader = req.headers.get('authorization')?.trim();
  const bearerSecret = authHeader?.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  return (
    querySecret === configuredSecret ||
    headerSecret === configuredSecret ||
    bearerSecret === configuredSecret
  );
}

async function handleBlogCron(req: NextRequest) {
  try {
    const cronOk = isAuthorizedCron(req);
    const session = cronOk ? null : await getAdminSession();

    if (!cronOk && !session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Thiếu CRON_SECRET hợp lệ hoặc phiên đăng nhập Admin.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const forceGenerate = searchParams.get('force') === 'true' && Boolean(session);

    const result = await runDailyBlogAutopilotTick({
      forceGenerate,
      ignoreScheduleTime: forceGenerate,
      ignoreEnabledFlag: forceGenerate,
    });

    return NextResponse.json({
      success: true,
      ...result,
      message: result.skipped
        ? result.reason
        : `✍️ Đã tự động biên tập & lưu bài Blog SEO hôm nay (${result.vietnamDate}): "${(result as any).post?.title}"!`,
    });
  } catch (error: any) {
    console.error('[CRON_BLOG_AUTOPILOT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi chạy Cron Blog SEO Auto-Pilot.' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handleBlogCron(req);
}

export async function POST(req: NextRequest) {
  return handleBlogCron(req);
}
