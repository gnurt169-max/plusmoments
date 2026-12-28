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
import {
  DEFAULT_PHONE,
  DEFAULT_PHONE_DISPLAY,
  DEFAULT_STUDIO_ADDRESS,
  buildTelHref,
  buildZaloUrl,
  normalizePhoneDigits,
} from '@/lib/constants/contact';

const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;

// Tách biệt hoàn toàn JS & CSS của Modal tư vấn khỏi thanh Header Above-the-fold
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
  const hotline = contact.hotline || props.hotline || DEFAULT_PHONE;
  const hotlineDisplay = contact.hotlineDisplay || props.hotlineDisplay || DEFAULT_PHONE_DISPLAY;
  const hasPublishedBlogs = props.hasPublishedBlogs ?? false;
  const cleanPhone = normalizePhoneDigits(hotline);
  const telHref = buildTelHref(hotline);
  const zaloUrl = buildZaloUrl(contact.zaloUrl, contact.zaloPhone || hotline);
  const studioAddress = contact.address || DEFAULT_STUDIO_ADDRESS;

  const { data: authSession } = useSession();
  const [customerSessionUser, setCustomerSessionUser] = useState<{
    name: string;
    email: string;
  } | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isConsultModalOpen, setIsConsultModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  const pathname = usePathname();
  const isHomePage = pathname === '/' || pathname === '';
  const isInvitationGuestPage =
    /^\/thiep-cuoi\/[^\/]+$/.test(pathname || '') && pathname !== '/thiep-cuoi/tao-moi';

  // Sync Email/Password customer session with Header so both OAuth & Email logins display account menu
  useEffect(() => {
    if (authSession?.user) {
      setCustomerSessionUser(null);
      return;
    }
    let cancelled = false;
    fetch('/api/customer/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled) {
          if (data?.authenticated && data.customer) {
            setCustomerSessionUser({
              name: data.customer.fullName || data.customer.email,
              email: data.customer.email || '',
            });
          } else {
            setCustomerSessionUser(null);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authSession?.user, pathname]);

  const activeAccount = authSession?.user
    ? {
        name: authSession.user.name || authSession.user.email?.split('@')[0] || 'Tài khoản',
        email: authSession.user.email || '',
        image: authSession.user.image || null,
      }
    : customerSessionUser
      ? {
          name: customerSessionUser.name,
          email: customerSessionUser.email,
          image: null,
        }
      : null;

  const handleUnifiedSignOut = async () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await fetch('/api/customer/logout', { method: 'POST' }).catch(() => {});
    setCustomerSessionUser(null);
    if (authSession?.user) {
      await signOut({ callbackUrl: '/' });
    } else if (pathname === '/tai-khoan' || pathname === '/login') {
      window.location.href = '/';
    }
  };

  // Theo dõi mốc 24px qua IntersectionObserver (không gây Forced Reflow) + fallback passive scroll
  useEffect(() => {
    const sentinel = document.getElementById('scroll-sentinel');
    if (sentinel) {
      const observer = new IntersectionObserver(
        ([entry]) => {
          setIsScrolled(!entry.isIntersecting);
        },
        { threshold: 0 }
      );
      observer.observe(sentinel);
      return () => observer.disconnect();
    }

    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Khóa cuộn nền khi mở Mobile Full-Screen Drawer
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileMenuOpen]);

  // Đóng dropdown tài khoản khi click ra ngoài hoặc nhấn Escape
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

  if (isInvitationGuestPage) return null;

  // Nguồn chân lý duy nhất điều khiển độ tương phản toàn bộ Header:
  // - isDarkHeader === true : Đầu trang chủ trên nền Hero tối -> chữ trắng sáng & champagne nổi bật
  // - isDarkHeader === false: Đã cuộn xuống hoặc trang con nền sáng -> nền kính kem sáng & chữ đen than #1C1917
  const isDarkHeader = isHomePage && !isScrolled;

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
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center ${
          isDarkHeader
            ? 'h-16 lg:h-20 bg-gradient-to-b from-[#0E0D0B]/[0.92] via-[#0E0D0B]/65 to-transparent border-b border-white/10 text-white'
            : 'h-16 bg-[#FAF8F4]/95 backdrop-blur-xl border-b border-[#E6DFD3] shadow-sm text-[#1C1917]'
        }`}
      >
        <div className="w-full max-w-[1536px] mx-auto px-4 lg:px-6 xl:px-10">
          {/* =================================================================
              DESKTOP LAYOUT (lg+) — PURE 3-BLOCK FLEX LAYOUT (ZERO OVERLAP)
              Không dùng position:absolute cho nav; đảm bảo khoảng thở >= 24px
              giữa Logo <-> Menu <-> Actions trên mọi màn hình 1024px -> 1920px+
          ================================================================== */}
          <div className="hidden lg:flex items-center justify-between gap-6 xl:gap-8 w-full">
            {/* 1. KHỐI TRÁI — BRAND LOGO */}
            <div className="shrink-0 whitespace-nowrap">
              <Link
                href="/"
                className="inline-block outline-none border-0 select-none transition-opacity duration-300 hover:opacity-90"
              >
                <BrandLogo
                  variant={isDarkHeader ? 'light' : 'dark'}
                  fluidFontSize={isScrolled ? 'clamp(17px, 1.35vw, 22px)' : 'clamp(18px, 1.45vw, 24px)'}
                  logoColorDark="#FFFFFF"
                  logoColorLight="#1C1917"
                  logoAccentColor={isDarkHeader ? '#DFC28C' : '#9A7B4F'}
                  subtitleClassName={
                    isDarkHeader
                      ? 'text-white/75 tracking-[0.2em] drop-shadow-[0_1px_6px_rgba(14,13,11,0.65)]'
                      : 'text-[#1C1917]/65 tracking-[0.2em]'
                  }
                />
              </Link>
            </div>

            {/* 2. KHỐI GIỮA — 5 MỤC ĐIỀU HƯỚNG (PURE FLEX, ZERO ABSOLUTE, ZERO OVERFLOW) */}
            <nav
              className="flex items-center justify-center gap-3.5 xl:gap-5 2xl:gap-7 min-w-0"
              aria-label="Menu chính"
            >
              {navLinks.map((link) => {
                const isActiveRoute =
                  pathname === link.href ||
                  (link.href !== '/' && pathname?.startsWith(`${link.href}/`));

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`whitespace-nowrap shrink-0 text-[10.5px] xl:text-[11px] 2xl:text-xs tracking-[0.08em] xl:tracking-[0.12em] 2xl:tracking-[0.14em] uppercase font-medium transition-colors duration-300 relative py-2 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 rounded-sm ${
                      isDarkHeader
                        ? isActiveRoute
                          ? 'text-[#E5C585]'
                          : 'text-white/90 hover:text-[#E5C585] drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]'
                        : isActiveRoute
                          ? 'text-[#9A7B4F]'
                          : 'text-[#1C1917] hover:text-[#9A7B4F]'
                    }`}
                  >
                    {link.name}
                    <span
                      className={`absolute bottom-0.5 left-0 right-0 h-[1.5px] origin-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isDarkHeader ? 'bg-[#E5C585]' : 'bg-[#9A7B4F]'
                      } ${isActiveRoute ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'}`}
                    />
                  </Link>
                );
              })}
            </nav>

            {/* 3. KHỐI PHẢI — CART + LOGIN + HOTLINE (xl+) + TƯ VẤN CONCEPT */}
            <div className="shrink-0 flex items-center gap-2 xl:gap-3 2xl:gap-3.5 whitespace-nowrap">
              {/* Giỏ dịch vụ */}
              <Link
                href="/checkout"
                aria-label={`Giỏ dịch vụ (${cartCount})`}
                title="Giỏ dịch vụ & Đặt lịch"
                className={`relative w-8 h-8 xl:w-9 xl:h-9 rounded-full inline-flex items-center justify-center border transition-all duration-300 shrink-0 ${
                  isDarkHeader
                    ? 'text-white border-white/30 bg-white/10 hover:bg-white/20 hover:border-[#E5C585] hover:text-[#E5C585]'
                    : 'text-[#1C1917] border-[#1C1917]/20 bg-white/80 hover:border-[#9A7B4F] hover:text-[#9A7B4F]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 xl:w-4 xl:h-4 stroke-[1.75]" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#A68256] text-white text-[10px] font-mono font-semibold flex items-center justify-center shadow-sm">
                    {cartCount}
                  </span>
                )}
              </Link>

              {/* Tài khoản / Đăng nhập */}
              {activeAccount ? (
                <div className="relative shrink-0" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    className={`h-8 xl:h-9 pl-1.5 pr-2 xl:pr-2.5 rounded-full inline-flex items-center gap-1.5 border transition-all duration-300 cursor-pointer ${
                      isDarkHeader
                        ? 'text-white border-white/30 bg-white/10 hover:bg-white/20 hover:border-[#E5C585]'
                        : 'text-[#1C1917] border-[#1C1917]/20 bg-white/80 hover:border-[#9A7B4F] hover:text-[#9A7B4F]'
                    }`}
                  >
                    {activeAccount.image ? (
                      <img
                        src={activeAccount.image}
                        alt={activeAccount.name}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 xl:w-6 xl:h-6 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span className="w-5 h-5 xl:w-6 xl:h-6 rounded-full bg-[#A68256] text-white text-[10px] xl:text-[11px] font-semibold inline-flex items-center justify-center shrink-0">
                        {(activeAccount.name || activeAccount.email || 'U')
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                    )}
                    <span className="hidden 2xl:inline text-xs font-medium max-w-[92px] truncate">
                      {activeAccount.name}
                    </span>
                    <ChevronDown className="w-3 h-3 xl:w-3.5 xl:h-3.5 opacity-80 shrink-0" aria-hidden="true" />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2.5 w-52 rounded-xl bg-[#FDFBF7] border border-[#A68256]/25 shadow-[0_14px_36px_rgba(28,25,23,0.14)] py-1.5 z-50 text-[#1C1917]"
                    >
                      <div className="px-3.5 py-2 border-b border-[#A68256]/15">
                        <p className="text-xs font-medium truncate">
                          {activeAccount.name}
                        </p>
                        <p className="text-[11px] text-[#78716C] truncate">
                          {activeAccount.email}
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
                        onClick={handleUnifiedSignOut}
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
                  className={`h-8 xl:h-9 px-3 xl:px-3.5 rounded-full inline-flex items-center justify-center border text-[10.5px] xl:text-[11px] uppercase tracking-[0.08em] xl:tracking-[0.11em] font-medium whitespace-nowrap shrink-0 transition-all duration-300 ${
                    isDarkHeader
                      ? 'text-white border-white/30 bg-white/10 hover:bg-white/20 hover:border-[#E5C585] hover:text-[#E5C585]'
                      : 'text-[#1C1917] border-[#1C1917]/20 bg-white/80 hover:border-[#9A7B4F] hover:text-[#9A7B4F]'
                  }`}
                >
                  Đăng nhập
                </Link>
              )}

              {/* Đường phân tách hairline mảnh từ xl trở lên */}
              <span
                aria-hidden="true"
                className={`hidden xl:block h-4 w-px shrink-0 transition-colors duration-300 ${
                  isDarkHeader ? 'bg-white/20' : 'bg-[#1C1917]/15'
                }`}
              />

              {/* Hotline: ẩn chữ số dưới 1280px (chỉ hiện icon tròn gọn), hiện đầy đủ 0901 577 993 từ xl (1280px+) */}
              <a
                href={telHref}
                title={`Gọi hotline ${hotlineDisplay}`}
                aria-label={`Gọi hotline ${hotlineDisplay}`}
                onClick={() =>
                  trackHotlineClick(cleanPhone, 'header_desktop', contact.googleAdsPhoneConversionLabel)
                }
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 h-8 w-8 xl:h-9 xl:w-auto xl:px-2 rounded-full transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 ${
                  isDarkHeader
                    ? 'text-white/95 hover:text-[#E5C585]'
                    : 'text-[#1C1917] hover:text-[#9A7B4F]'
                }`}
              >
                <Phone
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isDarkHeader ? 'text-[#E5C585]' : 'text-[#9A7B4F]'
                  }`}
                />
                <span className="hidden xl:inline text-[12px] 2xl:text-[12.5px] font-mono tracking-[0.03em] font-medium">
                  {hotlineDisplay}
                </span>
              </a>

              {/* Primary CTA — TƯ VẤN CONCEPT */}
              <MagneticWrap maxOffset={4} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setIsConsultModalOpen(true)}
                  className={`luxury-cta-shimmer whitespace-nowrap h-8 xl:h-9 2xl:h-10 px-3.5 xl:px-4 2xl:px-5 rounded-full inline-flex items-center gap-1.5 text-[10px] xl:text-[10.5px] 2xl:text-[11px] font-semibold tracking-[0.1em] xl:tracking-[0.12em] 2xl:tracking-[0.14em] uppercase transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 ${
                    isDarkHeader
                      ? 'bg-[#A68256] hover:bg-[#B89364] text-white border border-[#E5C585]/60 shadow-[0_8px_26px_rgba(166,130,86,0.38)] hover:shadow-[0_10px_30px_rgba(212,185,150,0.45)]'
                      : 'bg-[#1C1917] hover:bg-[#9A7B4F] text-white border border-[#1C1917]/15 shadow-[0_6px_20px_rgba(28,25,23,0.14)] hover:shadow-[0_8px_24px_rgba(154,123,79,0.28)]'
                  }`}
                >
                  <span>Tư Vấn Concept</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-white/90 shrink-0" aria-hidden="true" />
                </button>
              </MagneticWrap>
            </div>
          </div>

          {/* =================================================================
              MOBILE & TABLET TOP BAR (< lg): 3-POINT BALANCED COUTURE LAYOUT
          ================================================================== */}
          <div className="flex lg:hidden items-center justify-between relative h-16">
            {/* Left: Asymmetric 2-Line Editorial Menu Button (44x44 touch target) */}
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              aria-expanded={mobileMenuOpen}
              aria-controls="pm-mobile-drawer"
              onClick={() => setMobileMenuOpen(true)}
              className={`relative z-10 w-11 h-11 -ml-2 pl-2 inline-flex flex-col items-start justify-center gap-[7px] rounded-full active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 ${
                isDarkHeader ? 'text-white' : 'text-[#1C1917]'
              }`}
            >
              <span className="block w-[22px] h-[1.5px] rounded-full bg-current" aria-hidden="true" />
              <span className="block w-[14px] h-[1.5px] rounded-full bg-current" aria-hidden="true" />
            </button>

            {/* Center: Brand Logo (Absolute Optical Center on Mobile) */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center max-w-[60vw]">
              <Link href="/" className="inline-block hover:opacity-85 transition-opacity outline-none border-0 select-none">
                <BrandLogo
                  variant={isDarkHeader ? 'light' : 'dark'}
                  logoColorDark="#FFFFFF"
                  logoColorLight="#1C1917"
                  logoAccentColor={isDarkHeader ? '#DFC28C' : '#9A7B4F'}
                  subtitleClassName={
                    isDarkHeader
                      ? 'text-white/75 tracking-[0.2em]'
                      : 'text-[#1C1917]/65 tracking-[0.2em]'
                  }
                />
              </Link>
            </div>

            {/* Right: Slim Champagne "Tư Vấn" Thumb Button */}
            <button
              type="button"
              onClick={() => setIsConsultModalOpen(true)}
              aria-label="Mở form tư vấn concept cưới"
              className={`relative z-10 -mr-1 min-h-[44px] min-w-[44px] px-2 inline-flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 rounded-full ${
                isDarkHeader ? 'text-[#E5C585]' : 'text-[#9A7B4F]'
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
            transition={{ duration: 0.4, ease: LUXURY_EASE }}
            className="lg:hidden fixed inset-0 z-50 h-[100dvh] bg-[#FAF8F4] text-[#1C1917] flex flex-col select-none overflow-y-auto overscroll-contain"
          >
            {/* Drawer Top Bar */}
            <div className="relative shrink-0 flex items-center justify-between h-16 px-4 border-b border-[#E6DFD3]">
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
                <BrandLogo
                  variant="dark"
                  logoColorLight="#1C1917"
                  logoAccentColor="#9A7B4F"
                  subtitleClassName="text-[#1C1917]/65 tracking-[0.2em]"
                />
              </Link>

              <Link
                href="/checkout"
                onClick={() => setMobileMenuOpen(false)}
                aria-label={`Giỏ dịch vụ (${cartCount})`}
                className="relative z-10 w-11 h-11 -mr-1 inline-flex items-center justify-center rounded-full text-[#1C1917] hover:bg-[#F3EDE4] transition-colors"
              >
                <ShoppingBag className="w-4 h-4 stroke-[1.7]" />
                {cartCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#A68256] text-white text-[9px] font-mono font-semibold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>
            </div>

            {/* Editorial Magazine Table of Contents */}
            <nav className="flex-1 px-5 pt-7 pb-6" aria-label="Menu di động toàn màn hình">
              <p className="text-[10px] font-sans uppercase tracking-[0.24em] text-[#9A7B4F] font-semibold pb-4">
                Mục Lục PlusMoments
              </p>
              <ul>
                {navLinks.map((link, index) => {
                  const isActiveRoute =
                    pathname === link.href ||
                    (link.href !== '/' && pathname?.startsWith(`${link.href}/`));
                  return (
                    <motion.li
                      key={link.href}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: 0.06 + index * 0.045, ease: LUXURY_EASE }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="group flex items-center justify-between min-h-[56px] py-3 border-b border-[#E6DFD3]"
                      >
                        <span className="flex items-baseline gap-4">
                          <span className="font-serif italic text-sm text-[#9A7B4F] w-6">
                            {link.num}.
                          </span>
                          <span
                            className={`font-serif text-2xl sm:text-3xl font-normal tracking-tight transition-colors ${
                              isActiveRoute ? 'text-[#9A7B4F]' : 'text-[#1C1917] group-hover:text-[#9A7B4F]'
                            }`}
                          >
                            {link.name}
                          </span>
                        </span>
                        <ArrowRight className="w-4 h-4 text-[#9A7B4F]/65 group-hover:text-[#9A7B4F] group-hover:translate-x-1 transition-all" />
                      </Link>
                    </motion.li>
                  );
                })}
              </ul>
            </nav>

            {/* Studio Concierge Footer */}
            <div className="shrink-0 px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] border-t border-[#E6DFD3] bg-[#F3EDE4]/70 space-y-4">
              {/* Mobile Auth Account Row */}
              <div className="pb-3 border-b border-[#E6DFD3]">
                {activeAccount ? (
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href="/tai-khoan"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2.5 min-w-0"
                    >
                      {activeAccount.image ? (
                        <img
                          src={activeAccount.image}
                          alt={activeAccount.name}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border border-[#9A7B4F]/30 shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-[#1C1917] text-white text-xs font-medium inline-flex items-center justify-center shrink-0">
                          {(activeAccount.name || activeAccount.email || 'U')
                            .charAt(0)
                            .toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#1C1917] truncate">
                          {activeAccount.name}
                        </p>
                        <p className="text-[11px] text-[#78716C] truncate">
                          Thông tin cá nhân
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      onClick={handleUnifiedSignOut}
                      className="px-3 py-1.5 rounded-full border border-red-200 text-red-700 text-[11px] font-medium shrink-0 cursor-pointer"
                    >
                      Đăng xuất
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-full border border-[#1C1917]/25 bg-white text-[#1C1917] hover:border-[#9A7B4F] text-xs uppercase tracking-[0.14em] font-medium flex items-center justify-center transition-colors"
                  >
                    Đăng nhập tài khoản
                  </Link>
                )}
              </div>

              <div className="space-y-2.5 text-[13px]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#9A7B4F] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="text-[#57534E] font-light leading-relaxed">{studioAddress}</span>
                </div>
                <a
                  href={telHref}
                  onClick={() => {
                    trackHotlineClick(cleanPhone, 'mobile_fullscreen_drawer', contact.googleAdsPhoneConversionLabel);
                  }}
                  className="flex items-center gap-2.5 min-h-[44px] text-[#1C1917]"
                >
                  <Phone className="w-4 h-4 text-[#9A7B4F] shrink-0" aria-hidden="true" />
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
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-medium text-[#9A7B4F] underline underline-offset-4 decoration-[#9A7B4F]/40"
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
                className="w-full min-h-[48px] rounded-full bg-[#1C1917] hover:bg-[#9A7B4F] text-white text-xs uppercase tracking-[0.2em] font-medium flex items-center justify-center gap-2 active:scale-[0.99] transition-colors cursor-pointer"
              >
                <span>Tư Vấn Concept</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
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
