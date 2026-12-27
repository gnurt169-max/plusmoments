import crypto from 'crypto';
import { resolveAppSecret } from './security';

export type SandboxGateway = 'VNPAY_SANDBOX' | 'MOMO_SANDBOX' | 'VIETQR';
export type SandboxResult = 'SUCCESS' | 'FAILED' | 'CANCELLED';

function getSandboxSecret(): string {
  return resolveAppSecret(
    'PAYMENT_SANDBOX_SECRET',
    'payment-sandbox-hmac',
    'plusmoments-sandbox-hmac-dev-only'
  );
}

export function generateSandboxTransactionId(gateway: SandboxGateway): string {
  const prefix =
    gateway === 'VNPAY_SANDBOX'
      ? 'VNP'
      : gateway === 'MOMO_SANDBOX'
      ? 'MOMO'
      : 'VQR';
  const ts = Date.now().toString().slice(-8);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

export function signSandboxPayload(params: {
  orderCode: string;
  transactionId: string;
  amount: number;
  gateway: string;
  timestamp: number;
}): string {
  const raw = `${params.orderCode}|${params.transactionId}|${params.amount}|${params.gateway}|${params.timestamp}`;
  return crypto
    .createHmac('sha256', getSandboxSecret())
    .update(raw)
    .digest('hex');
}

export function verifySandboxSignature(
  params: {
    orderCode: string;
    transactionId: string;
    amount: number;
    gateway: string;
    timestamp: number;
  },
  signature: string
): boolean {
  if (!signature || typeof signature !== 'string') return false;
  const expected = signSandboxPayload(params);
  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signature, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
