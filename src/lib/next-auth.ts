import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { NextAuthOptions } from 'next-auth';
import { getServerSession } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import FacebookProvider from 'next-auth/providers/facebook';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import type { AdapterAccount } from 'next-auth/adapters';
import type { UserRole } from '@prisma/client';
import { headers } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { resolveAppSecret } from '@/lib/security';

const BOOT_NEXTAUTH_URL = (process.env.NEXTAUTH_URL || '').trim().replace(/\/+$/, '');

function isLocalHostLike(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    !lower ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('0.0.0.0')
  );
}

/**
 * Resolves and applies the effective origin to process.env.NEXTAUTH_URL before any
 * NextAuth handler or getServerSession() call. Protects behind reverse proxies
 * (aaPanel / Nginx) that forward Host: 127.0.0.1:3000 so OAuth redirect_uri and
 * __Secure-next-auth.session-token cookies stay 100% consistent in production & dev.
 */
export function ensureNextAuthOrigin(
  reqHeaders?: Headers | null,
  canonicalBaseUrl?: string
): string {
  const forwardedHost = (
    reqHeaders?.get('x-forwarded-host') ||
    reqHeaders?.get('host') ||
    ''
  )
    .split(',')[0]
    .trim();
  const forwardedProto = (reqHeaders?.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim();

  let resolved = '';

  if (process.env.NODE_ENV === 'production') {
    if (BOOT_NEXTAUTH_URL && !isLocalHostLike(BOOT_NEXTAUTH_URL)) {
      resolved = BOOT_NEXTAUTH_URL.replace(/^http:\/\//i, 'https://');
    } else if (canonicalBaseUrl && !isLocalHostLike(canonicalBaseUrl)) {
      // Always lock to canonical HTTPS origin (e.g. https://plusmoments.vn) in production:
      // protects against aaPanel/Nginx/Cloudflare sending X-Forwarded-Proto: http or www. host.
      resolved = canonicalBaseUrl
        .trim()
        .replace(/\/+$/, '')
        .replace(/^http:\/\//i, 'https://');
    } else if (forwardedHost && !isLocalHostLike(forwardedHost)) {
      resolved = `https://${forwardedHost}`;
    } else {
      resolved = 'https://plusmoments.vn';
    }
  } else {
    if (forwardedHost) {
      resolved = `${forwardedProto || 'http'}://${forwardedHost}`;
    } else {
      resolved = BOOT_NEXTAUTH_URL || 'http://localhost:3000';
    }
  }

  process.env.NEXTAUTH_URL = resolved;
  return resolved;
}

function createHardenedPrismaAdapter() {
  const baseAdapter = PrismaAdapter(prisma);
  return {
    ...baseAdapter,
    linkAccount(account: AdapterAccount) {
      return prisma.account.create({
        data: {
          userId: account.userId,
          type: account.type,
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          refresh_token: account.refresh_token ?? null,
          access_token: account.access_token ?? null,
          expires_at: typeof account.expires_at === 'number' ? account.expires_at : null,
          token_type: account.token_type ?? null,
          scope: account.scope ?? null,
          id_token: account.id_token ?? null,
          session_state:
            typeof account.session_state === 'string' ? account.session_state : null,
        },
      }) as ReturnType<NonNullable<typeof baseAdapter.linkAccount>>;
    },
  };
}

export interface ResolvedOAuthConfig {
  secret: string;
  googleClientId: string;
  googleClientSecret: string;
  facebookClientId: string;
  facebookClientSecret: string;
  googleEnabled: boolean;
  facebookEnabled: boolean;
  canonicalBaseUrl: string;
}

const globalForOAuth = globalThis as unknown as {
  __pmOAuthCache?: { expiresAt: number; data: ResolvedOAuthConfig };
};

export function resetOAuthConfigCache(): void {
  globalForOAuth.__pmOAuthCache = undefined;
}

/**
 * Resolves Google & Facebook OAuth credentials independently from environment variables
 * OR Super-Admin SystemSetting (DB fallback). Never crashes Google if Facebook is unconfigured,
 * and never crashes Facebook if Google is unconfigured.
 */
export async function resolveOAuthConfig(): Promise<ResolvedOAuthConfig> {
  const now = Date.now();
  if (globalForOAuth.__pmOAuthCache && globalForOAuth.__pmOAuthCache.expiresAt > now) {
    return globalForOAuth.__pmOAuthCache.data;
  }

  let dbSetting: {
    googleOAuthClientId?: string | null;
    googleOAuthClientSecret?: string | null;
    facebookAppId?: string | null;
    facebookAppSecret?: string | null;
    canonicalBaseUrl?: string | null;
  } | null = null;

  try {
    dbSetting = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
      select: {
        googleOAuthClientId: true,
        googleOAuthClientSecret: true,
        facebookAppId: true,
        facebookAppSecret: true,
        canonicalBaseUrl: true,
      },
    });
  } catch {
    // Non-fatal during build or cold bootstrap
  }

  const secret = (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    resolveAppSecret('AUTH_SECRET', 'nextauth-oauth-jwt', 'plusmoments-nextauth-dev-only')
  ).trim();

  const googleClientId = (
    process.env.GOOGLE_CLIENT_ID ||
    dbSetting?.googleOAuthClientId ||
    ''
  ).trim();
  const googleClientSecret = (
    process.env.GOOGLE_CLIENT_SECRET ||
    dbSetting?.googleOAuthClientSecret ||
    ''
  ).trim();

  const facebookClientId = (
    process.env.FACEBOOK_CLIENT_ID ||
    process.env.FACEBOOK_APP_ID ||
    dbSetting?.facebookAppId ||
    ''
  ).trim();
  const facebookClientSecret = (
    process.env.FACEBOOK_CLIENT_SECRET ||
    process.env.FACEBOOK_APP_SECRET ||
    dbSetting?.facebookAppSecret ||
    ''
  ).trim();

  const canonicalCandidates =
    process.env.NODE_ENV === 'production'
      ? [
          BOOT_NEXTAUTH_URL,
          process.env.NEXT_PUBLIC_SITE_URL || '',
          dbSetting?.canonicalBaseUrl || '',
          'https://plusmoments.vn',
        ].filter((v) => v.trim() && !isLocalHostLike(v.trim()))
      : [
          BOOT_NEXTAUTH_URL,
          process.env.NEXT_PUBLIC_SITE_URL || '',
          dbSetting?.canonicalBaseUrl || '',
          'http://localhost:3000',
        ].filter((v) => v.trim());

  const canonicalBaseUrl = (
    canonicalCandidates[0] ||
    (process.env.NODE_ENV === 'production' ? 'https://plusmoments.vn' : 'http://localhost:3000')
  )
    .trim()
    .replace(/\/+$/, '');

  const data: ResolvedOAuthConfig = {
    secret,
    googleClientId,
    googleClientSecret,
    facebookClientId,
    facebookClientSecret,
    googleEnabled: Boolean(googleClientId && googleClientSecret),
    facebookEnabled: Boolean(facebookClientId && facebookClientSecret),
    canonicalBaseUrl,
  };

  globalForOAuth.__pmOAuthCache = {
    expiresAt: now + 30_000,
    data,
  };

  return data;
}

/**
 * Ensures every Google/Facebook OAuth user automatically has a synchronized Customer record
 * in PostgreSQL so /tai-khoan, order tracking, wishlist, and checkout work seamlessly with 0 extra login.
 */
export async function syncOAuthUserToCustomer(params: {
  email: string;
  name?: string | null;
}) {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanEmail) return null;

  const existing = await prisma.customer.findUnique({
    where: { email: cleanEmail },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      weddingDate: true,
      address: true,
      createdAt: true,
    },
  });
  if (existing) return existing;

  const fallbackName =
    (params.name || '').trim() || cleanEmail.split('@')[0] || 'Khách hàng PlusMoments';
  // Unusable random password hash for OAuth-created Customer profiles
  const unusableHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

  return prisma.customer.create({
    data: {
      email: cleanEmail,
      fullName: fallbackName.slice(0, 120),
      phone: '',
      passwordHash: unusableHash,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      weddingDate: true,
      address: true,
      createdAt: true,
    },
  });
}

/**
 * Builds NextAuthOptions dynamically with independent Google & Facebook OAuth 2.0 providers,
 * PrismaAdapter, automatic Customer profile syncing, and RBAC callbacks.
 */
export async function getAuthOptions(): Promise<NextAuthOptions> {
  const env = await resolveOAuthConfig();
  const providers: NextAuthOptions['providers'] = [];

  if (env.googleEnabled) {
    providers.push(
      GoogleProvider({
        clientId: env.googleClientId,
        clientSecret: env.googleClientSecret,
        allowDangerousEmailAccountLinking: true,
        authorization: {
          params: {
            prompt: 'select_account',
          },
        },
      })
    );
  }

  if (env.facebookEnabled) {
    providers.push(
      FacebookProvider({
        clientId: env.facebookClientId,
        clientSecret: env.facebookClientSecret,
        allowDangerousEmailAccountLinking: true,
        authorization: {
          params: {
            scope: 'email public_profile',
          },
        },
      })
    );
  }

  return {
    adapter: createHardenedPrismaAdapter(),
    secret: env.secret,
    session: {
      strategy: 'jwt',
      maxAge: 30 * 24 * 60 * 60, // 30 days
    },
    pages: {
      signIn: '/login',
      error: '/login',
    },
    providers,
    callbacks: {
      async signIn({ user, account, profile }) {
        const rawEmail =
          user?.email ||
          (profile && typeof (profile as Record<string, unknown>).email === 'string'
            ? ((profile as Record<string, unknown>).email as string)
            : '');
        const cleanEmail = rawEmail.trim().toLowerCase();

        // Reject login if provider (e.g. Facebook phone-only account) did not return an email
        if (!cleanEmail) {
          console.warn(
            `[AUTH_SIGNIN_REJECTED] Provider "${account?.provider || 'unknown'}" did not provide an email address.`
          );
          return '/login?error=MissingEmail';
        }

        // Check existing OAuth user status in PostgreSQL
        const existingUser = await prisma.user.findUnique({
          where: { email: cleanEmail },
          select: { id: true, isActive: true },
        });

        if (existingUser && !existingUser.isActive) {
          console.warn(
            `[AUTH_SIGNIN_REJECTED] Disabled user attempted sign-in: ${cleanEmail}`
          );
          return '/login?error=AccountDisabled';
        }

        // Auto-sync matching Customer profile for unified /tai-khoan portal
        await syncOAuthUserToCustomer({
          email: cleanEmail,
          name: user?.name || (profile as any)?.name || null,
        }).catch((err) => {
          console.warn('[AUTH_CUSTOMER_SYNC_WARN]:', err?.message || err);
        });

        return true;
      },

      async jwt({ token, user }) {
        if (user) {
          const dbUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { id: true, role: true, isActive: true },
          });

          if (dbUser) {
            token.id = dbUser.id;
            token.role = dbUser.role;
            token.isActive = dbUser.isActive;
          } else {
            token.id = user.id;
            token.role = (user.role as UserRole) || 'USER';
            token.isActive = user.isActive ?? true;
          }
        } else if (token.id) {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.id },
            select: { role: true, isActive: true },
          });
          if (dbUser) {
            token.role = dbUser.role;
            token.isActive = dbUser.isActive;
          }
        }

        return token;
      },

      async session({ session, token }) {
        if (session.user) {
          session.user.id = String(token.id || token.sub || '');
          session.user.role = (token.role as UserRole) || 'USER';
          session.user.isActive = token.isActive !== false;
        }
        return session;
      },
    },
  };
}

export async function getServerAuthSession() {
  const cfg = await resolveOAuthConfig();
  let reqHeaders: Headers | null = null;
  try {
    reqHeaders = await headers();
  } catch {
    reqHeaders = null;
  }
  ensureNextAuthOrigin(reqHeaders, cfg.canonicalBaseUrl);
  const options = await getAuthOptions();
  return getServerSession(options);
}
