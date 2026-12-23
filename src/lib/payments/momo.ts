import crypto from 'crypto';
import { PaymentGatewayConfig } from './config';

const MOMO_SANDBOX_ENDPOINT = 'https://test-payment.momo.vn/v2/gateway/api/create';
const MOMO_PRODUCTION_ENDPOINT = 'https://payment.momo.vn/v2/gateway/api/create';

export async function createMomoPayment(params: {
  config: PaymentGatewayConfig;
  paymentCode: string;
  orderCode: string;
  amount: number;
  orderInfo: string;
  redirectUrl: string;
  ipnUrl: string;
  requestType?: 'captureWallet' | 'payWithMethod';
}): Promise<{
  payUrl: string;
  qrCodeUrl?: string;
  deeplink?: string;
  momoOrderId: string;
  requestId: string;
}> {
  const { config } = params;
  if (!config.momoPartnerCode || !config.momoAccessKey || !config.momoSecretKey) {
    throw new Error('Ví MoMo chưa được cấu hình đủ Partner Code, Access Key và Secret Key trong Admin.');
  }

  const requestType = params.requestType || 'captureWallet';
  const uniqueSuffix = Date.now().toString().slice(-6);
  const momoOrderId = `${params.paymentCode}_${uniqueSuffix}`;
  const requestId = momoOrderId;
  const amountStr = String(Math.max(1000, Math.round(params.amount)));
  const extraData = Buffer.from(
    JSON.stringify({ orderCode: params.orderCode, paymentCode: params.paymentCode })
  ).toString('base64');
  const orderInfo = params.orderInfo.trim().slice(0, 200);

  const rawSignature =
    `accessKey=${config.momoAccessKey}` +
    `&amount=${amountStr}` +
    `&extraData=${extraData}` +
    `&ipnUrl=${params.ipnUrl}` +
    `&orderId=${momoOrderId}` +
    `&orderInfo=${orderInfo}` +
    `&partnerCode=${config.momoPartnerCode}` +
    `&redirectUrl=${params.redirectUrl}` +
    `&requestId=${requestId}` +
    `&requestType=${requestType}`;

  const signature = crypto
    .createHmac('sha256', config.momoSecretKey)
    .update(rawSignature)
    .digest('hex');

  const endpoint = config.momoMode === 'production' ? MOMO_PRODUCTION_ENDPOINT : MOMO_SANDBOX_ENDPOINT;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      partnerCode: config.momoPartnerCode,
      partnerName: 'PlusMoments Studio',
      storeId: 'PlusMoments',
      requestId,
      amount: Number(amountStr),
      orderId: momoOrderId,
      orderInfo,
      redirectUrl: params.redirectUrl,
      ipnUrl: params.ipnUrl,
      lang: 'vi',
      requestType,
      autoCapture: true,
      extraData,
      signature,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data || data.resultCode !== 0 || !data.payUrl) {
    throw new Error(
      data?.message || `MoMo trả về lỗi (resultCode: ${data?.resultCode ?? res.status}).`
    );
  }

  return {
    payUrl: data.payUrl,
    qrCodeUrl: data.qrCodeUrl,
    deeplink: data.deeplink,
    momoOrderId,
    requestId,
  };
}

/**
 * Verifies official MoMo Payment API v2 IPN HMAC-SHA256 signature.
 */
export function verifyMomoIpnSignature(
  body: Record<string, any>,
  accessKey: string,
  secretKey: string
): boolean {
  if (!body || !accessKey || !secretKey || !body.signature) return false;

  const rawSignature =
    `accessKey=${accessKey}` +
    `&amount=${body.amount ?? ''}` +
    `&extraData=${body.extraData ?? ''}` +
    `&message=${body.message ?? ''}` +
    `&orderId=${body.orderId ?? ''}` +
    `&orderInfo=${body.orderInfo ?? ''}` +
    `&orderType=${body.orderType ?? ''}` +
    `&partnerCode=${body.partnerCode ?? ''}` +
    `&payType=${body.payType ?? ''}` +
    `&requestId=${body.requestId ?? ''}` +
    `&responseTime=${body.responseTime ?? ''}` +
    `&resultCode=${body.resultCode ?? ''}` +
    `&transId=${body.transId ?? ''}`;

  const expected = crypto.createHmac('sha256', secretKey).update(rawSignature).digest('hex');
  try {
    const a = Buffer.from(expected.toLowerCase(), 'utf8');
    const b = Buffer.from(String(body.signature).trim().toLowerCase(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
