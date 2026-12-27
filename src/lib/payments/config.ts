import crypto from 'crypto';
import { prisma } from '@/lib/prisma';

export type VietQrProviderType = 'SEPAY' | 'CASSO' | 'PAYOS';
export type GatewayEnvMode = 'sandbox' | 'production';

export interface PaymentGatewayConfig {
  canonicalBaseUrl: string;
  bankBin: string;
  bankShortName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  paymentWebhookKey: string;

  // 1. VietQR Auto (SePay / Casso / PayOS)
  vietqrEnabled: boolean;
  vietqrProvider: VietQrProviderType;
  sepayApiKey: string;
  cassoSecureToken: string;
  payosClientId: string;
  payosApiKey: string;
  payosChecksumKey: string;

  // 2. VNPay
  vnpayEnabled: boolean;
  vnpayMode: GatewayEnvMode;
  vnpayTmnCode: string;
  vnpayHashSecret: string;

  // 3. MoMo
  momoEnabled: boolean;
  momoMode: GatewayEnvMode;
  momoPartnerCode: string;
  momoAccessKey: string;
  momoSecretKey: string;
}

export interface PublicPaymentMethodsConfig {
  vietqr: {
    enabled: boolean;
    provider: VietQrProviderType;
    methodCode: 'VIETQR_SEPAY' | 'VIETQR_CASSO' | 'PAYOS';
    bankBin: string;
    bankShortName: string;
    bankAccountNumber: string;
  };
  vnpay: {
    enabled: boolean;
    mode: GatewayEnvMode;
  };
  momo: {
    enabled: boolean;
    mode: GatewayEnvMode;
  };
  manual: {
    enabled: boolean;
  };
  allowSandboxSimulation: boolean;
}

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function normalizeVietQrProvider(raw?: string | null): VietQrProviderType {
  const upper = (raw || 'SEPAY').trim().toUpperCase();
  if (upper === 'CASSO') return 'CASSO';
  if (upper === 'PAYOS') return 'PAYOS';
  return 'SEPAY';
}

export function normalizeGatewayMode(raw?: string | null): GatewayEnvMode {
  return (raw || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
}

/**
 * Constant-time string comparison to protect API keys & webhook tokens from timing attacks.
 */
export function timingSafeStringEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Mask secret values when returning config to Admin UI so raw keys are never leaked.
 */
export function maskSecret(value?: string | null): string {
  const clean = (value || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••••••${clean.slice(-4)}`;
}

/**
 * Check whether an incoming value from Admin UI is a masked placeholder (do not overwrite DB).
 */
export function isMaskedPlaceholder(value?: string | null): boolean {
  const clean = (value || '').trim();
  if (!clean) return true;
  return clean.includes('••••') || /^\*+$/.test(clean);
}

/**
 * Reads live multi-gateway payment configuration directly from PostgreSQL (with .env fallback).
 * Uncached so webhook secrets & Admin toggles take effect instantaneously.
 */
export async function getPaymentGatewayConfig(): Promise<PaymentGatewayConfig> {
  const row = await prisma.systemSetting
    .findUnique({ where: { id: 'default' } })
    .catch(() => null);

  const legacyWebhookKey = (row?.paymentWebhookKey || process.env.PAYMENT_WEBHOOK_KEY || '').trim();

  return {
    canonicalBaseUrl: (
      row?.canonicalBaseUrl ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'https://plusmoments.vn'
    )
      .trim()
      .replace(/\/+$/, ''),
    bankBin: (row?.bankBin || '970422').trim(),
    bankShortName: (row?.bankShortName || 'MBBank').trim(),
    bankAccountNumber: (row?.bankAccountNumber || '').trim(),
    bankAccountName: (row?.bankAccountName || '').trim(),
    paymentWebhookKey: legacyWebhookKey,

    vietqrEnabled: row?.vietqrEnabled ?? true,
    vietqrProvider: normalizeVietQrProvider(row?.vietqrProvider),
    sepayApiKey: (row?.sepayApiKey || process.env.SEPAY_API_KEY || legacyWebhookKey).trim(),
    cassoSecureToken: (
      row?.cassoSecureToken ||
      process.env.CASSO_SECURE_TOKEN ||
      legacyWebhookKey
    ).trim(),
    payosClientId: (row?.payosClientId || process.env.PAYOS_CLIENT_ID || '').trim(),
    payosApiKey: (row?.payosApiKey || process.env.PAYOS_API_KEY || '').trim(),
    payosChecksumKey: (row?.payosChecksumKey || process.env.PAYOS_CHECKSUM_KEY || '').trim(),

    vnpayEnabled: Boolean(row?.vnpayEnabled),
    vnpayMode: normalizeGatewayMode(row?.vnpayMode || process.env.VNPAY_MODE),
    vnpayTmnCode: (row?.vnpayTmnCode || process.env.VNPAY_TMN_CODE || '').trim(),
    vnpayHashSecret: (row?.vnpayHashSecret || process.env.VNPAY_HASH_SECRET || '').trim(),

    momoEnabled: Boolean(row?.momoEnabled),
    momoMode: normalizeGatewayMode(row?.momoMode || process.env.MOMO_MODE),
    momoPartnerCode: (row?.momoPartnerCode || process.env.MOMO_PARTNER_CODE || '').trim(),
    momoAccessKey: (row?.momoAccessKey || process.env.MOMO_ACCESS_KEY || '').trim(),
    momoSecretKey: (row?.momoSecretKey || process.env.MOMO_SECRET_KEY || '').trim(),
  };
}

/**
 * Safe public payment options exposed to Checkout & Order Payment pages (zero secrets).
 */
export async function getPublicPaymentOptions(): Promise<PublicPaymentMethodsConfig> {
  const cfg = await getPaymentGatewayConfig();
  const vietqrMethodCode =
    cfg.vietqrProvider === 'PAYOS'
      ? 'PAYOS'
      : cfg.vietqrProvider === 'CASSO'
        ? 'VIETQR_CASSO'
        : 'VIETQR_SEPAY';

  const hasBankInfo = Boolean(cfg.bankBin && cfg.bankAccountNumber);
  const hasPayosCreds = Boolean(cfg.payosClientId && cfg.payosApiKey && cfg.payosChecksumKey);
  const vietqrReady =
    cfg.vietqrEnabled && (cfg.vietqrProvider === 'PAYOS' ? hasPayosCreds || hasBankInfo : hasBankInfo);

  const vnpayReady = cfg.vnpayEnabled && Boolean(cfg.vnpayTmnCode && cfg.vnpayHashSecret);
  const momoReady =
    cfg.momoEnabled && Boolean(cfg.momoPartnerCode && cfg.momoAccessKey && cfg.momoSecretKey);

  return {
    vietqr: {
      enabled: vietqrReady,
      provider: cfg.vietqrProvider,
      methodCode: vietqrMethodCode,
      bankBin: cfg.bankBin,
      bankShortName: cfg.bankShortName,
      bankAccountNumber: cfg.bankAccountNumber,
    },
    vnpay: {
      enabled: vnpayReady,
      mode: cfg.vnpayMode,
    },
    momo: {
      enabled: momoReady,
      mode: cfg.momoMode,
    },
    manual: {
      enabled: true,
    },
    allowSandboxSimulation:
      !isProductionEnv() || process.env.ENABLE_PAYMENT_SANDBOX === 'true',
  };
}

/**
 * Resolves the public origin for Return URLs and IPN URLs.
 */
export function resolveAppBaseUrl(request?: Request, fallbackCanonical?: string): string {
  if (request) {
    try {
      const forwardedProto = request.headers.get('x-forwarded-proto');
      const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
      if (forwardedHost) {
        const proto =
          forwardedProto || (forwardedHost.includes('localhost') || forwardedHost.startsWith('127.') ? 'http' : 'https');
        return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
      }
      const u = new URL(request.url);
      if (u.origin && u.origin !== 'null') return u.origin.replace(/\/+$/, '');
    } catch {
      // fall through
    }
  }
  return (fallbackCanonical || process.env.NEXT_PUBLIC_APP_URL || 'https://plusmoments.vn').replace(
    /\/+$/,
    ''
  );
}

/**
 * Generates a short, accent-free unique payment code (PM + 6 digits, e.g., PM839201).
 */
export async function generateUniquePaymentCode(): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const num = Math.floor(100000 + Math.random() * 900000);
    const candidate = `PM${num}`;
    const exists = await prisma.order.findFirst({
      where: { OR: [{ paymentCode: candidate }, { orderCode: candidate }] },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  const fallback = `PM${Date.now().toString().slice(-6)}`;
  return fallback;
}
