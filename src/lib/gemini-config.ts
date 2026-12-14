import { prisma } from '@/lib/prisma';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_QUOTA_EXHAUSTED_VI_MSG =
  'API Key Gemini hiện tại đã dùng hết hạn mức miễn phí trong ngày của Google AI Studio. Bạn có thể dán một Gemini API Key dự phòng vào phần Cài đặt AI hoặc đợi Google reset hạn mức.';

export interface ResolvedGeminiConfig {
  apiKey: string;
  preferredModel: string;
  candidateModels: string[];
}

export function isGeminiQuotaOrUnavailableError(status: number, payload: any): boolean {
  if (status === 429 || status === 404) return true;
  const msg = JSON.stringify(payload || '').toLowerCase();
  return (
    msg.includes('quota exceeded') ||
    msg.includes('resource_exhausted') ||
    msg.includes('no longer available') ||
    msg.includes('not found') ||
    msg.includes('rate limit')
  );
}

export function isGeminiQuotaExceededOnly(status: number, payload: any): boolean {
  if (status === 429) return true;
  const msg = JSON.stringify(payload || '').toLowerCase();
  return (
    msg.includes('quota exceeded') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit')
  );
}

/**
 * Unified Gemini configuration loader for all AI endpoints.
 * - Passes the exact model saved in SystemSetting directly to Google Gemini API (no forced remap to gemini-3-flash-preview).
 * - Lite fallback chain on 429/404:
 *   1. Exact SystemSetting.geminiModel
 *   2. gemini-3.5-flash-lite
 *   3. gemini-2.5-flash-lite
 *   4. gemini-flash-lite-latest
 */
export async function getGeminiConfig(): Promise<ResolvedGeminiConfig> {
  const setting = await prisma.systemSetting
    .findUnique({
      where: { id: 'default' },
      select: {
        geminiApiKey: true,
        geminiModel: true,
      },
    })
    .catch(() => null);

  const apiKey = (
    setting?.geminiApiKey?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    ''
  );

  const envModel = (
    process.env.GEMINI_MODEL ||
    process.env.AI_MODEL ||
    DEFAULT_GEMINI_MODEL
  )
    .replace(/^models\//, '')
    .trim();

  const rawDbModel = (setting?.geminiModel || '')
    .replace(/^models\//, '')
    .trim();

  const preferredModel = rawDbModel || envModel || DEFAULT_GEMINI_MODEL;

  const candidateModels = [
    preferredModel,
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-flash-lite-latest',
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  return {
    apiKey,
    preferredModel,
    candidateModels,
  };
}
