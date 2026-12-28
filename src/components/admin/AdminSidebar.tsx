'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Home as HomeIcon,
  MessageSquareHeart,
  Image as ImageIcon,
  FolderArchive,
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
  ChevronDown,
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
  icon: React.ComponentType<{ className?: string }>;
  scope: RouteAccessScope;
  liveCount?: number;
}

interface NavGroup {
  id: string;
  label: string;
  defaultOpen: boolean;
  items: NavItem[];
}

const OVERVIEW_ITEM: NavItem = {
  name: 'Tổng Quan',
  href: '/admin',
  icon: LayoutDashboard,
  scope: 'SHARED',
};

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'operations',
    label: 'Vận Hành & Khách Hàng',
    defaultOpen: true,
    items: [
      { name: 'Khách Hàng & Tư Vấn', href: '/admin/leads', icon: Users, scope: 'CONTACT' },
      { name: 'Lịch Đỏ – Xanh', href: '/admin/calendar', icon: CalendarDays, scope: 'CONTACT' },
      { name: 'Đơn Hàng & Đặt Cọc', href: '/admin/orders', icon: CreditCard, scope: 'PACKAGES' },
      { name: 'Gói Dịch Vụ', href: '/admin/packages', icon: Aperture, scope: 'PACKAGES' },
      { name: 'Mã Giảm Giá', href: '/admin/vouchers', icon: Ticket, scope: 'PACKAGES' },
    ],
  },
  {
    id: 'studio-products',
    label: 'Ảnh Cưới & Sản Phẩm',
    defaultOpen: true,
    items: [
      { name: 'Trả Ảnh Khách', href: '/admin/proofing', icon: CheckSquare, scope: 'ALBUMS' },
      { name: 'Kho Media', href: '/admin/media', icon: FolderArchive, scope: 'SHARED' },
      { name: 'Bộ Sưu Tập Album', href: '/admin/albums', icon: ImageIcon, scope: 'ALBUMS' },
      { name: 'Thiệp Cưới Online', href: '/admin/invitations', icon: Heart, scope: 'INVITATIONS' },
    ],
  },
  {
    id: 'website-content',
    label: 'Nội Dung & Website',
    defaultOpen: true,
    items: [
      { name: 'Trang Chủ', href: '/admin/home', icon: HomeIcon, scope: 'HOMEPAGE' },
      { name: 'Cẩm Nang Cưới', href: '/admin/blog', icon: BookOpen, scope: 'BLOG' },
      { name: 'Đánh Giá Dâu Rể', href: '/admin/testimonials', icon: MessageSquareHeart, scope: 'HOMEPAGE' },
      { name: 'Studio & Chi Nhánh', href: '/admin/locations', icon: MapPin, scope: 'CONTACT' },
    ],
  },
  {
    id: 'growth-marketing',
    label: 'Marketing & Tăng Trưởng',
    defaultOpen: false,
    items: [
      { name: 'Auto-Post Fanpage', href: '/admin/social-autopilot', icon: CalendarClock, scope: 'ADMIN_ONLY' },
      { name: 'Kéo Khách Comment', href: '/admin/comment-copilot', icon: MessageSquarePlus, scope: 'CONTACT' },
      { name: 'Trợ Thủ Quảng Cáo', href: '/admin/ads-copilot', icon: Megaphone, scope: 'SUPER_ADMIN_ONLY' },
      { name: 'Chiến Dịch Google Ads', href: '/admin/google-ads-guide', icon: Target, scope: 'SUPER_ADMIN_ONLY' },
      { name: 'Kiểm Tra Google Index', href: '/admin/seo-index', icon: SearchCheck, scope: 'ADMIN_ONLY' },
    ],
  },
  {
    id: 'system-admin',
    label: 'Hệ Thống & Quản Trị',
    defaultOpen: false,
    items: [
      { name: 'Giám Sát AI', href: '/admin/ai-monitor', icon: Activity, scope: 'SUPER_ADMIN_ONLY' },
      { name: 'Nhân Sự & Phân Quyền', href: '/admin/users', icon: ShieldCheck, scope: 'ADMIN_ONLY' },
      { name: 'Cài Đặt & SEO', href: '/admin/settings', icon: SettingsIcon, scope: 'ADMIN_ONLY' },
      { name: 'Thông Báo & Email', href: '/admin/notifications', icon: BellRing, scope: 'ADMIN_ONLY' },
      { name: 'Chính Sách & Điều Khoản', href: '/admin/legal', icon: Scale, scope: 'ADMIN_ONLY' },
    ],
  },
];

const STORAGE_KEY = 'pm_admin_sidebar_groups_v1';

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

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const g of NAV_GROUPS) initial[g.id] = g.defaultOpen;
    return initial;
  });

  // Restore saved group open/collapse preferences
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setOpenGroups((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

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

  // Auto-expand the group containing the currently active route
  useEffect(() => {
    const activeGroup = NAV_GROUPS.find((g) =>
      g.items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    );
    if (activeGroup) {
      setOpenGroups((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }));
    }
  }, [pathname]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleLogout = async () => {
    if (confirm('Bạn có chắc chắn muốn đăng xuất khỏi trang quản trị?')) {
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch {}
      window.location.href = '/admin/login';
    }
  };

  const canSeeItem = (item: NavItem): boolean => {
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
  };

  const visibleGroups = useMemo(() => {
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items
        .filter((item) => canSeeItem(item))
        .map((item) =>
          item.href === '/admin/comment-copilot' && commentPendingCount > 0
            ? { ...item, liveCount: commentPendingCount }
            : item
        ),
    })).filter((group) => group.items.length > 0);
  }, [currentUser, commentPendingCount]);

  // If an EDITOR only has <= 8 total visible items across all groups, keep every group open automatically
  const totalVisibleItems = visibleGroups.reduce((sum, g) => sum + g.items.length, 0);
  const autoExpandAllForCompactRole = Boolean(currentUser && totalVisibleItems <= 8);

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = isItemActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={closeMobileNav}
        className={`group flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12.5px] transition-all duration-150 ${
          active
            ? 'bg-white/[0.09] text-[#FAF7F2] font-medium shadow-2xs ring-1 ring-[#A68256]/40'
            : 'text-stone-400 hover:text-[#FAF7F2] hover:bg-white/[0.04]'
        }`}
      >
        <Icon
          className={`w-[15px] h-[15px] shrink-0 transition-colors ${
            active ? 'text-[#D4B996]' : 'text-stone-500 group-hover:text-stone-300'
          }`}
        />
        <span className="flex-1 whitespace-nowrap overflow-hidden text-ellipsis">
          {item.name}
        </span>
        {item.liveCount && item.liveCount > 0 ? (
          <span className="px-1.5 py-0.5 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] font-mono font-semibold leading-none shrink-0">
            {item.liveCount}
          </span>
        ) : active ? (
          <span className="w-1.5 h-1.5 rounded-full bg-[#D4B996] shrink-0" />
        ) : null}
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full w-full bg-[#181513] text-stone-300 select-none">
      {/* BRAND LOGO HEADER */}
      <div className="h-16 px-5 border-b border-white/[0.07] flex items-center justify-between shrink-0">
        <Link
          href="/admin"
          onClick={closeMobileNav}
          className="flex items-center gap-2.5 group"
        >
          <div className="w-8 h-8 rounded-lg bg-[#26211E] border border-[#A68256]/40 text-[#D4B996] font-serif font-semibold text-sm flex items-center justify-center group-hover:border-[#D4B996] transition-colors">
            PM
          </div>
          <div>
            <span className="font-serif text-[13px] font-medium tracking-[0.16em] text-[#FAF7F2] block uppercase leading-tight">
              PlusMoments
            </span>
            <span className="text-[9px] tracking-[0.2em] uppercase text-[#A68256] font-medium block mt-0.5">
              Studio CMS
            </span>
          </div>
        </Link>

        {/* Close button inside mobile drawer */}
        <button
          type="button"
          onClick={closeMobileNav}
          aria-label="Đóng menu"
          className="md:hidden p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* GROUPED NAVIGATION LINKS */}
      <nav
        className="flex-1 px-3 py-3.5 space-y-3 overflow-y-auto scrollbar-thin"
        aria-label="Menu quản trị CMS"
      >
        {/* Pinned Dashboard Overview */}
        <div>{renderNavItem(OVERVIEW_ITEM)}</div>

        {/* Collapsible Logical Workflow Groups */}
        {visibleGroups.map((group) => {
          const isOpen = autoExpandAllForCompactRole || Boolean(openGroups[group.id]);
          const hasActiveChild = group.items.some((it) => isItemActive(it.href));

          return (
            <div key={group.id} className="pt-2 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full px-2.5 py-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500 hover:text-stone-300 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span className={hasActiveChild ? 'text-[#D4B996]' : ''}>
                    {group.label}
                  </span>
                  {!isOpen && (
                    <span className="text-[9px] font-mono text-stone-600">
                      ({group.items.length})
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-stone-600 transition-transform duration-200 shrink-0 ${
                    isOpen ? 'rotate-0' : '-rotate-90'
                  }`}
                />
              </button>

              {isOpen && (
                <div className="mt-1 space-y-0.5">
                  {group.items.map((item) => renderNavItem(item))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* COMPACT FOOTER ACTIONS */}
      <div className="px-3 py-2.5 border-t border-white/[0.07] bg-[#141110] shrink-0 flex items-center gap-1.5">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-[11px] font-medium text-stone-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.07] transition-all cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#D4B996]" />
          <span>Xem Website</span>
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          title="Đăng xuất khỏi quản trị"
          className="px-2.5 py-2 rounded-lg text-[11px] font-medium text-red-400 hover:text-red-300 hover:bg-red-950/40 border border-transparent hover:border-red-900/40 transition-colors cursor-pointer inline-flex items-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Thoát</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. DESKTOP PERMANENT SIDEBAR */}
      <aside className="hidden md:flex w-64 h-full flex-col border-r border-stone-800/90 shrink-0 z-30 shadow-md">
        {sidebarContent}
      </aside>

      {/* 2. MOBILE OFF-CANVAS DRAWER */}
      {isMobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="md:hidden fixed inset-0 z-50 flex animate-in fade-in duration-200"
        >
          <div
            onClick={closeMobileNav}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-300">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
