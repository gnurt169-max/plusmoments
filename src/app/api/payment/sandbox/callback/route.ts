import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { verifySandboxSignature } from '@/lib/payment-sandbox';

export const dynamic = 'force-dynamic';

const callbackSchema = z.object({
  orderCode: z.string().min(3).max(40),
  transactionId: z.string().min(4).max(80),
  gateway: z.enum(['VNPAY_SANDBOX', 'MOMO_SANDBOX', 'VIETQR']),
  amount: z.number().int().min(0),
  timestamp: z.number().int().positive(),
  signature: z.string().min(32).max(128),
  result: z.enum(['SUCCESS', 'FAILED', 'CANCELLED']),
});

export async function POST(request: Request) {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ENABLE_PAYMENT_SANDBOX !== 'true'
  ) {
    return NextResponse.json(
      {
        success: false,
        error: 'Callback thanh toán giả lập (Sandbox Mock) bị vô hiệu hóa trên Production.',
      },
      { status: 403 }
    );
  }

  try {
    const json = await request.json();
    const parsed = callbackSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Payload callback thanh toán không hợp lệ.' },
        { status: 400 }
      );
    }

    const { orderCode, transactionId, gateway, amount, timestamp, signature, result } =
      parsed.data;

    // 1. Verify HMAC-SHA256 signature (tamper protection)
    const isValidSig = verifySandboxSignature(
      { orderCode, transactionId, amount, gateway, timestamp },
      signature
    );
    if (!isValidSig) {
      return NextResponse.json(
        {
          success: false,
          error: 'Chữ ký xác thực giao dịch (HMAC-SHA256) không hợp lệ.',
        },
        { status: 403 }
      );
    }

    // 2. Reject expired callback (> 30 minutes)
    if (Math.abs(Date.now() - timestamp) > 30 * 60 * 1000) {
      return NextResponse.json(
        { success: false, error: 'Phiên giao dịch Sandbox đã hết hạn.' },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { orderCode: orderCode.toUpperCase() },
    });
    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy đơn hàng.' },
        { status: 404 }
      );
    }

    // 3. Map gateway callback result to Order & Payment status
    const nextStatus =
      result === 'SUCCESS'
        ? 'PAID'
        : result === 'FAILED'
        ? 'FAILED'
        : 'CANCELLED';

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        paymentStatus: nextStatus,
        paymentMethod: gateway,
        transactionId,
        paymentSignature: signature,
        paidAt: result === 'SUCCESS' ? new Date() : null,
      },
      select: {
        id: true,
        orderCode: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        transactionId: true,
        amount: true,
        totalEstimatedPrice: true,
        paidAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      result,
      message:
        result === 'SUCCESS'
          ? 'Xác thực thanh toán Sandbox thành công! Đơn hàng đã chuyển sang trạng thái ĐÃ ĐẶT CỌC.'
          : result === 'FAILED'
          ? 'Giao dịch thanh toán thất bại (mô phỏng). Bạn có thể thử thanh toán lại.'
          : 'Bạn đã hủy giao dịch thanh toán.',
      order: updated,
    });
  } catch (error: any) {
    console.error('[POST /api/payment/sandbox/callback ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi xử lý callback thanh toán.' },
      { status: 500 }
    );
  }
}
