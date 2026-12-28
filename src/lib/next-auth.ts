import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { NextAuthOptions } from 'next-auth';
import { getServerSession } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import FacebookProvider from 'next-auth/providers/facebook';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import type { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveAppSecret } from '@/lib/security';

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

  const canonicalBaseUrl = (
    process.env.NEXTAUTH_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    dbSetting?.canonicalBaseUrl ||
    'https://plusmoments.vn'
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
    adapter: PrismaAdapter(prisma),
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
  const options = await getAuthOptions();
  return getServerSession(options);
}
