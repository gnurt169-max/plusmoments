'use client';

import React, { useEffect, useState } from 'react';
import {
  Users,
  Search,
  Mail,
  Phone,
  Calendar,
  ShoppingBag,
  Star,
  Trash2,
  Loader2,
  RefreshCw,
} from 'lucide-react';

interface CustomerItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  weddingDate: string | null;
  address: string | null;
  createdAt: string;
  ordersCount: number;
  paidOrdersCount: number;
  totalPaidSpend: number;
  reviewsCount: number;
  latestOrderCode: string | null;
}

interface CustomerSummary {
  totalCustomers: number;
  payingCustomers: number;
  totalMemberRevenue: number;
}

function formatVnd(n: number) {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n || 0))}đ`;
}

export function AdminCustomersPanel() {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [summary, setSummary] = useState<CustomerSummary>({
    totalCustomers: 0,
    payingCustomers: 0,
    totalMemberRevenue: 0,
  });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchCustomers = async (q = search) => {
    setLoading(true);
    setError(null);
    try {
      const qs = q.trim() ? `?search=${encodeURIComponent(q.trim())}` : '';
      const res = await fetch(`/api/admin/customers${qs}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Không thể tải danh sách khách hàng.');
      } else {
        setCustomers(data.customers || []);
        setSummary(
          data.summary || {
            totalCustomers: 0,
            payingCustomers: 0,
            totalMemberRevenue: 0,
          }
        );
      }
    } catch {
      setError('Lỗi kết nối khi tải danh sách khách hàng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers('');
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchCustomers(search);
  };

  const handleDelete = async (c: CustomerItem) => {
    if (
      !confirm(
        `Xóa tài khoản khách hàng "${c.fullName}" (${c.email})?\nLịch sử đơn hàng cũ vẫn được bảo toàn.`
      )
    ) {
      return;
    }
    setDeletingId(c.id);
    try {
      const res = await fetch(`/api/admin/customers?id=${encodeURIComponent(c.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || 'Không thể xóa tài khoản khách hàng.');
      } else {
        fetchCustomers(search);
      }
    } catch {
      alert('Lỗi mạng khi xóa tài khoản.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#78716C] font-medium">
            Tổng Khách Hàng Đăng Ký
          </p>
          <p className="font-serif text-2xl text-[#1C1917] mt-1">{summary.totalCustomers}</p>
          <p className="text-[11px] text-[#78716C] mt-0.5">Tài khoản cổng /tai-khoan</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#78716C] font-medium">
            Khách Đã Thanh Toán
          </p>
          <p className="font-serif text-2xl text-emerald-700 mt-1">{summary.payingCustomers}</p>
          <p className="text-[11px] text-[#78716C] mt-0.5">Có đơn PAID / COMPLETED</p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-5">
          <p className="text-[11px] uppercase tracking-wider text-[#78716C] font-medium">
            Tổng Chi Tiêu Thành Viên
          </p>
          <p className="font-serif text-2xl text-[#A68256] mt-1">
            {formatVnd(summary.totalMemberRevenue)}
          </p>
          <p className="text-[11px] text-[#78716C] mt-0.5">Tính từ đơn hàng thực tế trong DB</p>
        </div>
      </div>

      {/* Search Toolbar */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-white p-3.5 rounded-2xl border border-stone-200"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo họ tên, email hoặc số điện thoại khách hàng..."
            className="w-full pl-10 pr-4 py-2 text-xs bg-[#FAF7F2] border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]/40"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Tìm kiếm
          </button>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              fetchCustomers('');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
        </div>
      </form>

      {/* Customer Table */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-stone-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#A68256]" />
            <span className="text-xs">Đang tải danh sách khách hàng...</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-xs text-red-600">{error}</div>
        ) : customers.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Users className="w-8 h-8 text-stone-300 mx-auto" />
            <p className="text-sm font-medium text-stone-700">
              Chưa có tài khoản khách hàng phù hợp
            </p>
            <p className="text-xs text-stone-500">
              Khách hàng đăng ký tại trang /login hoặc đặt dịch vụ sẽ hiển thị tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF7F2] border-b border-stone-200 text-[11px] uppercase tracking-wider text-[#57534E]">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Khách Hàng</th>
                  <th className="py-3.5 px-4 font-semibold">Liên Hệ</th>
                  <th className="py-3.5 px-4 font-semibold">Ngày Cưới</th>
                  <th className="py-3.5 px-4 font-semibold">Đơn &amp; Chi Tiêu</th>
                  <th className="py-3.5 px-4 font-semibold">Ngày Tạo</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#FAF7F2]/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#1C1917]">{c.fullName}</p>
                      {c.address && (
                        <p className="text-[11px] text-stone-500 truncate max-w-[220px]">
                          {c.address}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-stone-700">
                        <Mail className="w-3.5 h-3.5 text-[#A68256]" />
                        <span>{c.email}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-stone-500 font-mono text-[11px]">
                        <Phone className="w-3 h-3" />
                        <span>{c.phone || '—'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {c.weddingDate ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3EDE4] text-[#8C6D46] text-[11px] font-medium">
                          <Calendar className="w-3 h-3" />
                          {c.weddingDate}
                        </span>
                      ) : (
                        <span className="text-stone-400">Chưa cập nhật</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-medium text-[#1C1917]">
                          <ShoppingBag className="w-3.5 h-3.5 text-[#A68256]" />
                          {c.ordersCount} đơn
                        </span>
                        {c.reviewsCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-600">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            {c.reviewsCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-emerald-700 mt-0.5">
                        {formatVnd(c.totalPaidSpend)} ({c.paidOrdersCount} đã TT)
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-stone-500 font-mono text-[11px]">
                      {new Date(c.createdAt).toLocaleDateString('vi-VN')}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        disabled={deletingId === c.id}
                        onClick={() => handleDelete(c)}
                        title="Xóa tài khoản khách hàng"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-stone-200 text-stone-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {deletingId === c.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
