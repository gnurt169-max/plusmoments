import { prisma } from '@/lib/prisma';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const DEPRECATED_GEMINI_PATTERN = /gemini-(?:1\.5|2\.0|2\.5)/i;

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
    msg.includes('rate limit')
  );
}

/**
 * Unified Gemini configuration loader for all AI endpoints (Ads Copilot, Vision AI, Concierge, Legal).
 * Priority 1: SystemSetting (PostgreSQL) — auto-migrates legacy "gemini-3.5" or retired 1.5/2.0/2.5 strings
 * Priority 2: process.env.GEMINI_MODEL / process.env.AI_MODEL / "gemini-3.5-flash-lite"
 * Includes automatic 429 quota fallback chain: gemini-3.5-flash-lite -> gemini-flash-lite-latest -> gemini-3.1-flash-lite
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

  // Auto-migrate legacy "gemini-3.5" alias or retired 1.5/2.0/2.5 models to gemini-3.5-flash-lite
  const normalizedDbModel =
    rawDbModel.toLowerCase() === 'gemini-3.5' ? DEFAULT_GEMINI_MODEL : rawDbModel;

  const preferredModel =
    normalizedDbModel && !DEPRECATED_GEMINI_PATTERN.test(normalizedDbModel)
      ? normalizedDbModel
      : !DEPRECATED_GEMINI_PATTERN.test(envModel)
      ? envModel
      : DEFAULT_GEMINI_MODEL;

  const candidateModels = [
    preferredModel,
    DEFAULT_GEMINI_MODEL,
    'gemini-flash-lite-latest',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
  ].filter(
    (m, idx, arr) =>
      Boolean(m) &&
      !DEPRECATED_GEMINI_PATTERN.test(m) &&
      arr.indexOf(m) === idx
  );

  return {
    apiKey,
    preferredModel,
    candidateModels,
  };
}
