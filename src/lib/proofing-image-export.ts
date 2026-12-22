import { cookies } from 'next/headers';
import sharp from 'sharp';
import {
  createProofingToken,
  getProofingCookieName,
  verifyProofingToken,
} from '@/lib/proofing-auth';

export interface DrivePhotoRecord {
  id: string;
  fileName: string;
}

export function formatCoupleSlug(coupleName: string): string {
  const cleaned = (coupleName || 'Couple')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return cleaned || 'Wedding';
}

export function buildCleanJpgName(coupleSlug: string, index1Based: number): string {
  const num = String(Math.max(1, index1Based)).padStart(3, '0');
  return `PlusMoments-${coupleSlug}-${num}.jpg`;
}

/**
 * Ensures any input photo buffer (.webp, .png, .avif, .jpg, etc.) is returned
 * as a clean, high-quality JPEG suitable for direct saving to iOS/Android Photos.
 */
export async function ensureHighQualityJpeg(
  buffer: Buffer,
  sourceExt?: string,
  quality = 92
): Promise<Buffer> {
  const ext = (sourceExt || '').toLowerCase();
  const isAlreadyJpeg =
    (ext === '.jpg' || ext === '.jpeg') &&
    buffer.length > 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  if (isAlreadyJpeg) {
    return buffer;
  }

  return sharp(buffer)
    .rotate()
    .jpeg({ quality, mozjpeg: true })
    .toBuffer();
}

export async function fetchDriveOriginalImage(fileId: string): Promise<Buffer | null> {
  const encodedId = encodeURIComponent(fileId);
  const candidates = [
    `https://drive.usercontent.google.com/download?id=${encodedId}&export=download&confirm=t`,
    `https://drive.google.com/thumbnail?id=${encodedId}&sz=w2400`,
    `https://lh3.googleusercontent.com/d/${encodedId}=w2400`,
    `https://drive.google.com/thumbnail?id=${encodedId}&sz=w2048`,
  ];

  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(25_000),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && (ct.startsWith('image/') || ct.includes('octet-stream'))) {
        const arr = await res.arrayBuffer();
        const buf = Buffer.from(arr);
        if (buf.length > 1000) {
          return buf;
        }
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

/**
 * Verifies client proofing authorization via HttpOnly cookie OR ?pin= query parameter.
 * Allows seamless downloads even right after opening a ?pin= link on mobile browsers.
 */
export function verifyProofingAccess(
  request: Request,
  gallery: { code: string; pinCode: string }
): {
  authorized: boolean;
  shouldSetCookie: boolean;
  cookieName: string;
  token?: string;
} {
  const cookieStore = cookies();
  const cookieName = getProofingCookieName(gallery.code);
  const clientToken = cookieStore.get(cookieName)?.value;

  if (verifyProofingToken(gallery.code, gallery.pinCode, clientToken)) {
    return { authorized: true, shouldSetCookie: false, cookieName };
  }

  const url = new URL(request.url);
  const queryPin = (url.searchParams.get('pin') || '').trim();
  if (queryPin && queryPin === gallery.pinCode) {
    return {
      authorized: true,
      shouldSetCookie: true,
      cookieName,
      token: createProofingToken(gallery.code, gallery.pinCode),
    };
  }

  return { authorized: false, shouldSetCookie: false, cookieName };
}
