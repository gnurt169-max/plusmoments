import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './prisma';
import {
  DEFAULT_EMAIL,
  DEFAULT_PHONE,
  DEFAULT_PHONE_DISPLAY,
  DEFAULT_STUDIO_ADDRESS,
  DEFAULT_ZALO_URL,
} from '@/lib/constants/contact';

async function fetchSystemSettingsFromDb() {
  try {
    let settings = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
    });

    if (!settings) {
      settings = await prisma.systemSetting.create({
        data: { id: 'default' },
      });
    }

    return settings;
  } catch (error) {
    console.error('Error fetching system settings:', error);
    // Return safe fallback values if database is temporarily unavailable
    return {
      id: 'default',
      siteName: 'PlusMoments Wedding Pictures & Films',
      tagline: 'Kể câu chuyện tình yêu bằng ngôn ngữ nhiếp ảnh điện ảnh',
      defaultMetaTitle: 'PlusMoments | Studio Chụp Ảnh Cưới Luxury & Phóng Sự Cưới Cảm Xúc',
      defaultMetaDescription:
        'Studio chụp ảnh cưới cao cấp PlusMoments tại TP.HCM. Phong cách ảnh cưới Pre-Wedding điện ảnh, phóng sự cưới tự nhiên, váy cưới nhập khẩu.',
      defaultOgImage: '',
      canonicalBaseUrl: 'https://plusmoments.vn',
      isMaintenanceMode: false,
      maintenanceNotice:
        'PlusMoments đang tiến hành nâng cấp hệ thống định kỳ. Chúng tôi sẽ trở lại trong ít phút.',
      gtmId: '',
      googleTagManagerId: '',
      googleAdsId: '',
      googleAnalyticsId: '',
      googleAdsConversionLabel: '',
      googleAdsLeadLabel: '',
      googleAdsPurchaseLabel: '',
      googleAdsPhoneConversionLabel: '',
      googleAdsZaloConversionLabel: '',
      googleAdsMessengerConversionLabel: '',
      googleAdsConversionValue: 500000,
      googleAdsEnhancedConversions: true,
      metaPixelId: '',
      tiktokPixelId: '',
      customHeadScript: null,
      customBodyScript: null,

      // Thank You Page (Trang Đích Đo Lường Chuyển Đổi Sau Gửi Form)
      redirectOnSubmit: true,
      thankYouPageUrl: '/cam-on',
      thankYouTitle: 'Đặt Lịch Tư Vấn Thành Công!',
      thankYouMessage:
        'Cảm ơn hai bạn đã tin tưởng PlusMoments. Chuyên viên Atelier sẽ liên hệ lại trong vòng 30 phút (giờ hành chính) để gửi trọn bộ catalog ảnh cưới và đề xuất lịch trình riêng.',
      thankYouVoucherCode: '',

      // Google Ads Promotional Landing Page (/uu-dai)
      landingPageEnabled: true,
      landingPageTitle: 'Ưu Đãi Mùa Cưới 2025 - Tặng Gói Make-Up & Xe Rước Dâu',
      landingPageSubtitle:
        'Đặc quyền dành riêng cho cặp đôi đăng ký trực tuyến hôm nay: Nhận ngay Voucher 2.000.000đ trừ trực tiếp vào gói chụp Pre-Wedding Luxury.',
      landingPageBannerImage: '',
      landingPageSlotsRemaining: 5,
      landingPageDiscountAmount: '2.000.000đ',
      landingPageDeadline: 'Áp dụng cho 10 cặp đôi đầu tiên trong tuần này',
      hotline: DEFAULT_PHONE,
      hotlineDisplay: DEFAULT_PHONE_DISPLAY,
      zaloNumber: DEFAULT_PHONE,
      zaloUrl: DEFAULT_ZALO_URL,
      messengerUrl: 'https://m.me/plusmoments.vn',
      promoText: 'Đặt Lịch Tư Vấn Concept Riêng',
      email: DEFAULT_EMAIL,
      studioAddress: DEFAULT_STUDIO_ADDRESS,
      googleMapsUrl: 'https://maps.google.com',
      googleMapsEmbedUrl: null,
      googleMapsShareUrl: null,
      openingHours: '09:00 - 21:00 hàng ngày',
      facebookUrl: 'https://facebook.com/plusmoments.vn',
      instagramUrl: 'https://instagram.com/plusmoments.vn',
      tiktokUrl: 'https://tiktok.com/@plusmoments.vn',
      youtubeUrl: 'https://youtube.com/@plusmoments.vn',
      googleServiceAccountJson: '',
      driveFolderUrl: '',
      driveFolderId: '',
      googleDriveApiKey: '',
      bankBin: '970436',
      bankShortName: 'Vietcombank',
      bankAccountNumber: '',
      bankAccountName: '',
      paymentWebhookKey: process.env.PAYMENT_WEBHOOK_KEY || '',
      vietqrEnabled: true,
      vietqrProvider: 'SEPAY',
      sepayApiKey: process.env.SEPAY_API_KEY || '',
      cassoSecureToken: process.env.CASSO_SECURE_TOKEN || '',
      payosClientId: process.env.PAYOS_CLIENT_ID || '',
      payosApiKey: process.env.PAYOS_API_KEY || '',
      payosChecksumKey: process.env.PAYOS_CHECKSUM_KEY || '',
      vnpayEnabled: false,
      vnpayMode: process.env.VNPAY_MODE || 'sandbox',
      vnpayTmnCode: process.env.VNPAY_TMN_CODE || '',
      vnpayHashSecret: process.env.VNPAY_HASH_SECRET || '',
      momoEnabled: false,
      momoMode: process.env.MOMO_MODE || 'sandbox',
      momoPartnerCode: process.env.MOMO_PARTNER_CODE || '',
      momoAccessKey: process.env.MOMO_ACCESS_KEY || '',
      momoSecretKey: process.env.MOMO_SECRET_KEY || '',
      smtpEnabled: true,
      smtpHost: 'mail9234.maychuemail.com',
      smtpPort: 465,
      smtpSecure: true,
      smtpUser: 'booking@plusmoments.vn',
      smtpPass: process.env.SMTP_PASS || '',
      emailFrom: 'PlusMoments Wedding Studio <booking@plusmoments.vn>',
      adminNotifyEmail: 'booking@plusmoments.vn',
      consultLeadEmailSubject: '[PlusMoments] Xác nhận yêu cầu tư vấn riêng — {customerName}',
      consultLeadEmailBody: `Kính gửi {customerName},\n\nCảm ơn hai bạn đã tin tưởng gửi yêu cầu Đặt Lịch Tư Vấn Concept Riêng đến PlusMoments.\n\nTHÔNG TIN ĐĂNG KÝ:\n• Số điện thoại: {customerPhone}\n• Dịch vụ quan tâm: {concept}\n• Ngân sách dự kiến: {budget}\n\nChuyên viên tư vấn của Atelier sẽ chủ động liên hệ qua điện thoại hoặc Zalo trong vòng 30 phút (giờ hành chính) để gửi trọn bộ catalog ảnh mẫu và trao đổi lịch trình chu đáo nhất.\n\nHotline / Zalo: ${DEFAULT_PHONE_DISPLAY} | Địa chỉ: ${DEFAULT_STUDIO_ADDRESS}`,
      packageOrderEmailSubject: '[PlusMoments] Xác nhận đăng ký gói dịch vụ & Hướng dẫn thanh toán',
      packageOrderEmailBody: `Kính gửi {customerName},\n\nPlusMoments xin chân thành cảm ơn bạn đã tin tưởng lựa chọn dịch vụ chụp ảnh cưới của chúng tôi. Đơn đặt gói của bạn đã được khởi tạo thành công trên hệ thống.\n\nTHÔNG TIN ĐƠN HÀNG:\n• Mã đơn hàng: #{orderCode}\n• Gói dịch vụ: {packageName}\n• Số tiền thanh toán: {packagePrice}\n• Số điện thoại: {customerPhone}\n\nHƯỚNG DẪN THANH TOÁN VIETQR:\nQuý khách vui lòng hoàn tất thanh toán cọc bằng cách quét mã VietQR tự động trên hệ thống hoặc chuyển khoản chính xác với nội dung chuyển khoản là mã đơn hàng: {orderCode}.\n\nHệ thống sẽ tự động xác nhận ngay khi nhận được thanh toán. Chuyên viên PlusMoments sẽ liên hệ để xếp lịch thử váy cưới và chốt kịch bản chụp.\n\nHotline hỗ trợ 24/7: ${DEFAULT_PHONE_DISPLAY}`,
      brandName: 'PlusMoments Wedding Pictures & Films',
      brandSlogan: 'LUXURY WEDDING STUDIO',
      brandBio:
        'Chúng tôi ghi lại những rung cảm tinh khôi và chân thành nhất trong tình yêu của bạn bằng ngôn ngữ ánh sáng điện ảnh.',
      address: DEFAULT_STUDIO_ADDRESS,
      contactEmail: DEFAULT_EMAIL,
      workingHours: '09:00 - 21:00 (Thứ 2 - Chủ Nhật)',
      copyrightText: '© 2026 PlusMoments Wedding Studio. All rights reserved.',
      logoType: 'TEXT',
      brandNamePart1: 'PLUS',
      brandNamePart2: 'MOMENTS',
      brandSubtitle: 'LUXURY WEDDING STUDIO',
      logoLightUrl: null,
      logoDarkUrl: null,
      logoTextPrimary: 'PLUS MOMENTS',
      logoTextSecondary: 'LUXURY WEDDING STUDIO',
      logoFontFamily: 'Playfair Display',
      logoFontSize: 24,
      logoFontWeight: '600',
      logoLetterSpacing: '0.15em',
      logoColorLight: '#1A1614',
      logoColorDark: '#F5F2EB',
      logoAccentColor: '#C5A880',
      themePrimaryColor: '#C5A880',
      themeBgColor: '#FAF8F5',
      themeTextColor: '#1C1917',
      footerAboutText:
        'Chúng tôi không chỉ chụp ảnh cưới, chúng tôi ghi lại những rung cảm tinh khôi và chân thành nhất trong tình yêu của bạn bằng ngôn ngữ ánh sáng điện ảnh.',
      footerNavCol1Title: 'BỘ SƯU TẬP CƯỚI',
      footerNavCol1Links: [
        { label: 'Ảnh Cưới Ngoại Cảnh Đà Lạt', url: '/bo-suu-tap?concept=Outdoor+Luxury' },
        { label: 'Concept Studio Phong Cách Hàn Quốc', url: '/bo-suu-tap?concept=Studio+Editorial' },
        { label: 'Pre-Wedding Biển Hoàng Hôn Phú Quốc', url: '/bo-suu-tap?concept=Pre-Wedding+Cinematic' },
        { label: 'Phóng Sự Cưới Trọn Gói Ngày Cưới', url: '/bo-suu-tap?concept=Phóng+Sự+Cưới' },
        { label: 'Xem tất cả bộ sưu tập →', url: '/bo-suu-tap' },
      ],
      footerNavCol2Title: 'BẢNG GIÁ & DỊCH VỤ',
      footerNavCol2Links: [
        { label: 'Gói Chụp Pre-Wedding Trọn Gói', url: '/bang-gia' },
        { label: 'Gói Studio Editorial Minimalist', url: '/bang-gia' },
        { label: 'Gói Phóng Sự Cưới Lễ & Tiệc', url: '/bang-gia' },
        { label: 'Kinh Nghiệm Chuẩn Bị Cưới', url: '/blog' },
        { label: 'Lịch Hẹn Thử Váy Cưới Miễn Phí', url: '/lien-he' },
      ],
      footerAddress: DEFAULT_STUDIO_ADDRESS,
      footerHotline: DEFAULT_PHONE_DISPLAY,
      footerEmail: DEFAULT_EMAIL,
      footerWorkingHours: '09:00 - 21:00 hàng ngày',
      footerCopyrightText: '© 2026 PlusMoments Wedding Studio. All rights reserved.',
      footerPolicyLinks: [
        { label: 'Chính Sách Bảo Mật', url: '/lien-he' },
        { label: 'Quy Trình & Hợp Đồng', url: '/bang-gia' },
      ],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}

const getUnstableCachedSystemSettings = unstable_cache(
  fetchSystemSettingsFromDb,
  ['system-settings'],
  {
    tags: ['settings'],
    revalidate: 60,
  }
);

export const getSystemSettings = cache(async () => {
  return getUnstableCachedSystemSettings();
});

export const getCachedSystemSettings = getSystemSettings;


