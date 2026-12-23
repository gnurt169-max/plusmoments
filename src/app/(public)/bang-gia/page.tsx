import React from 'react';
import type { Metadata } from 'next';
import {
  getCachedPackages,
  getCachedSystemSettings,
  getCachedPricingFaqs,
  getCachedTestimonials,
} from '@/lib/cached-queries';
import {
  PricingPackagesJsonLd,
  FaqJsonLd,
  BreadcrumbJsonLd,
  computeReviewStats,
  getValidProductImages,
} from '@/components/seo/JsonLdSchema';
import {
  BespokePricingAtelier,
  type AtelierFaqItem,
} from '@/components/pricing/BespokePricingAtelier';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import {
  extractPackageHighlights,
  extractPackageInclusions,
} from '@/lib/package-features';
import { buildZaloUrl } from '@/lib/constants/contact';

export const metadata: Metadata = {
  title: 'Gói Dịch Vụ Cưới Thiết Kế Riêng | Bespoke Atelier — PlusMoments',
  description:
    'Khám phá hồ sơ chi tiết các gói chụp ảnh cưới, phóng sự cưới và phim cưới điện ảnh tại PlusMoments Studio. Tùy biến linh hoạt theo lịch trình Lễ Gia Tiên, Tiệc Cưới Nhà Hàng và Destination Wedding — cam kết minh bạch ekip, không phát sinh chi phí ẩn.',
  alternates: {
    canonical: 'https://plusmoments.vn/bang-gia',
  },
  openGraph: {
    title: 'Gói Dịch Vụ Cưới Thiết Kế Riêng | Bespoke Atelier — PlusMoments',
    description:
      'Khám phá hồ sơ chi tiết các gói chụp ảnh cưới, phóng sự cưới và phim cưới điện ảnh tại PlusMoments Studio. Minh bạch ekip & hạng mục bàn giao.',
    url: 'https://plusmoments.vn/bang-gia',
    siteName: 'PlusMoments Wedding Pictures & Films',
    locale: 'vi_VN',
    type: 'website',
    images: [
      {
        url: 'https://plusmoments.vn/images/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Gói Dịch Vụ Cưới Thiết Kế Riêng | PlusMoments Studio',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Gói Dịch Vụ Cưới Thiết Kế Riêng | PlusMoments Studio',
    description:
      'Hồ sơ chi tiết các gói dịch vụ chụp ảnh & phim cưới cao cấp tại PlusMoments Studio.',
    images: ['https://plusmoments.vn/images/og-image.jpg'],
  },
};

export const revalidate = 60;

export default async function BangGiaPage() {
  const [packagesRaw, settings, faqsRaw, testimonials] = await Promise.all([
    getCachedPackages(),
    getCachedSystemSettings(),
    getCachedPricingFaqs(),
    getCachedTestimonials(),
  ]);

  const { aggregateRating, reviews } = computeReviewStats(testimonials);
  const baseUrl = (settings.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/+$/, '');
  const zaloUrl = buildZaloUrl(settings.zaloUrl, settings.zaloNumber || settings.hotline);

  const packages: PricingPackageData[] = packagesRaw.map((pkg) => {
    const coreHighlights = extractPackageHighlights(pkg);
    const fullInclusions = extractPackageInclusions(pkg);
    return {
      id: pkg.id,
      name: pkg.name,
      slug: pkg.slug,
      category: pkg.category,
      subtitle: pkg.subtitle,
      price: pkg.price !== null && pkg.price !== undefined ? Number(pkg.price) : 0,
      originalPrice:
        pkg.originalPrice !== null && pkg.originalPrice !== undefined
          ? Number(pkg.originalPrice)
          : null,
      unit: pkg.unit,
      coverImage: pkg.coverImage,
      demoImages: pkg.demoImages,
      highlightPoints: pkg.highlightPoints,
      inclusions: pkg.inclusions,
      deliverables: pkg.deliverables,
      isPopular: pkg.isPopular,
      isFeatured: pkg.isFeatured,
      highlights: coreHighlights,
      coreHighlights,
      inclusionsList: fullInclusions,
      features: fullInclusions,
      fullFeatures: fullInclusions,
      shortFeatures: coreHighlights,
      deliveryProcess: pkg.deliverables,
      blurDataUrl: (pkg as any).blurDataUrl || null,
      videoLinks: (pkg as any).videoLinks || null,
      albums: (pkg as any).albums || [],
      blogPosts: (pkg as any).blogPosts || [],
    };
  });

  // Dynamic FAQs from Database with SystemSetting JSON & Editorial fallback
  let faqs: AtelierFaqItem[] = faqsRaw.map((f) => ({
    question: f.question,
    answer: f.answer,
  }));

  if (faqs.length === 0 && (settings as any)?.pricingFaqs) {
    try {
      const parsed = Array.isArray((settings as any).pricingFaqs)
        ? (settings as any).pricingFaqs
        : JSON.parse((settings as any).pricingFaqs as string);
      if (Array.isArray(parsed)) {
        faqs = parsed
          .filter((item: any) => item && item.isActive !== false && item.question && item.answer)
          .map((item: any) => ({
            question: item.question.trim(),
            answer: item.answer.trim(),
          }));
      }
    } catch {
      faqs = [];
    }
  }

  // Strictly database-backed FAQs (empty state hides FAQ section cleanly — zero hardcoded fallback)

  const studioFallbackImage =
    (settings as any)?.heroImage ||
    settings.logoDarkUrl ||
    settings.logoLightUrl ||
    settings.defaultOgImage ||
    '/og-image.jpg';

  return (
    <>
      {/* Structured Schema Data */}
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: baseUrl },
          { name: 'Gói Dịch Vụ Cưới', item: `${baseUrl}/bang-gia` },
        ]}
      />
      <PricingPackagesJsonLd
        baseUrl={baseUrl}
        siteLogoOrBanner={studioFallbackImage}
        aggregateRating={aggregateRating}
        reviews={reviews}
        packages={packages.map((pkg) => {
          const validImages = getValidProductImages(
            {
              coverImage: pkg.coverImage,
              demoImages: pkg.demoImages,
            },
            studioFallbackImage,
            baseUrl
          );

          return {
            name: pkg.name,
            slug: pkg.slug,
            description:
              pkg.subtitle ||
              pkg.coreHighlights?.[0] ||
              `Gói dịch vụ chụp ảnh cưới cao cấp ${pkg.name} trọn gói tại PlusMoments Studio.`,
            price: pkg.price.toString(),
            url: `${baseUrl}/bang-gia#${pkg.slug}`,
            image: validImages,
          };
        })}
      />
      {faqs.length > 0 && <FaqJsonLd faqs={faqs} />}

      {/* BESPOKE FULL PRICING ATELIER EXPERIENCE */}
      <BespokePricingAtelier
        packages={packages}
        faqs={faqs}
        zaloUrl={zaloUrl}
      />
    </>
  );
}
