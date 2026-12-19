import { NextResponse } from 'next/server';
import {
  getTurnstileConfig,
  issueSignedBotChallenge,
} from '@/lib/bot-verification';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const config = await getTurnstileConfig(request);
    if (config.mode === 'turnstile') {
      return NextResponse.json({
        success: true,
        mode: 'turnstile',
        siteKey: config.siteKey,
      });
    }

    const challenge = issueSignedBotChallenge(request);
    return NextResponse.json({
      success: true,
      mode: 'builtin',
      ...challenge,
    });
  } catch (error) {
    console.error('[GET /api/auth/bot-challenge ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể khởi tạo phiên xác thực.' },
      { status: 500 }
    );
  }
}
