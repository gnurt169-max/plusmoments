import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  generateSandboxTransactionId,
  signSandboxPayload,
  type SandboxGateway,
} from '@/lib/payment-sandbox';
import { verifySameOrigin } from '@/lib/security';

export const dynamic = 'force-dynamic';

const createSandboxSchema = z.object({
  orderCode: z.string().min(3).max(40),
  gateway: z.enum(['VNPAY_SANDBOX', 'MOMO_SANDBOX', 'VIETQR']).default('VNPAY_SANDBOX'),
});

export async function POST(request: Request) {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ENABLE_PAYMENT_SANDBOX !== 'true'
  ) {
    return NextResponse.json(
      {
        success: false,
        error: 'Chức năng thanh toán giả lập (Sandbox Mock) bị vô hiệu hóa trên Production.',
      },
      { status: 403 }
    );
  }

  const csrf = verifySameOrigin(request);
  if (!csrf.ok) return csrf.response;

  try {
    const json = await request.json();
    const parsed = createSandboxSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Dữ liệu khởi tạo thanh toán không hợp lệ.' },
        { status: 400 }
      );
    }

    const orderCode = parsed.data.orderCode.trim().toUpperCase();
    const gateway: SandboxGateway = parsed.data.gateway;

    const order = await prisma.order.findUnique({
      where: { orderCode },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy đơn hàng.' },
        { status: 404 }
      );
    }

    if (order.status === 'PAID' || order.status === 'COMPLETED') {
      return NextResponse.json(
        { success: false, error: 'Đơn hàng này đã được thanh toán trước đó.' },
        { status: 409 }
      );
    }

    const transactionId = generateSandboxTransactionId(gateway);
    const timestamp = Date.now();
    const amount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
    const signature = signSandboxPayload({
      orderCode: order.orderCode,
      transactionId,
      amount,
      gateway,
      timestamp,
    });

    await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentMethod: gateway,
        transactionId,
        paymentStatus: 'PENDING',
        status: 'PENDING',
      },
    });

    return NextResponse.json({
      success: true,
      paymentRequest: {
        orderCode: order.orderCode,
        transactionId,
        gateway,
        amount,
        timestamp,
        signature,
      },
    });
  } catch (error: any) {
    console.error('[POST /api/payment/sandbox/create ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể khởi tạo phiên thanh toán Sandbox.' },
      { status: 500 }
    );
  }
}
