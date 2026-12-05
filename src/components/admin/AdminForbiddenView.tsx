import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowRight, Lock } from 'lucide-react';
import {
  MODULE_PRESET_MAP,
  getDefaultHomeRouteForUser,
  getScopeVietnameseName,
  sanitizePermissions,
  type RbacUserLike,
  type RouteAccessScope,
} from '@/lib/rbac';

interface AdminForbiddenViewProps {
  user: RbacUserLike;
  requiredScope: RouteAccessScope;
  attemptedPath: string;
}

export function AdminForbiddenView({
  user,
  requiredScope,
  attemptedPath,
}: AdminForbiddenViewProps) {
  const defaultRoute = getDefaultHomeRouteForUser(user);
  const assignedPermissions = sanitizePermissions(user.permissions);

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-3xl bg-[#FDFBF7] border border-[#A68256]/30 shadow-[0_20px_60px_rgba(28,25,23,0.06)] p-8 sm:p-10 text-center space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-[#FDF4F4] border border-[#9B2C2C]/25 text-[#8B1E1E] mx-auto flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-semibold">
            403 • FORBIDDEN
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917]">
            Khu Vực Giới Hạn Quyền Truy Cập
          </h1>
          <p className="text-sm text-[#57534E] font-light leading-relaxed">
            Tài khoản của bạn hiện không có quyền truy cập vào phân hệ{' '}
            <strong className="font-medium text-[#1C1917]">
              {getScopeVietnameseName(requiredScope)}
            </strong>{' '}
            (<code className="text-xs font-mono text-[#8C8275]">{attemptedPath}</code>).
          </p>
        </div>

        {assignedPermissions.length > 0 && (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#A68256]/20 p-4 space-y-2.5 text-left">
            <p className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#A68256] font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Phân Hệ Bạn Được Phân Công</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {assignedPermissions.map((perm) => {
                const preset = MODULE_PRESET_MAP[perm];
                return (
                  <Link
                    key={perm}
                    href={preset.defaultRoute}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium hover:opacity-85 transition-opacity ${preset.colorClass}`}
                  >
                    <span>{preset.label}</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href={defaultRoute.href}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium transition-colors"
          >
            <span>Quay Về {defaultRoute.label}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          <Link
            href="/admin"
            className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-3 rounded-full border border-[#A68256]/40 text-[#1C1917] hover:bg-[#F3EDE4] text-xs uppercase tracking-[0.16em] font-medium transition-colors"
          >
            Trang Tổng Quan
          </Link>
        </div>
      </div>
    </div>
  );
}

export default AdminForbiddenView;
