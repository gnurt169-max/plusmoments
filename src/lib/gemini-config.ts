import { prisma } from '@/lib/prisma';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const GEMINI_QUOTA_EXHAUSTED_VI_MSG =
  'Toàn bộ API Key trong Pool hiện đã hết hạn mức. Hệ thống đã chuyển tác vụ sang trạng thái Chờ hồi hạn mức (WAITING_QUOTA) và sẽ tự động chạy lại khi hạn mức phục hồi.';

export type ApiKeyPoolStatus = 'ACTIVE' | 'COOLDOWN_RPM' | 'EXHAUSTED_RPD' | 'INVALID';

export interface ApiKeyPoolSnapshotItem {
  index: number;
  keyMask: string;
  status: ApiKeyPoolStatus;
  cooldownUntil: string | null;
  remainingSec: number;
  lastUsedAt: string | null;
  lastError: string | null;
  lastRawError: string | null;
  lastModelTried: string | null;
}

interface KeyPoolEntry {
  status: ApiKeyPoolStatus;
  cooldownUntil: number | null;
  lastUsedAt: number;
  lastError: string | null;
  lastRawError: string | null;
  lastModelTried: string | null;
}

const MIN_PER_KEY_SPACING_MS = 5500;

interface GeminiThrottleState {
  active: boolean;
  lastCallFinishedAt: number;
  highQueue: Array<() => void>;
  normalQueue: Array<() => void>;
  keyStates: Map<string, KeyPoolEntry>;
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
      keyStates: new Map<string, KeyPoolEntry>(),
    };
  }
  if (!globalForGemini.__pmGeminiThrottleState.keyStates) {
    globalForGemini.__pmGeminiThrottleState.keyStates = new Map<string, KeyPoolEntry>();
  }
  return globalForGemini.__pmGeminiThrottleState;
}

function throttleSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Splits multi-line, comma-, semicolon-, or whitespace-separated API keys, cleans, and deduplicates.
 */
export function parseGeminiApiKeys(raw?: string | null): string[] {
  const parts = String(raw || '')
    .split(/[\r\n,;\s]+/)
    .map((k) => k.trim())
    .filter((k) => k.length >= 10 && !k.includes('••••'));
  return Array.from(new Set(parts));
}

/**
 * Masks an API key safely for UI display (e.g. "AIzaSy...x9K2").
 */
export function maskApiKey(key: string): string {
  const clean = String(key || '').trim();
  if (clean.length <= 10) return '••••';
  return `${clean.slice(0, 6)}...${clean.slice(-4)}`;
}

/**
 * Backwards-compatible single-key sanitizer (returns the first valid key in the pool).
 */
export function sanitizeGeminiApiKey(raw?: string | null): string {
  const keys = parseGeminiApiKeys(raw);
  return keys[0] || '';
}

export function sanitizeGeminiModelName(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^(?:models\/)+/i, '')
    .trim();
}

/**
 * Extracts Google's explicit retry delay in seconds (e.g. "Please retry in 41.6s" -> 42).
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
 * Parses Google's retry delay hints and returns a future Date. Defaults to +1 hour for RPD exhaustion.
 */
export function parseRetryAfterFromGoogleError(errorMessage?: string | null): Date {
  const sec = parseRetryDelaySeconds(errorMessage);
  const now = Date.now();
  if (sec !== null && sec >= 5 && sec <= 24 * 3600) {
    return new Date(now + (sec + 30) * 1000);
  }
  return new Date(now + 60 * 60 * 1000);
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

function isInvalidApiKeyError(status: number, detail: string): boolean {
  const lower = detail.toLowerCase();
  if (status === 403) return true;
  if (
    status === 400 &&
    (lower.includes('api key not valid') ||
      lower.includes('api_key_invalid') ||
      lower.includes('invalid api key'))
  ) {
    return true;
  }
  return false;
}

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
  apiKeys: string[];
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

export function extractGeminiJson(rawText: string): any {
  const cleaned = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('Hệ thống AI trả về chuỗi rỗng.');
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
    throw new Error('Không thể parse JSON từ phản hồi AI.');
  }
}

function getOrCreateKeyEntry(key: string): KeyPoolEntry {
  const { keyStates } = getThrottleState();
  let entry = keyStates.get(key);
  if (!entry) {
    entry = {
      status: 'ACTIVE',
      cooldownUntil: null,
      lastUsedAt: 0,
      lastError: null,
      lastRawError: null,
      lastModelTried: null,
    };
    keyStates.set(key, entry);
  }
  // Auto-recover if cooldown has expired
  if (
    (entry.status === 'COOLDOWN_RPM' || entry.status === 'EXHAUSTED_RPD') &&
    entry.cooldownUntil !== null &&
    Date.now() >= entry.cooldownUntil
  ) {
    entry.status = 'ACTIVE';
    entry.cooldownUntil = null;
    entry.lastError = null;
  }
  return entry;
}

/**
 * Resets all API key pool cooldown/error states back to ACTIVE immediately.
 */
export function resetApiKeyPool(): void {
  const { keyStates } = getThrottleState();
  keyStates.clear();
}

/**
 * Unified AI configuration loader supporting Multi-Key Pool (SystemSetting + env).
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

  const dbKeys = parseGeminiApiKeys(setting?.geminiApiKey);
  const envKeys = parseGeminiApiKeys(process.env.GEMINI_API_KEY);
  const apiKeys = Array.from(new Set([...dbKeys, ...envKeys]));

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
    apiKey: apiKeys[0] || '',
    apiKeys,
    preferredModel,
    candidateModels,
  };
}

/**
 * Returns masked live status of every API Key in the Pool for Super Admin /admin/ai-monitor.
 */
export async function getApiKeyPoolSnapshot(): Promise<ApiKeyPoolSnapshotItem[]> {
  const { apiKeys } = await getGeminiConfig();
  const now = Date.now();
  return apiKeys.map((key, idx) => {
    const entry = getOrCreateKeyEntry(key);
    const remainingSec =
      entry.cooldownUntil && entry.cooldownUntil > now
        ? Math.ceil((entry.cooldownUntil - now) / 1000)
        : 0;
    return {
      index: idx + 1,
      keyMask: `Key #${idx + 1} • ${maskApiKey(key)}`,
      status: entry.status,
      cooldownUntil: entry.cooldownUntil ? new Date(entry.cooldownUntil).toISOString() : null,
      remainingSec,
      lastUsedAt: entry.lastUsedAt > 0 ? new Date(entry.lastUsedAt).toISOString() : null,
      lastError: entry.lastError,
      lastRawError: entry.lastRawError || entry.lastError,
      lastModelTried: entry.lastModelTried,
    };
  });
}

export interface KeyDiagnosticResult {
  index: number;
  keyMask: string;
  ok: boolean;
  httpStatus: number;
  modelUsed: string;
  durationMs: number;
  detail: string;
}

/**
 * Diagnostics tool for Super Admin (/api/admin/ai-monitor/test-keys):
 * Sends a tiny "OK" prompt sequentially through every key in the Pool with the preferred model
 * (and fallback gemini-2.5-flash-lite if needed) to report exact live Google API status per key.
 */
export async function testAllApiKeysInPool(): Promise<KeyDiagnosticResult[]> {
  const { apiKeys, preferredModel } = await getGeminiConfig();
  const testModels = Array.from(new Set([preferredModel, 'gemini-2.5-flash-lite']));
  const results: KeyDiagnosticResult[] = [];

  for (let i = 0; i < apiKeys.length; i++) {
    const key = apiKeys[i];
    const keyMask = `Key #${i + 1} • ${maskApiKey(key)}`;
    const entry = getOrCreateKeyEntry(key);
    let finalRes: KeyDiagnosticResult | null = null;

    for (const model of testModels) {
      const started = Date.now();
      entry.lastModelTried = model;
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: 'OK' }] }],
              generationConfig: { maxOutputTokens: 8, temperature: 0 },
            }),
            signal: AbortSignal.timeout(15000),
          }
        );
        const durationMs = Date.now() - started;
        const data = await res.json().catch(() => ({}));

        if (res.ok) {
          entry.status = 'ACTIVE';
          entry.cooldownUntil = null;
          entry.lastError = null;
          entry.lastRawError = null;
          entry.lastUsedAt = Date.now();
          finalRes = {
            index: i + 1,
            keyMask,
            ok: true,
            httpStatus: 200,
            modelUsed: model,
            durationMs,
            detail: `Thành công (200 OK - ${durationMs}ms • ${model})`,
          };
          break;
        }

        const rawMsg = String(data?.error?.message || `HTTP ${res.status}`);
        const isLimitZero = /\blimit\s*:\s*0\b/i.test(rawMsg);
        const formattedErr = isLimitZero
          ? `Model ${model} không có hạn mức Free Tier (limit: 0) — cần đổi model khác. [${rawMsg.slice(0, 140)}]`
          : rawMsg.slice(0, 200);

        entry.lastRawError = formattedErr;

        if (isInvalidApiKeyError(res.status, rawMsg)) {
          entry.status = 'INVALID';
          entry.cooldownUntil = null;
          entry.lastError = formattedErr;
          finalRes = {
            index: i + 1,
            keyMask,
            ok: false,
            httpStatus: res.status,
            modelUsed: model,
            durationMs,
            detail: `Lỗi thật từ Google: ${formattedErr}`,
          };
          break;
        }

        finalRes = {
          index: i + 1,
          keyMask,
          ok: false,
          httpStatus: res.status,
          modelUsed: model,
          durationMs,
          detail: `Lỗi thật từ Google (${model}): ${formattedErr}`,
        };

        // If limit: 0 or 404 on preferredModel, try gemini-2.5-flash-lite before concluding
        if (isLimitZero || res.status === 404) {
          continue;
        }
        break;
      } catch (err: any) {
        const durationMs = Date.now() - started;
        const msg = String(err?.message || err).slice(0, 200);
        entry.lastRawError = msg;
        finalRes = {
          index: i + 1,
          keyMask,
          ok: false,
          httpStatus: 0,
          modelUsed: model,
          durationMs,
          detail: `Lỗi kết nối: ${msg}`,
        };
        break;
      }
    }

    if (finalRes) results.push(finalRes);
  }

  return results;
}

/**
 * Priority mutex wrapper (high-priority Homepage Concierge jumps ahead of background queues).
 */
export async function withGlobalGeminiThrottle<T>(
  priority: 'high' | 'normal',
  task: () => Promise<T>,
  specificKey?: string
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
    if (specificKey) {
      const entry = getOrCreateKeyEntry(specificKey);
      const elapsedForKey = Date.now() - entry.lastUsedAt;
      if (entry.lastUsedAt > 0 && elapsedForKey < MIN_PER_KEY_SPACING_MS) {
        await throttleSleep(MIN_PER_KEY_SPACING_MS - elapsedForKey);
      }
      entry.lastUsedAt = Date.now();
    } else {
      const elapsed = Date.now() - state.lastCallFinishedAt;
      if (state.lastCallFinishedAt > 0 && elapsed < MIN_PER_KEY_SPACING_MS) {
        await throttleSleep(MIN_PER_KEY_SPACING_MS - elapsed);
      }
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

async function updateMonitorRpmPauseNotice(waitSec: number): Promise<void> {
  await prisma.aiJobQueue
    .updateMany({
      where: { status: 'PROCESSING' },
      data: {
        label: `Đang giãn nhịp ${waitSec}s chờ hồi nhịp RPM trong Pool API Key...`,
      },
    })
    .catch(() => {});
}

/**
 * Picks ready keys sorted Round-Robin (oldest lastUsedAt first).
 */
function getRoundRobinReadyKeys(apiKeys: string[]): string[] {
  const ready: Array<{ key: string; lastUsedAt: number }> = [];
  for (const key of apiKeys) {
    const entry = getOrCreateKeyEntry(key);
    if (entry.status === 'ACTIVE') {
      ready.push({ key, lastUsedAt: entry.lastUsedAt });
    }
  }
  ready.sort((a, b) => a.lastUsedAt - b.lastUsedAt);
  return ready.map((r) => r.key);
}

/**
 * Computes the earliest recovery timestamp across all cooling/exhausted keys in the Pool.
 */
function getEarliestPoolRecovery(apiKeys: string[]): {
  earliestAt: number | null;
  hasShortRpmRecovery: boolean;
} {
  let earliestRpm: number | null = null;
  let earliestAny: number | null = null;

  for (const key of apiKeys) {
    const entry = getOrCreateKeyEntry(key);
    if (entry.status === 'INVALID' || !entry.cooldownUntil) continue;
    if (earliestAny === null || entry.cooldownUntil < earliestAny) {
      earliestAny = entry.cooldownUntil;
    }
    if (entry.status === 'COOLDOWN_RPM') {
      if (earliestRpm === null || entry.cooldownUntil < earliestRpm) {
        earliestRpm = entry.cooldownUntil;
      }
    }
  }

  const now = Date.now();
  const hasShortRpmRecovery = earliestRpm !== null && earliestRpm - now <= 60_000;
  return {
    earliestAt: earliestRpm ?? earliestAny,
    hasShortRpmRecovery,
  };
}

/**
 * Shared Multi-Key Pool & Round-Robin AI caller:
 * - Distributes load Round-Robin across all configured API keys with per-key 5.5s RPM throttling.
 * - Immediately fails over to the next ready key on 429 RPM, 429 RPD, or Invalid Key.
 * - Only sleeps (if RPM <= 60s) or enters WAITING_QUOTA when ALL keys in the Pool are unavailable.
 */
export async function callGeminiPartsWithFallback(
  options: CallGeminiPartsOptions
): Promise<CallGeminiPartsResult> {
  const { apiKeys, candidateModels } = await getGeminiConfig();
  if (apiKeys.length === 0) {
    throw new Error('Chưa cấu hình API Key trong Cài đặt Admin hoặc biến môi trường.');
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
  let poolRpmSleepCycles = 0;

  while (true) {
    const readyKeys = getRoundRobinReadyKeys(apiKeys);

    if (readyKeys.length === 0) {
      const recovery = getEarliestPoolRecovery(apiKeys);
      if (recovery.hasShortRpmRecovery && recovery.earliestAt && poolRpmSleepCycles < 2) {
        const waitSec = Math.max(3, Math.ceil((recovery.earliestAt - Date.now()) / 1000) + 1);
        if (executionMode === 'background' || waitSec <= 15) {
          poolRpmSleepCycles += 1;
          await updateMonitorRpmPauseNotice(waitSec);
          await throttleSleep(waitSec * 1000);
          continue;
        }
      }
      const retryAfterDate = recovery.earliestAt
        ? new Date(recovery.earliestAt)
        : parseRetryAfterFromGoogleError(lastErrorMsg);
      throw new GeminiQuotaExceededError(lastErrorMsg, retryAfterDate);
    }

    for (const activeKey of readyKeys) {
      const keyEntry = getOrCreateKeyEntry(activeKey);
      if (keyEntry.status !== 'ACTIVE') continue;

      let keyFailedQuotaOrInvalid = false;

      for (const model of candidateModels) {
        if (keyFailedQuotaOrInvalid) break;
        const attemptModes = options.responseMimeType ? [true, false] : [false];

        for (const useJsonMime of attemptModes) {
          const generationConfig: Record<string, any> = {
            temperature: typeof options.temperature === 'number' ? options.temperature : 0.8,
            maxOutputTokens:
              typeof options.maxOutputTokens === 'number' ? options.maxOutputTokens : 2048,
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
            const { res, data } = await withGlobalGeminiThrottle(
              priority,
              async () => {
                const response = await fetch(
                  `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
                    model
                  )}:generateContent?key=${encodeURIComponent(activeKey)}`,
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(bodyPayload),
                    signal: AbortSignal.timeout(options.timeoutMs ?? 45000),
                  }
                );
                const json = await response.json().catch(() => ({}));
                return { res: response, data: json };
              },
              activeKey
            );

            if (!res.ok) {
              const detail = String(data?.error?.message || `HTTP ${res.status}`);
              const isLimitZero = /\blimit\s*:\s*0\b/i.test(detail);
              const rawSummary = isLimitZero
                ? `Model này không có hạn mức Free Tier (limit: 0) — cần đổi model khác (${detail.slice(0, 120)})`
                : detail.slice(0, 200);

              keyEntry.lastModelTried = model;
              keyEntry.lastRawError = rawSummary;
              lastErrorMsg = `${model} (${maskApiKey(activeKey)}): ${rawSummary}`;
              console.warn('[AI_POOL_CALL_WARN]', {
                key: maskApiKey(activeKey),
                model,
                status: res.status,
                detail: rawSummary,
              });

              if (isInvalidApiKeyError(res.status, detail)) {
                keyEntry.status = 'INVALID';
                keyEntry.cooldownUntil = null;
                keyEntry.lastError = rawSummary;
                keyFailedQuotaOrInvalid = true;
                break;
              }

              if (res.status === 400 && useJsonMime) {
                continue;
              }

              // Strictly distinguish real 429 Quota errors vs 404/config/model errors (NEVER mark EXHAUSTED_RPD on non-429!)
              if (res.status === 404) {
                break; // Try next candidate model without penalizing this key
              }

              if (res.status === 429 || isGeminiQuotaExceededOnly(res.status, data)) {
                if (isLimitZero) {
                  // Model has limit: 0 on Free Tier -> try next candidate model without falsely marking key dead
                  break;
                }
                sawQuotaLimit = true;
                const retrySec = parseRetryDelaySeconds(detail);
                if (isPerMinuteRpmError(detail, retrySec)) {
                  const cooldownSec = Math.min(125, Math.max(10, (retrySec ?? 45) + 5));
                  keyEntry.status = 'COOLDOWN_RPM';
                  keyEntry.cooldownUntil = Date.now() + cooldownSec * 1000;
                  keyEntry.lastError = `Giới hạn phút RPM (${cooldownSec}s)`;
                  keyFailedQuotaOrInvalid = true;
                  break; // Immediately jump to next ready key in Pool!
                }
                if (model === candidateModels[candidateModels.length - 1]) {
                  const retryDate = parseRetryAfterFromGoogleError(detail);
                  keyEntry.status = 'EXHAUSTED_RPD';
                  keyEntry.cooldownUntil = retryDate.getTime();
                  keyEntry.lastError = rawSummary;
                  keyFailedQuotaOrInvalid = true;
                }
                break;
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

            keyEntry.status = 'ACTIVE';
            keyEntry.cooldownUntil = null;
            keyEntry.lastError = null;
            keyEntry.lastRawError = null;
            keyEntry.lastModelTried = model;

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
      }
    }

    // After trying all currently ready keys, check if we should sleep for a short RPM recovery or fail
    if (sawQuotaLimit) {
      const recovery = getEarliestPoolRecovery(apiKeys);
      if (recovery.hasShortRpmRecovery && recovery.earliestAt && poolRpmSleepCycles < 2) {
        const waitSec = Math.max(3, Math.ceil((recovery.earliestAt - Date.now()) / 1000) + 1);
        if (executionMode === 'background' || waitSec <= 15) {
          poolRpmSleepCycles += 1;
          await updateMonitorRpmPauseNotice(waitSec);
          await throttleSleep(waitSec * 1000);
          continue;
        }
      }
      const retryAfterDate = recovery.earliestAt
        ? new Date(recovery.earliestAt)
        : parseRetryAfterFromGoogleError(lastErrorMsg);
      throw new GeminiQuotaExceededError(lastErrorMsg, retryAfterDate);
    }

    throw new Error(lastErrorMsg);
  }
}
