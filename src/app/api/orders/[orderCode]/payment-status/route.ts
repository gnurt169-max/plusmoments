import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

interface Props {
  params: { orderCode: string };
}

/**
 * Real-time order payment status polling endpoint.
 * Accepts orderCode (PM10234), paymentCode (PM839201), or internal Order id.
 */
export async function GET(_request: Request, { params }: Props) {
  try {
    const ref = (params.orderCode || '').trim();
    if (!ref) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã đơn hàng.' },
        { status: 400 }
      );
    }

    const upper = ref.toUpperCase();
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ orderCode: upper }, { paymentCode: upper }, { id: ref }],
      },
      select: {
        id: true,
        orderCode: true,
        paymentCode: true,
        amount: true,
        totalEstimatedPrice: true,
        paidAmount: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        paidAt: true,
        transactionId: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy đơn hàng.' },
        { status: 404 }
      );
    }

    const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
    const paidAmount = Math.max(0, order.paidAmount || 0);
    const remainingAmount = Math.max(0, requiredAmount - paidAmount);

    const normalizedPaymentStatus =
      order.paymentStatus === 'PENDING'
        ? paidAmount > 0
          ? paidAmount >= requiredAmount
            ? 'PAID'
            : 'PARTIAL'
          : 'UNPAID'
        : order.paymentStatus;

    const isPaid =
      normalizedPaymentStatus === 'PAID' ||
      normalizedPaymentStatus === 'OVERPAID' ||
      order.status === 'PAID' ||
      order.status === 'COMPLETED';

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderCode: order.orderCode,
      paymentCode: order.paymentCode || order.orderCode,
      status: order.status,
      paymentStatus: normalizedPaymentStatus,
      paymentMethod: order.paymentMethod,
      requiredAmount,
      paidAmount,
      remainingAmount,
      isPaid,
      paidAt: order.paidAt,
      transactionId: order.transactionId,
    });
  } catch (error: any) {
    console.error('[GET /api/orders/[orderCode]/payment-status ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi kiểm tra trạng thái thanh toán.' },
      { status: 500 }
    );
  }
}
