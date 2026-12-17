'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Home as HomeIcon,
  MessageSquareHeart,
  Image as ImageIcon,
  FolderArchive,
  DollarSign,
  BookOpen,
  MapPin,
  Users,
  BellRing,
  ShieldCheck,
  Settings as SettingsIcon,
  ExternalLink,
  LogOut,
  CreditCard,
  CheckSquare,
  X,
  Target,
  Heart,
  Aperture,
  CalendarClock,
  CalendarDays,
  SearchCheck,
  MessageSquarePlus,
  Ticket,
  Megaphone,
  Scale,
  Activity,
} from 'lucide-react';
import { useAdminNav } from '@/context/AdminNavContext';
import {
  hasModulePermission,
  isAdsCopilotOwner,
  isSuperAdminUser,
  type RouteAccessScope,
} from '@/lib/rbac';

interface NavItem {
  name: string;
  href: string;
  icon: any;
  scope: RouteAccessScope;
  badge?: string;
}

const navItems: NavItem[] = [
  // Shared safe routes for all authenticated CMS members
  { name: 'Tổng Quan', href: '/admin', icon: LayoutDashboard, scope: 'SHARED' },

  // Module 1: HOMEPAGE
  { name: 'Quản Lý Trang Chủ', href: '/admin/home', icon: HomeIcon, scope: 'HOMEPAGE' },
  { name: 'Đánh Giá Dâu Rể', href: '/admin/testimonials', icon: MessageSquareHeart, scope: 'HOMEPAGE' },

  // Module 2: ALBUMS
  { name: 'Bộ Sưu Tập Album', href: '/admin/albums', icon: ImageIcon, scope: 'ALBUMS' },
  { name: 'Trả Ảnh Khách (Proofing)', href: '/admin/proofing', icon: CheckSquare, scope: 'ALBUMS' },

  // Module 3: PACKAGES
  { name: 'Quản Lý Gói Dịch Vụ', href: '/admin/packages', icon: Aperture, scope: 'PACKAGES' },
  { name: 'Đơn Hàng & Đặt Cọc', href: '/admin/orders', icon: CreditCard, scope: 'PACKAGES' },
  { name: 'Mã Giảm Giá (Voucher)', href: '/admin/vouchers', icon: Ticket, scope: 'PACKAGES' },

  // Module 4: BLOG
  { name: 'Cẩm Nang Cưới', href: '/admin/blog', icon: BookOpen, scope: 'BLOG' },

  // Module 5: INVITATIONS
  { name: 'Thiệp Cưới Online', href: '/admin/invitations', icon: Heart, scope: 'INVITATIONS' },

  // Module 6: CONTACT & CALENDAR
  { name: 'Khách Hàng (Leads)', href: '/admin/leads', icon: Users, scope: 'CONTACT' },
  { name: 'Kéo Khách Từ Comment', href: '/admin/comment-copilot', icon: MessageSquarePlus, scope: 'CONTACT', badge: 'AI' },
  { name: 'Lịch Đỏ - Xanh', href: '/admin/calendar', icon: CalendarDays, scope: 'CONTACT', badge: 'EKIP' },
  { name: 'Studio & Chi Nhánh', href: '/admin/locations', icon: MapPin, scope: 'CONTACT' },

  // Shared Media Library
  { name: 'Kho Lưu Trữ Media', href: '/admin/media', icon: FolderArchive, scope: 'SHARED' },

  // Strict ADMIN_ONLY zones
  { name: 'Auto-Post Fanpage', href: '/admin/social-autopilot', icon: CalendarClock, scope: 'ADMIN_ONLY', badge: '3/NGÀY' },
  { name: 'Trợ Thủ Quảng Cáo', href: '/admin/ads-copilot', icon: Megaphone, scope: 'SUPER_ADMIN_ONLY', badge: 'ADS AI' },
  { name: 'Cấu Hình Thông Báo', href: '/admin/notifications', icon: BellRing, scope: 'ADMIN_ONLY' },
  { name: 'Kiểm Tra Google Index', href: '/admin/seo-index', icon: SearchCheck, scope: 'ADMIN_ONLY', badge: 'SEO' },
  { name: 'Cài Đặt & Tracking SEO', href: '/admin/settings', icon: SettingsIcon, scope: 'ADMIN_ONLY' },
  { name: 'Chính Sách & Điều Khoản', href: '/admin/legal', icon: Scale, scope: 'ADMIN_ONLY' },
  { name: 'Quản Trị Người Dùng', href: '/admin/users', icon: ShieldCheck, scope: 'ADMIN_ONLY' },

  // Exclusive SUPER_ADMIN ONLY
  {
    name: 'Giám Sát AI',
    href: '/admin/ai-monitor',
    icon: Activity,
    scope: 'SUPER_ADMIN_ONLY',
    badge: 'SUPER ADMIN',
  },
  {
    name: 'Chiến Dịch Google Ads',
    href: '/admin/google-ads-guide',
    icon: Target,
    scope: 'SUPER_ADMIN_ONLY',
    badge: 'SUPER ADMIN',
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { isMobileOpen, closeMobileNav } = useAdminNav();
  const [currentUser, setCurrentUser] = useState<{
    username?: string;
    email?: string | null;
    role?: string;
    permissions?: string[];
    displayLabel?: string | null;
  } | null>(null);
  const [commentPendingCount, setCommentPendingCount] = useState<number>(0);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setCurrentUser(data.user);
          const canSeeCopilot =
            hasModulePermission(data.user, 'CONTACT') ||
            hasModulePermission(data.user, 'BLOG') ||
            hasModulePermission(data.user, 'ADMIN_ONLY');
          if (canSeeCopilot) {
            fetch('/api/admin/comment-copilot', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (typeof d?.pendingCount === 'number') {
                  setCommentPendingCount(d.pendingCount);
                }
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {});
  }, []);

  const isItemActive = (href: string) => {
    if (href === '/admin') {
      return pathname === '/admin';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleLogout = async () => {
    if (confirm('Bạn có chắc chắn muốn đăng xuất khỏi trang quản trị?')) {
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch {}
      window.location.href = '/admin/login';
    }
  };

  const visibleNavItems = navItems
    .filter((item) => {
      if (!currentUser) {
        return item.scope === 'SHARED';
      }
      if (item.href === '/admin/ads-copilot') {
        return isAdsCopilotOwner(currentUser);
      }
      if (item.href === '/admin/ai-monitor') {
        return isSuperAdminUser(currentUser) || isAdsCopilotOwner(currentUser);
      }
      if (item.href === '/admin/comment-copilot') {
        return (
          hasModulePermission(currentUser, 'CONTACT') ||
          hasModulePermission(currentUser, 'BLOG') ||
          hasModulePermission(currentUser, 'ADMIN_ONLY')
        );
      }
      return hasModulePermission(currentUser, item.scope);
    })
    .map((item) =>
      item.href === '/admin/comment-copilot' && commentPendingCount > 0
        ? { ...item, badge: `${commentPendingCount} MỚI` }
        : item
    );

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full w-full bg-[#1C1917] text-stone-300 select-none">
      {/* BRAND LOGO HEADER */}
      <div>
        <div className="h-16 px-6 border-b border-stone-800/80 flex items-center justify-between">
          <Link
            href="/admin"
            onClick={closeMobileNav}
            className="flex items-center gap-2.5 group"
          >
            <div className="w-8 h-8 rounded-xl bg-stone-800 border border-luxury-500/30 text-luxury-400 font-serif font-bold text-sm flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
              PM
            </div>
            <div>
              <span className="font-serif text-xs font-semibold tracking-widest text-white block uppercase">
                PlusMoments
              </span>
              <span className="text-[9px] tracking-widest uppercase text-luxury-400 font-semibold block">
                CMS Dashboard
              </span>
            </div>
          </Link>

          {/* Close button inside mobile drawer */}
          <button
            type="button"
            onClick={closeMobileNav}
            className="md:hidden p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* NAVIGATION LINKS */}
        <nav
          className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-10rem)] scrollbar-thin"
          aria-label="Menu quản trị CMS"
        >
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMobileNav}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs transition-all duration-200 ${
                  active
                    ? 'bg-stone-800 text-white font-medium shadow-xs border-l-2 border-luxury-400 pl-2.5'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800/50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-colors ${
                    active ? 'text-luxury-400' : 'text-stone-500'
                  }`}
                />
                <span className="truncate">{item.name}</span>
                {item.badge ? (
                  <span className="ml-auto text-[8px] font-mono font-semibold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase tracking-wider shrink-0">
                    {item.badge}
                  </span>
                ) : active ? (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-luxury-400" />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* FOOTER ACTIONS */}
      <div className="p-3 border-t border-stone-800/80 space-y-1 bg-[#171412]">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-xl text-xs text-stone-400 hover:text-white hover:bg-stone-800/60 border border-transparent hover:border-stone-700/60 transition-all cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-luxury-400" />
            <span>Xem Website Công Khai</span>
          </span>
          <span className="text-[10px] text-stone-500 font-mono">↗</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-red-400 hover:text-red-300 hover:bg-red-950/30 transition-colors cursor-pointer text-left"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Đăng Xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. DESKTOP PERMANENT SIDEBAR */}
      <aside className="hidden md:flex w-64 h-full flex-col justify-between border-r border-stone-800 shrink-0 z-30 shadow-md">
        {sidebarContent}
      </aside>

      {/* 2. MOBILE OFF-CANVAS DRAWER */}
      {isMobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="md:hidden fixed inset-0 z-50 flex animate-in fade-in duration-200"
        >
          {/* Backdrop Blur */}
          <div
            onClick={closeMobileNav}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
          />

          {/* Drawer Sidebar */}
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-300">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
