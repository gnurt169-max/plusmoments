import React from 'react';
import type { Metadata } from 'next';
import { WeddingInvitationShowcasePage } from '@/components/invitations/WeddingInvitationShowcasePage';

export const revalidate = 60;

export const metadata: Metadata = {
  title: '10 Mẫu Thiệp Cưới Online Cao Cấp Chuẩn Haute Couture | PlusMoments',
  description:
    'Khám phá & mở xem thử 10 mẫu Thiệp Cưới Online Bespoke từ PlusMoments: Noir Photobooth, Silk & Champagne, Imperial Crimson, Vogue Editorial, Indochine Heritage, Coastal Pearl, Vintage Film... Cá nhân hóa tên khách mời, RSVP & bản đồ 1 chạm.',
  alternates: {
    canonical: 'https://plusmoments.vn/thiep-cuoi-online',
  },
};

export default function ThiepCuoiOnlinePage() {
  return <WeddingInvitationShowcasePage />;
}
