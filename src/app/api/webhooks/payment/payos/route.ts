import { NextResponse } from 'next/server';
import { PaymentProvider } from '@prisma/client';
import { getPaymentGatewayConfig } from '@/lib/payments/config';
import { verifyPayosWebhookSignature } from '@/lib/payments/payos';
import { recordVerifiedPayment } from '@/lib/payments/ledger';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const config = await getPaymentGatewayConfig();
    if (!config.payosChecksumKey) {
      return NextResponse.json(
        { success: false, error: 'Chưa cấu hình PayOS Checksum Key.' },
        { status: 503 }
      );
    }

    const body = await request.json();

    // PayOS webhook confirmation ping test (empty/test orderCode 123)
    if (
      body?.data?.orderCode === 123 &&
      body?.data?.description === 'VQRIO123'
    ) {
      return NextResponse.json({ success: true, verified: true, message: 'PayOS Webhook OK' });
    }

    const data = body?.data;
    const signature = body?.signature;

    // 1. Verify HMAC-SHA256 signature strictly
    const isValid = verifyPayosWebhookSignature(data, signature, config.payosChecksumKey);
    if (!isValid) {
      console.warn('[PAYOS_WEBHOOK] Invalid HMAC-SHA256 signature');
      return NextResponse.json(
        { success: false, error: 'Invalid PayOS HMAC-SHA256 signature.' },
        { status: 403 }
      );
    }

    // 2. Confirm transaction succeeded (code === "00" or success === true)
    const isSuccess = body?.code === '00' || body?.success === true || data?.code === '00';
    if (!isSuccess) {
      return NextResponse.json({
        success: true,
        ignored: true,
        reason: `PayOS webhook không phải trạng thái thành công (code=${body?.code}).`,
      });
    }

    const amount = Math.round(Number(data?.amount || 0));
    if (amount <= 0) {
      return NextResponse.json({ success: true, ignored: true, reason: 'amount <= 0' });
    }

    const rawTxId = data?.reference || data?.paymentLinkId || data?.orderCode;
    const gatewayTransactionId = `PAYOS_${String(rawTxId).trim()}`;
    const transferContent = String(data?.description || '').trim();

    const ledgerRes = await recordVerifiedPayment({
      provider: PaymentProvider.PAYOS,
      gatewayTransactionId,
      amount,
      orderCodeOrId: data?.orderCode ? String(data.orderCode) : null,
      transferContent,
      rawPayload: body,
      paymentMethodOverride: 'PAYOS',
    });

    return NextResponse.json({
      ...ledgerRes,
      provider: 'PAYOS',
    });
  } catch (error: any) {
    console.error('[PAYOS_WEBHOOK_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý webhook PayOS.' },
      { status: 500 }
    );
  }
}
