import { getPaymentGatewayConfig } from '@/lib/payments/config';
import { handleCassoWebhook, handleSepayWebhook } from '@/lib/payments/vietqr-webhooks';
import { POST as handlePayosWebhook } from '@/app/api/webhooks/payment/payos/route';

export const dynamic = 'force-dynamic';

/**
 * Legacy backwards-compatible webhook URL (/api/webhooks/payment).
 * Automatically dispatches to the currently active VietQR provider (SePay, Casso, or PayOS)
 * so existing webhook configurations never break.
 */
export async function POST(request: Request) {
  // Explicit header hints take precedence if both providers ever tested
  if (request.headers.get('secure-token')) {
    return handleCassoWebhook(request);
  }
  const authHeader = request.headers.get('authorization') || '';
  if (/^Apikey\s+/i.test(authHeader)) {
    return handleSepayWebhook(request);
  }

  const config = await getPaymentGatewayConfig();
  if (config.vietqrProvider === 'CASSO') {
    return handleCassoWebhook(request);
  }
  if (config.vietqrProvider === 'PAYOS') {
    return handlePayosWebhook(request);
  }
  return handleSepayWebhook(request);
}
