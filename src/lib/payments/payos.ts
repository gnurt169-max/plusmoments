import crypto from 'crypto';
import { PaymentGatewayConfig } from './config';

const PAYOS_API_ENDPOINT = 'https://api-merchant.payos.vn/v2/payment-requests';

function sortObjectKeys(obj: Record<string, any>): Record<string, any> {
  const sorted: Record<string, any> = {};
  for (const key of Object.keys(obj).sort()) {
    sorted[key] = obj[key];
  }
  return sorted;
}

function serializePayosValue(val: unknown): string {
  if (val === null || val === undefined || val === 'null' || val === 'undefined') {
    return '';
  }
  if (Array.isArray(val)) {
    return JSON.stringify(
      val.map((item) => (item && typeof item === 'object' ? sortObjectKeys(item) : item))
    );
  }
  if (typeof val === 'object') {
    return JSON.stringify(sortObjectKeys(val as Record<string, any>));
  }
  return String(val);
}

/**
 * Generates canonical PayOS HMAC-SHA256 signature by sorting object keys alphabetically.
 */
export function signPayosData(data: Record<string, any>, checksumKey: string): string {
  const keys = Object.keys(data).sort();
  const queryString = keys.map((k) => `${k}=${serializePayosValue(data[k])}`).join('&');
  return crypto.createHmac('sha256', checksumKey).update(queryString).digest('hex');
}

/**
 * Verifies incoming PayOS Webhook HMAC-SHA256 signature using constant-time comparison.
 */
export function verifyPayosWebhookSignature(
  data: Record<string, any> | null | undefined,
  signature: string | null | undefined,
  checksumKey: string
): boolean {
  if (!data || typeof data !== 'object' || !signature || !checksumKey) return false;
  const expected = signPayosData(data, checksumKey);
  try {
    const a = Buffer.from(expected.toLowerCase(), 'utf8');
    const b = Buffer.from(String(signature).trim().toLowerCase(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Derives a unique safe numeric orderCode for PayOS (1..9007199254740991)
 * while embedding the 6-digit numeric suffix of PMxxxxxx at the front for deterministic matching.
 */
export function buildPayosNumericOrderCode(paymentCode: string): number {
  const digits = paymentCode.replace(/[^\d]/g, '').slice(0, 6) || '100000';
  const suffix = String(Date.now()).slice(-4);
  return Number(`${digits}${suffix}`);
}

export async function createPayosPaymentLink(params: {
  config: PaymentGatewayConfig;
  paymentCode: string;
  orderCode: string;
  amount: number;
  description: string;
  buyerName?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<{
  checkoutUrl: string;
  qrCode: string;
  paymentLinkId: string;
  payosOrderCode: number;
}> {
  const { config } = params;
  if (!config.payosClientId || !config.payosApiKey || !config.payosChecksumKey) {
    throw new Error('PayOS chưa được cấu hình đủ Client ID, API Key và Checksum Key trong Admin.');
  }

  const payosOrderCode = buildPayosNumericOrderCode(params.paymentCode);
  // PayOS description max 25 chars for non-linked banks; always keep paymentCode intact
  const cleanDesc = `${params.paymentCode} PlusMoments`.slice(0, 25);
  const amountInt = Math.max(1000, Math.round(params.amount));

  const signature = signPayosData(
    {
      amount: amountInt,
      cancelUrl: params.cancelUrl,
      description: cleanDesc,
      orderCode: payosOrderCode,
      returnUrl: params.returnUrl,
    },
    config.payosChecksumKey
  );

  const payload = {
    orderCode: payosOrderCode,
    amount: amountInt,
    description: cleanDesc,
    buyerName: params.buyerName || undefined,
    buyerEmail: params.buyerEmail || undefined,
    buyerPhone: params.buyerPhone || undefined,
    returnUrl: params.returnUrl,
    cancelUrl: params.cancelUrl,
    signature,
  };

  const res = await fetch(PAYOS_API_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-client-id': config.payosClientId,
      'x-api-key': config.payosApiKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20_000),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.code !== '00' || !data.data?.checkoutUrl) {
    throw new Error(
      data?.desc || data?.message || `PayOS trả về lỗi (HTTP ${res.status}). Vui lòng kiểm tra cấu hình.`
    );
  }

  return {
    checkoutUrl: data.data.checkoutUrl,
    qrCode: data.data.qrCode || '',
    paymentLinkId: data.data.paymentLinkId || String(payosOrderCode),
    payosOrderCode,
  };
}
