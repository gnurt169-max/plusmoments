import { NextResponse } from 'next/server';
import { PaymentProvider, PaymentTxStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getPaymentGatewayConfig } from '@/lib/payments/config';
import { verifyVnpaySignature } from '@/lib/payments/vnpay';
import { extractPaymentCodeFromText, recordVerifiedPayment } from '@/lib/payments/ledger';

export const dynamic = 'force-dynamic';

/**
 * Official VNPay 2.1.0 IPN Endpoint (GET /api/payments/vnpay/ipn).
 * Returns standard VNPay JSON responses:
 * - "00": Confirm Success
 * - "01": Order not found
 * - "02": Order already confirmed
 * - "04": Invalid amount
 * - "97": Checksum failed
 * - "99": Unknown error
 */
export async function GET(request: Request) {
  try {
    const config = await getPaymentGatewayConfig();
    const { searchParams } = new URL(request.url);
    const { valid, params } = verifyVnpaySignature(searchParams, config.vnpayHashSecret);

    if (!valid) {
      console.warn('[VNPAY_IPN] Invalid vnp_SecureHash');
      return NextResponse.json({ RspCode: '97', Message: 'Invalid Checksum' });
    }

    const txnRef = params.vnp_TxnRef || '';
    const vnpResponseCode = params.vnp_ResponseCode || '';
    const vnpTransactionStatus = params.vnp_TransactionStatus || '';
    const vnpTransactionNo = params.vnp_TransactionNo || txnRef;
    const rawAmount = Number(params.vnp_Amount || 0);
    const amountVnd = Math.round(rawAmount / 100);

    const extractedCode =
      extractPaymentCodeFromText(txnRef) || extractPaymentCodeFromText(params.vnp_OrderInfo);

    const order = extractedCode
      ? await prisma.order.findFirst({
          where: { OR: [{ paymentCode: extractedCode }, { orderCode: extractedCode }] },
        })
      : null;

    if (!order) {
      return NextResponse.json({ RspCode: '01', Message: 'Order not found' });
    }

    const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
    const remainingAmount = Math.max(0, requiredAmount - (order.paidAmount || 0));

    // Validate amount matches either remaining amount or full deposit amount
    if (
      amountVnd <= 0 ||
      (remainingAmount > 0 && amountVnd !== remainingAmount && amountVnd !== requiredAmount)
    ) {
      return NextResponse.json({ RspCode: '04', Message: 'Invalid amount' });
    }

    const gatewayTransactionId = `VNPAY_${vnpTransactionNo}`;

    // Check if already processed
    const existingTx = await prisma.paymentTransaction.findUnique({
      where: { gatewayTransactionId },
      select: { id: true },
    });
    if (existingTx) {
      return NextResponse.json({ RspCode: '02', Message: 'Order already confirmed' });
    }

    if (vnpResponseCode === '00' && (!vnpTransactionStatus || vnpTransactionStatus === '00')) {
      const ledgerRes = await recordVerifiedPayment({
        provider: PaymentProvider.VNPAY,
        gatewayTransactionId,
        amount: amountVnd,
        orderCodeOrId: order.id,
        transferContent: params.vnp_OrderInfo || txnRef,
        rawPayload: params,
        paymentMethodOverride: 'VNPAY',
      });

      if (ledgerRes.alreadyProcessed) {
        return NextResponse.json({ RspCode: '02', Message: 'Order already confirmed' });
      }

      return NextResponse.json({ RspCode: '00', Message: 'Confirm Success' });
    }

    // Record failed VNPay transaction in ledger without crediting order
    await prisma.paymentTransaction
      .create({
        data: {
          orderId: order.id,
          provider: PaymentProvider.VNPAY,
          gatewayTransactionId: `${gatewayTransactionId}_FAIL_${vnpResponseCode || 'ERR'}`,
          amount: amountVnd,
          transferContent: `VNPay failed (code=${vnpResponseCode}): ${params.vnp_OrderInfo || txnRef}`,
          status: PaymentTxStatus.FAILED,
          rawPayload: params,
          verifiedAt: new Date(),
        },
      })
      .catch(() => {});

    return NextResponse.json({ RspCode: '00', Message: 'Confirm Success' });
  } catch (error: any) {
    console.error('[VNPAY_IPN_ERROR]:', error);
    return NextResponse.json({ RspCode: '99', Message: 'Unknown error' });
  }
}
