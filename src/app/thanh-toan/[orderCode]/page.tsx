'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { trackPurchase } from '@/lib/tracking';
import {
  QrCode,
  Copy,
  Check,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Loader2,
  AlertTriangle,
  Aperture,
  CreditCard,
  Wallet,
  RefreshCw,
} from 'lucide-react';

interface SelectedAddonItem {
  id: string;
  name: string;
  price: number;
  quantity?: number;
  total?: number;
  unit?: string;
}

interface OrderData {
  id?: string;
  orderCode: string;
  paymentCode?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  packageName: string;
  amount: number;
  paidAmount?: number;
  basePrice?: number | null;
  totalEstimatedPrice?: number | null;
  selectedAddons?: SelectedAddonItem[] | null;
  notes?: string | null;
  status: 'PENDING' | 'PAID' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  paymentStatus?: string;
  paymentMethod?: string;
  shippingFee?: number;
  shippingProvince?: string | null;
  voucherCode?: string | null;
  discountAmount?: number;
  deliveryStatus?: string;
  paidAt?: string | null;
  transactionId?: string | null;
  createdAt: string;
}

interface BankData {
  bankBin: string;
  bankShortName: string;
  bankAccountNumber: string;
  bankAccountName: string;
}

interface PublicPaymentMethods {
  vietqr: {
    enabled: boolean;
    provider: 'SEPAY' | 'CASSO' | 'PAYOS';
    methodCode: 'VIETQR_SEPAY' | 'VIETQR_CASSO' | 'PAYOS';
    bankBin: string;
    bankShortName: string;
    bankAccountNumber: string;
  };
  vnpay: {
    enabled: boolean;
    mode: 'sandbox' | 'production';
  };
  momo: {
    enabled: boolean;
    mode: 'sandbox' | 'production';
  };
  manual: {
    enabled: boolean;
  };
  allowSandboxSimulation: boolean;
}

type ActiveGatewayTab = 'VIETQR' | 'PAYOS' | 'VNPAY' | 'MOMO';

function formatVnd(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.max(0, Math.round(n || 0)))} đ`;
}

export default function OrderPaymentPage({
  params,
}: {
  params: { orderCode: string };
}) {
  const { orderCode } = params;
  const [order, setOrder] = useState<OrderData | null>(null);
  const [bank, setBank] = useState<BankData | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PublicPaymentMethods | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveGatewayTab>('VIETQR');
  const [tracking, setTracking] = useState<{
    googleAdsId?: string;
    googleAdsPurchaseLabel?: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<string>('UNPAID');
  const [isSuccess, setIsSuccess] = useState(false);
  const [transactionId, setTransactionId] = useState<string | null>(null);

  const [gatewayLaunching, setGatewayLaunching] = useState<ActiveGatewayTab | null>(null);
  const [gatewayNotice, setGatewayNotice] = useState<{ type: 'info' | 'err'; text: string } | null>(
    null
  );

  // Dev-only sandbox simulator state (hidden & 403-blocked on Production)
  const [sandboxLoading, setSandboxLoading] = useState<'SUCCESS' | 'FAILED' | 'CANCELLED' | null>(
    null
  );

  const hasTriggeredCelebration = useRef(false);

  const playSuccessChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + idx * 0.1 + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.1 + 0.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.1);
        osc.stop(ctx.currentTime + idx * 0.1 + 0.85);
      });
    } catch {
      // ignore autoplay block
    }
  }, []);

  const triggerConfetti = useCallback(() => {
    try {
      const end = Date.now() + 2800;
      const colors = ['#C5A880', '#D4AF37', '#FAF8F5', '#1C1917'];
      (function frame() {
        confetti({ particleCount: 3, angle: 60, spread: 55, origin: { x: 0 }, colors });
        confetti({ particleCount: 3, angle: 120, spread: 55, origin: { x: 1 }, colors });
        if (Date.now() < end) requestAnimationFrame(frame);
      })();
    } catch {
      // ignore confetti errors
    }
  }, []);

  const triggerPaidCelebration = useCallback(
    (ordCode: string, pkgName: string, amt: number, trk?: { googleAdsId?: string; googleAdsPurchaseLabel?: string } | null) => {
      if (hasTriggeredCelebration.current) return;
      hasTriggeredCelebration.current = true;
      playSuccessChime();
      triggerConfetti();
      trackPurchase({
        orderCode: ordCode,
        packageName: pkgName,
        amount: amt,
        googleAdsId: trk?.googleAdsId,
        googleAdsPurchaseLabel: trk?.googleAdsPurchaseLabel,
      });
    },
    [playSuccessChime, triggerConfetti]
  );

  // Read return query parameters from VNPay / PayOS / MoMo redirects
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const gw = (sp.get('gateway') || '').toLowerCase();
    const res = (sp.get('result') || sp.get('status') || '').toLowerCase();
    const reason = sp.get('reason') || '';
    const momoResultCode = sp.get('resultCode');

    if (gw === 'vnpay' && res === 'failed') {
      setGatewayNotice({
        type: 'err',
        text:
          reason === 'cancelled'
            ? 'Bạn đã hủy giao dịch VNPay. Bạn có thể thử thanh toán lại hoặc quét mã VietQR bên dưới.'
            : 'Giao dịch VNPay chưa hoàn tất hoặc bị từ chối. Vui lòng thử lại hoặc chọn phương thức khác.',
      });
    } else if (gw === 'payos' && res === 'cancelled') {
      setGatewayNotice({
        type: 'err',
        text: 'Bạn đã hủy phiên thanh toán PayOS. Bạn có thể khởi tạo lại hoặc chuyển khoản VietQR.',
      });
    } else if (gw === 'momo' && momoResultCode && momoResultCode !== '0') {
      setGatewayNotice({
        type: 'err',
        text: 'Giao dịch Ví MoMo chưa hoàn tất. Vui lòng thử lại hoặc chọn phương thức thanh toán khác.',
      });
    } else if (gw && (res === 'success' || momoResultCode === '0')) {
      setGatewayNotice({
        type: 'info',
        text: 'Hệ thống đang xác thực giao dịch từ cổng thanh toán. Trang sẽ tự động cập nhật trong giây lát...',
      });
    }
  }, []);

  // 1. Initial Order, Bank & Enabled Payment Gateways Fetch
  useEffect(() => {
    const fetchOrder = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/orders/${encodeURIComponent(orderCode)}`, {
          cache: 'no-store',
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Không tìm thấy thông tin đơn hàng.');
        }

        const loadedOrder: OrderData = data.order;
        const loadedMethods: PublicPaymentMethods | null = data.paymentMethods || null;

        setOrder(loadedOrder);
        setBank(data.bank);
        setPaymentMethods(loadedMethods);
        if (data.tracking) setTracking(data.tracking);

        const initialPaid = Math.max(0, loadedOrder.paidAmount || 0);
        const initialStatus =
          loadedOrder.paymentStatus === 'PENDING' ? 'UNPAID' : loadedOrder.paymentStatus || 'UNPAID';
        setPaidAmount(initialPaid);
        setPaymentStatus(initialStatus);

        // Select default tab matching order's chosen method (only if enabled)
        if (loadedMethods) {
          if (loadedOrder.paymentMethod === 'VNPAY' && loadedMethods.vnpay.enabled) {
            setActiveTab('VNPAY');
          } else if (loadedOrder.paymentMethod === 'MOMO' && loadedMethods.momo.enabled) {
            setActiveTab('MOMO');
          } else if (
            loadedOrder.paymentMethod === 'PAYOS' &&
            loadedMethods.vietqr.enabled &&
            loadedMethods.vietqr.provider === 'PAYOS'
          ) {
            setActiveTab('PAYOS');
          } else if (loadedMethods.vietqr.enabled) {
            setActiveTab(loadedMethods.vietqr.provider === 'PAYOS' ? 'PAYOS' : 'VIETQR');
          } else if (loadedMethods.vnpay.enabled) {
            setActiveTab('VNPAY');
          } else if (loadedMethods.momo.enabled) {
            setActiveTab('MOMO');
          }
        }

        const alreadyPaid =
          initialStatus === 'PAID' ||
          initialStatus === 'OVERPAID' ||
          loadedOrder.status === 'PAID' ||
          loadedOrder.status === 'COMPLETED';

        if (alreadyPaid) {
          setIsSuccess(true);
          setTransactionId(loadedOrder.transactionId || null);
          if (!hasTriggeredCelebration.current) {
            hasTriggeredCelebration.current = true;
            trackPurchase({
              orderCode: loadedOrder.orderCode,
              packageName: loadedOrder.packageName,
              amount: initialPaid || loadedOrder.amount,
              googleAdsId: data.tracking?.googleAdsId,
              googleAdsPurchaseLabel: data.tracking?.googleAdsPurchaseLabel,
            });
          }
        }
      } catch (err: any) {
        setError(err.message || 'Lỗi khi tải thông tin đơn hàng.');
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [orderCode]);

  // 2. Real-time Status Polling every 3 seconds via /api/orders/[orderCode]/payment-status
  const checkLivePaymentStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderCode)}/payment-status`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!data?.success) return;

      if (typeof data.paidAmount === 'number') setPaidAmount(data.paidAmount);
      if (data.paymentStatus) setPaymentStatus(data.paymentStatus);
      if (data.transactionId) setTransactionId(data.transactionId);

      if (data.isPaid) {
        setIsSuccess(true);
        triggerPaidCelebration(
          data.orderCode || orderCode,
          order?.packageName || '',
          data.paidAmount || order?.amount || 0,
          tracking
        );
      }
    } catch {
      // silent polling failure
    }
  }, [order?.amount, order?.packageName, orderCode, tracking, triggerPaidCelebration]);

  useEffect(() => {
    if (isSuccess || loading || !order) return;
    const interval = window.setInterval(checkLivePaymentStatus, 3000);
    return () => window.clearInterval(interval);
  }, [checkLivePaymentStatus, isSuccess, loading, order]);

  const handleLaunchGateway = async (gateway: 'PAYOS' | 'VNPAY' | 'MOMO') => {
    if (!order) return;
    setGatewayLaunching(gateway);
    setGatewayNotice(null);
    try {
      const endpoint =
        gateway === 'PAYOS'
          ? '/api/payments/payos/create'
          : gateway === 'VNPAY'
            ? '/api/payments/vnpay/create'
            : '/api/payments/momo/create';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: order.orderCode }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Không thể khởi tạo cổng thanh toán ${gateway}.`);
      }

      const redirectUrl = data.paymentUrl || data.payUrl || data.checkoutUrl;
      if (!redirectUrl) {
        throw new Error('Cổng thanh toán không trả về đường dẫn hợp lệ.');
      }

      window.location.href = redirectUrl;
    } catch (err: any) {
      setGatewayNotice({
        type: 'err',
        text: err?.message || 'Lỗi kết nối cổng thanh toán. Vui lòng thử lại.',
      });
    } finally {
      setGatewayLaunching(null);
    }
  };

  // Dev-only Sandbox Mock (strictly unavailable in production)
  const handleSandboxSimulate = async (result: 'SUCCESS' | 'FAILED' | 'CANCELLED') => {
    if (!order || !paymentMethods?.allowSandboxSimulation) return;
    setSandboxLoading(result);
    setGatewayNotice(null);
    try {
      const createRes = await fetch('/api/payment/sandbox/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: order.orderCode, gateway: 'VNPAY_SANDBOX' }),
      });
      const createData = await createRes.json();
      if (!createRes.ok || !createData.success) {
        throw new Error(createData.error || 'Không thể khởi tạo phiên thanh toán thử.');
      }

      const cbRes = await fetch('/api/payment/sandbox/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...createData.paymentRequest, result }),
      });
      const cbData = await cbRes.json();
      if (!cbRes.ok || !cbData.success) {
        throw new Error(cbData.error || 'Lỗi xác thực callback.');
      }

      setTransactionId(cbData.order?.transactionId || null);
      if (result === 'SUCCESS') {
        setPaidAmount(order.amount);
        setPaymentStatus('PAID');
        setIsSuccess(true);
        triggerPaidCelebration(order.orderCode, order.packageName, order.amount, tracking);
      } else {
        setGatewayNotice({ type: 'err', text: cbData.message });
      }
    } catch (err: any) {
      setGatewayNotice({ type: 'err', text: err.message || 'Lỗi mô phỏng thanh toán.' });
    } finally {
      setSandboxLoading(null);
    }
  };

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    window.setTimeout(() => setCopiedField(null), 2500);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#1C1917] flex flex-col items-center justify-center p-6 text-white space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#C5A880]" />
        <p className="font-serif text-sm tracking-widest text-stone-300 uppercase">
          Đang khởi tạo cổng thanh toán an toàn...
        </p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-[#1C1917] flex items-center justify-center p-6 text-white">
        <div className="max-w-md w-full bg-stone-900/90 border border-stone-800 rounded-3xl p-8 text-center space-y-5">
          <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-xl font-serif font-medium text-white">
            Không Tìm Thấy Phiên Thanh Toán
          </h2>
          <p className="text-xs text-stone-400 leading-relaxed">
            {error || 'Mã đơn hàng không hợp lệ hoặc đã hết hạn.'}
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#C5A880] text-[#141210] font-semibold text-xs tracking-wider uppercase hover:bg-white transition-all"
          >
            Về Trang Chủ
          </Link>
        </div>
      </div>
    );
  }

  const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
  const remainingAmount = Math.max(0, requiredAmount - paidAmount);
  const transferCode = order.paymentCode || order.orderCode;
  const isPartial = paymentStatus === 'PARTIAL' && paidAmount > 0 && remainingAmount > 0;

  // Dynamic VietQR QuickLink using remainingAmount & paymentCode (no accountName parameter)
  const vietQrUrl =
    bank && bank.bankBin && bank.bankAccountNumber
      ? `https://img.vietqr.io/image/${bank.bankBin}-${bank.bankAccountNumber}-qr_only.png?amount=${
          remainingAmount > 0 ? remainingAmount : requiredAmount
        }&addInfo=${encodeURIComponent(transferCode)}`
      : null;

  // Build visible tabs ONLY for gateways currently enabled in Admin
  const enabledTabs: Array<{ id: ActiveGatewayTab; label: string }> = [];
  if (paymentMethods?.vietqr.enabled) {
    if (paymentMethods.vietqr.provider === 'PAYOS') {
      enabledTabs.push({ id: 'PAYOS', label: 'VietQR PayOS' });
    }
    if (bank?.bankBin && bank?.bankAccountNumber) {
      enabledTabs.push({ id: 'VIETQR', label: 'Chuyển khoản VietQR' });
    }
  }
  if (paymentMethods?.vnpay.enabled) {
    enabledTabs.push({
      id: 'VNPAY',
      label: paymentMethods.vnpay.mode === 'sandbox' ? 'VNPay (Sandbox)' : 'VNPay',
    });
  }
  if (paymentMethods?.momo.enabled) {
    enabledTabs.push({
      id: 'MOMO',
      label: paymentMethods.momo.mode === 'sandbox' ? 'MoMo (Sandbox)' : 'Ví MoMo',
    });
  }
  if (enabledTabs.length === 0 && bank?.bankBin && bank?.bankAccountNumber) {
    enabledTabs.push({ id: 'VIETQR', label: 'Chuyển khoản VietQR' });
  }

  // SUCCESS CELEBRATION VIEW
  if (isSuccess) {
    return (
      <div className="min-h-screen bg-[#141210] text-stone-100 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-stone-900 border border-stone-800 rounded-3xl p-8 sm:p-10 shadow-2xl text-center space-y-6 relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-40 bg-[#C5A880]/15 blur-3xl pointer-events-none rounded-full" />

          <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold tracking-wider uppercase">
              <Aperture className="w-3.5 h-3.5" />
              <span>
                {paymentStatus === 'OVERPAID'
                  ? 'Đã Xác Nhận Đủ Cọc (Có Số Dư Chuyển Thừa)'
                  : 'Giao Dịch Đã Xác Thực Tự Động'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-light text-white tracking-wide">
              Xác Nhận Đặt Cọc Thành Công!
            </h1>
            <p className="text-xs text-stone-400 font-light max-w-sm mx-auto leading-relaxed">
              Cảm ơn quý khách <strong className="text-stone-200">{order.customerName}</strong>.
              Hệ thống đã tự động đối soát và xác nhận đặt cọc cho đơn hàng{' '}
              <strong className="text-[#C5A880] font-mono">{order.orderCode}</strong>.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-stone-950/60 border border-stone-800/80 text-left space-y-3 text-xs">
            <div className="flex justify-between items-center pb-2 border-b border-stone-800/60">
              <span className="text-stone-400">Gói Dịch Vụ:</span>
              <span className="font-serif font-medium text-white text-right">{order.packageName}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-stone-800/60">
              <span className="text-stone-400">Mã Thanh Toán:</span>
              <span className="font-mono font-semibold text-[#C5A880]">{transferCode}</span>
            </div>
            <div className="flex justify-between items-center pb-2 border-b border-stone-800/60">
              <span className="text-stone-400">Số Tiền Đã Thanh Toán:</span>
              <span className="font-semibold text-emerald-400 font-mono text-sm">
                {formatVnd(paidAmount > 0 ? paidAmount : requiredAmount)}
              </span>
            </div>
            {transactionId && (
              <div className="flex justify-between items-center pb-2 border-b border-stone-800/60">
                <span className="text-stone-400">Mã Giao Dịch Cổng:</span>
                <span className="font-mono text-stone-300 text-[11px]">{transactionId}</span>
              </div>
            )}
            <div className="flex justify-between items-center">
              <span className="text-stone-400">Thời Gian Ghi Nhận:</span>
              <span className="font-mono text-stone-400 text-[11px]">
                {order.paidAt
                  ? new Date(order.paidAt).toLocaleString('vi-VN')
                  : new Date().toLocaleString('vi-VN')}
              </span>
            </div>
          </div>

          {paymentStatus === 'OVERPAID' && paidAmount > requiredAmount && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed">
              Số tiền thực nhận lớn hơn mức cọc yêu cầu{' '}
              <strong>{formatVnd(paidAmount - requiredAmount)}</strong>. Phần dư này sẽ được trừ thẳng vào tổng quyết toán hợp đồng hoặc hoàn lại theo yêu cầu của hai bạn.
            </div>
          )}

          <p className="text-[11px] text-stone-400 leading-relaxed">
            Biên nhận đã được gửi tới{' '}
            <span className="text-stone-200 font-medium">
              {order.customerEmail || order.customerPhone}
            </span>
            . Chuyên viên PlusMoments sẽ liên hệ xác nhận lịch trình trong ít phút.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/tai-khoan"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#C5A880] hover:bg-white text-[#141210] font-semibold text-xs tracking-wider uppercase transition-all shadow-md"
            >
              Theo Dõi Đơn Hàng
            </Link>
            <Link
              href="/bo-suu-tap"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs tracking-wider uppercase transition-all"
            >
              Khám Phá Album
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1C1917] text-stone-100 flex flex-col justify-between">
      {/* TOP HEADER */}
      <header className="border-b border-stone-800/80 bg-stone-950/40 backdrop-blur-md px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 group">
          <span className="font-serif text-sm tracking-widest text-white uppercase group-hover:text-[#C5A880] transition-colors">
            PLUSMOMENTS
          </span>
          <span className="text-[10px] text-stone-500 font-light tracking-widest uppercase hidden sm:inline">
            | Cổng Thanh Toán An Toàn
          </span>
        </Link>
        <div className="flex items-center gap-2 text-[11px] text-stone-400">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>Đối Soát Tự Động Thời Gian Thực</span>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main id="main-content" className="max-w-4xl w-full mx-auto p-4 sm:p-6 lg:p-8 my-auto space-y-5">
        {/* Gateway Switcher Tabs (Only showing enabled gateways) */}
        {enabledTabs.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {enabledTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setGatewayNotice(null);
                }}
                className={`px-4 py-2.5 rounded-full text-xs font-medium shrink-0 border transition-colors cursor-pointer inline-flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'bg-[#C5A880] text-[#141210] border-[#C5A880] font-semibold'
                    : 'bg-stone-900/90 text-stone-300 border-stone-800 hover:border-[#C5A880]/60'
                }`}
              >
                {tab.id === 'VIETQR' || tab.id === 'PAYOS' ? (
                  <QrCode className="w-3.5 h-3.5" />
                ) : tab.id === 'VNPAY' ? (
                  <CreditCard className="w-3.5 h-3.5" />
                ) : (
                  <Wallet className="w-3.5 h-3.5" />
                )}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Partial Payment Banner */}
        {isPartial && (
          <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-100 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-amber-300">
                Đã nhận một phần tiền cọc ({formatVnd(paidAmount)} / {formatVnd(requiredAmount)})
              </p>
              <p className="text-amber-100/85 mt-0.5">
                Vui lòng thanh toán tiếp phần còn thiếu{' '}
                <strong className="font-mono text-white">{formatVnd(remainingAmount)}</strong> với mã{' '}
                <strong className="font-mono text-white">{transferCode}</strong> để hoàn tất xác nhận đơn.
              </p>
            </div>
            <button
              type="button"
              onClick={checkLivePaymentStatus}
              className="px-3 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Kiểm tra lại</span>
            </button>
          </div>
        )}

        {/* Return / Error Notice */}
        {gatewayNotice && (
          <div
            className={`p-3.5 rounded-2xl text-xs border flex items-center gap-2 ${
              gatewayNotice.type === 'err'
                ? 'bg-red-500/15 border-red-500/35 text-red-200'
                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{gatewayNotice.text}</span>
          </div>
        )}

        <div className="bg-stone-900/90 rounded-3xl border border-stone-800 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* LEFT PANEL: QR CODE OR REDIRECT GATEWAY ACTION (5 COLS) */}
          <div className="md:col-span-5 bg-black/40 p-6 sm:p-8 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-stone-800/80 space-y-4">
            {activeTab === 'VIETQR' ? (
              <>
                <div className="text-center space-y-1">
                  <span className="text-[10px] uppercase font-mono tracking-widest text-[#C5A880]">
                    Quét mã VietQR tự động
                  </span>
                  <h3 className="font-serif text-sm text-stone-300">
                    Mở App Ngân Hàng / Ví Điện Tử
                  </h3>
                </div>

                <div className="p-3 bg-white rounded-2xl shadow-xl">
                  {vietQrUrl ? (
                    <img
                      src={vietQrUrl}
                      alt={`VietQR ${transferCode}`}
                      className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-xl block"
                    />
                  ) : (
                    <div className="w-56 h-56 flex items-center justify-center text-stone-400 text-xs text-center px-4">
                      Studio chưa cấu hình tài khoản VietQR.
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 text-stone-400 text-xs bg-stone-950/60 px-3.5 py-1.5 rounded-full border border-stone-800">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C5A880] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#C5A880]" />
                  </span>
                  <span className="text-[11px] font-mono">Đang chờ hệ thống khớp tiền (3s)...</span>
                </div>
              </>
            ) : (
              <div className="w-full text-center space-y-5 py-4">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#C5A880]/15 border border-[#C5A880]/35 flex items-center justify-center text-[#C5A880]">
                  {activeTab === 'PAYOS' ? (
                    <QrCode className="w-8 h-8" />
                  ) : activeTab === 'VNPAY' ? (
                    <CreditCard className="w-8 h-8" />
                  ) : (
                    <Wallet className="w-8 h-8" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-serif text-lg text-white">
                    {activeTab === 'PAYOS'
                      ? 'Thanh Toán QR PayOS'
                      : activeTab === 'VNPAY'
                        ? 'Cổng Thanh Toán VNPay'
                        : 'Ví Điện Tử MoMo'}
                  </h3>
                  <p className="text-xs text-stone-400 leading-relaxed font-light">
                    {activeTab === 'PAYOS'
                      ? 'Chuyển sang trang VietQR chính thức của PayOS để quét mã và xác nhận cọc ngay lập tức.'
                      : activeTab === 'VNPAY'
                        ? 'Hỗ trợ thẻ ATM nội địa, thẻ quốc tế Visa / Mastercard và VNPay-QR chuẩn bảo mật HMAC-SHA512.'
                        : 'Thanh toán nhanh qua ứng dụng Ví MoMo với xác thực chữ ký IPN tự động.'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-stone-950/70 border border-stone-800 text-xs">
                  <span className="text-stone-400 block text-[10px] uppercase font-mono">
                    Số tiền thanh toán
                  </span>
                  <span className="font-mono font-bold text-xl text-[#C5A880]">
                    {formatVnd(remainingAmount > 0 ? remainingAmount : requiredAmount)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={Boolean(gatewayLaunching)}
                  onClick={() => handleLaunchGateway(activeTab)}
                  className="w-full py-3.5 px-5 rounded-full bg-[#C5A880] hover:bg-white text-[#141210] font-semibold text-xs uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-55 shadow-lg"
                >
                  {gatewayLaunching === activeTab ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang Chuyển Hướng...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        Tiếp Tục Sang{' '}
                        {activeTab === 'PAYOS'
                          ? 'PayOS'
                          : activeTab === 'VNPAY'
                            ? 'VNPay'
                            : 'Ví MoMo'}
                      </span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* RIGHT PANEL: ORDER DETAILS & TRANSFER INSTRUCTIONS (7 COLS) */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-stone-800">
                <div>
                  <h2 className="font-serif text-lg sm:text-xl font-light text-white tracking-wide">
                    {order.packageName}
                  </h2>
                  <p className="text-xs text-stone-400 font-light mt-0.5">
                    Khách hàng:{' '}
                    <span className="text-stone-200 font-medium">{order.customerName}</span> (
                    {order.customerPhone})
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-stone-400 block font-mono uppercase">
                    Mã Đơn Hàng
                  </span>
                  <span className="text-sm font-bold font-mono text-[#C5A880]">
                    {order.orderCode}
                  </span>
                </div>
              </div>

              {/* Cost Breakdown */}
              {((order.selectedAddons && order.selectedAddons.length > 0) ||
                (order.totalEstimatedPrice && order.totalEstimatedPrice > order.amount)) && (
                <div className="mt-4 p-3.5 rounded-2xl bg-stone-950/70 border border-amber-500/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Aperture className="w-3.5 h-3.5 text-amber-400" />
                      Chi Tiết Dự Toán Gói Chụp
                    </span>
                    {order.totalEstimatedPrice && order.amount < order.totalEstimatedPrice && (
                      <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30">
                        Đặt cọc giữ ngày 30%
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {order.basePrice ? (
                      <div className="flex items-center justify-between text-stone-300">
                        <span>Gói dịch vụ gốc:</span>
                        <span className="font-mono text-stone-200">{formatVnd(order.basePrice)}</span>
                      </div>
                    ) : null}
                    {Array.isArray(order.selectedAddons) &&
                      order.selectedAddons.map((addon) => (
                        <div
                          key={addon.id}
                          className="flex items-center justify-between text-stone-400 text-[11px]"
                        >
                          <span className="truncate pr-2">
                            + {addon.name}{' '}
                            {addon.quantity && addon.quantity > 1 ? `(x${addon.quantity})` : ''}
                          </span>
                          <span className="font-mono text-amber-200/90 shrink-0">
                            {formatVnd(addon.total || addon.price * (addon.quantity || 1))}
                          </span>
                        </div>
                      ))}
                    {order.totalEstimatedPrice ? (
                      <div className="pt-2 border-t border-stone-800 flex items-center justify-between font-medium text-xs">
                        <span className="text-stone-300">Tổng Dự Toán Trọn Gói:</span>
                        <span className="font-mono text-white font-semibold">
                          {formatVnd(order.totalEstimatedPrice)}
                        </span>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}

              {/* Bank & Payment Transfer Info */}
              <div className="mt-5 space-y-3 text-xs">
                {bank && bank.bankAccountNumber && (
                  <>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-stone-950/60 border border-stone-800/80">
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-stone-400 uppercase font-mono block">
                          Ngân Hàng Thụ Hưởng
                        </span>
                        <span className="font-semibold text-white text-sm">
                          {bank.bankShortName}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-stone-400 bg-stone-900 px-2 py-0.5 rounded">
                        BIN: {bank.bankBin}
                      </span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-stone-950/60 border border-stone-800/80">
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-stone-400 uppercase font-mono block">
                          Số Tài Khoản
                        </span>
                        <span className="font-bold text-white text-base tracking-wider font-mono">
                          {bank.bankAccountNumber}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(bank.bankAccountNumber, 'accNumber')}
                        className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors cursor-pointer"
                        title="Sao chép số tài khoản"
                      >
                        {copiedField === 'accNumber' ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between p-3 rounded-xl bg-stone-950/60 border border-stone-800/80">
                  <div className="space-y-0.5">
                    <span className="text-[10px] text-stone-400 uppercase font-mono block">
                      {isPartial ? 'Số Tiền Còn Thiếu Cần Chuyển' : 'Số Tiền Cần Thanh Toán'}
                    </span>
                    <span className="font-bold text-[#C5A880] text-lg font-mono">
                      {formatVnd(remainingAmount > 0 ? remainingAmount : requiredAmount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(
                        String(remainingAmount > 0 ? remainingAmount : requiredAmount),
                        'amount'
                      )
                    }
                    className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors cursor-pointer"
                    title="Sao chép số tiền"
                  >
                    {copiedField === 'amount' ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Mandatory Payment Code */}
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-mono font-bold text-amber-400 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Nội Dung Chuyển Khoản (Bắt buộc giữ nguyên)
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(transferCode, 'paymentCode')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedField === 'paymentCode' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Đã chép mã</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Sao chép mã</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="text-lg font-mono font-bold text-white tracking-widest py-1 select-all">
                    {transferCode}
                  </div>
                  <p className="text-[11px] text-amber-200/80 leading-relaxed font-light">
                    Hệ thống tự động quét mã{' '}
                    <strong className="text-white font-mono">{transferCode}</strong> trong nội dung
                    chuyển khoản và xác nhận đơn ngay khi tiền nổi.
                  </p>
                </div>
              </div>
            </div>

            {/* DEV-ONLY SANDBOX SIMULATOR (COMPLETELY HIDDEN & API-BLOCKED 403 ON PRODUCTION) */}
            {paymentMethods?.allowSandboxSimulation && (
              <div className="p-4 rounded-2xl bg-stone-950/90 border border-[#C5A880]/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase font-mono tracking-wider text-[#C5A880] font-semibold">
                    Chế Độ Kiểm Thử Nội Bộ (Local Development Only)
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-stone-800 text-stone-300">
                    Ẩn trên Production
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(sandboxLoading)}
                    onClick={() => handleSandboxSimulate('SUCCESS')}
                    className="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {sandboxLoading === 'SUCCESS' ? 'Đang xử lý...' : 'Giả Lập Thành Công'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(sandboxLoading)}
                    onClick={() => handleSandboxSimulate('FAILED')}
                    className="py-2 px-3 rounded-xl bg-amber-600/90 hover:bg-amber-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {sandboxLoading === 'FAILED' ? 'Đang xử lý...' : 'Giả Lập Thất Bại'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(sandboxLoading)}
                    onClick={() => handleSandboxSimulate('CANCELLED')}
                    className="py-2 px-3 rounded-xl bg-stone-700 hover:bg-stone-600 text-stone-100 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {sandboxLoading === 'CANCELLED' ? 'Đang hủy...' : 'Giả Lập Hủy'}
                  </button>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-stone-800/80 text-[11px] text-stone-500 flex items-center justify-between">
              <span>Được bảo vệ bởi PlusMoments Multi-Gateway Payment</span>
              <span className="font-mono">
                {new Date(order.createdAt).toLocaleDateString('vi-VN')}
              </span>
            </div>
          </div>
        </div>
      </main>

      <footer className="px-6 py-4 border-t border-stone-800/60 text-center text-[11px] text-stone-500 font-light">
        © 2026 PlusMoments Wedding Studio. All rights reserved.
      </footer>
    </div>
  );
}
