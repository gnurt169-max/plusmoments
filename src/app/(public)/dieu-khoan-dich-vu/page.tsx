import React from 'react';
import type { Metadata } from 'next';
import { getResolvedLegalDocument } from '@/lib/legal-content';
import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getResolvedLegalDocument('terms');
  const baseUrl = doc.contact.baseUrl;

  return {
    title: 'Điều Khoản Dịch Vụ & Quy Định Đặt Lịch | PlusMoments',
    description:
      'Điều khoản sử dụng website, quy định đặt lịch, đặt cọc, chọn ảnh hậu kỳ, bàn giao ấn phẩm và bản quyền tác phẩm tại PlusMoments.vn.',
    alternates: {
      canonical: `${baseUrl}/dieu-khoan-dich-vu`,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: 'Điều Khoản Dịch Vụ | PlusMoments — Wedding Pictures & Films',
      description: doc.subtitle,
      url: `${baseUrl}/dieu-khoan-dich-vu`,
      siteName: 'PlusMoments Wedding Pictures & Films',
      locale: 'vi_VN',
      type: 'website',
    },
  };
}

export default async function TermsOfServicePage() {
  const doc = await getResolvedLegalDocument('terms');

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: doc.contact.baseUrl },
          { name: 'Điều khoản dịch vụ', item: `${doc.contact.baseUrl}/dieu-khoan-dich-vu` },
        ]}
      />
      <LegalDocumentView
        type="terms"
        title={doc.title}
        eyebrow={doc.eyebrow}
        subtitle={doc.subtitle}
        effectiveDate={doc.effectiveDate}
        content={doc.content}
        toc={doc.toc}
        contact={doc.contact}
      />
    </>
  );
}
