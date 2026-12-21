import type { NextAuthOptions } from 'next-auth';
import { getServerSession } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import FacebookProvider from 'next-auth/providers/facebook';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import type { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';

interface RequiredOAuthEnv {
  secret: string;
  googleClientId: string;
  googleClientSecret: string;
  facebookClientId: string;
  facebookClientSecret: string;
}

/**
 * Strictly validates all required OAuth & Auth secret environment variables.
 * Never falls back to fake or hardcoded default values.
 */
export function validateOAuthEnv(): RequiredOAuthEnv {
  const secret = (process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || '').trim();
  const googleClientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const facebookClientId = (process.env.FACEBOOK_CLIENT_ID || '').trim();
  const facebookClientSecret = (process.env.FACEBOOK_CLIENT_SECRET || '').trim();

  const missing: string[] = [];
  if (!secret) missing.push('AUTH_SECRET (hoặc NEXTAUTH_SECRET)');
  if (!googleClientId) missing.push('GOOGLE_CLIENT_ID');
  if (!googleClientSecret) missing.push('GOOGLE_CLIENT_SECRET');
  if (!facebookClientId) missing.push('FACEBOOK_CLIENT_ID');
  if (!facebookClientSecret) missing.push('FACEBOOK_CLIENT_SECRET');

  if (missing.length > 0) {
    const message = `[AUTH_CONFIG_ERROR] Thiếu biến môi trường OAuth bắt buộc: ${missing.join(', ')}`;
    console.error(message);
    throw new Error(message);
  }

  return {
    secret,
    googleClientId,
    googleClientSecret,
    facebookClientId,
    facebookClientSecret,
  };
}

/**
 * Builds NextAuthOptions with strict runtime env validation, PrismaAdapter,
 * Google & Facebook OAuth 2.0 providers, and RBAC callbacks.
 */
export function getAuthOptions(): NextAuthOptions {
  const env = validateOAuthEnv();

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
    providers: [
      GoogleProvider({
        clientId: env.googleClientId,
        clientSecret: env.googleClientSecret,
        authorization: {
          params: {
            prompt: 'select_account',
          },
        },
      }),
      FacebookProvider({
        clientId: env.facebookClientId,
        clientSecret: env.facebookClientSecret,
        authorization: {
          params: {
            scope: 'email public_profile',
          },
        },
      }),
    ],
    callbacks: {
      async signIn({ user, account, profile }) {
        const rawEmail =
          user?.email ||
          (profile && typeof (profile as Record<string, unknown>).email === 'string'
            ? ((profile as Record<string, unknown>).email as string)
            : '');
        const cleanEmail = rawEmail.trim().toLowerCase();

        // Reject login if provider (e.g. Facebook) did not return an email — never fabricate a fake email
        if (!cleanEmail) {
          console.warn(
            `[AUTH_SIGNIN_REJECTED] Provider "${account?.provider || 'unknown'}" did not provide an email address.`
          );
          return '/login?error=MissingEmail';
        }

        // Check existing user status in PostgreSQL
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
          // Keep role & active status synchronized with DB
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
  return getServerSession(getAuthOptions());
}
