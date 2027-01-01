'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Ticket,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Loader2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatVND } from '@/lib/utils';

interface VoucherItem {
  id: string;
  code: string;
  description: string | null;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  startDate: string;
  endDate: string;
  usageLimit: number;
  usedCount: number;
  applicableTo: string | null;
  isActive: boolean;
}

function AdminVouchersPageContent() {
  const searchParams = useSearchParams();
  const prefillAppliedRef = useRef(false);
  const [prefillBanner, setPrefillBanner] = useState<{ monthLabel: string } | null>(null);

  const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderAmount, setMinOrderAmount] = useState('5000000');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('3000000');
  const [usageLimit, setUsageLimit] = useState('50');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  });

  useEffect(() => {
    if (prefillAppliedRef.current) return;
    if (searchParams.get('prefill') !== '1') return;

    prefillAppliedRef.current = true;

    const rawCode = (searchParams.get('code') || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 32);
    const rawDescription = (searchParams.get('description') || '').trim().slice(0, 240);
    const rawStartDate = (searchParams.get('startDate') || '').trim();
    const rawEndDate = (searchParams.get('endDate') || '').trim();
    const rawMonthLabel = (searchParams.get('monthLabel') || '').trim();

    if (rawCode) setCode(rawCode);
    if (rawDescription) setDescription(rawDescription);
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawStartDate)) setStartDate(rawStartDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawEndDate)) setEndDate(rawEndDate);

    setDiscountType('PERCENT');
    setDiscountValue('10');
    setPrefillBanner({
      monthLabel: rawMonthLabel || 'Lịch Đỏ – Lịch Xanh',
    });
  }, [searchParams]);

  const loadVouchers = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/vouchers');
      const data = await res.json();
      if (data.success) setVouchers(data.vouchers || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVouchers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/admin/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          description,
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount || 0),
          maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
          usageLimit: Number(usageLimit || 50),
          startDate,
          endDate,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMessage({ type: 'ok', text: `Đã tạo mã ${data.voucher.code} thành công!` });
        setCode('');
        setDescription('');
        loadVouchers();
      } else {
        setMessage({ type: 'err', text: data.error || 'Không thể tạo voucher.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (v: VoucherItem) => {
    await fetch('/api/admin/vouchers', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: v.id, isActive: !v.isActive }),
    });
    loadVouchers();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa mã giảm giá này?')) return;
    await fetch(`/api/admin/vouchers?id=${id}`, { method: 'DELETE' });
    loadVouchers();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8 overflow-x-clip">
      <div>
        <h1 className="font-serif text-3xl font-light text-charcoal-900 flex items-center gap-3">
          <Ticket className="w-7 h-7 text-[#A68256]" />
          <span>Quản Lý Mã Giảm Giá (Voucher)</span>
        </h1>
        <p className="text-xs text-charcoal-500 mt-1">
          Tạo &amp; kiểm soát điều kiện áp dụng, thời hạn, giới hạn lượt dùng cho các chương trình khuyến mãi.
        </p>
      </div>

      {prefillBanner && (
        <div className="rounded-xl bg-[#F2F7F5] border border-[#2F6F5E]/30 px-4 py-3 text-xs text-[#1E4D40] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <TrendingUp className="w-4 h-4 text-[#2F6F5E] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="leading-relaxed">
              Đã điền sẵn cấu hình kích cầu từ <strong>Lịch Đỏ – Lịch Xanh ({prefillBanner.monthLabel})</strong>. Vui lòng rà soát điều kiện trước khi lưu.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/admin/calendar"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-[#2F6F5E]/30 hover:bg-[#E7F1ED] text-[#1E4D40] font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quay lại Lịch Cưới</span>
            </Link>
            <button
              type="button"
              onClick={() => setPrefillBanner(null)}
              aria-label="Đóng thông báo điền sẵn"
              className="p-1 rounded-lg hover:bg-[#2F6F5E]/15 text-[#1E4D40] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {message && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 border ${
            message.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* Create Voucher Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-4"
      >
        <h2 className="font-serif text-lg text-charcoal-900">Tạo Mã Giảm Giá Mới</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Mã Voucher *
            </label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="VD: WELCOME10"
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Loại giảm giá
            </label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'PERCENT' | 'FIXED')}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            >
              <option value="PERCENT">Phần trăm (%)</option>
              <option value="FIXED">Số tiền cố định (VNĐ)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Giá trị giảm *
            </label>
            <input
              required
              type="number"
              min={1}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Đơn tối thiểu (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Giảm tối đa (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              value={maxDiscountAmount}
              onChange={(e) => setMaxDiscountAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Giới hạn lượt dùng
            </label>
            <input
              type="number"
              min={1}
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Ngày bắt đầu
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Ngày hết hạn
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-[11px] uppercase tracking-wider text-stone-500 mb-1">
              Mô tả chương trình
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Ưu đãi chào mừng cặp đôi mới đặt lịch trực tuyến"
              className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-[#1C1917] hover:bg-[#A68256] text-white text-xs uppercase tracking-wider font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Tạo Voucher</span>
          </button>
        </div>
      </form>

      {/* Voucher Table */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang tải danh sách mã giảm giá...</span>
          </div>
        ) : vouchers.length === 0 ? (
          <div className="p-10 text-center text-stone-400 text-xs">
            Chưa có mã giảm giá nào.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-stone-500 uppercase tracking-wider border-b border-stone-200">
                <tr>
                  <th className="py-3 px-4">Mã</th>
                  <th className="py-3 px-4">Mức giảm</th>
                  <th className="py-3 px-4">Điều kiện</th>
                  <th className="py-3 px-4">Thời hạn</th>
                  <th className="py-3 px-4">Lượt dùng</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {vouchers.map((v) => {
                  const isExpired = new Date(v.endDate) < new Date();
                  return (
                    <tr key={v.id} className="hover:bg-stone-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-[#1C1917]">{v.code}</div>
                        {v.description && (
                          <div className="text-[11px] text-stone-500 mt-0.5">{v.description}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#8C6D46]">
                        {v.discountType === 'PERCENT'
                          ? `Giảm ${v.discountValue}%`
                          : `Giảm ${formatVND(v.discountValue)}`}
                        {v.maxDiscountAmount ? (
                          <div className="text-[10px] font-normal text-stone-500">
                            Tối đa {formatVND(v.maxDiscountAmount)}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 text-stone-600">
                        Đơn tối thiểu: {formatVND(v.minOrderAmount)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-stone-600">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-stone-400" />
                          {new Date(v.startDate).toLocaleDateString('vi-VN')} →{' '}
                          {new Date(v.endDate).toLocaleDateString('vi-VN')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        {v.usedCount} / {v.usageLimit}
                      </td>
                      <td className="py-3.5 px-4">
                        {isExpired ? (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-semibold">
                            Hết hạn
                          </span>
                        ) : v.isActive ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-semibold">
                            Đang hoạt động
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-semibold">
                            Tạm ngưng
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => handleToggle(v)}
                          title="Bật/tắt mã"
                          className="text-stone-600 hover:text-[#A68256] cursor-pointer align-middle"
                        >
                          {v.isActive ? (
                            <ToggleRight className="w-5 h-5 text-emerald-600 inline" />
                          ) : (
                            <ToggleLeft className="w-5 h-5 text-stone-400 inline" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(v.id)}
                          title="Xóa mã"
                          className="text-red-500 hover:text-red-700 cursor-pointer align-middle"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminVouchersPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Đang tải quản lý mã giảm giá...</span>
        </div>
      }
    >
      <AdminVouchersPageContent />
    </Suspense>
  );
}
