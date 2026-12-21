import React from 'react';
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import {
  getCachedSystemSettings,
  getCachedHomePageConfig,
  getCachedAlbums,
  getCachedPackages,
  getCachedTestimonials,
  getCachedBlogs,
} from '@/lib/cached-queries';
import {
  CinematicHeroBanner,
  type HeroFloatingAlbum,
} from '@/components/home/CinematicHeroBanner';
import { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import {
  PricingPackagesJsonLd,
  computeReviewStats,
  getValidProductImages,
} from '@/components/seo/JsonLdSchema';
import {
  extractPackageHighlights,
  extractPackageInclusions,
} from '@/lib/package-features';
import { toAbsoluteUrl } from '@/lib/utils';
import { EditorialReveal } from '@/components/ui/EditorialReveal';
import { BrandPhilosophySection } from '@/components/motion/LuxuryPrimitives';
import { prisma } from '@/lib/prisma';
import { SeasonalEventBanner } from '@/components/home/SeasonalEventBanner';

// TRÌ HOÃN HYDRATION CÁC SECTION NẰM DƯỚI TRANG CHỦ (BELOW-THE-FOLD)
// Tách JS của Bảng giá & Modal chi tiết bên dưới trang chủ thành chunk riêng
const PricingSection = dynamic(
  () => import('@/components/home/PricingSection'),
  { ssr: true }
);

// Tách JS của Cẩm nang cưới (Blog Preview) thành chunk riêng
const FeaturedBlogSection = dynamic(
  () => import('@/components/home/FeaturedBlogSection').then((mod) => mod.FeaturedBlogSection),
  { ssr: true }
);

// Tách JS của Đánh giá khách hàng (Testimonials) thành chunk riêng
const TestimonialsSection = dynamic(
  () => import('@/components/home/TestimonialsSection').then((mod) => mod.TestimonialsSection),
  { ssr: true }
);

// Tách CSS và JS của biểu mẫu tư vấn ở cuối trang thành chunk riêng
const ConsultationForm = dynamic(
  () => import('@/components/home/ConsultationForm').then((mod) => mod.ConsultationForm),
  {
    ssr: false,
    loading: () => (
      <div className="h-48 flex items-center justify-center text-xs text-stone-600">
        Đang tải biểu mẫu tư vấn...
      </div>
    ),
  }
);

export const revalidate = 60; // ISR cache revalidation every 60s

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCachedSystemSettings();
  const baseUrl = settings.canonicalBaseUrl || 'https://plusmoments.vn';
  const ogImageUrl = toAbsoluteUrl(settings.defaultOgImage, baseUrl);

  return {
    alternates: {
      canonical: baseUrl,
    },
    openGraph: {
      title: settings.defaultMetaTitle,
      description: settings.defaultMetaDescription,
      url: baseUrl,
      siteName: settings.siteName,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${settings.siteName} Wedding Photography`,
        },
      ],
      locale: 'vi_VN',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: settings.defaultMetaTitle,
      description: settings.defaultMetaDescription,
      images: [ogImageUrl],
    },
  };
}

export default async function HomePage() {
  const [
    settings,
    homeConfig,
    allAlbumsRaw,
    allPackagesRaw,
    testimonials,
    allBlogsRaw,
    activeVoucher,
  ] = await Promise.all([
    getCachedSystemSettings(),
    getCachedHomePageConfig(),
    getCachedAlbums(),
    getCachedPackages(),
    getCachedTestimonials(),
    getCachedBlogs(),
    prisma.voucher
      .findFirst({
        where: { isActive: true, endDate: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
        select: {
          code: true,
          description: true,
          discountType: true,
          discountValue: true,
          endDate: true,
        },
      })
      .catch(() => null),
  ]);

  const totalPackagesCount = (allPackagesRaw || []).length;
  const featuredPostsRaw = (allBlogsRaw || []).slice(0, 3);

  const featuredPosts = (featuredPostsRaw || []).map((post) => ({
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.summary,
    summary: post.summary,
    coverImage: post.coverImage,
    category: post.category,
    readingMinutes: post.readingMinutes,
    createdAt: post.createdAt,
  }));

  // Kết nối trực tiếp các Album nổi bật/đã xuất bản từ PostgreSQL cho ảnh lơ lửng trên Hero
  // Mỗi ảnh lơ lửng dẫn thẳng tới /bo-suu-tap/[slug]
  const floatingAlbums: HeroFloatingAlbum[] = [];
  for (const album of allAlbumsRaw || []) {
    if (floatingAlbums.length >= 8) break;
    const cover =
      (typeof album.coverImage === 'string' && album.coverImage.trim()) ||
      (typeof album.media?.[0]?.url === 'string' && album.media[0].url.trim()) ||
      '';
    if (!album.slug || !cover) continue;
    floatingAlbums.push({
      id: album.id,
      slug: album.slug,
      title: album.title,
      coupleNames: album.coupleNames || null,
      coverImage: cover,
    });
  }

  // 2. Packages list
  const packages = allPackagesRaw;

  // Safe Stats Fallback
  let statsList: { label: string; value: string }[] = [];
  try {
    statsList = JSON.parse(
      homeConfig?.statsJson ||
        '[{"label":"Cặp Đôi Hạnh Phúc","value":"500+"},{"label":"Váy Cưới Cao Cấp","value":"100%"},{"label":"Đánh Giá Tuyệt Đối","value":"5.0 ★"}]'
    );
  } catch {
    statsList = [
      { label: 'Cặp Đôi Hạnh Phúc', value: '500+' },
      { label: 'Váy Cưới Cao Cấp', value: '100%' },
      { label: 'Đánh Giá Tuyệt Đối', value: '5.0 ★' },
    ];
  }

  const heroBadge = homeConfig?.heroBadge || 'BESPOKE WEDDING PHOTOGRAPHY & CINEMA';
  const heroTitle = homeConfig?.heroTitle || 'Nơi Tình Yêu Trở Thành Tác Phẩm Nghệ Thuật';
  const heroSubtitle =
    homeConfig?.heroSubtitle ||
    'PlusMoments không đơn thuần chụp lại những tư thế, chúng tôi lưu giữ ánh nhìn say đắm, những cái ôm siết chặt và rung cảm thuần khiết nhất của hai bạn trong từng khung hình điện ảnh.';
  // Trích xuất ảnh bìa/ảnh đầu tiên từ album làm nền mặc định nếu Admin chưa chọn banner riêng
  const firstAlbumImage = (allAlbumsRaw || [])
    .map((a) => {
      const cover = typeof a.coverImage === 'string' && a.coverImage.trim() ? a.coverImage.trim() : null;
      const photo = a.media?.[0]?.url;
      return cover || photo;
    })
    .find((url): url is string => Boolean(url && url.trim())) || '/og-image.jpg';

  // Single Source of Truth: Ưu tiên ảnh heroBanner chính từ cấu hình Admin, nếu chưa cấu hình thì lấy ảnh đầu tiên
  const heroBannerClean = (
    homeConfig?.heroBannerImage ||
    (homeConfig as any)?.heroBanner ||
    (homeConfig as any)?.heroBannerUrl ||
    firstAlbumImage
  ).trim();

  // Chỉ tạo slides từ heroBanner chính xác
  const heroSlides = heroBannerClean ? [heroBannerClean] : [firstAlbumImage];

  const formattedPackages: PricingPackageData[] = packages.map((pkg) => {
    const coreHighlights = extractPackageHighlights(pkg);
    const fullInclusions = extractPackageInclusions(pkg);
    return {
      id: pkg.id,
      name: pkg.name,
      slug: pkg.slug,
      category: pkg.category,
      subtitle: pkg.subtitle,
      price: pkg.price !== null && pkg.price !== undefined ? Number(pkg.price) : 0,
      originalPrice: pkg.originalPrice !== null && pkg.originalPrice !== undefined ? Number(pkg.originalPrice) : null,
      unit: pkg.unit,
      coverImage: pkg.coverImage,
      demoImages: pkg.demoImages,
      highlightPoints: pkg.highlightPoints,
      inclusions: pkg.inclusions,
      deliverables: pkg.deliverables,
      isPopular: pkg.isPopular,
      isFeatured: pkg.isFeatured,
      highlights: coreHighlights,
      coreHighlights: coreHighlights,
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

  const baseUrl = settings.canonicalBaseUrl || 'https://plusmoments.vn';
  const { aggregateRating, reviews } = computeReviewStats(testimonials);
  const studioFallbackImage =
    heroBannerClean ||
    settings.logoDarkUrl ||
    settings.logoLightUrl ||
    settings.defaultOgImage ||
    '/og-image.jpg';

  return (
    <>
      {/* Structured Schema Data for Packages */}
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
              extractPackageHighlights(pkg)?.[0] ||
              `Gói dịch vụ chụp ảnh cưới cao cấp ${pkg.name} trọn gói tại PlusMoments Studio.`,
            price: Number(pkg.price).toString(),
            url: `${baseUrl}/bang-gia#${pkg.slug}`,
            image: validImages,
          };
        })}
      />

      {/* =========================================================================
          CINEMATIC MULTI-SLIDE IMMERSIVE HERO BANNER WITH INTERACTIVE ALBUM LINKS
      ========================================================================= */}
      <CinematicHeroBanner
        heroBanner={heroBannerClean}
        heroBadge={heroBadge}
        heroTitle={heroTitle}
        heroSubtitle={heroSubtitle}
        slides={heroSlides}
        stats={statsList}
        floatingAlbums={floatingAlbums}
      />

      {/* =========================================================================
          MAIN PAGE CONTENT SECTIONS (MANIFESTO, PRICING, BLOG, TESTIMONIALS, CONSULTATION)
      ========================================================================= */}
      <div id="explore-content" className="overflow-hidden">
        {/* =========================================================================
            1. BRAND MANIFESTO (WARM SAND #F3EDE4 LAYERED SURFACE)
        ========================================================================= */}
        <BrandPhilosophySection stats={statsList} brandBio={settings.brandBio} />

      {/* =========================================================================
          2. SEASONAL EVENT SHOWCASE & BESPOKE PACKAGES (SOFT CHAMPAGNE #EFE7DB)
      ========================================================================= */}
      <EditorialReveal as="section" className="bg-[#EFE7DB]/70 text-[#1C1917] py-24 md:py-32 px-4 sm:px-6 lg:px-8 relative overflow-hidden border-b border-[#A68256]/22">
        {activeVoucher && (
          <SeasonalEventBanner
            voucher={{
              code: activeVoucher.code,
              description: activeVoucher.description,
              discountType: activeVoucher.discountType,
              discountValue: activeVoucher.discountValue,
              endDate: activeVoucher.endDate.toISOString(),
            }}
          />
        )}
        <div className="max-w-[1600px] mx-auto">
          <PricingSection
            packages={formattedPackages}
            totalPackagesCount={totalPackagesCount}
            title="Dịch Vụ Cưới Thiết Kế Riêng"
            subtitle="Mỗi câu chuyện tình yêu là một tác phẩm độc bản. Toàn bộ gói dịch vụ được tùy biến linh hoạt theo phong cách và lịch trình riêng của hai bạn."
            badge="BESPOKE WEDDING COLLECTIONS"
            darkTheme={false}
            isSummary={true}
          />

          <div className="text-center mt-12 text-xs text-[#57534E] font-light">
            * Cần thiết kế lịch trình riêng hoặc chụp ngoại cảnh dài ngày? Liên hệ trực tiếp chuyên viên PlusMoments để được tư vấn tận tâm.
          </div>
        </div>
      </EditorialReveal>

      {/* =========================================================================
          4. FEATURED BLOG & WEDDING JOURNAL (WARM SILK #FAF7F2)
      ========================================================================= */}
      {featuredPosts.length > 0 && (
        <EditorialReveal as="div" className="py-24 md:py-32">
          <FeaturedBlogSection posts={featuredPosts} />
        </EditorialReveal>
      )}

      {/* =========================================================================
          5. LOVE LETTERS / TESTIMONIALS (WARM SAND #F3EDE4 LAYERED SURFACE)
      ========================================================================= */}
      {(homeConfig?.showTestimonials ?? true) && testimonials.length > 0 && (
        <EditorialReveal as="div" className="bg-[#F3EDE4]/85 border-y border-[#A68256]/22 py-24 md:py-32">
          <TestimonialsSection
            testimonials={testimonials}
            title={homeConfig?.testimonialsTitle}
            subtitle={homeConfig?.testimonialsSubtitle}
          />
        </EditorialReveal>
      )}

      {/* =========================================================================
          6. PRIVATE BESPOKE CONSULTATION SECTION (#tu-van)
      ========================================================================= */}
      <EditorialReveal
        as="section"
        id="tu-van"
        className="py-24 md:py-32 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-28"
      >
        <div className="bg-[#FDFBF7] border border-[#A68256]/25 rounded-2xl p-8 sm:p-14 shadow-[0_14px_45px_rgba(28,25,23,0.04)] relative overflow-hidden">
          <div className="max-w-2xl mx-auto text-center space-y-3.5 mb-10">
            <div className="inline-flex items-center gap-2 text-[11px] font-sans uppercase tracking-[0.22em] text-[#A68256] font-medium">
              <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>Private Consultation</span>
              <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
            </div>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal leading-[1.12] text-[#1C1917]">
              Đặt Lịch Tư Vấn <em className="italic text-[#A68256]">Concept Riêng</em>
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] font-light leading-[1.75] max-w-[65ch] mx-auto">
              Chia sẻ mong muốn và ngày trọng đại của hai bạn để đội ngũ PlusMoments đồng hành lên ý tưởng concept, chọn phục trang và lịch trình chụp ảnh trọn vẹn nhất.
            </p>
          </div>

          <div className="max-w-2xl mx-auto">
            <ConsultationForm />
          </div>
        </div>
      </EditorialReveal>
      </div>
    </>
  );
}
