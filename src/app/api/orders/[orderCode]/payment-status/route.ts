import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getWebhookVerifiedOrderPayment } from '@/lib/payments/ledger';

export const dynamic = 'force-dynamic';

interface Props {
  params: { orderCode: string };
}

/**
 * Real-time order payment status polling endpoint.
 * STRICT WEBHOOK-ONLY POLICY:
 * - Only returns isPaid = true when verified directly by an external payment Webhook/IPN API
 *   (SEPAY, CASSO, PAYOS, VNPAY, MOMO) recorded in PaymentTransaction.
 * - Never trusts manual Admin order status toggles.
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
        status: true,
        paymentMethod: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy đơn hàng.' },
        { status: 404 }
      );
    }

    const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
    const webhookSummary = await getWebhookVerifiedOrderPayment(order.id, requiredAmount);

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderCode: order.orderCode,
      paymentCode: order.paymentCode || order.orderCode,
      status: webhookSummary.isWebhookPaid ? 'PAID' : 'PENDING',
      paymentStatus: webhookSummary.webhookPaymentStatus,
      paymentMethod: order.paymentMethod,
      requiredAmount,
      paidAmount: webhookSummary.webhookPaidAmount,
      remainingAmount: webhookSummary.remainingAmount,
      isPaid: webhookSummary.isWebhookPaid,
      webhookVerified: webhookSummary.isWebhookPaid,
      verifiedProvider: webhookSummary.verifiedProvider,
      verifiedCount: webhookSummary.verifiedCount,
      paidAt: webhookSummary.verifiedAt,
      transactionId: webhookSummary.verifiedTransactionId,
    });
  } catch (error: any) {
    console.error('[GET /api/orders/[orderCode]/payment-status ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi kiểm tra trạng thái thanh toán.' },
      { status: 500 }
    );
  }
}
