import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import {
  generateUniquePaymentCode,
  getPaymentGatewayConfig,
  resolveAppBaseUrl,
} from '@/lib/payments/config';
import { createMomoPayment } from '@/lib/payments/momo';

export const dynamic = 'force-dynamic';

const createMomoSchema = z.object({
  orderCode: z.string().min(3).max(60),
  requestType: z.enum(['captureWallet', 'payWithMethod']).optional().default('captureWallet'),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = createMomoSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã đơn hàng để khởi tạo Ví MoMo.' },
        { status: 400 }
      );
    }

    const config = await getPaymentGatewayConfig();
    if (!config.momoEnabled) {
      return NextResponse.json(
        { success: false, error: 'Cổng thanh toán Ví MoMo hiện đang tắt trong cài đặt hệ thống.' },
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
    const redirectUrl = `${baseUrl}/thanh-toan/${encodeURIComponent(order.orderCode)}?gateway=momo`;
    const ipnUrl = `${baseUrl}/api/payments/momo/ipn`;

    const momoRes = await createMomoPayment({
      config,
      paymentCode,
      orderCode: order.orderCode,
      amount: remainingAmount,
      orderInfo: `Dat coc PlusMoments ${paymentCode}`,
      redirectUrl,
      ipnUrl,
      requestType: parsed.data.requestType,
    });

    await prisma.order.update({
      where: { id: order.id },
      data: { paymentMethod: 'MOMO' },
    });

    return NextResponse.json({
      success: true,
      payUrl: momoRes.payUrl,
      qrCodeUrl: momoRes.qrCodeUrl,
      deeplink: momoRes.deeplink,
      momoOrderId: momoRes.momoOrderId,
      mode: config.momoMode,
    });
  } catch (error: any) {
    console.error('[POST /api/payments/momo/create ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể khởi tạo phiên thanh toán Ví MoMo.' },
      { status: 500 }
    );
  }
}
