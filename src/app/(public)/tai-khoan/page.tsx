'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  User,
  LogOut,
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Save,
  ExternalLink,
  Truck,
  Heart,
  Eye,
  Trash2,
} from 'lucide-react';
import { DELIVERY_STATUS_STEPS } from '@/lib/shipping';
import { useWishlist } from '@/context/WishlistContext';
import { signOut as nextAuthSignOut } from 'next-auth/react';
import HumanVerification, {
  type HumanVerificationPayload,
} from '@/components/auth/HumanVerification';

interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  weddingDate?: string | null;
  address?: string | null;
}

interface CustomerOrder {
  id: string;
  orderCode: string;
  packageName: string;
  amount: number;
  totalEstimatedPrice?: number | null;
  status: 'PENDING' | 'PAID' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  paymentStatus?: string;
  paymentMethod?: string;
  deliveryStatus?: 'PREPARING' | 'PRINTING_PACKING' | 'SHIPPING' | 'DELIVERED';
  shippingProvince?: string | null;
  shippingFee?: number;
  weddingDate?: string | null;
  createdAt: string;
  items?: Array<{ name: string; quantity: number; price: number }> | null;
}

const ORDER_STEPS = [
  { key: 'PENDING', label: 'Chờ xác nhận' },
  { key: 'PAID', label: 'Đã đặt cọc' },
  { key: 'IN_PROGRESS', label: 'Đang thực hiện' },
  { key: 'COMPLETED', label: 'Hoàn thành' },
] as const;

function getStepIndex(status: CustomerOrder['status']): number {
  const idx = ORDER_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

function formatVnd(n?: number | null): string {
  if (!n || n <= 0) return 'Tư vấn Bespoke';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))}đ`;
}

export default function CustomerAccountPage() {
  const { wishlist, recentlyViewed, removeWishlist } = useWishlist();
  const [loading, setLoading] = useState(true);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [accountTab, setAccountTab] = useState<'orders' | 'profile' | 'wishlist' | 'recent'>('orders');

  // Auth form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [address, setAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [botResetKey, setBotResetKey] = useState(0);
  const [humanCheck, setHumanCheck] = useState<HumanVerificationPayload>({
    verified: false,
    mode: 'builtin',
    captchaToken: '',
    challengeToken: '',
    website_url: '',
  });

  const loadAccount = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/customer/me');
      const data = await res.json();
      if (data?.authenticated && data.customer) {
        setCustomer(data.customer);
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setFullName(data.customer.fullName || '');
        setPhone(data.customer.phone || '');
        setWeddingDate(data.customer.weddingDate || '');
        setAddress(data.customer.address || '');
      } else {
        setCustomer(null);
        setOrders([]);
      }
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!humanCheck.verified) {
      setErrorMsg(
        authTab === 'login'
          ? 'Vui lòng xác nhận bạn không phải là người máy trước khi đăng nhập.'
          : 'Vui lòng xác nhận bạn không phải là người máy trước khi đăng ký.'
      );
      return;
    }

    setSubmitting(true);

    try {
      const endpoint =
        authTab === 'login' ? '/api/customer/login' : '/api/customer/register';
      const botPayload = {
        captchaToken: humanCheck.captchaToken,
        challengeToken: humanCheck.challengeToken,
        website_url: humanCheck.website_url,
      };
      const payload =
        authTab === 'login'
          ? { email, password, ...botPayload }
          : { fullName, email, phone, password, weddingDate, ...botPayload };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBotResetKey((k) => k + 1);
        throw new Error(data.error || 'Xác thực thất bại.');
      }

      setPassword('');
      setBotResetKey((k) => k + 1);
      await loadAccount();
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi kết nối máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/customer/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, phone, weddingDate, address }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể cập nhật hồ sơ.');
      }
      setCustomer(data.customer);
      setSuccessMsg('Đã cập nhật hồ sơ cá nhân thành công!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi cập nhật.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/customer/logout', { method: 'POST' }).catch(() => {});
    await nextAuthSignOut({ redirect: false }).catch(() => {});
    setCustomer(null);
    setOrders([]);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] pt-32 flex items-center justify-center text-[#8C8275] gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#A68256]" />
        <span className="text-xs uppercase tracking-widest">Đang tải hồ sơ...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pt-28 pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="text-center space-y-2">
          <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <span>PLUSMOMENTS CLIENT PORTAL</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917]">
            {customer ? `Xin chào, ${customer.fullName}` : 'Tài Khoản Khách Hàng'}
          </h1>
        </header>

        {!customer ? (
          <div className="max-w-md mx-auto rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 p-7 sm:p-8 shadow-sm space-y-6">
            <div className="grid grid-cols-2 p-1 rounded-full bg-[#F3EDE4] border border-[#A68256]/20">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setErrorMsg('');
                  setBotResetKey((k) => k + 1);
                }}
                className={`py-2 rounded-full text-xs uppercase tracking-wider font-medium cursor-pointer transition-colors ${
                  authTab === 'login'
                    ? 'bg-[#1C1917] text-[#FAF7F2]'
                    : 'text-[#57534E]'
                }`}
              >
                Đăng Nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setErrorMsg('');
                  setBotResetKey((k) => k + 1);
                }}
                className={`py-2 rounded-full text-xs uppercase tracking-wider font-medium cursor-pointer transition-colors ${
                  authTab === 'register'
                    ? 'bg-[#1C1917] text-[#FAF7F2]'
                    : 'text-[#57534E]'
                }`}
              >
                Đăng Ký Mới
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authTab === 'register' && (
                <>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                      Họ Tên Dâu &amp; Rể *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="VD: Minh Anh & Quốc Bảo"
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                      Số Điện Thoại *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0901 577 993"
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                  Mật Khẩu *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                />
              </div>

              {authTab === 'register' && (
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                    Ngày Cưới Dự Kiến
                  </label>
                  <input
                    type="text"
                    value={weddingDate}
                    onChange={(e) => setWeddingDate(e.target.value)}
                    placeholder="VD: 20/12/2026"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
              )}

              <HumanVerification
                resetKey={botResetKey}
                onChange={setHumanCheck}
              />

              <button
                type="submit"
                disabled={submitting || !humanCheck.verified}
                className="w-full py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting
                  ? 'Đang xử lý...'
                  : authTab === 'login'
                    ? 'Đăng Nhập Tài Khoản'
                    : 'Tạo Tài Khoản Khách Hàng'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Navigation Pills + Logout */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#A68256]/22">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAccountTab('orders')}
                  className={`px-4 py-2 rounded-full text-xs uppercase tracking-wider font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    accountTab === 'orders'
                      ? 'bg-[#1C1917] text-[#FAF7F2]'
                      : 'bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Đơn Đặt Dịch Vụ ({orders.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('profile')}
                  className={`px-4 py-2 rounded-full text-xs uppercase tracking-wider font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    accountTab === 'profile'
                      ? 'bg-[#1C1917] text-[#FAF7F2]'
                      : 'bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E]'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Hồ Sơ Cá Nhân</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('wishlist')}
                  className={`px-4 py-2 rounded-full text-xs uppercase tracking-wider font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    accountTab === 'wishlist'
                      ? 'bg-[#1C1917] text-[#FAF7F2]'
                      : 'bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E]'
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span>Yêu Thích ({wishlist.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountTab('recent')}
                  className={`px-4 py-2 rounded-full text-xs uppercase tracking-wider font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    accountTab === 'recent'
                      ? 'bg-[#1C1917] text-[#FAF7F2]'
                      : 'bg-[#FDFBF7] border border-[#A68256]/25 text-[#57534E]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Đã Xem ({recentlyViewed.length})</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 rounded-full border border-[#A68256]/30 text-xs text-[#57534E] hover:text-red-700 hover:border-red-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng Xuất</span>
              </button>
            </div>

            {accountTab === 'wishlist' ? (
              <div className="space-y-4">
                {wishlist.length === 0 ? (
                  <div className="rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/35 p-10 text-center space-y-3">
                    <Heart className="w-8 h-8 text-[#A68256]/60 mx-auto" />
                    <p className="font-serif text-xl text-[#1C1917]">
                      Danh sách yêu thích đang trống
                    </p>
                    <Link
                      href="/bang-gia"
                      className="inline-flex px-5 py-2.5 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs uppercase tracking-wider"
                    >
                      Khám Phá Gói Dịch Vụ                     </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {wishlist.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          {item.coverImage ? (
                            <img
                              src={item.coverImage}
                              alt={item.name}
                              className="w-16 h-20 rounded-xl object-cover object-[50%_18%] shrink-0"
                            />
                          ) : (
                            <div className="w-16 h-20 rounded-xl bg-[#F3EDE4] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono uppercase text-[#A68256]">
                              {item.category || item.type}
                            </p>
                            <h3 className="font-serif text-base text-[#1C1917] truncate">
                              {item.name}
                            </h3>
                            {item.price ? (
                              <p className="text-xs font-medium text-[#8C6D46]">
                                {formatVnd(item.price)}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#A68256]/15 text-xs">
                          <Link
                            href={item.href}
                            className="text-[#8C6D46] hover:text-[#1C1917] font-medium"
                          >
                            Xem chi tiết →
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeWishlist(item.id)}
                            className="text-stone-400 hover:text-red-600 cursor-pointer"
                            aria-label="Xóa khỏi yêu thích"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : accountTab === 'recent' ? (
              <div className="space-y-4">
                {recentlyViewed.length === 0 ? (
                  <div className="rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/35 p-10 text-center space-y-3">
                    <Eye className="w-8 h-8 text-[#A68256]/60 mx-auto" />
                    <p className="font-serif text-xl text-[#1C1917]">
                      Bạn chưa xem chi tiết gói dịch vụ nào gần đây
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {recentlyViewed.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 hover:border-[#A68256] p-4 flex items-center gap-3 transition-colors"
                      >
                        {item.coverImage ? (
                          <img
                            src={item.coverImage}
                            alt={item.name}
                            className="w-14 h-16 rounded-xl object-cover object-[50%_18%] shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-16 rounded-xl bg-[#F3EDE4] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-[10px] font-mono uppercase text-[#A68256]">
                            {item.category || 'Gói dịch vụ'}
                          </p>
                          <h3 className="font-serif text-base text-[#1C1917] truncate">
                            {item.name}
                          </h3>
                          {item.price ? (
                            <p className="text-xs font-medium text-[#8C6D46]">
                              {formatVnd(item.price)}
                            </p>
                          ) : null}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ) : accountTab === 'orders' ? (
              <div className="space-y-4">
                {orders.length === 0 ? (
                  <div className="rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/35 p-10 text-center space-y-4">
                    <Package className="w-9 h-9 text-[#A68256]/60 mx-auto" />
                    <p className="font-serif text-xl text-[#1C1917]">
                      Bạn chưa có đơn đặt dịch vụ nào
                    </p>
                    <Link
                      href="/bang-gia"
                      className="inline-flex px-6 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em]"
                    >
                      Chọn Gói Dịch Vụ Ngay                     </Link>
                  </div>
                ) : (
                  orders.map((order) => {
                    const isCancelled = order.status === 'CANCELLED';
                    const activeStep = getStepIndex(order.status);
                    return (
                      <article
                        key={order.id}
                        className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-5 sm:p-6 space-y-4 shadow-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#A68256]/15">
                          <div>
                            <span className="font-mono text-xs text-[#A68256] font-semibold">
                              MÃ ĐƠN #{order.orderCode}
                            </span>
                            <h3 className="font-serif text-lg text-[#1C1917]">
                              {order.packageName}
                            </h3>
                          </div>
                          <div className="text-right">
                            <p className="font-serif text-lg text-[#8C6D46] font-medium">
                              {formatVnd(order.totalEstimatedPrice || order.amount)}
                            </p>
                            <span className="text-[11px] text-[#8C8275] inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(order.createdAt).toLocaleDateString('vi-VN')}
                            </span>
                          </div>
                        </div>

                        {/* 4-Step Real-Time Order Status Tracker */}
                        {isCancelled || order.status === 'FAILED' ? (
                          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs inline-flex items-center gap-2">
                            <XCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {order.status === 'FAILED'
                                ? 'Thanh toán không thành công. Bạn có thể thử thanh toán lại.'
                                : 'Đơn đặt dịch vụ này đã bị hủy.'}
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="grid grid-cols-4 gap-2 pt-1">
                              {ORDER_STEPS.map((step, idx) => {
                                const done = idx <= activeStep;
                                return (
                                  <div key={step.key} className="space-y-1.5">
                                    <div
                                      className={`h-1.5 rounded-full transition-colors ${
                                        done ? 'bg-[#A68256]' : 'bg-[#E8DFD1]'
                                      }`}
                                    />
                                    <p
                                      className={`text-[10px] sm:text-xs flex items-center gap-1 ${
                                        done
                                          ? 'text-[#1C1917] font-medium'
                                          : 'text-[#A8A29E] font-light'
                                      }`}
                                    >
                                      {done && (
                                        <CheckCircle2 className="w-3 h-3 text-[#A68256] shrink-0" />
                                      )}
                                      <span className="truncate">{step.label}</span>
                                    </p>
                                  </div>
                                );
                              })}
                            </div>

                            {/* Delivery / Album Handover Tracker */}
                            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#A68256]/20 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 font-medium text-[#8C6D46]">
                                  <Truck className="w-3.5 h-3.5" />
                                  <span>Giao nhận ấn phẩm / Bàn giao Album</span>
                                </span>
                                <span className="text-[#57534E]">
                                  {order.shippingProvince || 'Nội thành TP.HCM'}
                                  {order.shippingFee ? ` (+${formatVnd(order.shippingFee)})` : ' (Miễn phí)'}
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-1.5">
                                {DELIVERY_STATUS_STEPS.map((dStep, dIdx) => {
                                  const currentIdx = Math.max(
                                    0,
                                    DELIVERY_STATUS_STEPS.findIndex(
                                      (s) => s.key === (order.deliveryStatus || 'PREPARING')
                                    )
                                  );
                                  const reached = dIdx <= currentIdx;
                                  return (
                                    <div key={dStep.key} className="space-y-1">
                                      <div
                                        className={`h-1 rounded-full ${
                                          reached ? 'bg-emerald-600' : 'bg-stone-200'
                                        }`}
                                      />
                                      <p
                                        className={`text-[10px] truncate ${
                                          reached ? 'text-[#1C1917] font-medium' : 'text-stone-400'
                                        }`}
                                      >
                                        {dStep.shortLabel}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                          <span className="text-[#57534E]">
                            Ngày dự kiến: <strong>{order.weddingDate || 'Đang trao đổi'}</strong>
                          </span>
                          {(order.status === 'PENDING' || order.status === 'FAILED') && order.amount > 0 && (
                            <Link
                              href={`/thanh-toan/${order.orderCode}`}
                              className="inline-flex items-center gap-1 text-[#8C6D46] hover:underline font-medium"
                            >
                              <span>
                                {order.status === 'FAILED'
                                  ? 'Thử thanh toán lại (Sandbox / VietQR)'
                                  : 'Thanh toán cọc (Sandbox / VietQR)'}
                              </span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            ) : (
              <form
                onSubmit={handleProfileSave}
                className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-6 sm:p-8 space-y-4 max-w-xl"
              >
                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                    {errorMsg}
                  </div>
                )}
                {successMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs">
                    {successMsg}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                    Email Đăng Nhập
                  </label>
                  <input
                    type="email"
                    disabled
                    value={customer.email}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F3EDE4] border border-[#D4B996]/40 rounded-xl text-[#8C8275]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                    Họ Tên Dâu &amp; Rể *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                      Số Điện Thoại *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                      Ngày Cưới Dự Kiến
                    </label>
                    <input
                      type="text"
                      value={weddingDate}
                      onChange={(e) => setWeddingDate(e.target.value)}
                      placeholder="VD: 20/12/2026"
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1">
                    Địa Chỉ / Khu Vực Tổ Chức
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="VD: Quận 1, TP. Hồ Chí Minh"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Đang Lưu...' : 'Lưu Hồ Sơ'}</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
