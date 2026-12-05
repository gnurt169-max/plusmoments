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

const DEFAULT_ATELIER_FAQS: AtelierFaqItem[] = [
  {
    question: 'Dâu rể nên đặt lịch chụp ảnh và quay phim cưới trước bao lâu?',
    answer:
      'Để chủ động giữ ekip chính và khung ngày đẹp (đặc biệt các ngày cuối tuần hoặc mùa cưới cao điểm tháng 9 – tháng 3), hai bạn nên đặt lịch trước từ 1 đến 3 tháng. Với các lịch trình gấp hơn, PlusMoments vẫn luôn kiểm tra nhanh lịch ekip và hỗ trợ sắp xếp chu đáo nhất.',
  },
  {
    question: 'PlusMoments có nhận chụp phóng sự cưới và quay phim ngoại tỉnh hoặc Destination Wedding không?',
    answer:
      'Có. Ekip PlusMoments thường xuyên tác nghiệp tại TP.HCM, các tỉnh miền Tây, miền Đông, Đà Lạt, Phú Quốc, Nha Trang và các điểm đến du lịch cưới. Mọi chi phí di chuyển – lưu trú (nếu có) đều được thống nhất minh bạch ngay từ đầu, cam kết không phát sinh chi phí ẩn.',
  },
  {
    question: 'Có thể tùy chỉnh thêm máy chụp phóng sự hoặc máy quay phim theo quy mô khách mời không?',
    answer:
      'Hoàn toàn được. Tùy vào số lượng bàn tiệc (ví dụ từ 20 bàn, 40 bàn hay tổ chức song song lễ gia tiên hai nhà), chuyên viên PlusMoments sẽ tư vấn bố trí thêm máy chụp phóng sự, máy quay 4K hoặc Flycam để đảm bảo không bỏ lỡ bất kỳ khoảnh khắc nào của gia đình và quan khách.',
  },
  {
    question: 'Sau ngày cưới bao lâu thì nhận được ảnh chỉnh màu, phim cưới và Photobook?',
    answer:
      'Trong vòng 24 – 48 giờ sau lễ cưới, ekip sẽ gửi trước bộ ảnh chọn lọc nhanh để hai bạn chia sẻ niềm vui cùng người thân. Toàn bộ ảnh hậu kỳ màu điện ảnh và phim cưới hoàn thiện được bàn giao trong khoảng 10 – 15 ngày làm việc; Photobook in thủ công hoàn thiện sau 7 – 10 ngày kể từ lúc dâu rể duyệt layout.',
  },
  {
    question: 'Dâu rể có được bàn giao toàn bộ file ảnh gốc và lưu trữ dài lâu không?',
    answer:
      'Có. 100% gói dịch vụ tại PlusMoments đều bàn giao đầy đủ file gốc chất lượng cao cùng toàn bộ file đã chỉnh màu. Ngoài ra, dữ liệu của cặp đôi được sao lưu an toàn trên hệ thống lưu trữ dự phòng và cổng xem/chọn ảnh riêng tư trực tuyến.',
  },
];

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
  const zaloUrl = settings.zaloUrl || 'https://zalo.me/0901577993';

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

  if (faqs.length === 0) {
    faqs = DEFAULT_ATELIER_FAQS;
  }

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
