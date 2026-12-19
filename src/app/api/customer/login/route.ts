import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  verifyCustomerPassword,
  createCustomerSessionToken,
  setCustomerSessionCookie,
} from '@/lib/customer-auth';
import { verifyHumanVerification } from '@/lib/bot-verification';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const MAX_FAILED_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export async function POST(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const body = await request.json();

    // 1. Server-side Human Verification (Honeypot + Cloudflare Turnstile / Signed HMAC Challenge)
    const humanCheck = await verifyHumanVerification(
      request,
      {
        captchaToken: body.captchaToken,
        challengeToken: body.challengeToken,
        website_url: body.website_url,
        honeypot: body.honeypot,
      },
      'Vui lòng xác nhận bạn không phải là người máy trước khi đăng nhập.'
    );
    if (!humanCheck.ok) {
      return NextResponse.json(
        { success: false, error: humanCheck.error },
        { status: humanCheck.status || 400 }
      );
    }

    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' },
        { status: 400 }
      );
    }

    // 2. IP-based brute-force rate limit (max 10 attempts / 15 minutes)
    const rl = checkRateLimit(
      `customer-login:${clientIp}`,
      MAX_FAILED_ATTEMPTS,
      RATE_LIMIT_WINDOW_MS
    );
    if (!rl.allowed) {
      const waitMin = Math.max(1, Math.ceil(rl.resetInSeconds / 60));
      return NextResponse.json(
        {
          success: false,
          error: `Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau khoảng ${waitMin} phút.`,
        },
        { status: 429 }
      );
    }

    const customer = await prisma.customer.findUnique({ where: { email } });
    if (!customer) {
      return NextResponse.json(
        { success: false, error: 'Email hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    const valid = await verifyCustomerPassword(password, customer.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { success: false, error: 'Email hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    const token = await createCustomerSessionToken({
      customerId: customer.id,
      email: customer.email,
      fullName: customer.fullName,
    });
    await setCustomerSessionCookie(token);

    return NextResponse.json({
      success: true,
      customer: {
        id: customer.id,
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
        weddingDate: customer.weddingDate,
        address: customer.address,
        createdAt: customer.createdAt,
      },
    });
  } catch (error: any) {
    console.error('[POST /api/customer/login ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi đăng nhập hệ thống.' },
      { status: 500 }
    );
  }
}
