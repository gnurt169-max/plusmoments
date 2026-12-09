import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthenticatedCustomer } from '@/lib/customer-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const customer = await getAuthenticatedCustomer();
    if (!customer) {
      return NextResponse.json({ success: true, authenticated: false, customer: null, orders: [] });
    }

    const orders = await prisma.order.findMany({
      where: {
        OR: [{ customerId: customer.id }, { customerEmail: customer.email }],
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return NextResponse.json({
      success: true,
      authenticated: true,
      customer,
      orders,
    });
  } catch (error: any) {
    console.error('[GET /api/customer/me ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải hồ sơ khách hàng.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const customer = await getAuthenticatedCustomer();
    if (!customer) {
      return NextResponse.json({ success: false, error: 'Vui lòng đăng nhập.' }, { status: 401 });
    }

    const body = await request.json();
    const fullName = body.fullName !== undefined ? String(body.fullName).trim() : customer.fullName;
    const phone =
      body.phone !== undefined
        ? String(body.phone).replace(/[^0-9+]/g, '').trim()
        : customer.phone;
    const weddingDate =
      body.weddingDate !== undefined ? String(body.weddingDate || '').trim() || null : customer.weddingDate;
    const address =
      body.address !== undefined ? String(body.address || '').trim() || null : customer.address;

    if (fullName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Họ tên phải có tối thiểu 2 ký tự.' },
        { status: 400 }
      );
    }

    const updated = await prisma.customer.update({
      where: { id: customer.id },
      data: { fullName, phone, weddingDate, address },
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

    return NextResponse.json({ success: true, customer: updated });
  } catch (error: any) {
    console.error('[PATCH /api/customer/me ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể cập nhật hồ sơ.' },
      { status: 500 }
    );
  }
}
