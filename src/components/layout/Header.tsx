'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useSession, signOut } from 'next-auth/react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Phone, MapPin, ArrowRight, ArrowUpRight, ShoppingBag, ChevronDown } from 'lucide-react';
import { useContact } from '@/context/ContactContext';
import { useCart } from '@/context/CartContext';
import { BrandLogo } from '@/components/common/BrandLogo';
import { trackHotlineClick, trackZaloClick } from '@/lib/tracking';
import { ChampagneScrollProgress, MagneticWrap } from '@/components/motion/LuxuryPrimitives';

// Tách biệt hoàn toàn JS & CSS của Modal tư vấn khỏi thanh Header Above-the-fold
const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

interface HeaderProps {
  hotlineDisplay?: string;
  hotline?: string;
  hasPublishedBlogs?: boolean;
}

export function Header(props: HeaderProps) {
  const { contact } = useContact();
  const { totalCount: cartCount } = useCart();
  const hotlineDisplay = contact.hotlineDisplay || props.hotlineDisplay || '0901 577 993';
  const hotline = contact.hotline || props.hotline || '0901577993';
  const hasPublishedBlogs = props.hasPublishedBlogs ?? false;
  const cleanPhone = hotline.replace(/[^0-9]/g, '');
  const zaloUrl = contact.zaloUrl || `https://zalo.me/${cleanPhone}`;
  const studioAddress = contact.address || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';

  const { data: authSession } = useSession();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isConsultModalOpen, setIsConsultModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const pathname = usePathname();
  const isHomePage = pathname === '/';
  const isInvitationGuestPage = /^\/thiep-cuoi\/[^\/]+$/.test(pathname || '') && pathname !== '/thiep-cuoi/tao-moi';

  if (isInvitationGuestPage) return null;

  // Xác định màu điểm nhấn thương hiệu theo tỷ lệ tương phản WCAG 2.1 AA (>= 4.5:1):
  // Khi Header ở trạng thái nền sáng (trang con, hoặc khi người dùng đã cuộn trang isScrolled === true):
  // dùng màu vàng đồng đậm #856740 (tỷ lệ tương phản 5.12:1 trên #FAF8F5 và 5.41:1 trên #FFFFFF).
  // Chỉ dùng #C5A880 khi Header đang ở chế độ trong suốt đè lên ảnh Hero tối màu ở đầu trang chủ (isHomePage && !isScrolled).
  const isTransparentHero = isHomePage && !isScrolled;
  const brandAccentColor = isTransparentHero ? '#C5A880' : '#856740';

  // Sử dụng IntersectionObserver theo dõi mốc sentinel thay cho scroll listener
  // Triệt tiêu 100% Forced Reflow do không bao giờ đọc window.scrollY đồng bộ
  useEffect(() => {
    const sentinel = document.getElementById('scroll-sentinel');
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsScrolled(!entry.isIntersecting);
      },
      { threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Prevent background scroll only when mobile full-screen drawer is opened
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileMenuOpen]);

  // Close user dropdown on outside click or Escape key
  useEffect(() => {
    if (!userMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen]);

  const baseNavLinks = [
    { name: 'Bộ Sưu Tập', href: '/bo-suu-tap' },
    { name: 'Gói Dịch Vụ', href: '/bang-gia' },
    ...(hasPublishedBlogs ? [{ name: 'Cẩm Nang Cưới', href: '/blog' }] : []),
    { name: 'Thiệp Cưới Online', href: '/thiep-cuoi' },
    { name: 'Liên Hệ', href: '/lien-he' },
  ];

  const navLinks = baseNavLinks.map((link, index) => ({
    ...link,
    num: `0${index + 1}`,
  }));

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] h-16 lg:h-20 flex items-center ${
          isTransparentHero
            ? 'bg-gradient-to-b from-[#14110F]/65 via-[#14110F]/25 to-transparent border-b border-transparent lg:py-4'
            : 'bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#A68256]/20 shadow-[0_8px_30px_rgba(28,25,23,0.06)] lg:py-3'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          {/* DESKTOP LAYOUT (Hidden on mobile) */}
          <div className="hidden lg:flex items-center justify-between min-h-[52px]">
            {/* 1. Khối Trái (Logo) */}
            <div className="shrink-0 mr-4 xl:mr-8">
              <Link href="/" className="inline-block hover:opacity-85 transition-opacity outline-none border-0 select-none">
                <BrandLogo
                  variant={isTransparentHero ? 'light' : 'dark'}
                  logoAccentColor={brandAccentColor}
                />
              </Link>
            </div>

            {/* 2. Khối Giữa (Navigation Links): Gạch chân vàng đồng mở rộng từ tâm */}
            <nav className="flex-1 flex items-center justify-center gap-3.5 xl:gap-7" aria-label="Menu chính">
              {navLinks.map((link) => {
                const isActiveRoute =
                  pathname === link.href || (link.href !== '/' && pathname?.startsWith(`${link.href}/`));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`whitespace-nowrap text-[11px] xl:text-[12px] tracking-[0.1em] xl:tracking-[0.14em] uppercase font-medium transition-colors duration-300 relative py-1.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 rounded-sm ${
                      isTransparentHero
                        ? isActiveRoute
                          ? 'text-[#E5C585]'
                          : 'text-stone-100/95 hover:text-[#E5C585]'
                        : isActiveRoute
                        ? 'text-[#856740]'
                        : 'text-[#1C1917]/80 hover:text-[#A68256]'
                    }`}
                  >
                    {link.name}
                    <span
                      className={`absolute bottom-0 left-0 right-0 h-[1.5px] origin-center transition-transform duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isTransparentHero ? 'bg-[#E5C585]' : 'bg-[#A68256]'
                      } ${isActiveRoute ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`}
                    />
                  </Link>
                );
              })}
            </nav>

            {/* 3. Khối Phải (Giỏ dịch vụ + Tài khoản + Hotline + Nút CTA Magnetic Champagne) */}
            <div className="shrink-0 flex items-center gap-2.5 xl:gap-4 ml-4 xl:ml-6">
              <Link
                href="/checkout"
                aria-label={`Giỏ dịch vụ (${cartCount})`}
                title="Giỏ dịch vụ & Đặt lịch"
                className={`relative w-9 h-9 rounded-full inline-flex items-center justify-center border transition-colors ${
                  isTransparentHero
                    ? 'border-white/25 text-stone-100 hover:border-[#E5C585] hover:text-[#E5C585]'
                    : 'border-[#A68256]/30 text-[#1C1917] hover:border-[#A68256] hover:text-[#A68256]'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] font-mono font-semibold flex items-center justify-center shadow-sm">
                    {cartCount}
                  </span>
                )}
              </Link>

              {authSession?.user ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    className={`h-9 pl-1.5 pr-2.5 rounded-full inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                      isTransparentHero
                        ? 'border-white/30 bg-white/10 text-stone-100 hover:border-[#E5C585]'
                        : 'border-[#A68256]/35 bg-white/80 text-[#1C1917] hover:border-[#A68256]'
                    }`}
                  >
                    {authSession.user.image ? (
                      <img
                        src={authSession.user.image}
                        alt={authSession.user.name || 'Avatar'}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span className="w-6 h-6 rounded-full bg-[#A68256] text-[#FAF7F2] text-[11px] font-semibold inline-flex items-center justify-center shrink-0">
                        {(authSession.user.name || authSession.user.email || 'U')
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                    )}
                    <span className="text-xs font-medium max-w-[100px] truncate">
                      {authSession.user.name || authSession.user.email?.split('@')[0] || 'Tài khoản'}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" aria-hidden="true" />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-52 rounded-xl bg-[#FDFBF7] border border-[#A68256]/25 shadow-[0_12px_32px_rgba(28,25,23,0.12)] py-1.5 z-50 text-[#1C1917]"
                    >
                      <div className="px-3.5 py-2 border-b border-[#A68256]/15">
                        <p className="text-xs font-medium truncate">
                          {authSession.user.name || 'Người dùng'}
                        </p>
                        <p className="text-[11px] text-[#78716C] truncate">
                          {authSession.user.email}
                        </p>
                      </div>
                      <Link
                        href="/tai-khoan"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                        className="block px-3.5 py-2 text-xs text-[#1C1917] hover:bg-[#F3EDE4] transition-colors"
                      >
                        Thông tin cá nhân
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setUserMenuOpen(false);
                          signOut({ callbackUrl: '/' });
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        Đăng xuất
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/login"
                  className={`h-9 px-3.5 rounded-full inline-flex items-center justify-center border text-[11px] uppercase tracking-[0.12em] font-medium whitespace-nowrap transition-colors ${
                    isTransparentHero
                      ? 'border-white/30 text-stone-100 hover:border-[#E5C585] hover:text-[#E5C585]'
                      : 'border-[#A68256]/35 text-[#1C1917] hover:border-[#A68256] hover:text-[#A68256]'
                  }`}
                >
                  Đăng nhập
                </Link>
              )}

              <a
                href={`tel:${cleanPhone}`}
                onClick={() => trackHotlineClick(cleanPhone, 'header_desktop', contact.googleAdsPhoneConversionLabel)}
                className={`hidden xl:flex items-center gap-1.5 whitespace-nowrap text-[13px] font-mono font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 rounded-md px-1.5 py-1 ${
                  isTransparentHero
                    ? 'text-stone-100 hover:text-[#E5C585]'
                    : 'text-[#1C1917]/85 hover:text-[#A68256]'
                }`}
              >
                <Phone className={`w-3.5 h-3.5 shrink-0 ${isTransparentHero ? 'text-[#E5C585]' : 'text-[#A68256]'}`} />
                <span>{hotlineDisplay}</span>
              </a>

              <MagneticWrap maxOffset={4}>
                <button
                  type="button"
                  onClick={() => setIsConsultModalOpen(true)}
                  className={`luxury-cta-shimmer whitespace-nowrap h-9 xl:h-10 px-4 xl:px-5 rounded-full inline-flex items-center gap-1.5 text-[10px] xl:text-[11px] font-semibold tracking-[0.12em] xl:tracking-[0.14em] uppercase transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 ${
                    isTransparentHero
                      ? 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] border border-[#D4B996]/60 shadow-[0_8px_24px_rgba(166,130,86,0.35)]'
                      : 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] border border-[#D4B996]/50 shadow-[0_6px_20px_rgba(166,130,86,0.22)]'
                  }`}
                >
                  <span>Tư Vấn Concept</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#FAF7F2]/90 shrink-0" aria-hidden="true" />
                </button>
              </MagneticWrap>
            </div>
          </div>

          {/* MOBILE & TABLET TOP BAR (< lg): 3-Point Balanced Couture Layout */}
          <div className="flex lg:hidden items-center justify-between relative h-16">
            {/* Left: Asymmetric 2-Line Editorial Menu Button (44x44 touch target) */}
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileMenuOpen}
              aria-controls="pm-mobile-drawer"
              onClick={() => setMobileMenuOpen(true)}
              className={`relative z-10 w-11 h-11 -ml-2 pl-2 inline-flex flex-col items-start justify-center gap-[7px] rounded-full active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 ${
                isTransparentHero ? 'text-[#FAF7F2]' : 'text-[#1C1917]'
              }`}
            >
              <span className="block w-[22px] h-[1.5px] rounded-full bg-current" aria-hidden="true" />
              <span className="block w-[14px] h-[1.5px] rounded-full bg-current" aria-hidden="true" />
            </button>

            {/* Center: Brand Logo (Absolute Optical Center) */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center max-w-[60vw]">
              <Link href="/" className="inline-block hover:opacity-85 transition-opacity outline-none border-0 select-none">
                <BrandLogo
                  variant={isTransparentHero ? 'light' : 'dark'}
                  logoAccentColor={brandAccentColor}
                />
              </Link>
            </div>

            {/* Right: Slim Champagne "Tư Vấn" Thumb Button */}
            <button
              type="button"
              onClick={() => setIsConsultModalOpen(true)}
              aria-label="Mở form tư vấn concept cưới"
              className={`relative z-10 -mr-1 min-h-[44px] min-w-[44px] px-2 inline-flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 rounded-full ${
                isTransparentHero ? 'text-[#E5C585]' : 'text-[#856740]'
              }`}
            >
              <Phone className="w-3.5 h-3.5 stroke-[1.75]" aria-hidden="true" />
              <span className="hidden min-[380px]:inline">Tư Vấn</span>
            </button>
          </div>
        </div>

        {/* 2px Champagne Gold Scroll Progress Bar */}
        <ChampagneScrollProgress />
      </header>

      {/* =========================================================================
          FULLSCREEN CINEMATIC MOBILE DRAWER (Mobile-First Experience)
      ========================================================================= */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="pm-mobile-drawer"
            key="pm-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menu điều hướng PlusMoments"
            data-lenis-prevent
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.45, ease: LUXURY_EASE }}
            className="lg:hidden fixed inset-0 z-50 h-[100dvh] bg-[#FAF7F2] text-[#1C1917] flex flex-col select-none overflow-y-auto overscroll-contain"
          >
            {/* Drawer Top Bar: mirrors 3-point header (Close — Logo — spacer) */}
            <div className="relative shrink-0 flex items-center justify-between h-16 px-4 border-b border-[#A68256]/20">
              <button
                type="button"
                aria-label="Đóng menu"
                onClick={() => setMobileMenuOpen(false)}
                className="relative z-10 w-11 h-11 -ml-2 inline-flex items-center justify-center rounded-full text-[#1C1917] hover:bg-[#F3EDE4] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256]"
              >
                <X className="w-5 h-5 stroke-[1.5]" />
              </button>

              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 inline-block"
              >
                <BrandLogo variant="dark" logoAccentColor="#856740" />
              </Link>

              <span className="w-11 h-11" aria-hidden="true" />
            </div>

            {/* Editorial Magazine Table of Contents */}
            <nav className="flex-1 px-5 pt-8 pb-6" aria-label="Menu di động toàn màn hình">
              <p className="text-[10px] font-sans uppercase tracking-[0.24em] text-[#A68256] font-semibold pb-4">
                Mục Lục PlusMoments
              </p>
              <ul>
                {navLinks.map((link, index) => {
                  const isActiveRoute =
                    pathname === link.href || (link.href !== '/' && pathname?.startsWith(`${link.href}/`));
                  return (
                    <motion.li
                      key={link.href}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: 0.08 + index * 0.05, ease: LUXURY_EASE }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="group flex items-center justify-between min-h-[56px] py-3 border-b border-[#A68256]/18"
                      >
                        <span className="flex items-baseline gap-4">
                          <span className="font-serif italic text-sm text-[#A68256] w-6">
                            {link.num}.
                          </span>
                          <span
                            className={`font-serif text-2xl sm:text-3xl font-normal tracking-tight transition-colors ${
                              isActiveRoute ? 'text-[#A68256]' : 'text-[#1C1917] group-hover:text-[#A68256]'
                            }`}
                          >
                            {link.name}
                          </span>
                        </span>
                        <ArrowRight className="w-4 h-4 text-[#A68256]/60 group-hover:text-[#A68256] group-hover:translate-x-1 transition-all" />
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            </nav>

            {/* Studio Concierge Footer */}
            <div className="shrink-0 px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] border-t border-[#A68256]/20 bg-[#F3EDE4]/60 space-y-4">
              {/* Mobile Auth Account Row */}
              <div className="pb-3 border-b border-[#A68256]/15">
                {authSession?.user ? (
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href="/tai-khoan"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 min-w-0"
                    >
                      {authSession.user.image ? (
                        <img
                          src={authSession.user.image}
                          alt={authSession.user.name || 'Avatar'}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-[#A68256]/30 shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs font-medium inline-flex items-center justify-center shrink-0">
                          {(authSession.user.name || authSession.user.email || 'U')
                            .charAt(0)
                            .toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#1C1917] truncate">
                          {authSession.user.name || 'Tài khoản'}
                        </p>
                        <p className="text-[11px] text-[#78716C] truncate">
                          Thông tin cá nhân
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        signOut({ callbackUrl: '/' });
                      }}
                      className="px-3 py-1.5 rounded-full border border-red-200 text-red-700 text-[11px] font-medium shrink-0 cursor-pointer"
                    >
                      Đăng xuất
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full py-2.5 px-4 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-medium text-center block"
                  >
                    Đăng nhập
                  </Link>
                )}
              </div>

              <div className="space-y-2.5 text-[13px]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="text-[#57534E] font-light leading-relaxed">{studioAddress}</span>
                </div>
                <a
                  href={`tel:${cleanPhone}`}
                  onClick={() => {
                    trackHotlineClick(cleanPhone, 'mobile_fullscreen_drawer', contact.googleAdsPhoneConversionLabel);
                  }}
                  className="flex items-center gap-2.5 min-h-[44px] text-[#1C1917]"
                >
                  <Phone className="w-4 h-4 text-[#A68256] shrink-0" aria-hidden="true" />
                  <span className="font-serif text-lg tracking-wide">{hotlineDisplay}</span>
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#8C8275]">Hotline</span>
                </a>
                <a
                  href={zaloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackZaloClick(cleanPhone, 'mobile_fullscreen_drawer', contact.googleAdsZaloConversionLabel);
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-medium text-[#856740] underline underline-offset-4 decoration-[#A68256]/40"
                >
                  Chat Zalo với Concierge
                </a>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setIsConsultModalOpen(true);
                }}
                className="w-full min-h-[48px] rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.2em] font-medium flex items-center justify-center gap-2 active:scale-[0.99] transition-colors cursor-pointer"
              >
                <span>Đặt Lịch Tư Vấn Riêng</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global Consultation Modal (Chỉ nạp JS/CSS khi người dùng click mở) */}
      {isConsultModalOpen && (
        <ConsultationModal
          isOpen={isConsultModalOpen}
          onClose={() => setIsConsultModalOpen(false)}
          title="Tư Vấn Concept & Gói Dịch Vụ Cưới"
          subtitle="Để lại thông tin để PlusMoments liên hệ tư vấn bối cảnh, váy cưới và lịch trình chụp ảnh cưới hoàn hảo nhất."
          source="header_modal"
        />
      )}
    </>
  );
}
