import crypto from 'crypto';
import { prisma } from '@/lib/prisma';
import { getClientIp } from '@/lib/rate-limit';
import { resolveAppSecret } from '@/lib/security';

const CHALLENGE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MIN_INTERACTION_MS = 300; // Block instant scripted clicks (< 300ms)

// Single-use nonce store for anti-replay (key: nonce -> expiresAt ms)
const globalForBot = globalThis as unknown as {
  __pmUsedBotNonces?: Map<string, number>;
};
const usedNonces =
  globalForBot.__pmUsedBotNonces ??
  (globalForBot.__pmUsedBotNonces = new Map<string, number>());

function cleanupExpiredNonces() {
  const now = Date.now();
  if (usedNonces.size > 500) {
    usedNonces.forEach((exp, nonce) => {
      if (now > exp) usedNonces.delete(nonce);
    });
  }
}

function getSigningSecret(): string {
  return resolveAppSecret(
    'BOT_CHALLENGE_SECRET',
    'bot-verification-hmac',
    'plusmoments-human-verification-dev-only'
  );
}

function hashIp(ip: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(ip || 'unknown')
    .digest('hex')
    .slice(0, 16);
}

export function isLocalhostRequest(request: Request): boolean {
  const host = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    ''
  ).toLowerCase();
  if (
    host.startsWith('localhost') ||
    host.startsWith('127.0.0.1') ||
    host.startsWith('[::1]')
  ) {
    return true;
  }
  const origin = (request.headers.get('origin') || '').toLowerCase();
  if (origin.includes('://localhost') || origin.includes('://127.0.0.1')) {
    return true;
  }
  return false;
}

export interface TurnstileConfig {
  mode: 'turnstile' | 'builtin';
  siteKey: string;
  secretKey: string;
}

/**
 * Resolve Turnstile configuration from SystemSetting (DB) with .env fallback.
 * Automatically switches to 'builtin' when keys are empty OR when running on localhost.
 */
export async function getTurnstileConfig(request: Request): Promise<TurnstileConfig> {
  let dbSiteKey = '';
  let dbSecretKey = '';
  try {
    const row = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
      select: { turnstileSiteKey: true, turnstileSecretKey: true },
    });
    dbSiteKey = (row?.turnstileSiteKey || '').trim();
    dbSecretKey = (row?.turnstileSecretKey || '').trim();
  } catch {
    // Graceful fallback if DB column is not yet migrated
  }

  const siteKey = dbSiteKey || (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '').trim();
  const secretKey = dbSecretKey || (process.env.TURNSTILE_SECRET_KEY || '').trim();

  if (!siteKey || !secretKey || isLocalhostRequest(request)) {
    return { mode: 'builtin', siteKey: '', secretKey: '' };
  }
  return { mode: 'turnstile', siteKey, secretKey };
}

/**
 * Issue a signed HMAC-SHA256 challenge token for the built-in anti-bot check.
 */
export function issueSignedBotChallenge(request: Request): {
  challengeToken: string;
  minInteractionMs: number;
  expiresInSeconds: number;
} {
  cleanupExpiredNonces();
  const ip = getClientIp(request);
  const payload = {
    nonce: crypto.randomBytes(12).toString('hex'),
    issuedAt: Date.now(),
    ipHash: hashIp(ip),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('hex');

  return {
    challengeToken: `${payloadB64}.${sig}`,
    minInteractionMs: MIN_INTERACTION_MS,
    expiresInSeconds: Math.floor(CHALLENGE_TTL_MS / 1000),
  };
}

export interface HumanVerificationInput {
  captchaToken?: string;
  challengeToken?: string;
  website_url?: string;
  honeypot?: string;
}

export interface HumanVerificationResult {
  ok: boolean;
  status?: number;
  error?: string;
  mode?: 'turnstile' | 'builtin';
}

const DEFAULT_BOT_ERROR =
  'Vui lòng xác nhận bạn không phải là người máy trước khi đăng nhập.';

/**
 * Server-side human verification guard:
 * 1. Rejects honeypot submissions immediately (400).
 * 2. Verifies Cloudflare Turnstile token via siteverify when active.
 * 3. Verifies signed HMAC-SHA256 challenge token (timing-safe, >= 300ms, <= 5m, single-use) in built-in mode.
 */
export async function verifyHumanVerification(
  request: Request,
  input: HumanVerificationInput,
  customErrorMessage = DEFAULT_BOT_ERROR
): Promise<HumanVerificationResult> {
  // 1. Honeypot check
  const hp = String(input.website_url || input.honeypot || '').trim();
  if (hp.length > 0) {
    return {
      ok: false,
      status: 400,
      error: 'Yêu cầu không hợp lệ. Vui lòng thử lại.',
    };
  }

  const config = await getTurnstileConfig(request);

  // 2. Cloudflare Turnstile mode
  if (config.mode === 'turnstile') {
    const token = String(input.captchaToken || '').trim();
    if (!token) {
      return { ok: false, status: 400, error: customErrorMessage };
    }
    try {
      const formData = new URLSearchParams();
      formData.set('secret', config.secretKey);
      formData.set('response', token);
      const clientIp = getClientIp(request);
      if (clientIp && clientIp !== '127.0.0.1') {
        formData.set('remoteip', clientIp);
      }

      const verifyRes = await fetch(
        'https://challenges.cloudflare.com/turnstile/v0/siteverify',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formData.toString(),
          signal: AbortSignal.timeout(8000),
        }
      );
      const data = await verifyRes.json();
      if (!data?.success) {
        return {
          ok: false,
          status: 400,
          error: 'Xác thực chống bot chưa thành công hoặc đã hết hạn. Vui lòng xác nhận lại.',
        };
      }
      return { ok: true, mode: 'turnstile' };
    } catch (err) {
      console.error('[Turnstile siteverify ERROR]:', err);
      return {
        ok: false,
        status: 503,
        error: 'Không thể kết nối máy chủ xác thực lúc này. Vui lòng thử lại sau giây lát.',
      };
    }
  }

  // 3. Built-in Signed HMAC-SHA256 Challenge mode
  const token = String(input.challengeToken || input.captchaToken || '').trim();
  if (!token || !token.includes('.')) {
    return { ok: false, status: 400, error: customErrorMessage };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, status: 400, error: customErrorMessage };
  }

  const [payloadB64, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('hex');

  try {
    const a = Buffer.from(expectedSig, 'hex');
    const b = Buffer.from(providedSig, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, status: 400, error: customErrorMessage };
    }
  } catch {
    return { ok: false, status: 400, error: customErrorMessage };
  }

  let parsed: { nonce?: string; issuedAt?: number; ipHash?: string };
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, status: 400, error: customErrorMessage };
  }

  const now = Date.now();
  const nonce = String(parsed.nonce || '');
  const issuedAt = Number(parsed.issuedAt || 0);

  if (!nonce || !issuedAt) {
    return { ok: false, status: 400, error: customErrorMessage };
  }

  const elapsed = now - issuedAt;
  if (elapsed < MIN_INTERACTION_MS) {
    return {
      ok: false,
      status: 400,
      error: 'Thao tác quá nhanh. Vui lòng xác nhận lại bạn không phải là người máy.',
    };
  }
  if (elapsed > CHALLENGE_TTL_MS) {
    return {
      ok: false,
      status: 400,
      error: 'Phiên xác thực đã hết hạn. Vui lòng tích xác nhận lại.',
    };
  }

  cleanupExpiredNonces();
  if (usedNonces.has(nonce)) {
    return {
      ok: false,
      status: 400,
      error: 'Mã xác thực đã được sử dụng. Vui lòng xác nhận lại.',
    };
  }

  // Mark single-use nonce as consumed
  usedNonces.set(nonce, now + CHALLENGE_TTL_MS);

  return { ok: true, mode: 'builtin' };
}
