import { NextResponse } from 'next/server';
import { PaymentProvider, PaymentTxStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getPaymentGatewayConfig } from '@/lib/payments/config';
import { verifyMomoIpnSignature } from '@/lib/payments/momo';
import { extractPaymentCodeFromText, recordVerifiedPayment } from '@/lib/payments/ledger';

export const dynamic = 'force-dynamic';

/**
 * Official MoMo Payment API v2 IPN Handler (POST /api/payments/momo/ipn).
 * Verifies HMAC-SHA256 signature and records verified payment idempotently when resultCode === 0.
 */
export async function POST(request: Request) {
  try {
    const config = await getPaymentGatewayConfig();
    if (!config.momoAccessKey || !config.momoSecretKey) {
      return NextResponse.json(
        { resultCode: 99, message: 'MoMo credentials not configured' },
        { status: 503 }
      );
    }

    const body = await request.json();

    // 1. Verify HMAC-SHA256 signature strictly
    const isValid = verifyMomoIpnSignature(body, config.momoAccessKey, config.momoSecretKey);
    if (!isValid) {
      console.warn('[MOMO_IPN] Invalid HMAC-SHA256 signature');
      return NextResponse.json(
        { resultCode: 5, message: 'Invalid signature' },
        { status: 403 }
      );
    }

    const resultCode = Number(body.resultCode);
    const amount = Math.round(Number(body.amount || 0));
    const transId = String(body.transId || body.requestId || body.orderId || '').trim();
    const momoOrderId = String(body.orderId || '').trim();

    let extraOrderCode: string | null = null;
    if (body.extraData) {
      try {
        const decoded = JSON.parse(Buffer.from(String(body.extraData), 'base64').toString('utf8'));
        extraOrderCode = decoded?.paymentCode || decoded?.orderCode || null;
      } catch {
        // ignore invalid base64
      }
    }

    const orderRef =
      extraOrderCode ||
      extractPaymentCodeFromText(momoOrderId) ||
      extractPaymentCodeFromText(body.orderInfo);

    if (resultCode === 0 && amount > 0 && transId) {
      await recordVerifiedPayment({
        provider: PaymentProvider.MOMO,
        gatewayTransactionId: `MOMO_${transId}`,
        amount,
        orderCodeOrId: orderRef,
        transferContent: String(body.orderInfo || momoOrderId),
        rawPayload: body,
        paymentMethodOverride: 'MOMO',
      });

      return new NextResponse(null, { status: 204 });
    }

    // Record failed MoMo transaction without crediting order
    if (transId) {
      const order = orderRef
        ? await prisma.order.findFirst({
            where: { OR: [{ paymentCode: orderRef }, { orderCode: orderRef }] },
            select: { id: true },
          })
        : null;

      await prisma.paymentTransaction
        .create({
          data: {
            orderId: order?.id || null,
            provider: PaymentProvider.MOMO,
            gatewayTransactionId: `MOMO_FAIL_${transId}_${resultCode}`,
            amount: Math.max(0, amount),
            transferContent: `MoMo failed (resultCode=${resultCode}): ${body.message || body.orderInfo || ''}`,
            status: PaymentTxStatus.FAILED,
            rawPayload: body,
            verifiedAt: new Date(),
          },
        })
        .catch(() => {});
    }

    return new NextResponse(null, { status: 204 });
  } catch (error: any) {
    console.error('[MOMO_IPN_ERROR]:', error);
    return NextResponse.json(
      { resultCode: 99, message: error?.message || 'Internal error' },
      { status: 500 }
    );
  }
}
