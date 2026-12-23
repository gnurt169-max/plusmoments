/**
 * PlusMoments Granular Module-Based RBAC (Single Source of Truth)
 * Supports 1 Master Admin (SUPER_ADMIN / ADMIN) + 6 Specialized Team Modules (EDITOR / USER)
 */

export type ModulePermission =
  | 'HOMEPAGE'
  | 'ALBUMS'
  | 'PACKAGES'
  | 'BLOG'
  | 'INVITATIONS'
  | 'CONTACT';

export type RouteAccessScope =
  | ModulePermission
  | 'SHARED'
  | 'ADMIN_ONLY'
  | 'SUPER_ADMIN_ONLY';

export interface RbacUserLike {
  id?: string;
  userId?: string;
  username?: string;
  email?: string | null;
  role?: string | null;
  permissions?: string[] | null;
  displayLabel?: string | null;
}

/**
 * Exclusive owner guard for Meta Ads Copilot (/admin/ads-copilot & /api/admin/ads-copilot).
 * Strictly grants access ONLY to Super Admin 'trunglnm'.
 */
export function isAdsCopilotOwner(user: RbacUserLike | null | undefined): boolean {
  if (!user) return false;
  const username = (user.username || '').trim().toLowerCase();
  const email = (user.email || '').trim().toLowerCase();
  return username === 'trunglnm' || email.startsWith('trunglnm@');
}

export interface ModulePresetConfig {
  id: ModulePermission;
  order: number;
  label: string;
  shortBadge: string;
  defaultDisplayLabel: string;
  description: string;
  defaultRoute: string;
  adminPrefixes: string[];
  colorClass: string;
}

export const ALL_MODULE_PERMISSIONS: ModulePermission[] = [
  'HOMEPAGE',
  'ALBUMS',
  'PACKAGES',
  'BLOG',
  'INVITATIONS',
  'CONTACT',
];

export const MODULE_PRESETS: ModulePresetConfig[] = [
  {
    id: 'HOMEPAGE',
    order: 1,
    label: '1. Trang Chủ',
    shortBadge: 'TRANG CHỦ',
    defaultDisplayLabel: 'Phụ trách Trang Chủ & Đánh Giá',
    description: 'Quản lý Trang Chủ (/admin/home) & Đánh Giá Dâu Rể (/admin/testimonials)',
    defaultRoute: '/admin/home',
    adminPrefixes: ['/admin/home', '/admin/homepage', '/admin/testimonials'],
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'ALBUMS',
    order: 2,
    label: '2. Bộ Sưu Tập',
    shortBadge: 'BỘ SƯU TẬP',
    defaultDisplayLabel: 'Phụ trách Bộ Sưu Tập Album',
    description: 'Quản lý Bộ Sưu Tập Album (/admin/albums) & Trả Ảnh Khách (/admin/proofing)',
    defaultRoute: '/admin/albums',
    adminPrefixes: ['/admin/albums', '/admin/proofing'],
    colorClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  {
    id: 'PACKAGES',
    order: 3,
    label: '3. Gói Dịch Vụ',
    shortBadge: 'GÓI DỊCH VỤ',
    defaultDisplayLabel: 'Phụ trách Gói Dịch Vụ & Đơn Hàng',
    description: 'Quản lý Gói Dịch Vụ (/admin/packages) & Đơn Hàng Đặt Cọc (/admin/orders)',
    defaultRoute: '/admin/packages',
    adminPrefixes: ['/admin/packages', '/admin/orders'],
    colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    id: 'BLOG',
    order: 4,
    label: '4. Cẩm Nang Cưới',
    shortBadge: 'CẨM NANG CƯỚI',
    defaultDisplayLabel: 'Phụ trách Cẩm Nang Cưới (Blog)',
    description: 'Quản lý bài viết Blog SEO & Cẩm Nang Cưới (/admin/blog)',
    defaultRoute: '/admin/blog',
    adminPrefixes: ['/admin/blog'],
    colorClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    id: 'INVITATIONS',
    order: 5,
    label: '5. Thiệp Cưới Online',
    shortBadge: 'THIỆP CƯỚI',
    defaultDisplayLabel: 'Phụ trách Thiệp Cưới Online',
    description: 'Quản lý Thiệp Cưới Điện Tử & Mẫu Thiệp (/admin/invitations)',
    defaultRoute: '/admin/invitations',
    adminPrefixes: ['/admin/invitations'],
    colorClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    id: 'CONTACT',
    order: 6,
    label: '6. Liên Hệ & Lịch',
    shortBadge: 'LIÊN HỆ & LỊCH',
    defaultDisplayLabel: 'Phụ trách Leads, Lịch Đỏ–Xanh & Chi Nhánh',
    description: 'Khách Hàng Leads (/admin/leads), Lịch Đỏ–Xanh (/admin/calendar) & Chi Nhánh (/admin/locations)',
    defaultRoute: '/admin/leads',
    adminPrefixes: ['/admin/leads', '/admin/calendar', '/admin/locations', '/admin/studios', '/admin/comment-copilot'],
    colorClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
];

export const MODULE_PRESET_MAP: Record<ModulePermission, ModulePresetConfig> =
  MODULE_PRESETS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<ModulePermission, ModulePresetConfig>
  );

export const ADMIN_ONLY_PREFIXES = [
  '/admin/users',
  '/admin/settings',
  '/admin/seo',
  '/admin/seo-index',
  '/admin/social-autopilot',
  '/admin/notifications',
];

export const SHARED_ADMIN_PREFIXES = ['/admin/media'];

export function sanitizePermissions(raw: unknown): ModulePermission[] {
  if (!Array.isArray(raw)) return [];
  const validSet = new Set<string>(ALL_MODULE_PERMISSIONS);
  const deduped: ModulePermission[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const upper = item.trim().toUpperCase();
      if (validSet.has(upper) && !deduped.includes(upper as ModulePermission)) {
        deduped.push(upper as ModulePermission);
      }
    }
  }
  return deduped;
}

export function isFullAdminRole(role?: string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN';
}

export function isSuperAdminUser(user?: RbacUserLike | null): boolean {
  if (!user) return false;
  if (user.role !== 'SUPER_ADMIN') return false;
  const username = (user.username || '').trim().toLowerCase();
  const email = (user.email || '').trim().toLowerCase();
  return username === 'trunglnm' || email.startsWith('trunglnm');
}

export function getRequiredScopeForAdminPath(pathname: string): RouteAccessScope {
  const clean = pathname.replace(/\/+$/, '') || '/admin';

  if (clean === '/admin' || clean === '/admin/login') {
    return 'SHARED';
  }
  if (SHARED_ADMIN_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`))) {
    return 'SHARED';
  }
  if (clean === '/admin/google-ads-guide' || clean.startsWith('/admin/google-ads-guide/')) {
    return 'SUPER_ADMIN_ONLY';
  }
  if (clean === '/admin/ai-monitor' || clean.startsWith('/admin/ai-monitor/')) {
    return 'SUPER_ADMIN_ONLY';
  }
  if (clean === '/admin/settings/payment' || clean.startsWith('/admin/settings/payment/')) {
    return 'SUPER_ADMIN_ONLY';
  }
  if (ADMIN_ONLY_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`))) {
    return 'ADMIN_ONLY';
  }

  for (const preset of MODULE_PRESETS) {
    if (
      preset.adminPrefixes.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`))
    ) {
      return preset.id;
    }
  }

  // Default to ADMIN_ONLY for any unknown /admin/* route (fail-closed security)
  return 'ADMIN_ONLY';
}

export function hasModulePermission(
  user: RbacUserLike | null | undefined,
  scope: RouteAccessScope
): boolean {
  if (!user) return false;

  if (scope === 'SUPER_ADMIN_ONLY') {
    return isSuperAdminUser(user);
  }

  if (isFullAdminRole(user.role)) {
    return true;
  }

  if (scope === 'SHARED') {
    return true;
  }

  if (scope === 'ADMIN_ONLY') {
    return false;
  }

  const perms = sanitizePermissions(user.permissions);
  return perms.includes(scope);
}

export function canAccessAdminPath(
  user: RbacUserLike | null | undefined,
  pathname: string
): boolean {
  const clean = (pathname || '').split('?')[0].replace(/\/+$/, '') || '/admin';
  if (clean === '/admin/comment-copilot' || clean.startsWith('/admin/comment-copilot/')) {
    return (
      hasModulePermission(user, 'CONTACT') ||
      hasModulePermission(user, 'BLOG') ||
      hasModulePermission(user, 'ADMIN_ONLY')
    );
  }
  const scope = getRequiredScopeForAdminPath(pathname);
  return hasModulePermission(user, scope);
}

export function getDefaultHomeRouteForUser(user: RbacUserLike | null | undefined): {
  href: string;
  label: string;
} {
  if (!user || isFullAdminRole(user.role)) {
    return { href: '/admin', label: 'Tổng Quan Dashboard' };
  }
  const perms = sanitizePermissions(user.permissions);
  if (perms.length > 0) {
    const first = MODULE_PRESET_MAP[perms[0]];
    if (first) {
      return {
        href: first.defaultRoute,
        label: `Phân hệ ${first.shortBadge}`,
      };
    }
  }
  return { href: '/admin', label: 'Trang Tổng Quan' };
}

export function formatUserRoleBadge(user: RbacUserLike | null | undefined): string {
  if (!user) return 'EDITOR';
  if (user.role === 'SUPER_ADMIN') return 'SUPER ADMIN';
  if (user.role === 'ADMIN') return 'ADMIN TỔNG';

  const perms = sanitizePermissions(user.permissions);
  if (perms.length === 1) {
    return `EDITOR • ${MODULE_PRESET_MAP[perms[0]].shortBadge}`;
  }
  if (perms.length > 1) {
    return `EDITOR • ${perms.length} PHÂN HỆ`;
  }
  return 'EDITOR';
}

export function getScopeVietnameseName(scope: RouteAccessScope): string {
  if (scope === 'ADMIN_ONLY') return 'Quản Trị Tổng (Admin)';
  if (scope === 'SUPER_ADMIN_ONLY') return 'Super Admin';
  if (scope === 'SHARED') return 'Dùng Chung';
  return MODULE_PRESET_MAP[scope]?.label || scope;
}

/**
 * Generates Vietnamese corporate username from full name:
 * Last word (given name) + first letter of each preceding word (surname + middle names).
 * Examples:
 *   "Lê Nguyễn Minh Trung" -> "trunglnm"
 *   "Dương Thị Kim Oanh"   -> "oanhdtk"
 *   "Trương Thị Trâm Anh"  -> "anhttt"
 *   "Trung"                -> "trung"
 */
export function generateUsernameFromFullName(fullName: string): string {
  const cleaned = fullName
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();

  if (!cleaned) return '';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0];

  const firstName = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((word) => word[0])
    .join('');

  return `${firstName}${initials}`;
}
