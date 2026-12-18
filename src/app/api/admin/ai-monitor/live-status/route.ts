import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import {
  getApiKeyPoolSnapshot,
  getLastActiveKeyIndex,
} from '@/lib/gemini-config';
import { formatVietnamHHmm, getActiveQuotaWaitStatus } from '@/lib/ai-job-queue';
import { getAiChunkJob } from '@/lib/ai-chunk-job-manager';

export const dynamic = 'force-dynamic';

export async function GET() {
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

    const [mediaChunkJob, keyPool, quotaWait, activeQueueJob, pendingCount] = await Promise.all([
      getAiChunkJob({}).catch(() => null),
      getApiKeyPoolSnapshot().catch(() => []),
      getActiveQuotaWaitStatus().catch(() => ({
        isWaiting: false,
        waitingCount: 0,
        nextRetryAt: null,
        nextRetryTimeVn: null,
        jobType: null,
        label: null,
        lastError: null,
      })),
      prisma.aiJobQueue
        .findFirst({
          where: { status: 'PROCESSING' },
          orderBy: { updatedAt: 'desc' },
          select: { id: true, jobType: true, label: true, modelUsed: true },
        })
        .catch(() => null),
      prisma.aiJobQueue.count({ where: { status: 'PENDING' } }).catch(() => 0),
    ]);

    const totalKeys = keyPool.length;
    const totalActiveKeys = keyPool.filter((k) => k.status === 'ACTIVE').length;
    const activeKeyIndex = getLastActiveKeyIndex() || (totalActiveKeys > 0 ? 1 : 0);

    let isRunning = false;
    let activeJob: {
      label: string;
      jobType: string;
      processedCount: number;
      totalCount: number;
      percent: number;
      currentItem: string;
      activeKeyIndex: number;
      totalActiveKeys: number;
      totalKeys: number;
    } | null = null;

    if (mediaChunkJob && mediaChunkJob.status === 'RUNNING') {
      isRunning = true;
      const total = Math.max(1, Number(mediaChunkJob.total || 0));
      const processed = Math.min(total, Number(mediaChunkJob.processed || 0));
      const percent = Math.round((processed / total) * 100);
      activeJob = {
        label: mediaChunkJob.folderName
          ? `Đang xử lý Kho Media (${mediaChunkJob.folderName})`
          : 'Đang xử lý Kho Media',
        jobType: 'MEDIA_CHUNK',
        processedCount: processed,
        totalCount: total,
        percent,
        currentItem: mediaChunkJob.currentFileName || '',
        activeKeyIndex,
        totalActiveKeys,
        totalKeys,
      };
    } else if (activeQueueJob) {
      isRunning = true;
      activeJob = {
        label: activeQueueJob.label || `Đang chạy tác vụ ${activeQueueJob.jobType}`,
        jobType: activeQueueJob.jobType,
        processedCount: 0,
        totalCount: 1,
        percent: 50,
        currentItem: activeQueueJob.modelUsed || '',
        activeKeyIndex,
        totalActiveKeys,
        totalKeys,
      };
    }

    const waitingQuotaUntil =
      quotaWait.isWaiting && quotaWait.nextRetryAt ? quotaWait.nextRetryAt : null;
    const waitingQuotaVn =
      quotaWait.isWaiting && quotaWait.nextRetryTimeVn
        ? quotaWait.nextRetryTimeVn
        : waitingQuotaUntil
          ? formatVietnamHHmm(new Date(waitingQuotaUntil))
          : null;

    return NextResponse.json({
      success: true,
      isRunning,
      activeJob,
      pendingCount,
      waitingQuotaUntil,
      waitingQuotaVn,
      poolSummary: {
        activeKeyIndex,
        totalActiveKeys,
        totalKeys,
      },
    });
  } catch (err: any) {
    console.error('[AI_LIVE_STATUS_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi tải trạng thái AI.' },
      { status: 500 }
    );
  }
}
