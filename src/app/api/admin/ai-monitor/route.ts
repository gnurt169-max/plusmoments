import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import { getApiKeyPoolSnapshot, getGeminiConfig, resetApiKeyPool } from '@/lib/gemini-config';
import { getActiveQuotaWaitStatus } from '@/lib/ai-job-queue';
import { runDailyAutopilotTick } from '@/lib/social-autopilot';

export const dynamic = 'force-dynamic';

async function requireSuperAdminGuard() {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false as const, status: 401, error: 'Chưa đăng nhập.' };
  }
  if (!isSuperAdminUser(session) && !isAdsCopilotOwner(session)) {
    return {
      ok: false as const,
      status: 403,
      error: '403 Forbidden — Khu vực Giám Sát AI chỉ dành riêng cho Super Admin.',
    };
  }
  return { ok: true as const, session };
}

export async function GET() {
  try {
    const auth = await requireSuperAdminGuard();
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    // Vietnam today start (UTC+7)
    const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
    const y = vnNow.getUTCFullYear();
    const m = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
    const d = String(vnNow.getUTCDate()).padStart(2, '0');
    const todayStartUtc = new Date(`${y}-${m}-${d}T00:00:00.000+07:00`);

    const [
      geminiCfg,
      keyPool,
      quotaWait,
      processingCount,
      pendingCount,
      waitingQuotaCount,
      completedTodayCount,
      currentRunningJob,
      jobs,
    ] = await Promise.all([
      getGeminiConfig(),
      getApiKeyPoolSnapshot(),
      getActiveQuotaWaitStatus(),
      prisma.aiJobQueue.count({ where: { status: 'PROCESSING' } }),
      prisma.aiJobQueue.count({ where: { status: 'PENDING' } }),
      prisma.aiJobQueue.count({ where: { status: 'WAITING_QUOTA' } }),
      prisma.aiJobQueue.count({
        where: { status: 'COMPLETED', updatedAt: { gte: todayStartUtc } },
      }),
      prisma.aiJobQueue.findFirst({
        where: { status: 'PROCESSING' },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.aiJobQueue.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 60,
      }),
    ]);

    return NextResponse.json({
      success: true,
      activeModel: geminiCfg.preferredModel,
      hasApiKey: Boolean(geminiCfg.apiKey),
      keyPool,
      stats: {
        processing: processingCount,
        pending: pendingCount,
        waitingQuota: waitingQuotaCount,
        completedToday: completedTodayCount,
      },
      currentRunningJob,
      quotaWait,
      jobs,
    });
  } catch (err: any) {
    console.error('[AI_MONITOR_GET_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi tải dữ liệu giám sát AI.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSuperAdminGuard();
    if (!auth.ok) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    if (action === 'retry_waiting') {
      const updated = await prisma.aiJobQueue.updateMany({
        where: { status: { in: ['WAITING_QUOTA', 'FAILED'] } },
        data: {
          status: 'PENDING',
          retryAfter: null,
          lastError: null,
        },
      });

      // Trigger sequential social autopilot worker safely if needed
      let workerSummary = '';
      try {
        const tick = await runDailyAutopilotTick({
          forceGenerateOnly: true,
          ignoreEnabledFlag: true,
        });
        if ((tick as any).waitingQuota) {
          workerSummary = ` — Gemini vẫn đang giới hạn, hẹn lại lúc ${(tick as any).nextRetryTimeVn || '--:--'}.`;
        } else if (tick.generatedCount > 0) {
          workerSummary = ` — Đã tạo tiếp ${tick.generatedCount} bài mới!`;
        }
      } catch (e: any) {
        workerSummary = ` (${e?.message || 'Worker tạm dừng'})`;
      }

      return NextResponse.json({
        success: true,
        resetCount: updated.count,
        message: `▶ Đã mở khóa ${updated.count} tác vụ chờ/lỗi và kích hoạt lại hàng đợi AI${workerSummary}`,
      });
    }

    if (action === 'reset_key_pool') {
      resetApiKeyPool();
      const keyPool = await getApiKeyPoolSnapshot();
      return NextResponse.json({
        success: true,
        keyPool,
        message: `Đã reset trạng thái toàn bộ ${keyPool.length} API Key trong Pool về Sẵn sàng!`,
      });
    }

    if (action === 'clear_old') {
      const deleted = await prisma.aiJobQueue.deleteMany({
        where: { status: { in: ['COMPLETED', 'FAILED'] } },
      });
      return NextResponse.json({
        success: true,
        deletedCount: deleted.count,
        message: `🗑 Đã dọn dẹp ${deleted.count} tác vụ đã hoàn thành / lỗi cũ khỏi bảng hàng đợi.`,
      });
    }

    return NextResponse.json({ success: false, error: 'Action không hợp lệ.' }, { status: 400 });
  } catch (err: any) {
    console.error('[AI_MONITOR_POST_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi thao tác hàng đợi AI.' },
      { status: 500 }
    );
  }
}
