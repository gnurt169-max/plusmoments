import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { AdminRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertRole, getAdminSession } from '@/lib/auth';
import {
  getPaymentGatewayConfig,
  isMaskedPlaceholder,
  maskSecret,
  normalizeGatewayMode,
  normalizeVietQrProvider,
} from '@/lib/payments/config';

export const dynamic = 'force-dynamic';

/**
 * Super Admin Exclusive: Read multi-gateway payment configuration with all secret keys masked.
 */
export async function GET() {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const cfg = await getPaymentGatewayConfig();

    return NextResponse.json({
      success: true,
      config: {
        canonicalBaseUrl: cfg.canonicalBaseUrl,
        bankBin: cfg.bankBin,
        bankShortName: cfg.bankShortName,
        bankAccountNumber: cfg.bankAccountNumber,

        // 1. VietQR Auto
        vietqrEnabled: cfg.vietqrEnabled,
        vietqrProvider: cfg.vietqrProvider,
        hasSepayApiKey: Boolean(cfg.sepayApiKey),
        sepayApiKeyMasked: maskSecret(cfg.sepayApiKey),
        hasCassoSecureToken: Boolean(cfg.cassoSecureToken),
        cassoSecureTokenMasked: maskSecret(cfg.cassoSecureToken),
        payosClientId: cfg.payosClientId,
        hasPayosApiKey: Boolean(cfg.payosApiKey),
        payosApiKeyMasked: maskSecret(cfg.payosApiKey),
        hasPayosChecksumKey: Boolean(cfg.payosChecksumKey),
        payosChecksumKeyMasked: maskSecret(cfg.payosChecksumKey),

        // 2. VNPay
        vnpayEnabled: cfg.vnpayEnabled,
        vnpayMode: cfg.vnpayMode,
        vnpayTmnCode: cfg.vnpayTmnCode,
        hasVnpayHashSecret: Boolean(cfg.vnpayHashSecret),
        vnpayHashSecretMasked: maskSecret(cfg.vnpayHashSecret),

        // 3. MoMo
        momoEnabled: cfg.momoEnabled,
        momoMode: cfg.momoMode,
        momoPartnerCode: cfg.momoPartnerCode,
        hasMomoAccessKey: Boolean(cfg.momoAccessKey),
        momoAccessKeyMasked: maskSecret(cfg.momoAccessKey),
        hasMomoSecretKey: Boolean(cfg.momoSecretKey),
        momoSecretKeyMasked: maskSecret(cfg.momoSecretKey),
      },
    });
  } catch (error: any) {
    console.error('[GET /api/admin/payment/config ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải cấu hình cổng thanh toán.' },
      { status: 500 }
    );
  }
}

/**
 * Super Admin Exclusive: Update multi-gateway payment configuration.
 * Secret fields are ONLY overwritten when a fresh non-empty, non-masked value is explicitly provided.
 */
export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const body = await request.json();
    const updateData: Record<string, any> = {};

    // Bank Info
    if (typeof body.bankBin === 'string') updateData.bankBin = body.bankBin.trim();
    if (typeof body.bankShortName === 'string') updateData.bankShortName = body.bankShortName.trim();
    if (typeof body.bankAccountNumber === 'string') {
      updateData.bankAccountNumber = body.bankAccountNumber.replace(/\s+/g, '').trim();
    }

    // 1. VietQR Auto
    if (body.vietqrEnabled !== undefined) updateData.vietqrEnabled = Boolean(body.vietqrEnabled);
    if (body.vietqrProvider !== undefined) {
      updateData.vietqrProvider = normalizeVietQrProvider(body.vietqrProvider);
    }
    if (typeof body.sepayApiKey === 'string' && !isMaskedPlaceholder(body.sepayApiKey)) {
      updateData.sepayApiKey = body.sepayApiKey.trim();
    }
    if (typeof body.cassoSecureToken === 'string' && !isMaskedPlaceholder(body.cassoSecureToken)) {
      updateData.cassoSecureToken = body.cassoSecureToken.trim();
    }
    if (typeof body.payosClientId === 'string') {
      updateData.payosClientId = body.payosClientId.trim();
    }
    if (typeof body.payosApiKey === 'string' && !isMaskedPlaceholder(body.payosApiKey)) {
      updateData.payosApiKey = body.payosApiKey.trim();
    }
    if (typeof body.payosChecksumKey === 'string' && !isMaskedPlaceholder(body.payosChecksumKey)) {
      updateData.payosChecksumKey = body.payosChecksumKey.trim();
    }

    // 2. VNPay
    if (body.vnpayEnabled !== undefined) updateData.vnpayEnabled = Boolean(body.vnpayEnabled);
    if (body.vnpayMode !== undefined) updateData.vnpayMode = normalizeGatewayMode(body.vnpayMode);
    if (typeof body.vnpayTmnCode === 'string') {
      updateData.vnpayTmnCode = body.vnpayTmnCode.trim();
    }
    if (typeof body.vnpayHashSecret === 'string' && !isMaskedPlaceholder(body.vnpayHashSecret)) {
      updateData.vnpayHashSecret = body.vnpayHashSecret.trim();
    }

    // 3. MoMo
    if (body.momoEnabled !== undefined) updateData.momoEnabled = Boolean(body.momoEnabled);
    if (body.momoMode !== undefined) updateData.momoMode = normalizeGatewayMode(body.momoMode);
    if (typeof body.momoPartnerCode === 'string') {
      updateData.momoPartnerCode = body.momoPartnerCode.trim();
    }
    if (typeof body.momoAccessKey === 'string' && !isMaskedPlaceholder(body.momoAccessKey)) {
      updateData.momoAccessKey = body.momoAccessKey.trim();
    }
    if (typeof body.momoSecretKey === 'string' && !isMaskedPlaceholder(body.momoSecretKey)) {
      updateData.momoSecretKey = body.momoSecretKey.trim();
    }

    await prisma.systemSetting.upsert({
      where: { id: 'default' },
      update: updateData,
      create: { id: 'default', ...updateData },
    });

    try {
      revalidateTag('settings');
    } catch {
      // ignore revalidate outside request context
    }

    const updatedCfg = await getPaymentGatewayConfig();

    return NextResponse.json({
      success: true,
      message: 'Đã lưu cấu hình đa cổng thanh toán thành công!',
      config: {
        vietqrEnabled: updatedCfg.vietqrEnabled,
        vietqrProvider: updatedCfg.vietqrProvider,
        hasSepayApiKey: Boolean(updatedCfg.sepayApiKey),
        sepayApiKeyMasked: maskSecret(updatedCfg.sepayApiKey),
        hasCassoSecureToken: Boolean(updatedCfg.cassoSecureToken),
        cassoSecureTokenMasked: maskSecret(updatedCfg.cassoSecureToken),
        payosClientId: updatedCfg.payosClientId,
        hasPayosApiKey: Boolean(updatedCfg.payosApiKey),
        payosApiKeyMasked: maskSecret(updatedCfg.payosApiKey),
        hasPayosChecksumKey: Boolean(updatedCfg.payosChecksumKey),
        payosChecksumKeyMasked: maskSecret(updatedCfg.payosChecksumKey),
        vnpayEnabled: updatedCfg.vnpayEnabled,
        vnpayMode: updatedCfg.vnpayMode,
        vnpayTmnCode: updatedCfg.vnpayTmnCode,
        hasVnpayHashSecret: Boolean(updatedCfg.vnpayHashSecret),
        vnpayHashSecretMasked: maskSecret(updatedCfg.vnpayHashSecret),
        momoEnabled: updatedCfg.momoEnabled,
        momoMode: updatedCfg.momoMode,
        momoPartnerCode: updatedCfg.momoPartnerCode,
        hasMomoAccessKey: Boolean(updatedCfg.momoAccessKey),
        momoAccessKeyMasked: maskSecret(updatedCfg.momoAccessKey),
        hasMomoSecretKey: Boolean(updatedCfg.momoSecretKey),
        momoSecretKeyMasked: maskSecret(updatedCfg.momoSecretKey),
      },
    });
  } catch (error: any) {
    console.error('[PUT /api/admin/payment/config ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi lưu cấu hình cổng thanh toán.' },
      { status: 500 }
    );
  }
}
