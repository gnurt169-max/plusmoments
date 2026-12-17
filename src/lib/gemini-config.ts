import { prisma } from '@/lib/prisma';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_QUOTA_EXHAUSTED_VI_MSG =
  'API Key Gemini hiện tại đã dùng hết hạn mức miễn phí trong ngày của Google AI Studio. Hệ thống đã chuyển tác vụ sang trạng thái Chờ hồi Token (WAITING_QUOTA) và sẽ tự động chạy lại khi hạn mức phục hồi.';

/**
 * Parses Google's retry delay hints (e.g. "Please retry in 1h41m12s", "retry in 45s", "retry in 15m")
 * and returns a future Date. Defaults to +20 minutes if no explicit hint is found.
 */
export function parseRetryAfterFromGoogleError(errorMessage?: string | null): Date {
  const msg = String(errorMessage || '');
  const now = Date.now();
  const match = msg.match(
    /retry\s+in\s+(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?!s))?\s*(?:(\d+(?:\.\d+)?)\s*s)?/i
  );
  if (match && (match[1] || match[2] || match[3])) {
    const hours = Number(match[1] || 0);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);
    const totalMs = (hours * 3600 + minutes * 60 + Math.ceil(seconds)) * 1000;
    if (totalMs >= 5000 && totalMs <= 24 * 60 * 60 * 1000) {
      // Add a small 30s safety buffer
      return new Date(now + totalMs + 30_000);
    }
  }
  // Default 20-minute cooldown when Google does not specify exact duration
  return new Date(now + 20 * 60 * 1000);
}

/**
 * Dedicated error class thrown when all Gemini models in the fallback chain hit 429 / Quota Exceeded.
 * Callers MUST catch this and transition the job to WAITING_QUOTA instead of emitting static fallback copy.
 */
export class GeminiQuotaExceededError extends Error {
  public readonly retryAfter: Date;
  public readonly rawDetail: string;

  constructor(rawDetail: string, retryAfter?: Date) {
    const resolvedRetry = retryAfter || parseRetryAfterFromGoogleError(rawDetail);
    super(`${GEMINI_QUOTA_EXHAUSTED_VI_MSG} (${rawDetail})`);
    this.name = 'GeminiQuotaExceededError';
    this.retryAfter = resolvedRetry;
    this.rawDetail = rawDetail;
  }
}

export function isGeminiQuotaExceededErrorInstance(err: unknown): err is GeminiQuotaExceededError {
  return (
    err instanceof GeminiQuotaExceededError ||
    (typeof err === 'object' && err !== null && (err as any).name === 'GeminiQuotaExceededError')
  );
}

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

export interface GeminiPartInput {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

export interface CallGeminiPartsOptions {
  parts: GeminiPartInput[];
  systemInstruction?: string;
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  timeoutMs?: number;
}

export interface CallGeminiPartsResult {
  text: string;
  modelUsed: string;
}

/**
 * Shared quota-safe Gemini REST caller for all modules (Social Auto-Pilot, Blog Auto-Pilot, Ads Copilot, etc.).
 * - Uses getGeminiConfig() (trimmed API key + exact SystemSetting model + Lite fallback chain).
 * - Never sends unsupported thinkingConfig or complex responseSchema.
 * - Retries once without responseMimeType if a Lite model rejects JSON mime type with HTTP 400.
 * - Automatically falls back across candidateModels on 429 / 404 / quota errors.
 */
export async function callGeminiPartsWithFallback(
  options: CallGeminiPartsOptions
): Promise<CallGeminiPartsResult> {
  const { apiKey, candidateModels } = await getGeminiConfig();
  if (!apiKey) {
    throw new Error('Chưa cấu hình Gemini API Key trong Cài đặt Admin hoặc biến môi trường.');
  }

  const validParts = (options.parts || []).filter(
    (p) =>
      (typeof p.text === 'string' && p.text.trim().length > 0) ||
      Boolean(p.inlineData?.data) ||
      Boolean(p.inline_data?.data)
  );
  if (validParts.length === 0) {
    throw new Error('Nội dung gửi lên Gemini AI đang trống.');
  }

  let lastErrorMsg = 'Không thể gọi Gemini AI.';
  let sawQuotaLimit = false;

  for (const model of candidateModels) {
    const attemptModes = options.responseMimeType ? [true, false] : [false];

    for (const useJsonMime of attemptModes) {
      const generationConfig: Record<string, any> = {
        temperature: typeof options.temperature === 'number' ? options.temperature : 0.8,
        maxOutputTokens: typeof options.maxOutputTokens === 'number' ? options.maxOutputTokens : 2048,
      };
      if (useJsonMime && options.responseMimeType) {
        generationConfig.responseMimeType = options.responseMimeType;
      }

      const bodyPayload: Record<string, any> = {
        contents: [{ role: 'user', parts: validParts }],
        generationConfig,
      };

      if (options.systemInstruction && options.systemInstruction.trim().length > 0) {
        bodyPayload.systemInstruction = {
          parts: [{ text: options.systemInstruction.trim() }],
        };
      }

      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyPayload),
            signal: AbortSignal.timeout(options.timeoutMs ?? 45000),
          }
        );

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const detail = data?.error?.message || `HTTP ${res.status}`;
          lastErrorMsg = `${model}: ${detail}`;
          console.warn('[GEMINI_SHARED_CALL_WARN]', {
            model,
            status: res.status,
            useJsonMime,
            detail,
          });

          if (res.status === 400 && useJsonMime) {
            // Retry same model as plain text without responseMimeType
            continue;
          }
          if (isGeminiQuotaOrUnavailableError(res.status, data)) {
            if (isGeminiQuotaExceededOnly(res.status, data)) {
              sawQuotaLimit = true;
            }
            break; // try next candidate model
          }
          throw new Error(lastErrorMsg);
        }

        const candidateText =
          data?.candidates?.[0]?.content?.parts
            ?.map((p: any) => p?.text || '')
            .join('')
            .trim() || '';

        if (!candidateText) {
          lastErrorMsg = `${model}: Gemini trả về phản hồi rỗng.`;
          break;
        }

        return {
          text: candidateText,
          modelUsed: model,
        };
      } catch (err: any) {
        lastErrorMsg = err?.message || String(err);
        const lower = lastErrorMsg.toLowerCase();
        if (lower.includes('quota') || lower.includes('429') || lower.includes('resource_exhausted')) {
          sawQuotaLimit = true;
          continue;
        }
        if (lower.includes('aborted') || lower.includes('timeout') || lower.includes('fetch')) {
          continue;
        }
        throw err;
      }
    }
  }

  if (sawQuotaLimit) {
    throw new GeminiQuotaExceededError(lastErrorMsg, parseRetryAfterFromGoogleError(lastErrorMsg));
  }
  throw new Error(lastErrorMsg);
}
