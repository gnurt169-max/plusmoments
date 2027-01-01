import crypto from 'crypto';
import { NextResponse } from 'next/server';

/**
 * Lightweight XSS sanitizer for plain-text user fields
 * (reviews, booking notes, RSVP wishes, addresses).
 */
export function sanitizePlainText(input: unknown, maxLength = 1500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Sanitizes uploaded SVG markup to prevent Stored XSS when serving brand logos.
 * Removes executable tags (<script>, <foreignObject>, <iframe>, <object>, <embed>),
 * inline event handlers (on*="..."), and javascript:/vbscript:/data:text/html URIs.
 */
export function sanitizeSvgMarkup(rawSvg: string): string {
  if (typeof rawSvg !== 'string') return '';
  let cleaned = rawSvg
    .replace(/<\s*(script|foreignObject|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|foreignObject|iframe|object|embed)[^>]*\/?\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^']*')/gi, '')
    .replace(/javascript\s*:/gi, '');

  return cleaned.trim();
}

const warnedFallbackPurposes = new Set<string>();

/**
 * Resolves a cryptographic signing secret from environment variables with
 * purpose-scoped HMAC key derivation.
 *
 * - Prefers the dedicated env variable (`primaryEnvKey`).
 * - Otherwise derives an isolated 256-bit key from shared server secrets
 *   (`JWT_SECRET`, `SESSION_SECRET`, `AUTH_SECRET`, `NEXTAUTH_SECRET`).
 * - If none of those are explicitly set in production `.env`, derives a stable
 *   deployment-unique 256-bit HMAC key from private `DATABASE_URL` entropy so
 *   OAuth, customer login, and anti-bot challenge never crash with HTTP 500.
 */
export function resolveAppSecret(
  primaryEnvKey: string,
  purpose: string,
  devFallback: string
): string {
  const dedicated = process.env[primaryEnvKey]?.trim();
  if (dedicated) return dedicated;

  const shared =
    process.env.JWT_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();

  if (shared) {
    return crypto
      .createHmac('sha256', shared)
      .update(`plusmoments:secret:${purpose}`)
      .digest('hex');
  }

  const dbEntropy = process.env.DATABASE_URL?.trim();
  if (dbEntropy) {
    if (process.env.NODE_ENV === 'production' && !warnedFallbackPurposes.has(purpose)) {
      warnedFallbackPurposes.add(purpose);
      console.warn(
        `[SECURITY] ${primaryEnvKey}/AUTH_SECRET/SESSION_SECRET is not set in .env; deriving isolated 256-bit key from DATABASE_URL for "${purpose}".`
      );
    }
    return crypto
      .createHmac('sha256', dbEntropy)
      .update(`plusmoments:derived-secret:${purpose}`)
      .digest('hex');
  }

  return crypto
    .createHmac('sha256', devFallback)
    .update(`plusmoments:fallback:${purpose}`)
    .digest('hex');
}

/**
 * CSRF defense-in-depth: validates browser Origin / Referer headers on
 * state-changing API requests (complementing HttpOnly + SameSite=Lax cookies).
 *
 * Allows non-browser / server-to-server requests that omit Origin/Referer,
 * while rejecting cross-site browser origins with HTTP 403.
 */
export function verifySameOrigin(
  request: Request
): { ok: true } | { ok: false; response: NextResponse } {
  const rawOrigin = request.headers.get('origin')?.trim() || '';
  const rawReferer = request.headers.get('referer')?.trim() || '';
  const sourceHeader = rawOrigin || rawReferer;

  if (!sourceHeader) {
    return { ok: true };
  }

  let sourceHost = '';
  try {
    sourceHost = new URL(sourceHeader).host.toLowerCase();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Yêu cầu không hợp lệ (CSRF Origin malformed).' },
        { status: 403 }
      ),
    };
  }

  const allowedHosts = new Set<string>();
  const reqHost = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (reqHost) allowedHosts.add(reqHost);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    try {
      allowedHosts.add(new URL(siteUrl).host.toLowerCase());
    } catch {
      // ignore invalid site url
    }
  }

  // Always allow localhost / 127.0.0.1 in non-production environments
  if (
    process.env.NODE_ENV !== 'production' &&
    (sourceHost.startsWith('localhost') || sourceHost.startsWith('127.0.0.1'))
  ) {
    return { ok: true };
  }

  // Normalize www. alias match (plusmoments.vn <-> www.plusmoments.vn)
  const stripWww = (h: string) => h.replace(/^www\./, '');
  const normalizedSource = stripWww(sourceHost);
  const isAllowed = Array.from(allowedHosts).some(
    (h) => h === sourceHost || stripWww(h) === normalizedSource
  );

  if (!isAllowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: 'Yêu cầu từ nguồn không hợp lệ bị chặn (CSRF Origin Protection).',
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true };
}
