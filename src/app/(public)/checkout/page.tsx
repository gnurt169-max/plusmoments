'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  Aperture,
  CalendarDays,
  CheckCircle2,
  Tag,
  Loader2,
  ShieldCheck,
  Truck,
  MapPin,
  CreditCard,
  X,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { SHIPPING_ZONES, calculateShippingFee } from '@/lib/shipping';
import { parseFlexibleDateKey } from '@/lib/wedding-calendar';

interface AddonOption {
  id: string;
  name: string;
  description?: string | null;
  price: number;
  unit: string;
}

interface PaymentMethodOption {
  id: 'VIETQR_SEPAY' | 'VIETQR_CASSO' | 'PAYOS' | 'VNPAY' | 'MOMO' | 'MANUAL';
  label: string;
  sublabel: string;
}

function formatVnd(n: number): string {
  if (!n || n <= 0) return 'Tư vấn Bespoke';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))}đ`;
}

function formatDateKeyToVnDisplay(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function CheckoutPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items, subtotal, addItem, removeItem, updateQuantity, clearCart } = useCart();

  const [addons, setAddons] = useState<AddonOption[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [preWeddingDateKey, setPreWeddingDateKey] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherChecking, setVoucherChecking] = useState(false);
  const [voucherError, setVoucherError] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountAmount: number;
    description?: string | null;
  } | null>(null);
  const autoValidatedVoucherRef = useRef<string | null>(null);
  const queryHydratedRef = useRef<boolean>(false);
  const [shippingProvince, setShippingProvince] = useState(SHIPPING_ZONES[0].province);
  const [shippingDistrict, setShippingDistrict] = useState(SHIPPING_ZONES[0].districts[0]);
  const [shippingAddress, setShippingAddress] = useState('');
  const [availableMethods, setAvailableMethods] = useState<PaymentMethodOption[]>([
    {
      id: 'VIETQR_SEPAY',
      label: 'Chuyển khoản VietQR',
      sublabel: 'Xác nhận tự động 3–5 giây',
    },
    {
      id: 'MANUAL',
      label: 'Chốt lịch tại Studio',
      sublabel: 'Thanh toán trực tiếp khi ký hợp đồng',
    },
  ]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption['id']>('VIETQR_SEPAY');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [slotConflictCode, setSlotConflictCode] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<{
    orderCode: string;
    totalEstimatedPrice: number;
    amount: number;
  } | null>(null);

  useEffect(() => {
    // Auto-fill if customer is signed in
    fetch('/api/customer/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.customer) {
          setCustomerName((prev) => prev || data.customer.fullName || '');
          setCustomerEmail((prev) => prev || data.customer.email || '');
          setCustomerPhone((prev) => prev || data.customer.phone || '');
          setWeddingDate((prev) => prev || data.customer.weddingDate || '');
        }
      })
      .catch(() => {});

    // Load active optional add-ons from PostgreSQL
    fetch('/api/addons')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.addons)) {
          setAddons(data.addons.slice(0, 6));
        }
      })
      .catch(() => {});

    // Load currently enabled real payment gateways from Admin settings
    fetch('/api/payments/methods')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && data.methods) {
          const m = data.methods;
          const opts: PaymentMethodOption[] = [];

          if (m.vietqr?.enabled) {
            if (m.vietqr.provider === 'PAYOS') {
              opts.push({
                id: 'PAYOS',
                label: 'VietQR PayOS',
                sublabel: 'Quét mã QR liên ngân hàng tức thì',
              });
            } else {
              opts.push({
                id: m.vietqr.methodCode === 'VIETQR_CASSO' ? 'VIETQR_CASSO' : 'VIETQR_SEPAY',
                label: 'Chuyển khoản VietQR',
                sublabel: 'Khớp giao dịch tự động 3–5 giây',
              });
            }
          }

          if (m.vnpay?.enabled) {
            opts.push({
              id: 'VNPAY',
              label: 'Cổng VNPay',
              sublabel:
                m.vnpay.mode === 'sandbox'
                  ? 'Thẻ ATM / Visa / Master (Sandbox)'
                  : 'Thẻ ATM / Visa / Mastercard',
            });
          }

          if (m.momo?.enabled) {
            opts.push({
              id: 'MOMO',
              label: 'Ví Điện Tử MoMo',
              sublabel:
                m.momo.mode === 'sandbox' ? 'Quét QR / App MoMo (Sandbox)' : 'Quét QR / App MoMo',
            });
          }

          opts.push({
            id: 'MANUAL',
            label: 'Chốt lịch tại Studio',
            sublabel: 'Đặt lịch trước, thanh toán trực tiếp',
          });

          setAvailableMethods(opts);
          setPaymentMethod(opts[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const selectedZone =
    SHIPPING_ZONES.find((z) => z.province === shippingProvince) || SHIPPING_ZONES[0];
  const { fee: shippingFee } = calculateShippingFee(shippingProvince);

  const validateVoucherAgainstServer = useCallback(
    async (rawCode: string, currentSubtotal: number) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) {
        setVoucherError('Vui lòng nhập mã giảm giá.');
        setAppliedVoucher(null);
        return;
      }
      setVoucherChecking(true);
      setVoucherError('');
      try {
        const res = await fetch('/api/vouchers/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, subtotal: currentSubtotal }),
        });
        const data = await res.json();
        if (!res.ok || !data.valid) {
          setAppliedVoucher(null);
          setVoucherError(data.error || 'Mã giảm giá không hợp lệ.');
        } else {
          setAppliedVoucher({
            code: data.voucher.code,
            discountAmount: data.discountAmount,
            description: data.voucher.description,
          });
        }
      } catch {
        setVoucherError('Không thể kiểm tra mã giảm giá lúc này.');
      } finally {
        setVoucherChecking(false);
      }
    },
    []
  );

  // Prefill weddingDate, preWeddingDate, and voucher from Calendar funnel query params
  useEffect(() => {
    if (queryHydratedRef.current) return;
    queryHydratedRef.current = true;

    const rawWedding = searchParams.get('weddingDate');
    const parsedWeddingKey = parseFlexibleDateKey(rawWedding);
    if (parsedWeddingKey) {
      setWeddingDate(formatDateKeyToVnDisplay(parsedWeddingKey));
    }

    const rawPre = searchParams.get('preWeddingDate');
    const parsedPreKey = parseFlexibleDateKey(rawPre);
    if (parsedPreKey && parsedPreKey !== parsedWeddingKey) {
      setPreWeddingDateKey(parsedPreKey);
    }

    const rawVoucher = (searchParams.get('voucher') || '').trim().toUpperCase();
    if (rawVoucher) {
      setVoucherCode(rawVoucher);
    }
  }, [searchParams]);

  // Auto-validate voucher from query param once cart subtotal is available (runs at most once per query code)
  useEffect(() => {
    const queryVoucher = (searchParams.get('voucher') || '').trim().toUpperCase();
    if (!queryVoucher) return;
    if (items.length === 0 || subtotal <= 0) return;
    if (autoValidatedVoucherRef.current === queryVoucher) return;

    autoValidatedVoucherRef.current = queryVoucher;
    validateVoucherAgainstServer(queryVoucher, subtotal);
  }, [searchParams, items.length, subtotal, validateVoucherAgainstServer]);

  const handleApplyVoucher = async () => {
    await validateVoucherAgainstServer(voucherCode, subtotal);
  };

  const previewDiscount = appliedVoucher?.discountAmount || 0;
  const finalTotal = Math.max(0, subtotal - previewDiscount + shippingFee);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setErrorMsg('Giỏ dịch vụ của bạn đang trống.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setSlotConflictCode(null);

    const trimmedNotes = notes.trim();
    const preWeddingTag = preWeddingDateKey
      ? `[Combo Pre-Wedding dự kiến: ${formatDateKeyToVnDisplay(preWeddingDateKey)}]`
      : '';
    const composedNotes = preWeddingTag
      ? trimmedNotes && !trimmedNotes.includes(preWeddingTag)
        ? `${trimmedNotes}\n${preWeddingTag}`
        : trimmedNotes || preWeddingTag
      : trimmedNotes;

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          weddingDate,
          notes: composedNotes,
          voucherCode: appliedVoucher?.code || undefined,
          paymentMethod,
          shippingProvince,
          shippingDistrict,
          shippingAddress,
          items,
        }),
      });

      const data = await res.json();
      if (res.status === 409) {
        setSlotConflictCode(data.code || 'SLOT_CONFLICT');
        let conflictMessage =
          data.error ||
          'Ngày bạn chọn hiện không còn suất ekip trống. Vui lòng chọn ngày khác.';
        if (data.code === 'SLOT_HELD' && data.holdExpiresAt) {
          const parsedExp = new Date(data.holdExpiresAt);
          if (!Number.isNaN(parsedExp.getTime())) {
            const hhmm = new Intl.DateTimeFormat('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }).format(parsedExp);
            conflictMessage = `${conflictMessage} (Dự kiến mở lại lúc ${hhmm} nếu giao dịch chưa hoàn tất).`;
          }
        }
        setErrorMsg(conflictMessage);
        return;
      }
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tạo đơn đặt dịch vụ.');
      }

      clearCart();
      const createdCode = data.order?.orderCode;

      if (paymentMethod === 'MANUAL' || !createdCode) {
        setCreatedOrder({
          orderCode: createdCode || '',
          totalEstimatedPrice: data.order.totalEstimatedPrice || 0,
          amount: data.order.amount || 0,
        });
        return;
      }

      // For redirect-based real gateways (PayOS / VNPay / MoMo), immediately launch official payment session
      if (paymentMethod === 'VNPAY' || paymentMethod === 'MOMO' || paymentMethod === 'PAYOS') {
        const endpoint =
          paymentMethod === 'VNPAY'
            ? '/api/payments/vnpay/create'
            : paymentMethod === 'MOMO'
              ? '/api/payments/momo/create'
              : '/api/payments/payos/create';

        try {
          const gwRes = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderCode: createdCode }),
          });
          const gwData = await gwRes.json();
          const targetUrl = gwData.paymentUrl || gwData.payUrl || gwData.checkoutUrl;
          if (gwRes.ok && gwData.success && targetUrl) {
            window.location.href = targetUrl;
            return;
          }
        } catch {
          // Fallback cleanly to order payment page where customer can retry or switch to VietQR
        }
      }

      router.push(`/thanh-toan/${createdCode}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi kết nối máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] pt-28 pb-24 px-4">
        <div className="max-w-xl mx-auto rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 p-8 sm:p-10 text-center space-y-5 shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9 text-emerald-600" />
          </div>
          <p className="text-[11px] font-mono uppercase tracking-[0.24em] text-[#A68256]">
            ĐƠN ĐẶT DỊCH VỤ ĐÃ ĐƯỢC TẠO
          </p>
          <h1 className="font-serif text-3xl text-[#1C1917]">
            Mã Đơn #{createdOrder.orderCode}
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            PlusMoments đã tiếp nhận đơn đặt dịch vụ của hai bạn và gửi email xác nhận. Bạn có thể theo dõi trạng thái xử lý theo thời gian thực tại trang Hồ sơ khách hàng.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Link
              href="/tai-khoan"
              className="px-6 py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium transition-colors"
            >
              Theo Dõi Trạng Thái Đơn
            </Link>
            <Link
              href="/bang-gia"
              className="px-6 py-3 rounded-full border border-[#A68256]/40 text-[#1C1917] text-xs uppercase tracking-[0.16em] font-medium hover:bg-[#F3EDE4] transition-colors"
            >
              Quay Lại Gói Dịch Vụ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pt-28 pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Header */}
        <header className="text-center space-y-3 max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>BOOKING BAG &amp; CHECKOUT</span>
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-normal text-[#1C1917]">
            Giỏ Dịch Vụ &amp; Đặt Lịch
          </h1>
          <p className="text-sm text-[#57534E] font-light">
            Hoàn tất chọn gói chụp ảnh, phim cưới, dịch vụ bổ sung và xác nhận lịch trình cùng PlusMoments Atelier.
          </p>
        </header>

        {items.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/35 p-12 text-center space-y-5">
            <ShoppingBag className="w-10 h-10 text-[#A68256]/60 mx-auto" />
            <h2 className="font-serif text-2xl text-[#1C1917]">Giỏ dịch vụ của bạn đang trống</h2>
            <p className="text-xs sm:text-sm text-[#57534E] font-light">
              Khám phá các gói dịch vụ cưới hoặc thiệp cưới online và thêm vào giỏ để dự toán &amp; đặt lịch nhanh chóng.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/bang-gia"
                className="px-6 py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium transition-colors"
              >
                Khám Phá Gói Dịch Vụ               </Link>
              <Link
                href="/thiep-cuoi"
                className="px-6 py-3 rounded-full border border-[#A68256]/40 text-[#1C1917] text-xs uppercase tracking-[0.16em] font-medium hover:bg-[#F3EDE4] transition-colors"
              >
                Xem Thiệp Cưới Online
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT: Selected Services + Optional Addons */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#A68256]/20">
                  <h2 className="font-serif text-xl text-[#1C1917]">
                    Dịch Vụ Đã Chọn ({items.length})
                  </h2>
                  <button
                    type="button"
                    onClick={clearCart}
                    className="text-xs text-[#8C8275] hover:text-red-600 transition-colors cursor-pointer"
                  >
                    Xóa tất cả
                  </button>
                </div>

                <div className="divide-y divide-[#A68256]/15">
                  {items.map((item) => (
                    <div key={item.id} className="py-4 flex items-center gap-4">
                      {item.coverImage ? (
                        <img
                          src={item.coverImage}
                          alt={item.name}
                          className="w-16 h-20 rounded-xl object-cover object-[50%_18%] border border-[#A68256]/20 shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-20 rounded-xl bg-[#F3EDE4] border border-[#A68256]/20 flex items-center justify-center shrink-0">
                          <Aperture className="w-5 h-5 text-[#A68256]" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-widest text-[#A68256]">
                          {item.type === 'PACKAGE'
                            ? 'Gói Dịch Vụ'
                            : item.type === 'ADDON'
                              ? 'Dịch Vụ Bổ Sung'
                              : 'Thiệp Cưới'}
                        </span>
                        <h3 className="font-serif text-base text-[#1C1917] truncate">
                          {item.name}
                        </h3>
                        <p className="text-xs font-medium text-[#8C6D46] mt-0.5">
                          {formatVnd(item.price)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          aria-label="Giảm số lượng"
                          className="w-8 h-8 rounded-full border border-[#A68256]/30 flex items-center justify-center hover:bg-[#F3EDE4] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          aria-label="Tăng số lượng"
                          className="w-8 h-8 rounded-full border border-[#A68256]/30 flex items-center justify-center hover:bg-[#F3EDE4] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Xóa ${item.name}`}
                          className="ml-1 p-2 text-[#8C8275] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Optional Add-ons Quick Picker */}
              {addons.length > 0 && (
                <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-6 space-y-4">
                  <h3 className="font-serif text-lg text-[#1C1917]">
                    Dịch Vụ Cộng Thêm Tùy Chọn
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {addons.map((addon) => (
                      <div
                        key={addon.id}
                        className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/20 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#1C1917] truncate">
                            {addon.name}
                          </p>
                          <p className="text-[11px] text-[#8C6D46] font-mono">
                            +{formatVnd(addon.price)} {addon.unit}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            addItem({
                              id: addon.id,
                              type: 'ADDON',
                              name: addon.name,
                              price: addon.price,
                              unit: addon.unit,
                            })
                          }
                          className="px-3 py-1.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[10px] uppercase tracking-wider cursor-pointer shrink-0 transition-colors"
                        >
                          + Thêm
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: Customer Info & Order Summary */}
            <form
              onSubmit={handleCheckout}
              className="lg:col-span-5 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 p-6 sm:p-7 space-y-5 shadow-sm"
            >
              <h2 className="font-serif text-xl text-[#1C1917] pb-3 border-b border-[#A68256]/20">
                Thông Tin Đặt Lịch
              </h2>

              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs space-y-2">
                  <p>{errorMsg}</p>
                  {slotConflictCode && (
                    <Link
                      href="/lich-cuoi"
                      className="inline-flex items-center gap-1 font-semibold underline text-red-900 hover:text-[#A68256]"
                    >
                      <span>Xem Lịch Đỏ – Lịch Xanh để chọn ngày còn trống</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )}

              <div className="space-y-3.5">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                    Họ Tên Dâu &amp; Rể *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="VD: Minh Anh & Quốc Bảo"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                      Số Điện Thoại *
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0901 577 993"
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                      Email Xác Nhận *
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="email@example.com"
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                    Ngày Dự Kiến Cưới / Chụp
                  </label>
                  <input
                    type="text"
                    value={weddingDate}
                    onChange={(e) => setWeddingDate(e.target.value)}
                    placeholder="VD: 20/12/2026"
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                  {preWeddingDateKey && (
                    <div className="mt-2 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F2F7F5] border border-[#2F6F5E]/30 text-[11px] text-[#1E4D40]">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <CalendarDays className="w-3.5 h-3.5 shrink-0 text-[#2F6F5E]" />
                        <span className="truncate">
                          Lịch chụp Pre-Wedding dự kiến (Combo 2 mốc):{' '}
                          <strong className="font-mono">
                            {formatDateKeyToVnDisplay(preWeddingDateKey)}
                          </strong>
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreWeddingDateKey(null)}
                        aria-label="Bỏ chọn ngày chụp Pre-Wedding"
                        className="p-0.5 rounded hover:bg-[#2F6F5E]/15 text-[#1E4D40] shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Shipping / Location Surcharge */}
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#8C6D46] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      <span>Địa Chỉ Giao Ấn Phẩm / Địa Điểm Chụp</span>
                    </span>
                    <span className="font-mono text-[#1C1917]">
                      {shippingFee === 0 ? 'Miễn phí' : `+${formatVnd(shippingFee)}`}
                    </span>
                  </div>

                  <select
                    aria-label="Khu vực / Tỉnh thành"
                    value={shippingProvince}
                    onChange={(e) => {
                      const nextZone =
                        SHIPPING_ZONES.find((z) => z.province === e.target.value) ||
                        SHIPPING_ZONES[0];
                      setShippingProvince(nextZone.province);
                      setShippingDistrict(nextZone.districts[0]);
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#D4B996]/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  >
                    {SHIPPING_ZONES.map((z) => (
                      <option key={z.province} value={z.province}>
                        {z.label}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      aria-label="Quận / Huyện"
                      value={shippingDistrict}
                      onChange={(e) => setShippingDistrict(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-[#D4B996]/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    >
                      {selectedZone.districts.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-[#A68256] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="Số nhà, tên đường..."
                        className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#D4B996]/60 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                      />
                    </div>
                  </div>
                </div>

                {/* DB-Backed Voucher Validation */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] font-medium">
                    Mã Giảm Giá / Voucher (Tùy chọn)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-[#A68256] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={voucherCode}
                        onChange={(e) => {
                          setVoucherCode(e.target.value.toUpperCase());
                          setVoucherError('');
                        }}
                        placeholder="VD: WELCOME10, VIPWEDDING"
                        className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-[#D4B996]/60 rounded-xl uppercase font-mono focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyVoucher}
                      disabled={voucherChecking}
                      className="px-4 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-wider font-medium cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {voucherChecking ? '...' : 'Áp Dụng'}
                    </button>
                  </div>
                  {voucherError && (
                    <p className="text-[11px] text-red-600">{voucherError}</p>
                  )}
                  {appliedVoucher && (
                    <p className="text-[11px] text-emerald-700 font-medium">
                      ✓ Đã áp dụng {appliedVoucher.code}: giảm {formatVnd(appliedVoucher.discountAmount)}
                    </p>
                  )}
                </div>

                {/* Payment Gateway Selector (Dynamically synced with enabled Admin gateways) */}
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1.5 font-medium flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#A68256]" />
                    <span>Phương Thức Thanh Toán / Đặt Cọc</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableMethods.map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`py-2.5 px-3 rounded-xl text-left border transition-colors cursor-pointer ${
                          paymentMethod === pm.id
                            ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                            : 'bg-white text-[#1C1917] border-[#D4B996]/50 hover:border-[#A68256]'
                        }`}
                      >
                        <span className="block text-xs font-semibold">{pm.label}</span>
                        <span
                          className={`block text-[10.5px] mt-0.5 ${
                            paymentMethod === pm.id ? 'text-[#D4B996]' : 'text-[#78716C]'
                          }`}
                        >
                          {pm.sublabel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#57534E] mb-1 font-medium">
                    Ghi Chú Riêng
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Chia sẻ địa điểm tổ chức hoặc yêu cầu riêng..."
                    className="w-full px-3.5 py-2 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
              </div>

              {/* Totals */}
              <div className="pt-4 border-t border-[#A68256]/20 space-y-2 text-xs">
                <div className="flex justify-between text-[#57534E]">
                  <span>Tạm tính dịch vụ</span>
                  <span className="font-mono">{formatVnd(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>Phí giao ấn phẩm / di chuyển</span>
                  <span className="font-mono">
                    {shippingFee === 0 ? 'Miễn phí (0đ)' : `+${formatVnd(shippingFee)}`}
                  </span>
                </div>
                {previewDiscount > 0 && appliedVoucher && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Giảm giá ({appliedVoucher.code})</span>
                    <span className="font-mono">-{formatVnd(previewDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-serif text-[#1C1917] pt-2 border-t border-[#A68256]/15">
                  <span>Tổng Dự Toán</span>
                  <span className="font-semibold text-[#8C6D46]">{formatVnd(finalTotal)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="luxury-cta-shimmer w-full py-3.5 px-6 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang Khởi Tạo Đơn...</span>
                  </>
                ) : (
                  <>
                    <span>XÁC NHẬN ĐẶT DỊCH VỤ</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <p className="text-[11px] text-[#8C8275] flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#A68256]" />
                <span>Minh bạch hợp đồng • Theo dõi trạng thái trực tuyến</span>
              </p>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F2] pt-36 pb-24 flex items-center justify-center gap-2 text-sm text-[#57534E]">
          <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
          <span>Đang tải giỏ dịch vụ &amp; đặt lịch...</span>
        </div>
      }
    >
      <CheckoutPageContent />
    </Suspense>
  );
}
