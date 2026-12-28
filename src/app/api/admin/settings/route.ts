import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { getSystemSettings } from '@/lib/settings';
import { parseGoogleDriveFolderId } from '@/lib/drive';
import { exportDatabaseToSeedFiles } from '@/lib/seed-exporter';
import { syncBankSettingsToSeeds } from '@/lib/seed-sync';
import { getAdminSession, assertRole } from '@/lib/auth';
import { AdminRole } from '@prisma/client';
import { resolveGoogleMapsUrl } from '@/lib/maps-converter';
import { resolveGoogleIndexingCredentials } from '@/lib/google-indexing';
import { parseGeminiApiKeys, resetApiKeyPool } from '@/lib/gemini-config';
import { resetOAuthConfigCache } from '@/lib/next-auth';

export const dynamic = 'force-dynamic';

function extractIframeSrc(input: string): string {
  if (!input) return '';
  const match = input.match(/src=["'](.*?)["']/);
  return match ? match[1] : input.trim();
}

export async function GET() {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.ADMIN, AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const raw = await getSystemSettings();
    const settings: Record<string, any> = {};
    for (const [key, val] of Object.entries(raw)) {
      settings[key] = val === null || val === undefined ? '' : val;
    }
    settings.ga4Id = settings.googleAnalyticsId || '';
    const gscCreds = await resolveGoogleIndexingCredentials();
    settings.googleServiceAccountSource = gscCreds.source;
    settings.googleServiceAccountEmail = gscCreds.account?.client_email || '';

    // RBAC: If ADMIN (not SUPER_ADMIN), hide sensitive API Keys & Payment Gateway secrets
    if (authCheck.session.role === AdminRole.ADMIN) {
      if (settings.geminiApiKey) settings.geminiApiKey = '••••••••••••••••';
      if (settings.googleDriveApiKey) settings.googleDriveApiKey = '••••••••••••••••';
      if (settings.pineconeApiKey) settings.pineconeApiKey = '••••••••••••••••';
      if (settings.turnstileSecretKey) settings.turnstileSecretKey = '••••••••••••••••';
      if (settings.googleOAuthClientSecret) settings.googleOAuthClientSecret = '••••••••••••••••';
      if (settings.facebookAppSecret) settings.facebookAppSecret = '••••••••••••••••';
      if (settings.paymentWebhookKey) settings.paymentWebhookKey = '••••••••••••••••';
      if (settings.sepayApiKey) settings.sepayApiKey = '••••••••••••••••';
      if (settings.cassoSecureToken) settings.cassoSecureToken = '••••••••••••••••';
      if (settings.payosApiKey) settings.payosApiKey = '••••••••••••••••';
      if (settings.payosChecksumKey) settings.payosChecksumKey = '••••••••••••••••';
      if (settings.vnpayHashSecret) settings.vnpayHashSecret = '••••••••••••••••';
      if (settings.momoAccessKey) settings.momoAccessKey = '••••••••••••••••';
      if (settings.momoSecretKey) settings.momoSecretKey = '••••••••••••••••';
    }

    return NextResponse.json({ success: true, settings, currentUserRole: authCheck.session.role });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi tải cấu hình hệ thống.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.ADMIN, AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const body = await request.json();

    // Support ga4Id as alias of googleAnalyticsId & Smart Sanitize GA4 ID
    if (body.ga4Id !== undefined && body.googleAnalyticsId === undefined) {
      body.googleAnalyticsId = body.ga4Id;
    }
    if (typeof body.googleAnalyticsId === 'string') {
      const trimmed = body.googleAnalyticsId.trim();
      const match = trimmed.match(/G-[A-Z0-9]+/i);
      body.googleAnalyticsId = match ? match[0].toUpperCase() : trimmed ? trimmed.toUpperCase() : '';
    }

    // Partial update defense: Only update fields that are explicitly provided in the request
    const updateData: Record<string, any> = {};
    const allowedFields = [
      'siteName',
      'tagline',
      'defaultMetaTitle',
      'defaultMetaDescription',
      'defaultOgImage',
      'canonicalBaseUrl',
      'isMaintenanceMode',
      'maintenanceNotice',
      'gtmId',
      'googleTagManagerId',
      'googleAdsId',
      'googleAnalyticsId',
      'googleAdsConversionLabel',
      'googleAdsLeadLabel',
      'googleAdsPurchaseLabel',
      'googleAdsPhoneConversionLabel',
      'googleAdsZaloConversionLabel',
      'googleAdsMessengerConversionLabel',
      'googleAdsConversionValue',
      'googleAdsEnhancedConversions',
      'metaPixelId',
      'tiktokPixelId',
      'customHeadScript',
      'customBodyScript',
      'redirectOnSubmit',
      'thankYouPageUrl',
      'thankYouTitle',
      'thankYouMessage',
      'thankYouVoucherCode',
      'landingPageEnabled',
      'landingPageTitle',
      'landingPageSubtitle',
      'landingPageBannerImage',
      'landingPageSlotsRemaining',
      'landingPageDiscountAmount',
      'landingPageDeadline',
      'hotline',
      'hotlineDisplay',
      'zaloNumber',
      'zaloUrl',
      'messengerUrl',
      'promoText',
      'email',
      'studioAddress',
      'googleMapsUrl',
      'googleMapsEmbedUrl',
      'googleMapsShareUrl',
      'openingHours',
      'facebookUrl',
      'instagramUrl',
      'tiktokUrl',
      'youtubeUrl',
      'googleServiceAccountJson',
      'driveFolderUrl',
      'driveFolderId',
      'googleDriveApiKey',
      'geminiApiKey',
      'geminiModel',
      'geminiTemperature',
      'geminiTone',
      'pineconeApiKey',
      'pineconeIndexHost',
      'pineconeNamespace',
      'bankBin',
      'bankShortName',
      'bankAccountNumber',
      'bankAccountName',
      'paymentWebhookKey',
      'smtpEnabled',
      'smtpHost',
      'smtpPort',
      'smtpSecure',
      'smtpUser',
      'smtpPass',
      'emailFrom',
      'adminNotifyEmail',
      'logoType',
      'brandName',
      'brandSlogan',
      'brandBio',
      'address',
      'contactEmail',
      'workingHours',
      'copyrightText',
      'brandNamePart1',
      'brandNamePart2',
      'brandSubtitle',
      'logoLightUrl',
      'logoDarkUrl',
      'logoTextPrimary',
      'logoTextSecondary',
      'logoFontFamily',
      'logoFontSize',
      'logoFontWeight',
      'logoLetterSpacing',
      'logoColorLight',
      'logoColorDark',
      'logoAccentColor',
      'themePrimaryColor',
      'themeBgColor',
      'themeTextColor',
      'footerAboutText',
      'footerNavCol1Title',
      'footerNavCol1Links',
      'footerNavCol2Title',
      'footerNavCol2Links',
      'footerAddress',
      'footerHotline',
      'footerEmail',
      'footerWorkingHours',
      'footerCopyrightText',
      'footerPolicyLinks',
      'turnstileSiteKey',
      'turnstileSecretKey',
      'googleOAuthClientId',
      'googleOAuthClientSecret',
      'facebookAppId',
      'facebookAppSecret',
      'zaloUrl',
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    // Strictly parse and sanitize folder ID from driveFolderUrl or driveFolderId
    if (body.driveFolderUrl) {
      const parsed = parseGoogleDriveFolderId(body.driveFolderUrl);
      if (parsed) {
        updateData.driveFolderId = parsed;
      }
    } else if (body.driveFolderId) {
      const parsed = parseGoogleDriveFolderId(body.driveFolderId);
      if (parsed) {
        updateData.driveFolderId = parsed;
      } else if (body.driveFolderId.startsWith('AIzaSy')) {
        // If an API key was erroneously sent in driveFolderId, remove it from driveFolderId and move to googleDriveApiKey
        updateData.googleDriveApiKey = body.driveFolderId;
        delete updateData.driveFolderId;
      }
    }

    if (updateData.googleAdsConversionValue !== undefined) {
      updateData.googleAdsConversionValue = Number(updateData.googleAdsConversionValue) || 0;
    }

    const mapsInput =
      body.googleMapsInput !== undefined
        ? body.googleMapsInput
        : body.googleMapsUrl !== undefined
        ? body.googleMapsUrl
        : body.googleMapsEmbedUrl;

    if (mapsInput !== undefined) {
      const fallbackAddr = body.studioAddress || body.address || body.footerAddress;
      const resolved = resolveGoogleMapsUrl(mapsInput, fallbackAddr);
      updateData.googleMapsUrl = (body.googleMapsUrl || mapsInput || '').trim();
      updateData.googleMapsEmbedUrl = resolved.embedUrl;
      updateData.googleMapsShareUrl = resolved.shareUrl;
    } else if (body.googleMapsShareUrl !== undefined) {
      updateData.googleMapsShareUrl = (body.googleMapsShareUrl || '').trim();
    }
    if (updateData.landingPageSlotsRemaining !== undefined) {
      updateData.landingPageSlotsRemaining = Number(updateData.landingPageSlotsRemaining) || 0;
    }
    if (updateData.googleAdsEnhancedConversions !== undefined) {
      updateData.googleAdsEnhancedConversions = Boolean(updateData.googleAdsEnhancedConversions);
    }
    if (body.googleAdsLeadLabel !== undefined && !body.googleAdsConversionLabel) {
      updateData.googleAdsConversionLabel = body.googleAdsLeadLabel;
    } else if (body.googleAdsConversionLabel !== undefined && !body.googleAdsLeadLabel) {
      updateData.googleAdsLeadLabel = body.googleAdsConversionLabel;
    }
    if (body.googleTagManagerId !== undefined && !body.gtmId) {
      updateData.gtmId = body.googleTagManagerId;
    } else if (body.gtmId !== undefined && !body.googleTagManagerId) {
      updateData.googleTagManagerId = body.gtmId;
    }
    if (updateData.redirectOnSubmit !== undefined) {
      updateData.redirectOnSubmit = Boolean(updateData.redirectOnSubmit);
    }
    if (updateData.isMaintenanceMode !== undefined) {
      updateData.isMaintenanceMode = Boolean(updateData.isMaintenanceMode);
    }
    if (updateData.landingPageEnabled !== undefined) {
      updateData.landingPageEnabled = Boolean(updateData.landingPageEnabled);
    }
    if (updateData.smtpPort !== undefined) {
      updateData.smtpPort = Number(updateData.smtpPort) || 465;
    }
    if (updateData.smtpEnabled !== undefined) {
      updateData.smtpEnabled = Boolean(updateData.smtpEnabled);
    }
    if (updateData.smtpSecure !== undefined) {
      updateData.smtpSecure = Boolean(updateData.smtpSecure);
    }

    // RBAC: Strip sensitive SUPER_ADMIN-only configuration if caller is not SUPER_ADMIN
    const superAdminOnlyFields = [
      'geminiApiKey',
      'geminiModel',
      'geminiTemperature',
      'geminiTone',
      'pineconeApiKey',
      'pineconeIndexHost',
      'pineconeNamespace',
      'googleDriveApiKey',
      'isMaintenanceMode',
      'maintenanceNotice',
      'turnstileSiteKey',
      'turnstileSecretKey',
      'googleOAuthClientId',
      'googleOAuthClientSecret',
      'facebookAppId',
      'facebookAppSecret',
    ];

    if (authCheck.session.role !== AdminRole.SUPER_ADMIN) {
      for (const field of superAdminOnlyFields) {
        delete updateData[field];
      }
    } else {
      if (typeof updateData.geminiApiKey === 'string') {
        const cleanedKeys = parseGeminiApiKeys(updateData.geminiApiKey);
        updateData.geminiApiKey = cleanedKeys.join('\n');
        resetApiKeyPool();
      }
      if (typeof updateData.turnstileSiteKey === 'string') {
        updateData.turnstileSiteKey = updateData.turnstileSiteKey.trim();
      }
      if (typeof updateData.turnstileSecretKey === 'string') {
        updateData.turnstileSecretKey = updateData.turnstileSecretKey.trim();
      }
      if (typeof updateData.googleOAuthClientId === 'string') {
        updateData.googleOAuthClientId = updateData.googleOAuthClientId.trim();
      }
      if (typeof updateData.googleOAuthClientSecret === 'string') {
        updateData.googleOAuthClientSecret = updateData.googleOAuthClientSecret.trim();
      }
      if (typeof updateData.facebookAppId === 'string') {
        updateData.facebookAppId = updateData.facebookAppId.trim();
      }
      if (typeof updateData.facebookAppSecret === 'string') {
        updateData.facebookAppSecret = updateData.facebookAppSecret.trim();
      }
      resetOAuthConfigCache();
    }

    const updated = await prisma.systemSetting.upsert({
      where: { id: 'default' },
      update: updateData,
      create: {
        id: 'default',
        ...updateData,
      },
    });

    // Invalidate cached server components and pages
    revalidateTag('settings');
    revalidatePath('/', 'layout');
    revalidatePath('/bo-suu-tap', 'page');
    revalidatePath('/bang-gia', 'page');

    // Check if bank fields, footer updates, or snapshotSeed is provided
    const hasBankUpdates =
      body.bankBin !== undefined ||
      body.bankAccountNumber !== undefined ||
      body.bankShortName !== undefined ||
      body.bankAccountName !== undefined ||
      body.paymentWebhookKey !== undefined;

    const hasFooterUpdates =
      body.brandName !== undefined ||
      body.brandBio !== undefined ||
      body.brandSlogan !== undefined ||
      body.address !== undefined ||
      body.contactEmail !== undefined ||
      body.workingHours !== undefined ||
      body.copyrightText !== undefined ||
      body.footerAboutText !== undefined ||
      body.footerAddress !== undefined ||
      body.footerHotline !== undefined ||
      body.footerEmail !== undefined ||
      body.footerWorkingHours !== undefined ||
      body.footerCopyrightText !== undefined ||
      body.googleMapsUrl !== undefined ||
      body.googleMapsInput !== undefined ||
      body.googleMapsEmbedUrl !== undefined ||
      body.googleMapsShareUrl !== undefined ||
      body.facebookUrl !== undefined ||
      body.instagramUrl !== undefined ||
      body.youtubeUrl !== undefined ||
      body.tiktokUrl !== undefined ||
      body.zaloUrl !== undefined;

    let seedExported = false;
    if (body.snapshotSeed || hasBankUpdates || hasFooterUpdates || body.geminiApiKey !== undefined || body.geminiModel !== undefined) {
      try {
        if (hasBankUpdates && !hasFooterUpdates && !body.snapshotSeed) {
          await syncBankSettingsToSeeds({
            bankBin: updated.bankBin || body.bankBin || '',
            bankShortName: updated.bankShortName || body.bankShortName || '',
            bankAccountNumber: updated.bankAccountNumber || body.bankAccountNumber || '',
            bankAccountName: updated.bankAccountName || body.bankAccountName || '',
            paymentWebhookKey: updated.paymentWebhookKey || body.paymentWebhookKey || '',
          });
          seedExported = true;
        } else {
          await exportDatabaseToSeedFiles();
          seedExported = true;
        }
      } catch (seedErr) {
        console.warn('Seed export warning:', seedErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: hasBankUpdates
        ? 'Đã lưu cài đặt ngân hàng và đồng bộ thành công vào dữ liệu gốc (Seed Mockup)!'
        : seedExported
        ? 'Cập nhật cài đặt và đã đồng bộ vào snapshot seed code thành công!'
        : 'Cập nhật cài đặt thành công!',
      settings: updated,
      seedExported,
    });
  } catch (error: any) {
    console.error('Failed to update system settings:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
