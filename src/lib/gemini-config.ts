import { prisma } from '@/lib/prisma';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_QUOTA_EXHAUSTED_VI_MSG =
  'API Key Gemini hiện tại đã dùng hết hạn mức miễn phí trong ngày của Google AI Studio. Bạn có thể dán một Gemini API Key dự phòng vào phần Cài đặt AI hoặc đợi Google reset hạn mức.';

export interface ResolvedGeminiConfig {
  apiKey: string;
  preferredModel: string;
  candidateModels: string[];
}

export function sanitizeGeminiApiKey(raw?: string | null): string {
  return String(raw || '').trim().replace(/[\r\n\s]+/g, '');
}

export function sanitizeGeminiModelName(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^(?:models\/)+/i, '')
    .trim();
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
 * Safely extracts and parses JSON from Gemini text output (handles ```json fences or surrounding prose).
 */
export function extractGeminiJson(rawText: string): any {
  const cleaned = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('Gemini trả về chuỗi rỗng.');
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
    }
    throw new Error('Không thể parse JSON từ phản hồi của Gemini.');
  }
}

/**
 * Unified Gemini configuration loader for all AI endpoints.
 * - Trims & strips whitespace/newlines from stored API keys.
 * - Passes the exact model saved in SystemSetting directly to Google Gemini API.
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

  const apiKey =
    sanitizeGeminiApiKey(setting?.geminiApiKey) ||
    sanitizeGeminiApiKey(process.env.GEMINI_API_KEY);

  const envModel =
    sanitizeGeminiModelName(process.env.GEMINI_MODEL || process.env.AI_MODEL) ||
    DEFAULT_GEMINI_MODEL;

  const rawDbModel = sanitizeGeminiModelName(setting?.geminiModel);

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
