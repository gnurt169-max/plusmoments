import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Lightweight zero-dependency healthcheck endpoint for Zero-FOUC auto-recovery
 * and Nginx/PM2 deployment readiness checks.
 */
export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      status: 'ok',
      buildId: process.env.NEXT_PUBLIC_BUILD_ID || 'live',
      maintenance: process.env.MAINTENANCE_MODE === 'true',
      timestamp: Date.now(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    }
  );
}
