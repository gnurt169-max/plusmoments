import { prisma } from '@/lib/prisma';

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const DEPRECATED_GEMINI_PATTERN = /gemini-(?:1\.5|2\.0|2\.5)/i;

export interface ResolvedGeminiConfig {
  apiKey: string;
  preferredModel: string;
  candidateModels: string[];
}

/**
 * Unified Gemini configuration loader for all AI endpoints (Ads Copilot, Concierge, Legal, etc.).
 * Priority 1: SystemSetting (PostgreSQL)
 * Priority 2: process.env.GEMINI_MODEL / process.env.AI_MODEL / "gemini-3.5-flash-lite"
 * Never includes deprecated gemini-1.5 / 2.0 / 2.5 models in fallback candidates.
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

  // If DB still holds a retired 1.5/2.0/2.5 model, promote directly to env/3.5-flash-lite
  const preferredModel =
    rawDbModel && !DEPRECATED_GEMINI_PATTERN.test(rawDbModel)
      ? rawDbModel
      : !DEPRECATED_GEMINI_PATTERN.test(envModel)
      ? envModel
      : DEFAULT_GEMINI_MODEL;

  const candidateModels = [
    preferredModel,
    DEFAULT_GEMINI_MODEL,
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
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
