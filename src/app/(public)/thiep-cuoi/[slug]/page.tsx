import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { getSystemSettings } from '@/lib/settings';
import {
  DEFAULT_PHONE_INTL,
  DEFAULT_STUDIO_ADDRESS,
} from '@/lib/constants/contact';
import { WeddingInvitationView } from '@/components/invitations/WeddingInvitationView';
import {
  resolveInvitationTemplate,
  type InvitationGalleryImage,
} from '@/lib/invitations/templates';

interface PageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ to?: string; guest?: string }>;
}

function sanitizeGuestParam(raw?: string | string[]): string | null {
  if (!raw) return null;
  const val = Array.isArray(raw) ? raw[0] : raw;
  const cleaned = val.replace(/\+/g, ' ').trim().slice(0, 80);
  return cleaned.length > 0 ? cleaned : null;
}

function toAbsoluteUrl(url: string | null | undefined, baseUrl: string): string | null {
  if (!url || !url.trim()) return null;
  const clean = url.trim();
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${baseUrl}${clean.startsWith('/') ? clean : `/${clean}`}`;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const [{ slug }, sp, settings] = await Promise.all([
    params,
    searchParams,
    getSystemSettings().catch(() => null),
  ]);
  const guestName = sanitizeGuestParam(sp?.to || sp?.guest);
  const baseUrl = (settings?.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/$/, '');

  const invitation = await prisma.weddingInvitation.findUnique({
    where: { slug },
    select: {
      slug: true,
      templateId: true,
      groomName: true,
      brideName: true,
      coverImage: true,
      ceremonyDate: true,
      ceremonyTimeText: true,
      venueName: true,
      isPublished: true,
      isShowcase: true,
      allowIndex: true,
    },
  });

  if (!invitation || !invitation.isPublished) {
    return {
      title: 'Không Tìm Thấy Thiệp Cưới | PlusMoments',
      robots: { index: false, follow: false },
    };
  }

  const isIndexable = Boolean(invitation.isShowcase || invitation.allowIndex);
  const cleanCanonical = `${baseUrl}/thiep-cuoi/${invitation.slug}`;
  const absoluteCover = toAbsoluteUrl(invitation.coverImage, baseUrl);
  const tpl = resolveInvitationTemplate(invitation.templateId);

  if (isIndexable) {
    const seoTitle = `Mẫu Thiệp Cưới Online ${tpl.name} — ${tpl.seoStyleLabel} | PlusMoments`;
    const seoDesc = tpl.seoDescription;

    return {
      title: seoTitle,
      description: seoDesc,
      alternates: {
        canonical: cleanCanonical,
      },
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
      openGraph: {
        type: 'website',
        locale: 'vi_VN',
        siteName: 'PlusMoments — Wedding Pictures & Films',
        url: cleanCanonical,
        title: seoTitle,
        description: seoDesc,
        images: absoluteCover
          ? [
              {
                url: absoluteCover,
                alt: `Mẫu Thiệp Cưới Online ${tpl.name} — PlusMoments`,
              },
            ]
          : [],
      },
      twitter: {
        card: 'summary_large_image',
        title: seoTitle,
        description: seoDesc,
        images: absoluteCover ? [absoluteCover] : [],
      },
    };
  }

  // Private couple invitation: rich social preview for Zalo/Facebook sharing, strictly noindex for privacy
  const dateText =
    invitation.ceremonyTimeText ||
    new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(invitation.ceremonyDate));

  const greetingPrefix = guestName
    ? `Trân trọng kính mời ${guestName} đến chung vui cùng`
    : 'Trân trọng kính mời Quý khách đến chung vui cùng';

  const privateTitle = `Thiệp Mời Cưới: ${invitation.groomName} & ${invitation.brideName} | PlusMoments`;
  const privateDescription = `${greetingPrefix} ${invitation.groomName} & ${invitation.brideName} vào ngày ${dateText} tại ${invitation.venueName}.`;

  return {
    title: privateTitle,
    description: privateDescription,
    alternates: {
      canonical: cleanCanonical,
    },
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
      },
    },
    openGraph: {
      type: 'website',
      locale: 'vi_VN',
      siteName: 'PlusMoments — Wedding Pictures & Films',
      url: cleanCanonical,
      title: guestName
        ? `Thiệp Mời ${guestName} — Lễ Cưới ${invitation.groomName} & ${invitation.brideName}`
        : `Thiệp Mời Cưới: ${invitation.groomName} & ${invitation.brideName}`,
      description: privateDescription,
      images: absoluteCover ? [{ url: absoluteCover }] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: privateTitle,
      description: privateDescription,
      images: absoluteCover ? [absoluteCover] : [],
    },
  };
}

export default async function WeddingInvitationPublicPage({
  params,
  searchParams,
}: PageProps) {
  const [{ slug }, sp, settings] = await Promise.all([
    params,
    searchParams,
    getSystemSettings().catch(() => null),
  ]);
  const recipientName = sanitizeGuestParam(sp?.to || sp?.guest);
  const baseUrl = (settings?.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/$/, '');

  const invitation = await prisma.weddingInvitation.findUnique({
    where: { slug },
    include: {
      rsvps: {
        orderBy: { createdAt: 'desc' },
        take: 100,
      },
    },
  });

  if (!invitation || !invitation.isPublished) {
    notFound();
  }

  // Increment viewCount silently
  try {
    await prisma.weddingInvitation.update({
      where: { id: invitation.id },
      data: { viewCount: { increment: 1 } },
    });
  } catch {
    // Silent fail for view counters
  }

  const galleryImages = (
    Array.isArray(invitation.galleryImages) ? invitation.galleryImages : []
  ) as unknown as InvitationGalleryImage[];

  const isIndexable = Boolean(invitation.isShowcase || invitation.allowIndex);
  const tpl = resolveInvitationTemplate(invitation.templateId);
  const cleanCanonical = `${baseUrl}/thiep-cuoi/${invitation.slug}`;
  const absoluteCover = toAbsoluteUrl(invitation.coverImage, baseUrl);

  const jsonLd = isIndexable
    ? {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'Organization',
            '@id': `${baseUrl}/#organization`,
            name: 'PlusMoments — Wedding Pictures & Films',
            url: baseUrl,
            telephone: DEFAULT_PHONE_INTL,
            address: {
              '@type': 'PostalAddress',
              streetAddress: settings?.studioAddress || DEFAULT_STUDIO_ADDRESS,
              addressLocality: 'TP. Hồ Chí Minh',
              addressCountry: 'VN',
            },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Trang Chủ',
                item: baseUrl,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Thiệp Cưới Online',
                item: `${baseUrl}/thiep-cuoi-online`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: `Mẫu ${tpl.name}`,
                item: cleanCanonical,
              },
            ],
          },
          {
            '@type': 'CreativeWork',
            '@id': `${cleanCanonical}#creativework`,
            name: `Mẫu Thiệp Cưới Online ${tpl.name} — ${tpl.seoStyleLabel}`,
            headline: `Mẫu Thiệp Cưới Online ${tpl.name} | PlusMoments`,
            description: tpl.seoDescription,
            url: cleanCanonical,
            inLanguage: 'vi',
            genre: tpl.categoryLabel,
            dateModified: invitation.updatedAt.toISOString(),
            datePublished: invitation.createdAt.toISOString(),
            ...(absoluteCover ? { image: absoluteCover } : {}),
            creator: { '@id': `${baseUrl}/#organization` },
            publisher: { '@id': `${baseUrl}/#organization` },
          },
        ],
      }
    : null;

  const viewData = {
    id: invitation.id,
    slug: invitation.slug,
    templateId: invitation.templateId,
    themeColor: invitation.themeColor,
    fontFamily: invitation.fontFamily,
    groomName: invitation.groomName,
    brideName: invitation.brideName,
    groomParents: invitation.groomParents,
    brideParents: invitation.brideParents,
    groomImage: invitation.groomImage || null,
    brideImage: invitation.brideImage || null,
    groomBio: invitation.groomBio || null,
    brideBio: invitation.brideBio || null,
    ceremonyDate: invitation.ceremonyDate.toISOString(),
    ceremonyTimeText: invitation.ceremonyTimeText,
    venueName: invitation.venueName,
    venueAddress: invitation.venueAddress,
    googleMapsUrl: invitation.googleMapsUrl,
    storyTitle: invitation.storyTitle,
    storyText: invitation.storyText,
    coverImage: invitation.coverImage,
    galleryImages,
    musicPreset: invitation.musicPreset,
    musicUrl: invitation.musicUrl || null,
    bankQrImage: invitation.bankQrImage,
    bankInfoText: invitation.bankInfoText,
    bankId: invitation.bankId,
    bankAccount: invitation.bankAccount,
    bankOwner: invitation.bankOwner,
    brideBankId: invitation.brideBankId,
    brideBankAccount: invitation.brideBankAccount,
    brideBankOwner: invitation.brideBankOwner,
    brideBankQrImage: invitation.brideBankQrImage,
    giftAmount: invitation.giftAmount,
    giftMessage: invitation.giftMessage,
    isShowcase: invitation.isShowcase,
    allowIndex: invitation.allowIndex,
    rsvps: invitation.rsvps.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      attendance: r.attendance,
      guestCount: r.guestCount,
      side: r.side,
      wishMessage: r.wishMessage,
      createdAt: r.createdAt.toISOString(),
    })),
  };

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <WeddingInvitationView data={viewData} recipientName={recipientName} />
    </>
  );
}
