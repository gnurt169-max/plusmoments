import { NextRequest, NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { runDailyAutopilotTick } from '@/lib/social-autopilot';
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

async function handleCronRequest(req: NextRequest) {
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
    const forceGenerateOnly = searchParams.get('generateOnly') === 'true';

    const result = await runDailyAutopilotTick({
      forceGenerateOnly,
      ignoreEnabledFlag: Boolean(session),
    });

    // Also run daily 1-post SEO Blog Auto-Pilot safely in the same 15-minute Cron tick
    // so Admin does not need to configure a second Cron Job on aaPanel.
    let blogAutopilotResult: any = null;
    try {
      blogAutopilotResult = await runDailyBlogAutopilotTick();
    } catch (blogErr: any) {
      console.error('[CRON_SOCIAL_AUTOPOST -> BLOG_AUTOPILOT_ERROR]:', blogErr);
      blogAutopilotResult = {
        skipped: true,
        generated: false,
        error: blogErr?.message || 'Lỗi Blog Auto-Pilot.',
      };
    }

    return NextResponse.json({
      success: true,
      ...result,
      blogAutopilot: blogAutopilotResult,
      message: result.skipped
        ? result.reason
        : `Hoàn tất chạy Auto-Post (${result.vietnamDate}): tạo mới ${result.generatedCount} bài FB, đã đăng FB ${result.publishedCount} bài${
            result.failedCount > 0 ? `, lỗi ${result.failedCount} bài` : ''
          }${
            blogAutopilotResult?.generated
              ? ` | Blog SEO: đã xuất bản "${blogAutopilotResult.post?.title}"`
              : ''
          }.`,
    });
  } catch (error: any) {
    console.error('[CRON_SOCIAL_AUTOPOST_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi chạy Cron Social Autopost.' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handleCronRequest(req);
}

export async function POST(req: NextRequest) {
  return handleCronRequest(req);
}
