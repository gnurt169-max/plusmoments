import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

export type AttireContext = 'GOWN_SUIT' | 'AO_DAI_TRADITIONAL';

export const AO_DAI_FORBIDDEN_IN_GOWN = [
  'áo dài',
  'ao dai',
  'vu quy',
  'gia tiên',
  'gia tien',
  'lễ hỏi',
  'le hoi',
  'đính hôn',
  'dinh hon',
  'mấn',
  'bê tráp',
  'tráp cưới',
  'mâm quả',
  'rước dâu',
];

export const GOWN_FORBIDDEN_IN_AODAI = [
  'váy cưới',
  'vay cuoi',
  'soiree',
  'soire',
  'đuôi cá',
  'duoi ca',
  'cúp ngực',
  'trễ vai',
  'váy trắng bồng bềnh',
  'tà váy cưới',
  'khăn voan',
  'tuxedo',
];

export const GOWN_SUIT_SIGNALS = [
  'váy cưới',
  'vay cuoi',
  'soiree',
  'soire',
  'vest',
  'tuxedo',
  'suit',
  'khăn voan',
  'voan',
  'tiệc cưới',
  'sảnh tiệc',
  'lễ đường',
  'pre-wedding',
  'prewedding',
  'studio',
  'cúp ngực',
  'trễ vai',
  'đuôi cá',
  'first dance',
  'cắt bánh',
  'rót rượu',
  'editorial',
  'váy trắng',
];

export function countKeywordHits(text: string, keywords: string[]): number {
  const lower = (text || '').toLowerCase();
  if (!lower) return 0;
  let hits = 0;
  for (const kw of keywords) {
    if (lower.includes(kw)) hits += 1;
  }
  return hits;
}

/**
 * Determine accurate attireContext ('GOWN_SUIT' vs 'AO_DAI_TRADITIONAL')
 * Prioritizes cluster-level signals (selected photos' chunks, cluster title/angle, detected badge)
 * so evening gown clusters inside a wedding day album are NEVER misclassified as Áo Dài.
 */
export function classifyAttireContext(params: {
  explicitAttire?: string | null;
  clusterPhotosText?: string;
  clusterTitle?: string;
  clusterAngle?: string;
  detectedAttireHint?: string;
  albumTitle?: string;
  albumConcept?: string;
  albumDescription?: string;
}): AttireContext {
  // 1. Respect explicit enum override if provided
  if (params.explicitAttire === 'GOWN_SUIT' || params.explicitAttire === 'AO_DAI_TRADITIONAL') {
    return params.explicitAttire;
  }

  // 2. Inspect cluster-specific evidence first (highest priority!)
  const clusterText = [
    params.detectedAttireHint || '',
    params.clusterPhotosText || '',
    params.clusterTitle || '',
    params.clusterAngle || '',
  ]
    .join(' ')
    .toLowerCase();

  const clusterGownHits = countKeywordHits(clusterText, GOWN_SUIT_SIGNALS);
  const clusterAoDaiHits = countKeywordHits(clusterText, AO_DAI_FORBIDDEN_IN_GOWN);

  if (clusterGownHits > 0 && clusterGownHits >= clusterAoDaiHits) {
    return 'GOWN_SUIT';
  }
  if (clusterAoDaiHits > 0 && clusterGownHits === 0) {
    return 'AO_DAI_TRADITIONAL';
  }
  if (clusterAoDaiHits > clusterGownHits) {
    return 'AO_DAI_TRADITIONAL';
  }

  // 3. Fallback to album-level metadata ONLY when cluster itself has no clear attire signal
  const albumText = [
    params.albumTitle || '',
    params.albumConcept || '',
    params.albumDescription || '',
  ]
    .join(' ')
    .toLowerCase();

  const albumGownHits = countKeywordHits(albumText, GOWN_SUIT_SIGNALS);
  const albumAoDaiHits = countKeywordHits(albumText, AO_DAI_FORBIDDEN_IN_GOWN);

  if (albumAoDaiHits > 0 && albumGownHits === 0) {
    return 'AO_DAI_TRADITIONAL';
  }
  if (albumAoDaiHits > albumGownHits + 1) {
    return 'AO_DAI_TRADITIONAL';
  }

  // Safe default: GOWN_SUIT (Váy cưới Soiree & Vest)
  return 'GOWN_SUIT';
}

export function getAttireDisplayLabel(attireContext: AttireContext): string {
  return attireContext === 'AO_DAI_TRADITIONAL'
    ? 'Áo dài truyền thống'
    : 'Váy cưới & Vest';
}

/**
 * HARD EXCLUSION FILTER for Knowledge Chunks:
 * - GOWN_SUIT: strictly excludes 100% of chunks mentioning áo dài / vu quy / gia tiên / mấn / lễ hỏi / tráp / mâm quả
 * - AO_DAI_TRADITIONAL: strictly excludes chunks describing wedding gowns / soiree / đuôi cá / khăn voan / tuxedo
 */
export function isChunkAllowedForAttire(
  chunkText: string,
  attireContext: AttireContext
): boolean {
  const lower = (chunkText || '').toLowerCase();
  if (!lower.trim()) return false;

  if (attireContext === 'GOWN_SUIT') {
    return !AO_DAI_FORBIDDEN_IN_GOWN.some((kw) => lower.includes(kw));
  }

  // AO_DAI_TRADITIONAL
  return !GOWN_FORBIDDEN_IN_AODAI.some((kw) => lower.includes(kw));
}

/**
 * Check if generated copywriting or theme title violates the attire constraint
 */
export function hasAttireHallucination(
  text: string,
  attireContext: AttireContext
): boolean {
  const lower = (text || '').toLowerCase();
  if (!lower) return false;
  if (attireContext === 'GOWN_SUIT') {
    return AO_DAI_FORBIDDEN_IN_GOWN.some((kw) => lower.includes(kw));
  }
  return GOWN_FORBIDDEN_IN_AODAI.some((kw) => lower.includes(kw));
}

export interface GeminiInlineImagePart {
  inline_data: {
    mime_type: string;
    data: string;
  };
}

/**
 * Load and resize 3–5 cluster images into compact base64 JPEG parts for Gemini Multimodal Vision
 */
export async function loadClusterVisionParts(
  imageUrls: string[],
  maxImages = 4
): Promise<GeminiInlineImagePart[]> {
  const targets = Array.from(new Set(imageUrls.filter(Boolean))).slice(0, maxImages);
  if (targets.length === 0) return [];

  const results = await Promise.all(
    targets.map(async (imageUrl): Promise<GeminiInlineImagePart | null> => {
      try {
        let buffer: Buffer | null = null;

        if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
          const res = await fetch(imageUrl, { signal: AbortSignal.timeout(6000) });
          if (!res.ok) return null;
          buffer = Buffer.from(await res.arrayBuffer());
        } else {
          const cleanPath = imageUrl.replace(/^\/+/, '').split('?')[0];
          const fullPath = path.join(process.cwd(), 'public', cleanPath);

          // Prefer lightweight -sm.webp thumbnail if present on disk
          let targetPath = fullPath;
          if (cleanPath.endsWith('.webp') && !cleanPath.endsWith('-sm.webp')) {
            const smCandidate = fullPath.replace(/\.webp$/, '-sm.webp');
            if (fs.existsSync(smCandidate)) {
              targetPath = smCandidate;
            }
          }

          if (!fs.existsSync(targetPath)) return null;
          buffer = await fs.promises.readFile(targetPath);
        }

        if (!buffer || buffer.length === 0) return null;

        const resized = await sharp(buffer)
          .resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 76 })
          .toBuffer();

        return {
          inline_data: {
            mime_type: 'image/jpeg',
            data: resized.toString('base64'),
          },
        };
      } catch (err) {
        console.warn('[FB_VISION_IMAGE_LOAD_WARN]:', imageUrl, err);
        return null;
      }
    })
  );

  return results.filter((p): p is GeminiInlineImagePart => p !== null);
}
