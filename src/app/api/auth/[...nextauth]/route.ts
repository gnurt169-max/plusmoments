import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { getAuthOptions, resolveOAuthConfig } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

async function authHandler(
  req: Request,
  context: { params: { nextauth: string[] } }
) {
  const url = new URL(req.url);
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').toLowerCase();
  const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');

  const config = await resolveOAuthConfig();

  // Safeguard behind reverse proxies (aaPanel / Nginx): ensure NEXTAUTH_URL uses canonical domain in prod
  if (!process.env.NEXTAUTH_URL && !isLocalhost && config.canonicalBaseUrl) {
    process.env.NEXTAUTH_URL = config.canonicalBaseUrl;
  }

  const segments = context?.params?.nextauth || [];
  const action = segments[0] || '';
  const provider = (segments[1] || '').toLowerCase();

  // Graceful redirect if user attempts Google/Facebook signin before credentials are entered
  if (action === 'signin' || action === 'callback') {
    if (provider === 'google' && !config.googleEnabled) {
      return NextResponse.redirect(
        new URL('/login?error=ProviderNotConfigured&provider=google', req.url)
      );
    }
    if (provider === 'facebook' && !config.facebookEnabled) {
      return NextResponse.redirect(
        new URL('/login?error=ProviderNotConfigured&provider=facebook', req.url)
      );
    }
  }

  try {
    const options = await getAuthOptions();
    const handler = NextAuth(options);
    return handler(req, context);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'OAuth configuration is invalid.';
    console.error('[NEXTAUTH_HANDLER_ERROR]:', message);

    if (action === 'signin' || action === 'callback') {
      return NextResponse.redirect(new URL('/login?error=Configuration', req.url));
    }

    return NextResponse.json(
      { error: 'Configuration', message },
      { status: 500 }
    );
  }
}

export { authHandler as GET, authHandler as POST };
