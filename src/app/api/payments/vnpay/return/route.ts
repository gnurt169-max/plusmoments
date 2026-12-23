import { NextResponse } from 'next/server';
import { PaymentProvider } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getPaymentGatewayConfig, resolveAppBaseUrl } from '@/lib/payments/config';
import { verifyVnpaySignature } from '@/lib/payments/vnpay';
import { extractPaymentCodeFromText, recordVerifiedPayment } from '@/lib/payments/ledger';

export const dynamic = 'force-dynamic';

/**
 * Browser Return URL for VNPay 2.1.0 (GET /api/payments/vnpay/return).
 * Verifies HMAC-SHA512 signature and redirects user cleanly to /thanh-toan/[orderCode].
 */
export async function GET(request: Request) {
  const config = await getPaymentGatewayConfig();
  const baseUrl = resolveAppBaseUrl(request, config.canonicalBaseUrl);
  const { searchParams } = new URL(request.url);

  const { valid, params } = verifyVnpaySignature(searchParams, config.vnpayHashSecret);
  const txnRef = params.vnp_TxnRef || '';
  const responseCode = params.vnp_ResponseCode || '';
  const transactionNo = params.vnp_TransactionNo || txnRef;
  const amountVnd = Math.round(Number(params.vnp_Amount || 0) / 100);

  const extractedCode =
    extractPaymentCodeFromText(txnRef) || extractPaymentCodeFromText(params.vnp_OrderInfo);

  const order = extractedCode
    ? await prisma.order.findFirst({
        where: { OR: [{ paymentCode: extractedCode }, { orderCode: extractedCode }] },
        select: { id: true, orderCode: true },
      })
    : null;

  if (!order) {
    return NextResponse.redirect(`${baseUrl}/checkout?paymentError=order_not_found`);
  }

  // If HMAC signature is verified & response code is 00, record idempotently (safe if IPN also fires!)
  if (valid && responseCode === '00' && amountVnd > 0 && transactionNo) {
    try {
      await recordVerifiedPayment({
        provider: PaymentProvider.VNPAY,
        gatewayTransactionId: `VNPAY_${transactionNo}`,
        amount: amountVnd,
        orderCodeOrId: order.id,
        transferContent: params.vnp_OrderInfo || txnRef,
        rawPayload: params,
        paymentMethodOverride: 'VNPAY',
      });
    } catch (err) {
      console.error('[VNPAY_RETURN_LEDGER_ERR]:', err);
    }
    return NextResponse.redirect(
      `${baseUrl}/thanh-toan/${encodeURIComponent(order.orderCode)}?gateway=vnpay&result=success`
    );
  }

  const reason = !valid ? 'invalid_signature' : responseCode === '24' ? 'cancelled' : `code_${responseCode || 'failed'}`;
  return NextResponse.redirect(
    `${baseUrl}/thanh-toan/${encodeURIComponent(order.orderCode)}?gateway=vnpay&result=failed&reason=${encodeURIComponent(reason)}`
  );
}
