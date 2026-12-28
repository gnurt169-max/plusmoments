import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose/jwt/verify';
import { getToken } from 'next-auth/jwt';

const SESSION_COOKIE_NAME = 'admin_session';
const DEFAULT_FALLBACK_SECRET = 'plusmoments_super_secure_random_key_2026_xyz';
let hasWarnedMissingSecretMiddleware = false;

function getSecretKey(): Uint8Array {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (
    process.env.NODE_ENV === 'production' &&
    (!envSecret || envSecret === DEFAULT_FALLBACK_SECRET) &&
    !hasWarnedMissingSecretMiddleware
  ) {
    hasWarnedMissingSecretMiddleware = true;
    console.error(
      '[SECURITY WARNING] SESSION_SECRET is missing in production! Please configure a strong random secret in .env'
    );
  }
  const secret = envSecret || DEFAULT_FALLBACK_SECRET;
  return new TextEncoder().encode(secret);
}

async function verifyToken(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return payload;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Immediate bypass for static favicon, icon, and crawler assets
  if (
    pathname.startsWith('/favicon') ||
    pathname.startsWith('/apple-touch-icon') ||
    pathname.startsWith('/apple-icon') ||
    pathname.startsWith('/icon')
  ) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifyToken(token);

  // Generate dynamic cryptographic nonce for CSP
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');

  const isDev = process.env.NODE_ENV !== 'production';
  const host = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');

  // Canonicalize www.plusmoments.vn -> plusmoments.vn on /login so NextAuth cookies & OAuth callback share exact host
  if (!isDev && host === 'www.plusmoments.vn' && pathname === '/login') {
    const canonicalUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, 'https://plusmoments.vn');
    return NextResponse.redirect(canonicalUrl, 307);
  }

  // In development or on localhost: relax CSP to allow Next.js fast refresh, eval, and unencrypted local cookies
  const upgradeInsecureRequests = (isDev || isLocalhost) ? '' : 'upgrade-insecure-requests;';

  const scriptSrcDirective = (isDev || isLocalhost)
    ? `'self' 'unsafe-eval' 'unsafe-inline' https: http:;`
    : `'self' 'nonce-${nonce}' 'strict-dynamic' https: http:;`;

  const cspHeader = `
    default-src 'self';
    script-src ${scriptSrcDirective}
    style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
    img-src 'self' data: blob: https:;
    font-src 'self' data: https://fonts.gstatic.com;
    connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.g.doubleclick.net https://*.googleadservices.com https://*.google.com https://*.google.com.vn https://connect.facebook.net https://www.facebook.com https://*.facebook.com https://*.fbcdn.net https:;
    frame-src 'self' https://www.googletagmanager.com https://td.doubleclick.net https://bid.g.doubleclick.net https://docs.google.com https://drive.google.com https://www.google.com https://maps.google.com https://www.youtube.com https://www.facebook.com https://web.facebook.com;
    object-src 'none';
    base-uri 'self';
    form-action 'self' https://accounts.google.com https://www.facebook.com https://*.facebook.com;
    frame-ancestors 'self';
    ${upgradeInsecureRequests}
  `.replace(/\s{2,}/g, ' ').trim();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const isAdminRoute = pathname.startsWith('/admin');
  const isOAuthFlowRoute = pathname === '/login' || pathname.startsWith('/tai-khoan');
  const coopValue = isAdminRoute || isOAuthFlowRoute ? 'same-origin-allow-popups' : 'same-origin';

  // Helper to attach CSP and Security headers to response
  const applyCspToResponse = (response: NextResponse) => {
    response.headers.set('Content-Security-Policy', cspHeader);
    if (!isLocalhost && !isDev) {
      response.headers.set(
        'Strict-Transport-Security',
        'max-age=63072000; includeSubDomains; preload'
      );
    }
    response.headers.set('Cross-Origin-Opener-Policy', coopValue);
    return response;
  };

  // 0. PROACTIVE MAINTENANCE MODE (controlled via MAINTENANCE_MODE=true in .env)
  if (
    process.env.MAINTENANCE_MODE === 'true' &&
    !pathname.startsWith('/maintenance') &&
    !pathname.startsWith('/admin') &&
    !pathname.startsWith('/api')
  ) {
    return NextResponse.redirect(new URL('/maintenance', request.url));
  }

  // 1. ADMIN CMS ROUTE PROTECTION
  if (pathname.startsWith('/admin')) {
    // Login page handling
    if (pathname === '/admin/login') {
      if (session) {
        // Already logged in, redirect straight to dashboard
        return NextResponse.redirect(new URL('/admin', request.url));
      }
      return applyCspToResponse(
        NextResponse.next({
          request: {
            headers: requestHeaders,
          },
        })
      );
    }

    // All other /admin routes require an active valid Admin CMS session
    if (!session) {
      // If authenticated as an OAuth User (default role USER) without SUPER_ADMIN privilege,
      // explicitly return 403 Forbidden rather than granting access.
      const nextAuthSecret = (
        process.env.AUTH_SECRET ||
        process.env.NEXTAUTH_SECRET ||
        process.env.SESSION_SECRET ||
        ''
      ).trim();
      if (nextAuthSecret) {
        try {
          const oauthToken = await getToken({ req: request, secret: nextAuthSecret });
          if (oauthToken && oauthToken.role !== 'SUPER_ADMIN') {
            return new NextResponse(
              JSON.stringify({
                error: 'Forbidden',
                message: 'Tài khoản của bạn không có quyền truy cập khu vực quản trị.',
              }),
              {
                status: 403,
                headers: { 'Content-Type': 'application/json; charset=utf-8' },
              }
            );
          }
        } catch {
          // Ignore malformed token and proceed to admin login redirect
        }
      }

      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('returnUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }

    // 2. Module-level RBAC is enforced with live DB permissions inside
    // src/app/admin/layout.tsx (renders polite 403 UI) & requirePermission() in API routes.

    return applyCspToResponse(
      NextResponse.next({
        request: {
          headers: requestHeaders,
        },
      })
    );
  }

  return applyCspToResponse(
    NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    })
  );
}

export const config = {
  matcher: [
    {
      source:
        '/((?!api|_next/static|_next/image|favicon.*|icon.*|apple-icon.*|apple-touch-icon.*|robots.txt|sitemap.xml|llms.txt|uploads).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
