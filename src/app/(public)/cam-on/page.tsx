import React from 'react';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { getSystemSettings } from '@/lib/settings';
import { ThankYouClientView } from './ThankYouClientView';
import {
  DEFAULT_PHONE,
  DEFAULT_PHONE_DISPLAY,
  buildZaloUrl,
} from '@/lib/constants/contact';

export const metadata: Metadata = {
  title: 'Đặt Lịch Thành Công | PlusMoments Wedding Studio',
  description: 'Cảm ơn bạn đã liên hệ PlusMoments. Chuyên viên tư vấn sẽ liên hệ lại với bạn ngay trong ít phút.',
  alternates: {
    canonical: 'https://plusmoments.vn/cam-on',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ThankYouPage({
  searchParams,
}: {
  searchParams: { leadId?: string; name?: string; phone?: string; package?: string };
}) {
  const [settings, featuredAlbums] = await Promise.all([
    getSystemSettings(),
    prisma.album.findMany({
      where: { published: true },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: 4,
    }).catch(() => []),
  ]);

  return (
    <ThankYouClientView
      leadId={searchParams.leadId}
      clientName={searchParams.name}
      clientPhone={searchParams.phone}
      packageName={searchParams.package}
      settings={{
        googleAdsId: settings.googleAdsId,
        googleAdsConversionLabel: settings.googleAdsConversionLabel,
        googleAdsPhoneConversionLabel: settings.googleAdsPhoneConversionLabel,
        googleAdsZaloConversionLabel: settings.googleAdsZaloConversionLabel,
        googleAdsConversionValue: settings.googleAdsConversionValue || 500000,
        hotline: settings.hotline || DEFAULT_PHONE,
        hotlineDisplay: settings.hotlineDisplay || settings.hotline || DEFAULT_PHONE_DISPLAY,
        zaloUrl: buildZaloUrl(settings.zaloUrl, settings.zaloNumber || settings.hotline),
        zaloNumber: settings.zaloNumber || settings.hotline || DEFAULT_PHONE,
        thankYouTitle: settings.thankYouTitle || 'Đặt Lịch Tư Vấn Thành Công!',
        thankYouMessage:
          settings.thankYouMessage ||
          'Cảm ơn hai bạn đã tin tưởng PlusMoments. Chuyên viên Atelier sẽ liên hệ lại trong vòng 30 phút (giờ hành chính) để gửi trọn bộ catalog ảnh cưới và đề xuất lịch trình riêng.',
        thankYouVoucherCode: settings.thankYouVoucherCode || '',
      }}
      featuredAlbums={featuredAlbums}
    />
  );
}

