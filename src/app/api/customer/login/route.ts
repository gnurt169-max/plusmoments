import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  verifyCustomerPassword,
  createCustomerSessionToken,
  setCustomerSessionCookie,
} from '@/lib/customer-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' },
        { status: 400 }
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
