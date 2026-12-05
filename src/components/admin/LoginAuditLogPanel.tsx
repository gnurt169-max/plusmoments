'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Monitor,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface LoginLogItem {
  id: string;
  userId: string | null;
  username: string;
  fullName: string | null;
  status: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

function formatReadableDevice(ua?: string | null): string {
  if (!ua || ua === 'unknown') return 'Không xác định';

  let browser = 'Trình duyệt khác';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\/|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\/|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua)) browser = 'Safari';

  let os = 'Desktop';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} • ${os}`;
}

function renderStatusBadge(status: string) {
  if (status === 'SUCCESS') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" />
        <span>Thành công</span>
      </span>
    );
  }
  if (status === 'FAILED_PASSWORD') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-red-50 text-red-700 border border-red-200">
        <XCircle className="w-3 h-3" />
        <span>Sai mật khẩu</span>
      </span>
    );
  }
  if (status === 'BLOCKED') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-stone-200 text-stone-800 border border-stone-300">
        <AlertTriangle className="w-3 h-3" />
        <span>Tài khoản bị khóa</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
      <AlertTriangle className="w-3 h-3" />
      <span>Sai tên đăng nhập</span>
    </span>
  );
}

export function LoginAuditLogPanel() {
  const [logs, setLogs] = useState<LoginLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ totalSuccess: 0, totalFailed: 0 });
  const [usernameFilter, setUsernameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SUCCESS' | 'FAILED'>('ALL');

  const fetchLogs = useCallback(async (targetPage: number, q: string, status: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(targetPage),
        limit: '25',
        status,
      });
      if (q.trim()) params.set('username', q.trim());

      const res = await fetch(`/api/admin/login-logs?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Không thể tải nhật ký đăng nhập.');
      } else {
        setLogs(data.logs || []);
        setTotal(data.pagination?.total || 0);
        setTotalPages(data.pagination?.totalPages || 1);
        setStats(data.stats || { totalSuccess: 0, totalFailed: 0 });
      }
    } catch {
      setError('Lỗi kết nối khi tải nhật ký đăng nhập.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs(page, usernameFilter, statusFilter);
  }, [page, usernameFilter, statusFilter, fetchLogs]);

  return (
    <div className="space-y-4">
      {/* KPI & Filter Toolbar */}
      <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-[#A68256]" />
            <span>Chỉ hiển thị cho Super Admin trunglnm</span>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
            Thành công: <strong>{stats.totalSuccess}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            Thất bại: <strong>{stats.totalFailed}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={usernameFilter}
              onChange={(e) => {
                setUsernameFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Lọc theo @username..."
              className="pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-xs text-stone-800 focus:outline-none focus:border-[#A68256] w-48"
            />
          </div>

          <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-0.5 text-xs">
            {(
              [
                { id: 'ALL', label: 'Tất cả' },
                { id: 'SUCCESS', label: 'Thành công' },
                { id: 'FAILED', label: 'Thất bại' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setStatusFilter(opt.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-[#1C1917] text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchLogs(page, usernameFilter, statusFilter)}
            title="Làm mới nhật ký"
            className="p-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Audit Log Table */}
      {error ? (
        <div className="p-5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs">
          {error}
        </div>
      ) : loading && logs.length === 0 ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-stone-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
          <span>Đang tải nhật ký đăng nhập...</span>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FAF7F2] text-[11px] uppercase tracking-wider text-stone-500">
                  <th className="py-3.5 px-5 font-semibold">Thời Gian</th>
                  <th className="py-3.5 px-4 font-semibold">Thành Viên</th>
                  <th className="py-3.5 px-4 font-semibold">Trạng Thái</th>
                  <th className="py-3.5 px-4 font-semibold">Địa Chỉ IP</th>
                  <th className="py-3.5 px-5 font-semibold">Thiết Bị / Trình Duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-stone-400 italic">
                      Chưa có bản ghi đăng nhập nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF7F2]/50 transition-colors">
                      <td className="py-3.5 px-5 font-mono text-[11px] text-stone-600 whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString('vi-VN', {
                          timeZone: 'Asia/Ho_Chi_Minh',
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#1C1917]">
                          {log.fullName || 'Tài khoản không xác định'}
                        </p>
                        <p className="text-[11px] font-mono text-stone-500">@{log.username}</p>
                      </td>
                      <td className="py-3.5 px-4">{renderStatusBadge(log.status)}</td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-stone-600">
                        {log.ipAddress || 'unknown'}
                      </td>
                      <td className="py-3.5 px-5 text-stone-600">
                        <span
                          title={log.userAgent || ''}
                          className="inline-flex items-center gap-1.5 text-[11px]"
                        >
                          <Monitor className="w-3.5 h-3.5 text-[#A68256] shrink-0" />
                          <span>{formatReadableDevice(log.userAgent)}</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 border-t border-stone-200/80 bg-[#FAF7F2]/60 flex items-center justify-between text-xs text-stone-600">
            <span>
              Tổng cộng <strong>{total}</strong> lượt đăng nhập • Trang {page}/{totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Trước</span>
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
              >
                <span>Sau</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LoginAuditLogPanel;
