import React from 'react';
import Link from 'next/link';
import { headers } from 'next/headers';
import {
  getCachedSystemSettings,
  getCachedAlbums,
  getCachedPackages,
  getCachedBlogs,
} from '@/lib/cached-queries';
import { getAdminSession } from '@/lib/auth';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { VerticalFloatingContact } from '@/components/layout/VerticalFloatingContact';
import { AiWeddingConciergeWidget } from '@/components/ai/AiWeddingConciergeWidget';
import { ContactProvider } from '@/context/ContactContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { TrackingProvider } from '@/components/tracking/TrackingProvider';
import { ContentProtection } from '@/components/security/ContentProtection';
import { MaintenanceView } from '@/components/common/MaintenanceView';
import { LuxuryMotionProvider } from '@/components/motion/LuxuryMotionProvider';
import { AuthSessionProvider } from '@/components/providers/AuthSessionProvider';
import {
  DEFAULT_PHONE,
  DEFAULT_PHONE_DISPLAY,
  buildZaloUrl,
} from '@/lib/constants/contact';

export const dynamic = 'force-dynamic';

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers();
  const nonce = headerList.get('x-nonce') || undefined;
  const pathname = headerList.get('x-pathname') || '';
  const isInvitationGuestPage = /^\/thiep-cuoi\/[^\/]+$/.test(pathname) && pathname !== '/thiep-cuoi/tao-moi';

  const [settings, allAlbums, allPackages, allPosts] = await Promise.all([
    getCachedSystemSettings(),
    getCachedAlbums(),
    getCachedPackages(),
    getCachedBlogs(),
  ]);

  const activeAlbums = allAlbums.slice(0, 5).map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
  }));
  const activePackages = allPackages.slice(0, 5).map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
  }));
  const activePosts = allPosts.slice(0, 4).map((b) => ({
    id: b.id,
    title: b.title,
    slug: b.slug,
  }));
  const hasPublishedBlogs = (allPosts?.length ?? 0) > 0;

  let session = null;
  // If maintenance mode is ON and visitor is not an authenticated Admin, display Maintenance View
  if (settings.isMaintenanceMode) {
    session = await getAdminSession();
    if (!session) {
      return (
        <MaintenanceView
          notice={settings.maintenanceNotice}
          hotline={settings.hotline || DEFAULT_PHONE}
          hotlineDisplay={settings.hotlineDisplay || DEFAULT_PHONE_DISPLAY}
          zaloUrl={buildZaloUrl(settings.zaloUrl, settings.zaloNumber || settings.hotline)}
          brandNamePart1={settings.brandNamePart1}
          brandNamePart2={settings.brandNamePart2}
          brandSubtitle={settings.brandSubtitle}
        />
      );
    }
  }

  const resolvedHotline = settings.hotline || DEFAULT_PHONE;
  const resolvedHotlineDisplay = settings.hotlineDisplay || resolvedHotline || DEFAULT_PHONE_DISPLAY;
  const resolvedZaloPhone = settings.zaloNumber || resolvedHotline || DEFAULT_PHONE;
  const resolvedZaloUrl = buildZaloUrl(settings.zaloUrl, resolvedZaloPhone);

  return (
    <AuthSessionProvider>
    <ContactProvider
      initialContact={{
        hotline: resolvedHotline,
        hotlineDisplay: resolvedHotlineDisplay,
        zaloPhone: resolvedZaloPhone,
        zaloUrl: resolvedZaloUrl,
        messengerUrl: settings.messengerUrl || undefined,
        promoText: settings.promoText || undefined,
        address: settings.address || settings.studioAddress || undefined,
        email: settings.contactEmail || settings.email || undefined,
        openingHours: settings.workingHours || settings.openingHours || undefined,
        logoType: settings.logoType,
        brandNamePart1: settings.brandNamePart1,
        brandNamePart2: settings.brandNamePart2,
        brandSubtitle: settings.brandSubtitle,
        logoLightUrl: settings.logoLightUrl,
        logoDarkUrl: settings.logoDarkUrl,
        logoTextPrimary: settings.logoTextPrimary || 'PLUS MOMENTS',
        logoTextSecondary: settings.logoTextSecondary || 'LUXURY WEDDING STUDIO',
        logoFontFamily: settings.logoFontFamily || 'Playfair Display',
        logoFontSize: settings.logoFontSize ?? 24,
        logoFontWeight: settings.logoFontWeight || '600',
        logoLetterSpacing: settings.logoLetterSpacing || '0.15em',
        logoColorLight: settings.logoColorLight || '#1A1614',
        logoColorDark: settings.logoColorDark || '#F5F2EB',
        logoAccentColor: settings.logoAccentColor || '#C5A880',
        themePrimaryColor: settings.themePrimaryColor || '#C5A880',
        themeBgColor: settings.themeBgColor || '#0E0D0C',
        themeTextColor: settings.themeTextColor || '#EAE5D9',
        googleAdsPhoneConversionLabel: settings.googleAdsPhoneConversionLabel || undefined,
        googleAdsZaloConversionLabel: settings.googleAdsZaloConversionLabel || undefined,
        googleAdsMessengerConversionLabel: settings.googleAdsMessengerConversionLabel,
        googleAdsConversionLabel: settings.googleAdsConversionLabel,
        googleAdsConversionValue: settings.googleAdsConversionValue,
        redirectOnSubmit: settings.redirectOnSubmit,
        thankYouPageUrl: settings.thankYouPageUrl || '/cam-on',
      }}
    >
      {/* Centralized Ad & Analytics Tracking Scripts */}
      <TrackingProvider
        nonce={nonce}
        gtmId={settings.gtmId}
        googleAdsId={settings.googleAdsId}
        googleAnalyticsId={settings.googleAnalyticsId}
        ga4Id={settings.googleAnalyticsId}
        metaPixelId={settings.metaPixelId}
        tiktokPixelId={settings.tiktokPixelId}
        customHeadScript={settings.customHeadScript}
        customBodyScript={settings.customBodyScript}
      />

      <CartProvider>
        <WishlistProvider>
        <LuxuryMotionProvider>
        <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1C1917] selection:bg-champagne selection:text-charcoal-950 font-sans relative overflow-x-clip w-full max-w-full">
          {/* Invisible 40px Scroll Sentinel for Zero-Reflow IntersectionObserver Navbar */}
          <div
            id="scroll-sentinel"
            aria-hidden="true"
            className="absolute top-0 left-0 h-10 w-px pointer-events-none opacity-0"
          />

        {/* Multi-Layer Image & Copyright Protection */}
        <ContentProtection />

        {/* Maintenance Banner for Authenticated Admin Preview */}
        {settings.isMaintenanceMode && session && (
          <aside aria-label="Maintenance Alert" className="bg-amber-600 text-white text-xs font-medium py-2.5 px-4 sticky top-0 z-50 flex items-center justify-center gap-2 shadow-md">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-200 animate-ping inline-block" />
            <span>
              ⚡ <strong>Chế độ Bảo Trì đang BẬT:</strong> Khách vãng lai bị chặn truy cập. Bạn đang xem website dưới quyền Quản Trị ({session.fullName} - {session.role}).
            </span>
            <Link
              href="/admin/settings"
              className="ml-2 inline-flex items-center underline font-semibold hover:text-amber-100 transition-colors"
            >
              Cấu hình tắt bảo trì &rarr;
            </Link>
          </aside>
        )}

        {/* Global Navigation Header for Public Website (Hidden on Guest Invitation View) */}
        {!isInvitationGuestPage && (
          <Header
            hotlineDisplay={settings.hotlineDisplay}
            hotline={settings.hotline}
            hasPublishedBlogs={hasPublishedBlogs}
          />
        )}

        {/* Main Content Area */}
        <main id="main-content" className="flex-grow w-full">{children}</main>

        {/* Luxury Vertical Floating Action Bar & AI Wedding Concierge (Hidden on Guest Invitation View) */}
        {!isInvitationGuestPage && <VerticalFloatingContact />}
        {!isInvitationGuestPage && <AiWeddingConciergeWidget />}

          {/* Editorial Footer (Hidden on Guest Invitation View to keep pristine invitation experience) */}
          {!isInvitationGuestPage && (
            <Footer
              settings={settings}
              activeAlbums={activeAlbums}
              activePackages={activePackages}
              activePosts={activePosts}
              hasPublishedBlogs={hasPublishedBlogs}
            />
          )}

          {/* Mobile-only spacer so the thumb-zone concierge bar never covers footer content */}
          {!isInvitationGuestPage && (
            <div
              aria-hidden="true"
              className="md:hidden h-[calc(4.5rem+env(safe-area-inset-bottom))] bg-[#1C1917]"
            />
          )}
        </div>
      </LuxuryMotionProvider>
        </WishlistProvider>
      </CartProvider>
    </ContactProvider>
    </AuthSessionProvider>
  );
}
