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
  priority?: 'high' | 'normal';
  executionMode?: 'background' | 'interactive';
}

export interface CallGeminiPartsResult {
  text: string;
  modelUsed: string;
}

const MIN_GEMINI_CALL_SPACING_MS = 5500;

interface GeminiThrottleState {
  active: boolean;
  lastCallFinishedAt: number;
  highQueue: Array<() => void>;
  normalQueue: Array<() => void>;
}

const globalForGemini = globalThis as unknown as {
  __pmGeminiThrottleState?: GeminiThrottleState;
};

function getThrottleState(): GeminiThrottleState {
  if (!globalForGemini.__pmGeminiThrottleState) {
    globalForGemini.__pmGeminiThrottleState = {
      active: false,
      lastCallFinishedAt: 0,
      highQueue: [],
      normalQueue: [],
    };
  }
  return globalForGemini.__pmGeminiThrottleState;
}

function throttleSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Global Priority RPM Throttler (Concurrency = 1, minimum 5.5s spacing between calls).
 * - Guarantees <= ~10.9 RPM across the entire Next.js server (safely under 15 RPM Free Tier cap).
 * - High-priority callers (Homepage AI Concierge) jump ahead of normal background queues.
 */
export async function withGlobalGeminiThrottle<T>(
  priority: 'high' | 'normal',
  task: () => Promise<T>
): Promise<T> {
  const state = getThrottleState();

  if (state.active) {
    await new Promise<void>((resolve) => {
      if (priority === 'high') {
        state.highQueue.push(resolve);
      } else {
        state.normalQueue.push(resolve);
      }
    });
  }

  state.active = true;
  try {
    const elapsed = Date.now() - state.lastCallFinishedAt;
    if (state.lastCallFinishedAt > 0 && elapsed < MIN_GEMINI_CALL_SPACING_MS) {
      await throttleSleep(MIN_GEMINI_CALL_SPACING_MS - elapsed);
    }
    return await task();
  } finally {
    state.lastCallFinishedAt = Date.now();
    const next = state.highQueue.shift() || state.normalQueue.shift();
    if (next) {
      next();
    } else {
      state.active = false;
    }
  }
}

/**
 * Extracts Google's explicit retry delay in seconds (e.g. "Please retry in 41.6s" -> 42).
 * Returns null if no delay hint is present.
 */
export function parseRetryDelaySeconds(errorMessage?: string | null): number | null {
  const msg = String(errorMessage || '');
  const match = msg.match(
    /retry\s+in\s+(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?!s))?\s*(?:(\d+(?:\.\d+)?)\s*s)?/i
  );
  if (!match || (!match[1] && !match[2] && !match[3])) return null;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  const totalSec = hours * 3600 + minutes * 60 + Math.ceil(seconds);
  return totalSec > 0 ? totalSec : null;
}

/**
 * Distinguishes per-minute RPM 429 errors from daily RPD 429 quota exhaustion.
 */
export function isPerMinuteRpmError(errorMessage: string, retrySeconds: number | null): boolean {
  const lower = String(errorMessage || '').toLowerCase();
  if (lower.includes('per day') || lower.includes('daily')) return false;
  if (lower.includes('per minute') || lower.includes('rpm')) return true;
  return retrySeconds !== null && retrySeconds <= 120;
}

async function updateMonitorRpmPauseNotice(waitSec: number): Promise<void> {
  await prisma.aiJobQueue
    .updateMany({
      where: { status: 'PROCESSING' },
      data: {
        label: `Đang giãn nhịp ${waitSec}s tránh giới hạn phút...`,
      },
    })
    .catch(() => {});
}

/**
 * Shared quota-safe Gemini REST caller for all modules (Media Re-Chunk, Social Auto-Pilot, Blog, Ads, Concierge).
 * - Enforces global 5.5s RPM spacing (Concurrency = 1) with high-priority lane for Homepage Concierge.
 * - Distinguishes Per-Minute RPM 429 (auto-sleep & retry smoothly) vs Per-Day RPD 429 (WAITING_QUOTA).
 * - Never sends unsupported thinkingConfig or complex responseSchema.
 */
export async function callGeminiPartsWithFallback(
  options: CallGeminiPartsOptions
): Promise<CallGeminiPartsResult> {
  const { apiKey, candidateModels } = await getGeminiConfig();
  if (!apiKey) {
    throw new Error('Chưa cấu hình khóa API AI trong Cài đặt Admin hoặc biến môi trường.');
  }

  const validParts = (options.parts || []).filter(
    (p) =>
      (typeof p.text === 'string' && p.text.trim().length > 0) ||
      Boolean(p.inlineData?.data) ||
      Boolean(p.inline_data?.data)
  );
  if (validParts.length === 0) {
    throw new Error('Nội dung gửi lên hệ thống AI đang trống.');
  }

  const priority = options.priority || 'normal';
  const executionMode = options.executionMode || 'background';

  let lastErrorMsg = 'Không thể kết nối hệ thống AI.';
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

      let rpmRetries = 0;
      const maxRpmRetries = executionMode === 'background' ? 2 : 1;

      while (true) {
        try {
          const { res, data } = await withGlobalGeminiThrottle(priority, async () => {
            const response = await fetch(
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
            const json = await response.json().catch(() => ({}));
            return { res: response, data: json };
          });

          if (!res.ok) {
            const detail = data?.error?.message || `HTTP ${res.status}`;
            lastErrorMsg = `${model}: ${detail}`;
            console.warn('[AI_SHARED_CALL_WARN]', {
              model,
              status: res.status,
              useJsonMime,
              executionMode,
              detail: detail.slice(0, 180),
            });

            if (res.status === 400 && useJsonMime) {
              // Retry same model as plain text without responseMimeType
              break;
            }

            if (isGeminiQuotaOrUnavailableError(res.status, data)) {
              const retrySec = parseRetryDelaySeconds(detail);
              const isRpm = res.status === 429 && isPerMinuteRpmError(detail, retrySec);

              if (isRpm && rpmRetries < maxRpmRetries) {
                if (executionMode === 'background') {
                  const waitSec = Math.min(125, Math.max(8, (retrySec ?? 45) + 3));
                  rpmRetries += 1;
                  console.log(
                    `[AI_RPM_AUTOSLEEP] ${model} chạm giới hạn phút — đang giãn nhịp ${waitSec}s rồi tự chạy tiếp...`
                  );
                  await updateMonitorRpmPauseNotice(waitSec);
                  await throttleSleep(waitSec * 1000);
                  continue;
                } else if (retrySec !== null && retrySec <= 15) {
                  const waitSec = Math.max(3, retrySec + 2);
                  rpmRetries += 1;
                  await throttleSleep(waitSec * 1000);
                  continue;
                }
                // Interactive with retrySec > 15s -> immediately try next fallback model
                sawQuotaLimit = true;
                break;
              }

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
            lastErrorMsg = `${model}: Hệ thống AI trả về phản hồi rỗng.`;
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
            break;
          }
          if (lower.includes('aborted') || lower.includes('timeout') || lower.includes('fetch')) {
            break;
          }
          throw err;
        }
      }

      // If we hit a 400 on JSON mime, continue inner loop to plain-text mode;
      // otherwise break inner loop and move to next candidate model
      if (!lastErrorMsg.includes('HTTP 400') && !lastErrorMsg.toLowerCase().includes('invalid argument')) {
        break;
      }
    }
  }

  if (sawQuotaLimit) {
    throw new GeminiQuotaExceededError(lastErrorMsg, parseRetryAfterFromGoogleError(lastErrorMsg));
  }
  throw new Error(lastErrorMsg);
}
