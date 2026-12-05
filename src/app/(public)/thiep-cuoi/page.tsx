import React from 'react';
import type { Metadata } from 'next';
import { WeddingInvitationShowcasePage } from '@/components/invitations/WeddingInvitationShowcasePage';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Thiệp Cưới Online Đẹp & Cá Nhân Hóa Chuẩn Haute Couture | PlusMoments',
  description:
    'Trải nghiệm Thiệp Cưới Điện Tử Bespoke từ PlusMoments: Mở phong bì niêm phong sáp 3D, cá nhân hóa tên khách mời, 4 chất liệu giấy mỹ thuật sang trọng, chỉ đường Google Maps, lưu lịch .ics và quản lý RSVP.',
  alternates: {
    canonical: 'https://plusmoments.vn/thiep-cuoi',
  },
};

export default function WeddingInvitationsLandingPage() {
  return <WeddingInvitationShowcasePage />;
}
