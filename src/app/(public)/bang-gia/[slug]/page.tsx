import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import {
  extractPackageHighlights,
  extractPackageInclusions,
} from '@/lib/package-features';
import {
  PackageDetailClient,
  type PackageDetailItem,
} from '@/components/pricing/PackageDetailClient';

export const revalidate = 60;

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const pkg = await prisma.servicePackage.findUnique({
    where: { slug: params.slug },
    select: { name: true, subtitle: true, coverImage: true },
  });

  if (!pkg) {
    return { title: 'Không tìm thấy gói dịch vụ | PlusMoments' };
  }

  return {
    title: `Gói Dịch Vụ ${pkg.name} | PlusMoments Studio`,
    description:
      pkg.subtitle || `Khám phá chi tiết hạng mục, hình ảnh và đánh giá gói dịch vụ cưới ${pkg.name} tại PlusMoments Studio.`,
  };
}

export default async function PackageDetailPage({ params }: PageProps) {
  const pkgRaw = await prisma.servicePackage.findUnique({
    where: { slug: params.slug },
    include: {
      reviews: {
        where: { isApproved: true },
        orderBy: { createdAt: 'desc' },
        take: 30,
      },
    },
  });

  if (!pkgRaw || !pkgRaw.published) {
    notFound();
  }

  const relatedRaw = await prisma.servicePackage.findMany({
    where: { published: true, id: { not: pkgRaw.id } },
    orderBy: { orderIndex: 'asc' },
    take: 3,
  });

  const toItem = (p: any): PackageDetailItem => {
    const combined = Array.from(
      new Set([...extractPackageHighlights(p), ...extractPackageInclusions(p)])
    );
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      category: p.category,
      subtitle: p.subtitle,
      price: p.price !== null && p.price !== undefined ? Number(p.price) : 0,
      originalPrice:
        p.originalPrice !== null && p.originalPrice !== undefined
          ? Number(p.originalPrice)
          : null,
      unit: p.unit || 'trọn gói',
      coverImage: p.coverImage || '',
      deliverablesList: combined,
    };
  };

  const pkg = toItem(pkgRaw);
  const relatedPackages = relatedRaw.map(toItem);
  const initialReviews = pkgRaw.reviews.map((r) => ({
    id: r.id,
    authorName: r.authorName,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <PackageDetailClient
      pkg={pkg}
      relatedPackages={relatedPackages}
      initialReviews={initialReviews}
    />
  );
}
