import React from 'react';
import type { Metadata } from 'next';
import { getResolvedLegalDocument } from '@/lib/legal-content';
import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const doc = await getResolvedLegalDocument('privacy');
  const baseUrl = doc.contact.baseUrl;

  return {
    title: 'Chính Sách Quyền Riêng Tư & Bảo Mật Dữ Liệu | PlusMoments',
    description:
      'Chính sách bảo vệ dữ liệu cá nhân, quyền riêng tư hình ảnh cưới, bảo mật cổng trả ảnh PIN 6 số và hướng dẫn xóa dữ liệu tại PlusMoments.vn.',
    alternates: {
      canonical: `${baseUrl}/chinh-sach-bao-mat`,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: 'Chính Sách Quyền Riêng Tư | PlusMoments — Wedding Pictures & Films',
      description: doc.subtitle,
      url: `${baseUrl}/chinh-sach-bao-mat`,
      siteName: 'PlusMoments Wedding Pictures & Films',
      locale: 'vi_VN',
      type: 'website',
    },
  };
}

export default async function PrivacyPolicyPage() {
  const doc = await getResolvedLegalDocument('privacy');

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: doc.contact.baseUrl },
          { name: 'Chính sách quyền riêng tư', item: `${doc.contact.baseUrl}/chinh-sach-bao-mat` },
        ]}
      />
      <LegalDocumentView
        type="privacy"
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
