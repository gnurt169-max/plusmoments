import React from 'react';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { WeddingInvitationView } from '@/components/invitations/WeddingInvitationView';
import { InvitationGalleryImage } from '@/lib/invitations/templates';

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

export async function generateMetadata({ params, searchParams }: PageProps) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const guestName = sanitizeGuestParam(sp?.to || sp?.guest);

  const invitation = await prisma.weddingInvitation.findUnique({
    where: { slug },
    select: {
      groomName: true,
      brideName: true,
      coverImage: true,
      ceremonyDate: true,
      ceremonyTimeText: true,
      venueName: true,
    },
  });

  if (!invitation) {
    return {
      title: 'Không Tìm Thấy Thiệp Cưới | PlusMoments',
    };
  }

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

  return {
    title: `Thiệp Mời Cưới: ${invitation.groomName} & ${invitation.brideName} | PlusMoments`,
    description: `${greetingPrefix} ${invitation.groomName} & ${invitation.brideName} vào ngày ${dateText} tại ${invitation.venueName}.`,
    openGraph: {
      title: guestName
        ? `Thiệp Mời ${guestName} — Lễ Cưới ${invitation.groomName} & ${invitation.brideName}`
        : `Thiệp Mời Cưới: ${invitation.groomName} & ${invitation.brideName}`,
      description: `${greetingPrefix} ${invitation.groomName} & ${invitation.brideName} vào ngày ${dateText} tại ${invitation.venueName}.`,
      images: invitation.coverImage ? [{ url: invitation.coverImage }] : [],
    },
  };
}

export default async function WeddingInvitationPublicPage({
  params,
  searchParams,
}: PageProps) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const recipientName = sanitizeGuestParam(sp?.to || sp?.guest);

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

  return <WeddingInvitationView data={viewData} recipientName={recipientName} />;
}
