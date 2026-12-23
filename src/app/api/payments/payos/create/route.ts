import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  generateUniquePaymentCode,
  getPaymentGatewayConfig,
  resolveAppBaseUrl,
} from '@/lib/payments/config';
import { createPayosPaymentLink } from '@/lib/payments/payos';

export const dynamic = 'force-dynamic';

const createPayosSchema = z.object({
  orderCode: z.string().min(3).max(60),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = createPayosSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã đơn hàng để khởi tạo PayOS.' },
        { status: 400 }
      );
    }

    const config = await getPaymentGatewayConfig();
    if (!config.vietqrEnabled || config.vietqrProvider !== 'PAYOS') {
      return NextResponse.json(
        { success: false, error: 'Cổng thanh toán PayOS hiện đang tắt trong cài đặt hệ thống.' },
        { status: 403 }
      );
    }

    const ref = parsed.data.orderCode.trim();
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ orderCode: ref.toUpperCase() }, { paymentCode: ref.toUpperCase() }, { id: ref }],
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy đơn hàng.' },
        { status: 404 }
      );
    }

    if (order.paymentStatus === 'PAID' || order.paymentStatus === 'OVERPAID') {
      return NextResponse.json(
        { success: false, error: 'Đơn hàng này đã được thanh toán đủ.' },
        { status: 409 }
      );
    }

    const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
    const remainingAmount = Math.max(0, requiredAmount - (order.paidAmount || 0));
    if (remainingAmount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Số tiền cần thanh toán của đơn hàng bằng 0.' },
        { status: 400 }
      );
    }

    let paymentCode = order.paymentCode;
    if (!paymentCode) {
      paymentCode = await generateUniquePaymentCode();
      await prisma.order.update({
        where: { id: order.id },
        data: { paymentCode },
      });
    }

    const baseUrl = resolveAppBaseUrl(request, config.canonicalBaseUrl);
    const returnUrl = `${baseUrl}/thanh-toan/${encodeURIComponent(order.orderCode)}?gateway=payos&status=success`;
    const cancelUrl = `${baseUrl}/thanh-toan/${encodeURIComponent(order.orderCode)}?gateway=payos&status=cancelled`;

    const payosLink = await createPayosPaymentLink({
      config,
      paymentCode,
      orderCode: order.orderCode,
      amount: remainingAmount,
      description: `${paymentCode} PlusMoments`,
      buyerName: order.customerName,
      buyerEmail: order.customerEmail,
      buyerPhone: order.customerPhone,
      returnUrl,
      cancelUrl,
    });

    await prisma.order.update({
      where: { id: order.id },
      data: { paymentMethod: 'PAYOS' },
    });

    return NextResponse.json({
      success: true,
      checkoutUrl: payosLink.checkoutUrl,
      qrCode: payosLink.qrCode,
      paymentLinkId: payosLink.paymentLinkId,
      payosOrderCode: payosLink.payosOrderCode,
    });
  } catch (error: any) {
    console.error('[POST /api/payments/payos/create ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể khởi tạo phiên thanh toán PayOS.' },
      { status: 500 }
    );
  }
}
