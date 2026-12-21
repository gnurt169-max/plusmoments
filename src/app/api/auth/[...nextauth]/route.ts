import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { getAuthOptions } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

async function authHandler(
  req: Request,
  context: { params: { nextauth: string[] } }
) {
  let options;
  try {
    options = getAuthOptions();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'OAuth configuration is invalid.';
    console.error('[NEXTAUTH_HANDLER_ERROR]:', message);

    const url = new URL(req.url);
    const isSigninOrCallback =
      url.pathname.includes('/signin') || url.pathname.includes('/callback');

    if (isSigninOrCallback) {
      return NextResponse.redirect(new URL('/login?error=Configuration', req.url));
    }

    return NextResponse.json(
      { error: 'Configuration', message },
      { status: 500 }
    );
  }

  const handler = NextAuth(options);
  return handler(req, context);
}

export { authHandler as GET, authHandler as POST };
