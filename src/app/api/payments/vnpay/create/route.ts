import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  generateUniquePaymentCode,
  getPaymentGatewayConfig,
  resolveAppBaseUrl,
} from '@/lib/payments/config';
import { createVnpayPaymentUrl } from '@/lib/payments/vnpay';
import { getClientIp } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const createVnpaySchema = z.object({
  orderCode: z.string().min(3).max(60),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = createVnpaySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã đơn hàng để khởi tạo VNPay.' },
        { status: 400 }
      );
    }

    const config = await getPaymentGatewayConfig();
    if (!config.vnpayEnabled) {
      return NextResponse.json(
        { success: false, error: 'Cổng thanh toán VNPay hiện đang tắt trong cài đặt hệ thống.' },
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
        { success: false, error: 'Số tiền cần thanh toán phải lớn hơn 0.' },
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
    const returnUrl = `${baseUrl}/api/payments/vnpay/return`;
    const clientIp = getClientIp(request);

    const { paymentUrl, txnRef } = createVnpayPaymentUrl({
      config,
      paymentCode,
      orderCode: order.orderCode,
      amount: remainingAmount,
      orderInfo: `Dat coc PlusMoments ${paymentCode}`,
      returnUrl,
      ipAddr: clientIp,
    });

    await prisma.order.update({
      where: { id: order.id },
      data: { paymentMethod: 'VNPAY' },
    });

    return NextResponse.json({
      success: true,
      paymentUrl,
      txnRef,
      mode: config.vnpayMode,
    });
  } catch (error: any) {
    console.error('[POST /api/payments/vnpay/create ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể khởi tạo URL thanh toán VNPay.' },
      { status: 500 }
    );
  }
}
