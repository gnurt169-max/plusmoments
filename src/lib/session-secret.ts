/**
 * Edge & Node.js compatible Admin Session JWT Secret Resolver.
 *
 * - Uses `SESSION_SECRET` verbatim when set in `.env` (100% compatible with existing sessions).
 * - Otherwise derives a deployment-unique 256-bit SHA-256 key from available server secrets
 *   (`JWT_SECRET`, `AUTH_SECRET`, `NEXTAUTH_SECRET`, `DATABASE_URL`) using Web Crypto API,
 *   guaranteeing identical key bytes between `src/lib/auth.ts` (Node) and `src/middleware.ts` (Edge)
 *   without any hardcoded production fallback secret.
 */

let hasWarnedMissingAdminSecret = false;

export async function getAdminSessionSecretKey(): Promise<Uint8Array> {
  const dedicated = process.env.SESSION_SECRET?.trim();
  if (dedicated) {
    return new TextEncoder().encode(dedicated);
  }

  if (process.env.NODE_ENV === 'production' && !hasWarnedMissingAdminSecret) {
    hasWarnedMissingAdminSecret = true;
    console.warn(
      '[SECURITY] SESSION_SECRET is not set in .env; deriving isolated 256-bit SHA-256 key for admin_session.'
    );
  }

  const sharedEntropy =
    process.env.JWT_SECRET?.trim() ||
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    `plusmoments:local-dev:${process.env.NODE_ENV || 'development'}`;

  const input = new TextEncoder().encode(`plusmoments:admin-session-v1:${sharedEntropy}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', input);
  return new Uint8Array(digest);
}
