import crypto from 'crypto';
import { PaymentGatewayConfig } from './config';

const VNPAY_SANDBOX_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';
const VNPAY_PRODUCTION_URL = 'https://pay.vnpayment.vn/paymentv2/vpcpay.html';

/**
 * Exact VNPay 2.1.0 URL encoding (matches PHP urlencode: spaces become '+').
 */
function vnpEncode(val: string): string {
  return encodeURIComponent(val)
    .replace(/%20/g, '+')
    .replace(/!/g, '%21')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\*/g, '%2A');
}

/**
 * Formats Date in Vietnam timezone (GMT+7) as YYYYMMDDHHmmss required by VNPay.
 */
function formatVnpayDate(date: Date): string {
  const vnMs = date.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(vnMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    d.getUTCFullYear().toString() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds())
  );
}

function buildSortedSignData(params: Record<string, string>): string {
  const keys = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort();
  return keys.map((k) => `${vnpEncode(k)}=${vnpEncode(params[k])}`).join('&');
}

export function createVnpayPaymentUrl(params: {
  config: PaymentGatewayConfig;
  paymentCode: string;
  orderCode: string;
  amount: number;
  orderInfo: string;
  returnUrl: string;
  ipAddr: string;
}): {
  paymentUrl: string;
  txnRef: string;
} {
  const { config } = params;
  if (!config.vnpayTmnCode || !config.vnpayHashSecret) {
    throw new Error('VNPay chưa được cấu hình đủ TMN Code và Hash Secret trong Admin.');
  }

  const now = new Date();
  const expire = new Date(now.getTime() + 15 * 60 * 1000);
  // Unique vnp_TxnRef embedding paymentCode so IPN maps back cleanly even on retry
  const txnRef = `${params.paymentCode}_${Date.now().toString().slice(-6)}`;
  const cleanIp =
    params.ipAddr && params.ipAddr !== '::1' && !params.ipAddr.includes(':')
      ? params.ipAddr
      : '127.0.0.1';
  const cleanInfo = params.orderInfo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-zA-Z0-9\s\-_]/g, '')
    .trim()
    .slice(0, 200);

  const vnpParams: Record<string, string> = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: config.vnpayTmnCode,
    vnp_Locale: 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: cleanInfo || `Thanh toan ${params.paymentCode}`,
    vnp_OrderType: 'other',
    vnp_Amount: String(Math.round(params.amount) * 100),
    vnp_ReturnUrl: params.returnUrl,
    vnp_IpAddr: cleanIp,
    vnp_CreateDate: formatVnpayDate(now),
    vnp_ExpireDate: formatVnpayDate(expire),
  };

  const signData = buildSortedSignData(vnpParams);
  const secureHash = crypto
    .createHmac('sha512', config.vnpayHashSecret)
    .update(Buffer.from(signData, 'utf-8'))
    .digest('hex');

  const baseUrl = config.vnpayMode === 'production' ? VNPAY_PRODUCTION_URL : VNPAY_SANDBOX_URL;
  return {
    paymentUrl: `${baseUrl}?${signData}&vnp_SecureHash=${secureHash}`,
    txnRef,
  };
}

/**
 * Verifies VNPay HMAC-SHA512 vnp_SecureHash on both IPN and Return URLs using constant-time comparison.
 */
export function verifyVnpaySignature(
  searchParams: URLSearchParams,
  hashSecret: string
): { valid: boolean; params: Record<string, string> } {
  const receivedHash = (searchParams.get('vnp_SecureHash') || '').trim();
  const filtered: Record<string, string> = {};

  searchParams.forEach((value, key) => {
    if (key === 'vnp_SecureHash' || key === 'vnp_SecureHashType') return;
    if (key.startsWith('vnp_')) {
      filtered[key] = value;
    }
  });

  if (!receivedHash || !hashSecret) {
    return { valid: false, params: filtered };
  }

  const signData = buildSortedSignData(filtered);
  const expected = crypto
    .createHmac('sha512', hashSecret)
    .update(Buffer.from(signData, 'utf-8'))
    .digest('hex');

  try {
    const a = Buffer.from(expected.toLowerCase(), 'utf8');
    const b = Buffer.from(receivedHash.toLowerCase(), 'utf8');
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { valid, params: filtered };
  } catch {
    return { valid: false, params: filtered };
  }
}
