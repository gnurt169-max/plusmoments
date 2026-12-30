import { NextResponse } from 'next/server';
import { PaymentProvider } from '@prisma/client';
import { getPaymentGatewayConfig, timingSafeStringEqual } from './config';
import { recordVerifiedPayment } from './ledger';

/**
 * Shared SePay Webhook handler (POST /api/webhooks/payment/sepay & legacy /api/webhooks/payment).
 * Strictly enforces: Authorization: Apikey <SEPAY_API_KEY> and transferType === "in".
 */
export async function handleSepayWebhook(request: Request): Promise<NextResponse> {
  try {
    const config = await getPaymentGatewayConfig();
    const expectedKey = config.sepayApiKey;

    if (!expectedKey) {
      return NextResponse.json(
        { success: false, error: 'Chưa cấu hình SePay API Key trong hệ thống.' },
        { status: 503 }
      );
    }

    const authHeader = (request.headers.get('authorization') || '').trim();
    // Standard SePay format: "Apikey <KEY>" (case-insensitive prefix)
    const match = authHeader.match(/^Apikey\s+(.+)$/i);
    const providedKey = match ? match[1].trim() : '';

    if (!providedKey || !timingSafeStringEqual(providedKey, expectedKey)) {
      console.warn('[SEPAY_WEBHOOK] Unauthorized Apikey attempt');
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Authorization Apikey không hợp lệ.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const transferType = String(body?.transferType || '').toLowerCase();

    // Safe authenticated ping test from Super Admin diagnostic tool (does not write to ledger)
    if (body?.testPing === true || transferType === 'test_ping') {
      return NextResponse.json({
        success: true,
        pong: true,
        provider: 'SEPAY',
        message: 'Xác thực SePay Webhook Apikey thành công!',
        timestamp: new Date().toISOString(),
      });
    }

    // Ignore outgoing transfers cleanly with HTTP 200 so SePay doesn't retry endlessly
    if (transferType !== 'in') {
      return NextResponse.json({
        success: true,
        ignored: true,
        reason: 'Chỉ xử lý giao dịch tiền vào (transferType === "in").',
      });
    }

    const amount = Math.round(Number(body?.transferAmount ?? body?.amount ?? 0));
    if (amount <= 0) {
      return NextResponse.json({
        success: true,
        ignored: true,
        reason: 'Số tiền giao dịch không hợp lệ (<= 0).',
      });
    }

    const rawId = body?.referenceCode || body?.id;
    if (!rawId) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã giao dịch SePay (id / referenceCode).' },
        { status: 400 }
      );
    }

    const gatewayTransactionId = `SEPAY_${String(rawId).trim()}`;
    const transferContent = String(body?.content || body?.description || '').trim();

    const ledgerRes = await recordVerifiedPayment({
      provider: PaymentProvider.SEPAY,
      gatewayTransactionId,
      amount,
      orderCodeOrId: body?.code || null,
      transferContent,
      rawPayload: body,
      paymentMethodOverride: 'VIETQR_SEPAY',
    });

    return NextResponse.json({
      ...ledgerRes,
      provider: 'SEPAY',
    });
  } catch (error: any) {
    console.error('[SEPAY_WEBHOOK_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý webhook SePay.' },
      { status: 500 }
    );
  }
}

/**
 * Shared Casso Webhook handler (POST /api/webhooks/payment/casso & legacy /api/webhooks/payment).
 * Strictly enforces: header `secure-token` matching CASSO_SECURE_TOKEN and loops data[] with amount > 0.
 */
export async function handleCassoWebhook(request: Request): Promise<NextResponse> {
  try {
    const config = await getPaymentGatewayConfig();
    const expectedToken = config.cassoSecureToken;

    if (!expectedToken) {
      return NextResponse.json(
        { success: false, error: 'Chưa cấu hình Casso Secure Token trong hệ thống.' },
        { status: 503 }
      );
    }

    const secureToken = (request.headers.get('secure-token') || '').trim();
    if (!secureToken || !timingSafeStringEqual(secureToken, expectedToken)) {
      console.warn('[CASSO_WEBHOOK] Unauthorized secure-token attempt');
      return NextResponse.json(
        { success: false, error: 'Unauthorized: secure-token không hợp lệ.' },
        { status: 401 }
      );
    }

    const body = await request.json();

    // Safe authenticated ping test from Super Admin diagnostic tool (does not write to ledger)
    if (body?.testPing === true) {
      return NextResponse.json({
        success: true,
        pong: true,
        provider: 'CASSO',
        message: 'Xác thực Casso Webhook secure-token thành công!',
        timestamp: new Date().toISOString(),
      });
    }

    const items: any[] = Array.isArray(body?.data)
      ? body.data
      : Array.isArray(body)
        ? body
        : [];

    if (items.length === 0) {
      return NextResponse.json({
        success: true,
        processed: 0,
        message: 'Không có giao dịch nào trong payload Casso.',
      });
    }

    const results = [];
    for (const tx of items) {
      const amount = Math.round(Number(tx?.amount ?? 0));
      if (amount <= 0) {
        results.push({ id: tx?.tid || tx?.id, ignored: true, reason: 'amount <= 0' });
        continue;
      }

      const rawId = tx?.tid || tx?.id;
      if (!rawId) {
        results.push({ ignored: true, reason: 'missing tid/id' });
        continue;
      }

      const gatewayTransactionId = `CASSO_${String(rawId).trim()}`;
      const transferContent = String(tx?.description || tx?.content || '').trim();

      const ledgerRes = await recordVerifiedPayment({
        provider: PaymentProvider.CASSO,
        gatewayTransactionId,
        amount,
        transferContent,
        rawPayload: tx,
        paymentMethodOverride: 'VIETQR_CASSO',
      });

      results.push({
        gatewayTransactionId,
        ...ledgerRes,
      });
    }

    return NextResponse.json({
      success: true,
      provider: 'CASSO',
      processed: results.length,
      results,
    });
  } catch (error: any) {
    console.error('[CASSO_WEBHOOK_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý webhook Casso.' },
      { status: 500 }
    );
  }
}
