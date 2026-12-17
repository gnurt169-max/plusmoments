import { prisma } from '@/lib/prisma';

export type AiJobType =
  | 'MEDIA_CHUNK'
  | 'BLOG_GENERATE'
  | 'SOCIAL_POST_GENERATE'
  | 'ADS_GENERATE'
  | 'CONCIERGE_CHAT';

export type AiJobStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'WAITING_QUOTA'
  | 'COMPLETED'
  | 'FAILED';

export interface ActiveQuotaWaitInfo {
  isWaiting: boolean;
  waitingCount: number;
  nextRetryAt: string | null;
  nextRetryTimeVn: string | null;
  jobType: string | null;
  label: string | null;
  lastError: string | null;
}

export function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatVietnamHHmm(date: Date): string {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mm = String(vn.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Records or updates an AI job as WAITING_QUOTA in PostgreSQL so Cron / Admin
 * knows the exact retryAfter time instead of emitting static fallback text.
 */
export async function recordAiJobWaitingQuota(params: {
  jobType: AiJobType;
  label: string;
  targetId?: string | null;
  payload?: Record<string, any> | null;
  retryAfter: Date;
  lastError: string;
}) {
  const existing = await prisma.aiJobQueue
    .findFirst({
      where: {
        jobType: params.jobType,
        status: { in: ['PENDING', 'PROCESSING', 'WAITING_QUOTA'] },
        ...(params.targetId ? { targetId: params.targetId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    })
    .catch(() => null);

  if (existing) {
    return prisma.aiJobQueue.update({
      where: { id: existing.id },
      data: {
        status: 'WAITING_QUOTA',
        label: params.label,
        payload: (params.payload ?? existing.payload ?? undefined) as any,
        retryAfter: params.retryAfter,
        lastError: params.lastError.slice(0, 1000),
        attempts: { increment: 1 },
      },
    });
  }

  return prisma.aiJobQueue.create({
    data: {
      jobType: params.jobType,
      status: 'WAITING_QUOTA',
      label: params.label,
      targetId: params.targetId || null,
      payload: (params.payload ?? undefined) as any,
      retryAfter: params.retryAfter,
      lastError: params.lastError.slice(0, 1000),
      attempts: 1,
    },
  });
}

/**
 * Marks any WAITING_QUOTA / PENDING jobs of a given type (or targetId) as COMPLETED
 * once Gemini succeeds again.
 */
export async function clearResolvedQuotaJobs(jobType: AiJobType, targetId?: string | null) {
  await prisma.aiJobQueue
    .updateMany({
      where: {
        jobType,
        status: { in: ['WAITING_QUOTA', 'PENDING', 'PROCESSING'] },
        ...(targetId ? { targetId } : {}),
      },
      data: {
        status: 'COMPLETED',
        lastError: null,
      },
    })
    .catch(() => {});
}

/**
 * Checks whether the global AI queue is currently paused waiting for Gemini quota recovery.
 * If retryAfter has already passed, returns isWaiting: false so Cron/Worker can resume immediately.
 */
export async function getActiveQuotaWaitStatus(jobType?: AiJobType): Promise<ActiveQuotaWaitInfo> {
  const now = new Date();
  const waitingJobs = await prisma.aiJobQueue
    .findMany({
      where: {
        status: 'WAITING_QUOTA',
        retryAfter: { gt: now },
        ...(jobType ? { jobType } : {}),
      },
      orderBy: { retryAfter: 'asc' },
      take: 10,
    })
    .catch(() => []);

  if (waitingJobs.length === 0) {
    return {
      isWaiting: false,
      waitingCount: 0,
      nextRetryAt: null,
      nextRetryTimeVn: null,
      jobType: null,
      label: null,
      lastError: null,
    };
  }

  const earliest = waitingJobs[0];
  const retryDate = earliest.retryAfter || new Date(now.getTime() + 20 * 60 * 1000);

  return {
    isWaiting: true,
    waitingCount: waitingJobs.length,
    nextRetryAt: retryDate.toISOString(),
    nextRetryTimeVn: formatVietnamHHmm(retryDate),
    jobType: earliest.jobType,
    label: earliest.label,
    lastError: earliest.lastError,
  };
}
