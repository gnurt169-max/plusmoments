import { NextResponse } from 'next/server';
import { resolveOAuthConfig } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

/**
 * Public read-only status endpoint indicating whether Google / Facebook OAuth
 * providers are configured on this deployment. Never returns client IDs or secrets.
 */
export async function GET() {
  try {
    const cfg = await resolveOAuthConfig();
    return NextResponse.json({
      success: true,
      googleEnabled: cfg.googleEnabled,
      facebookEnabled: cfg.facebookEnabled,
    });
  } catch (err) {
    console.error('[OAUTH_STATUS_ERROR]:', err);
    return NextResponse.json({
      success: true,
      googleEnabled: false,
      facebookEnabled: false,
    });
  }
}
