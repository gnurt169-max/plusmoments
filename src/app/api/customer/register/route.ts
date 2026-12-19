import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  hashCustomerPassword,
  createCustomerSessionToken,
  setCustomerSessionCookie,
} from '@/lib/customer-auth';
import { isValidEmailAddress } from '@/lib/mail';
import { verifyHumanVerification } from '@/lib/bot-verification';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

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
      'Vui lòng xác nhận bạn không phải là người máy trước khi đăng ký.'
    );
    if (!humanCheck.ok) {
      return NextResponse.json(
        { success: false, error: humanCheck.error },
        { status: humanCheck.status || 400 }
      );
    }

    // 2. IP-based rate limit (max 10 registrations / 15 minutes)
    const rl = checkRateLimit(`customer-register:${clientIp}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Bạn đã thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
        },
        { status: 429 }
      );
    }

    const fullName = String(body.fullName || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').replace(/[^0-9+]/g, '').trim();
    const password = String(body.password || '');
    const weddingDate = body.weddingDate ? String(body.weddingDate).trim() : null;

    if (fullName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập họ tên đầy đủ (tối thiểu 2 ký tự).' },
        { status: 400 }
      );
    }
    if (!isValidEmailAddress(email)) {
      return NextResponse.json(
        { success: false, error: 'Địa chỉ email không hợp lệ.' },
        { status: 400 }
      );
    }
    if (phone.length < 9 || phone.length > 15) {
      return NextResponse.json(
        { success: false, error: 'Số điện thoại không hợp lệ (9–15 chữ số).' },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu phải có tối thiểu 6 ký tự.' },
        { status: 400 }
      );
    }

    const existing = await prisma.customer.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Email này đã được đăng ký tài khoản. Vui lòng đăng nhập.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashCustomerPassword(password);
    const customer = await prisma.customer.create({
      data: {
        fullName,
        email,
        phone,
        passwordHash,
        weddingDate,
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

    // Attach any prior guest orders with the same email to this newly registered customer
    await prisma.order
      .updateMany({
        where: { customerEmail: email, customerId: null },
        data: { customerId: customer.id },
      })
      .catch(() => {});

    const token = await createCustomerSessionToken({
      customerId: customer.id,
      email: customer.email,
      fullName: customer.fullName,
    });
    await setCustomerSessionCookie(token);

    return NextResponse.json({ success: true, customer }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/customer/register ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể đăng ký tài khoản lúc này.' },
      { status: 500 }
    );
  }
}
