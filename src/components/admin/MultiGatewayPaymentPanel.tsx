'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  QrCode,
  CreditCard,
  Wallet,
  Copy,
  Check,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  Link2,
  Lock,
  X,
  ArrowDownLeft,
  Activity,
  Radio,
  AlertTriangle,
  XCircle,
} from 'lucide-react';

type VietQrProvider = 'SEPAY' | 'CASSO' | 'PAYOS';
type EnvMode = 'sandbox' | 'production';
type TxFilter = 'ALL' | 'MATCHED' | 'UNMATCHED' | 'FAILED';
type TestProvider = 'SEPAY' | 'CASSO' | 'PAYOS' | 'VNPAY' | 'MOMO';

interface DiagnosticCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
  latencyMs?: number;
}

interface TestConnectionResult {
  provider: TestProvider;
  overallStatus: 'pass' | 'warn' | 'fail';
  checkedAt: string;
  webhookUrl: string;
  checks: DiagnosticCheckItem[];
  latestWebhook: {
    id: string;
    gatewayTransactionId: string;
    amount: number;
    transferContent: string | null;
    status: string;
    orderCode: string | null;
    verifiedAt: string;
    createdAt: string;
  } | null;
}

interface GatewayConfigState {
  vietqrEnabled: boolean;
  vietqrProvider: VietQrProvider;
  hasSepayApiKey: boolean;
  sepayApiKeyMasked: string;
  hasCassoSecureToken: boolean;
  cassoSecureTokenMasked: string;
  payosClientId: string;
  hasPayosApiKey: boolean;
  payosApiKeyMasked: string;
  hasPayosChecksumKey: boolean;
  payosChecksumKeyMasked: string;

  vnpayEnabled: boolean;
  vnpayMode: EnvMode;
  vnpayTmnCode: string;
  hasVnpayHashSecret: boolean;
  vnpayHashSecretMasked: string;

  momoEnabled: boolean;
  momoMode: EnvMode;
  momoPartnerCode: string;
  hasMomoAccessKey: boolean;
  momoAccessKeyMasked: string;
  hasMomoSecretKey: boolean;
  momoSecretKeyMasked: string;
}

interface PaymentTxRow {
  id: string;
  orderId: string | null;
  provider: 'SEPAY' | 'CASSO' | 'PAYOS' | 'VNPAY' | 'MOMO' | 'MANUAL';
  gatewayTransactionId: string;
  amount: number;
  transferContent: string | null;
  status: 'MATCHED' | 'UNMATCHED' | 'FAILED';
  verifiedAt: string;
  createdAt: string;
  order?: {
    id: string;
    orderCode: string;
    paymentCode: string | null;
    customerName: string;
    customerPhone: string;
    packageName: string;
    amount: number;
    paidAmount: number;
    paymentStatus: string;
  } | null;
}

interface OpenOrderOption {
  id: string;
  orderCode: string;
  paymentCode: string | null;
  customerName: string;
  customerPhone: string;
  packageName: string;
  amount: number;
  paidAmount: number;
  paymentStatus: string;
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0))}đ`;
}

export function MultiGatewayPaymentPanel() {
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Persisted Gateway Config (Masked)
  const [cfg, setCfg] = useState<GatewayConfigState>({
    vietqrEnabled: true,
    vietqrProvider: 'SEPAY',
    hasSepayApiKey: false,
    sepayApiKeyMasked: '',
    hasCassoSecureToken: false,
    cassoSecureTokenMasked: '',
    payosClientId: '',
    hasPayosApiKey: false,
    payosApiKeyMasked: '',
    hasPayosChecksumKey: false,
    payosChecksumKeyMasked: '',
    vnpayEnabled: false,
    vnpayMode: 'sandbox',
    vnpayTmnCode: '',
    hasVnpayHashSecret: false,
    vnpayHashSecretMasked: '',
    momoEnabled: false,
    momoMode: 'sandbox',
    momoPartnerCode: '',
    hasMomoAccessKey: false,
    momoAccessKeyMasked: '',
    hasMomoSecretKey: false,
    momoSecretKeyMasked: '',
  });

  // Write-only Secret Inputs (always blank on load — never exposes saved secrets; only overwrites when non-empty)
  const [sepayApiKeyInput, setSepayApiKeyInput] = useState('');
  const [cassoSecureTokenInput, setCassoSecureTokenInput] = useState('');
  const [payosApiKeyInput, setPayosApiKeyInput] = useState('');
  const [payosChecksumKeyInput, setPayosChecksumKeyInput] = useState('');
  const [vnpayHashSecretInput, setVnpayHashSecretInput] = useState('');
  const [momoAccessKeyInput, setMomoAccessKeyInput] = useState('');
  const [momoSecretKeyInput, setMomoSecretKeyInput] = useState('');

  // Ledger State
  const [txLoading, setTxLoading] = useState(true);
  const [txFilter, setTxFilter] = useState<TxFilter>('ALL');
  const [txSearch, setTxSearch] = useState('');
  const [transactions, setTransactions] = useState<PaymentTxRow[]>([]);
  const [openOrders, setOpenOrders] = useState<OpenOrderOption[]>([]);
  const [txSummary, setTxSummary] = useState({
    total: 0,
    matched: 0,
    unmatched: 0,
    failed: 0,
    matchedAmount: 0,
    unmatchedAmount: 0,
  });

  // Reconciliation Modal State
  const [reconcileTarget, setReconcileTarget] = useState<PaymentTxRow | null>(null);
  const [selectedOrderRef, setSelectedOrderRef] = useState('');
  const [manualOrderCode, setManualOrderCode] = useState('');
  const [reconciling, setReconciling] = useState(false);

  // Live API Connection Diagnostic & Real Webhook Listener State
  const [testingProvider, setTestingProvider] = useState<TestProvider | null>(null);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);
  const [listeningWebhook, setListeningWebhook] = useState(false);
  const [listenSecondsLeft, setListenSecondsLeft] = useState(0);
  const [liveIncomingTx, setLiveIncomingTx] = useState<PaymentTxRow | null>(null);
  const baselineTxIdRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/payment/config', { cache: 'no-store' });
      if (res.status === 403 || res.status === 401) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (res.ok && data.success && data.config) {
        setCfg((prev) => ({ ...prev, ...data.config }));
      }
    } catch {
      setErrorMsg('Không thể tải cấu hình đa cổng thanh toán.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLedger = useCallback(
    async (statusOverride?: TxFilter, searchOverride?: string) => {
      try {
        setTxLoading(true);
        const st = statusOverride ?? txFilter;
        const q = searchOverride ?? txSearch;
        const params = new URLSearchParams({ status: st });
        if (q.trim()) params.set('q', q.trim());
        const res = await fetch(`/api/admin/payment/transactions?${params.toString()}`, {
          cache: 'no-store',
        });
        if (res.status === 403 || res.status === 401) {
          setForbidden(true);
          return;
        }
        const data = await res.json();
        if (res.ok && data.success) {
          setTransactions(data.transactions || []);
          setOpenOrders(data.openOrders || []);
          if (data.summary) setTxSummary(data.summary);
        }
      } catch {
        // silent ledger error
      } finally {
        setTxLoading(false);
      }
    },
    [txFilter, txSearch]
  );

  useEffect(() => {
    fetchConfig();
    fetchLedger('ALL', '');
  }, [fetchConfig]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    try {
      const payload: Record<string, any> = {
        vietqrEnabled: cfg.vietqrEnabled,
        vietqrProvider: cfg.vietqrProvider,
        payosClientId: cfg.payosClientId,
        vnpayEnabled: cfg.vnpayEnabled,
        vnpayMode: cfg.vnpayMode,
        vnpayTmnCode: cfg.vnpayTmnCode,
        momoEnabled: cfg.momoEnabled,
        momoMode: cfg.momoMode,
        momoPartnerCode: cfg.momoPartnerCode,
      };

      // Only send secret fields when Super Admin explicitly typed a new value
      if (sepayApiKeyInput.trim()) payload.sepayApiKey = sepayApiKeyInput.trim();
      if (cassoSecureTokenInput.trim()) payload.cassoSecureToken = cassoSecureTokenInput.trim();
      if (payosApiKeyInput.trim()) payload.payosApiKey = payosApiKeyInput.trim();
      if (payosChecksumKeyInput.trim()) payload.payosChecksumKey = payosChecksumKeyInput.trim();
      if (vnpayHashSecretInput.trim()) payload.vnpayHashSecret = vnpayHashSecretInput.trim();
      if (momoAccessKeyInput.trim()) payload.momoAccessKey = momoAccessKeyInput.trim();
      if (momoSecretKeyInput.trim()) payload.momoSecretKey = momoSecretKeyInput.trim();

      const res = await fetch('/api/admin/payment/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể lưu cấu hình đa cổng thanh toán.');
      }

      if (data.config) {
        setCfg((prev) => ({ ...prev, ...data.config }));
      }
      // Clear secret input fields after saving so raw keys never linger in DOM
      setSepayApiKeyInput('');
      setCassoSecureTokenInput('');
      setPayosApiKeyInput('');
      setPayosChecksumKeyInput('');
      setVnpayHashSecretInput('');
      setMomoAccessKeyInput('');
      setMomoSecretKeyInput('');

      showToast(data.message || 'Đã lưu cấu hình đa cổng thanh toán thành công!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi khi lưu cấu hình cổng thanh toán.');
    } finally {
      setSaving(false);
    }
  };

  const handleReconcileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcileTarget) return;
    const targetRef = (manualOrderCode.trim() || selectedOrderRef.trim());
    if (!targetRef) {
      setErrorMsg('Vui lòng chọn đơn hàng hoặc nhập mã đơn cần gán.');
      return;
    }

    try {
      setReconciling(true);
      setErrorMsg('');
      const res = await fetch(
        `/api/admin/payment/transactions/${encodeURIComponent(reconcileTarget.id)}/reconcile`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderCodeOrId: targetRef }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể gán giao dịch vào đơn hàng.');
      }
      setReconcileTarget(null);
      setSelectedOrderRef('');
      setManualOrderCode('');
      showToast(data.message || 'Đã gán giao dịch vào đơn hàng thành công!');
      fetchLedger();
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi đối soát giao dịch.');
    } finally {
      setReconciling(false);
    }
  };

  const handleTestConnection = async (provider: TestProvider) => {
    setTestingProvider(provider);
    setErrorMsg('');
    try {
      const apiKeyOverride =
        provider === 'SEPAY'
          ? sepayApiKeyInput.trim()
          : provider === 'CASSO'
            ? cassoSecureTokenInput.trim()
            : '';

      const res = await fetch('/api/admin/payment/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          ...(apiKeyOverride ? { apiKeyOverride } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Không thể kiểm tra kết nối ${provider}.`);
      }
      setTestResult(data);
      fetchLedger();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi khi chạy kiểm tra kết nối cổng thanh toán.');
    } finally {
      setTestingProvider(null);
    }
  };

  const handleToggleLiveWebhookListener = async () => {
    if (listeningWebhook) {
      setListeningWebhook(false);
      setListenSecondsLeft(0);
      return;
    }

    setLiveIncomingTx(null);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/payment/transactions?status=ALL', { cache: 'no-store' });
      const data = await res.json();
      const firstTx: PaymentTxRow | undefined = (data?.transactions || []).find(
        (t: PaymentTxRow) => t.provider === cfg.vietqrProvider
      );
      baselineTxIdRef.current = firstTx?.id || null;
    } catch {
      baselineTxIdRef.current = null;
    }
    setListenSecondsLeft(60);
    setListeningWebhook(true);
  };

  useEffect(() => {
    if (!listeningWebhook) return;
    const countdown = window.setInterval(() => {
      setListenSecondsLeft((prev) => {
        if (prev <= 1) {
          setListeningWebhook(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const poll = window.setInterval(async () => {
      try {
        const res = await fetch('/api/admin/payment/transactions?status=ALL', { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok || !data?.success) return;
        const txs: PaymentTxRow[] = data.transactions || [];
        const newestForProvider = txs.find((t) => t.provider === cfg.vietqrProvider);
        if (newestForProvider && newestForProvider.id !== baselineTxIdRef.current) {
          setLiveIncomingTx(newestForProvider);
          setTransactions(txs);
          if (data.summary) setTxSummary(data.summary);
          setListeningWebhook(false);
          setListenSecondsLeft(0);
          showToast(
            `Đã nhận Webhook thật từ ${newestForProvider.provider}: +${formatVnd(newestForProvider.amount)}!`
          );
        }
      } catch {
        // silent polling
      }
    }, 3000);

    return () => {
      window.clearInterval(countdown);
      window.clearInterval(poll);
    };
  }, [cfg.vietqrProvider, listeningWebhook]);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://plusmoments.vn';

  const copyUrl = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    window.setTimeout(() => setCopiedId(null), 2200);
  };

  if (forbidden) {
    return (
      <div className="p-6 rounded-3xl bg-amber-50/70 border border-amber-200 text-amber-900 flex items-start gap-3">
        <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <p className="font-semibold">Khu vực dành riêng cho Super Admin</p>
          <p className="text-amber-800/80">
            Cấu hình khóa bảo mật cổng thanh toán (SePay, Casso, PayOS, VNPay, MoMo) và Sổ cái đối soát giao dịch chỉ cho phép tài khoản Super Admin truy cập.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-3 bg-white rounded-3xl border border-stone-200 text-stone-400">
        <Loader2 className="w-6 h-6 animate-spin text-[#A68256]" />
        <p className="text-xs">Đang tải cấu hình đa cổng thanh toán...</p>
      </div>
    );
  }

  const activeVietqrWebhookUrl =
    cfg.vietqrProvider === 'CASSO'
      ? `${origin}/api/webhooks/payment/casso`
      : cfg.vietqrProvider === 'PAYOS'
        ? `${origin}/api/webhooks/payment/payos`
        : `${origin}/api/webhooks/payment/sepay`;

  const vnpayIpnUrl = `${origin}/api/payments/vnpay/ipn`;
  const vnpayReturnUrl = `${origin}/api/payments/vnpay/return`;
  const momoIpnUrl = `${origin}/api/payments/momo/ipn`;

  return (
    <div className="space-y-8">
      {toast && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ====================================================================
          PHẦN 1: 3 THẺ CẤU HÌNH ĐA CỔNG THANH TOÁN (SUPER ADMIN EXCLUSIVE)
      ==================================================================== */}
      <form onSubmit={handleSaveConfig} className="space-y-6" autoComplete="off">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#A68256]">
              MULTI-GATEWAY REAL PAYMENT ENGINE • SUPER ADMIN
            </p>
            <h2 className="font-serif text-xl text-[#1C1917] mt-0.5">
              Cấu Hình Cổng Thanh Toán Tiền Thật &amp; Webhook Tự Động
            </h2>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-55 shadow-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{saving ? 'Đang Lưu...' : 'Lưu Cấu Hình Đa Cổng'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
          {/* CARD 1: VIETQR TỰ ĐỘNG (SEPAY / CASSO / PAYOS) */}
          <section className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-col justify-between space-y-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#A68256]/30 text-[#A68256] flex items-center justify-center shrink-0">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-semibold text-[#1C1917]">
                      1. VietQR Tự Động
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      Quét mã QR ngân hàng &amp; khớp đơn tức thì
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cfg.vietqrEnabled}
                  onClick={() => setCfg((c) => ({ ...c, vietqrEnabled: !c.vietqrEnabled }))}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    cfg.vietqrEnabled ? 'bg-[#A68256]' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      cfg.vietqrEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Radio chọn 1 nhà cung cấp đang kích hoạt */}
              <div className="space-y-2 text-xs">
                <label className="block font-semibold text-stone-700">
                  Nhà cung cấp đối soát đang kích hoạt:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['SEPAY', 'CASSO', 'PAYOS'] as VietQrProvider[]).map((prov) => {
                    const active = cfg.vietqrProvider === prov;
                    return (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => setCfg((c) => ({ ...c, vietqrProvider: prov }))}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                            : 'bg-[#FAF7F2] text-stone-600 border-stone-200 hover:border-[#A68256]'
                        }`}
                      >
                        {prov === 'SEPAY' ? 'SePay' : prov === 'CASSO' ? 'Casso' : 'PayOS'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Provider-specific credential fields */}
              {cfg.vietqrProvider === 'SEPAY' && (
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-semibold text-stone-700">SePay API Key</label>
                    {cfg.hasSepayApiKey && (
                      <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Đã lưu {cfg.sepayApiKeyMasked}
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={sepayApiKeyInput}
                    onChange={(e) => setSepayApiKeyInput(e.target.value)}
                    placeholder={
                      cfg.hasSepayApiKey
                        ? 'Để trống để giữ nguyên khóa hiện tại...'
                        : 'Nhập SEPAY_API_KEY...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                  <p className="text-[10.5px] text-stone-400">
                    Cấu hình trên SePay kiểu chứng thực: <code className="text-stone-600">API Key</code> (Header <code className="text-stone-600">Authorization: Apikey ...</code>).
                  </p>
                </div>
              )}

              {cfg.vietqrProvider === 'CASSO' && (
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-semibold text-stone-700">Casso Secure Token</label>
                    {cfg.hasCassoSecureToken && (
                      <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Đã lưu {cfg.cassoSecureTokenMasked}
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={cassoSecureTokenInput}
                    onChange={(e) => setCassoSecureTokenInput(e.target.value)}
                    placeholder={
                      cfg.hasCassoSecureToken
                        ? 'Để trống để giữ nguyên token hiện tại...'
                        : 'Nhập CASSO_SECURE_TOKEN...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                  <p className="text-[10.5px] text-stone-400">
                    Xác thực tự động qua header <code className="text-stone-600">secure-token</code> trên mỗi lô giao dịch Casso.
                  </p>
                </div>
              )}

              {cfg.vietqrProvider === 'PAYOS' && (
                <div className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-semibold text-stone-700 block">PayOS Client ID</label>
                    <input
                      type="text"
                      autoComplete="off"
                      value={cfg.payosClientId}
                      onChange={(e) => setCfg((c) => ({ ...c, payosClientId: e.target.value }))}
                      placeholder="Nhập Client ID từ my.payos.vn"
                      className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-stone-700">PayOS API Key</label>
                      {cfg.hasPayosApiKey && (
                        <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          {cfg.payosApiKeyMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={payosApiKeyInput}
                      onChange={(e) => setPayosApiKeyInput(e.target.value)}
                      placeholder={cfg.hasPayosApiKey ? 'Để trống để giữ khóa cũ...' : 'Nhập API Key...'}
                      className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-stone-700">PayOS Checksum Key</label>
                      {cfg.hasPayosChecksumKey && (
                        <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          {cfg.payosChecksumKeyMasked}
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={payosChecksumKeyInput}
                      onChange={(e) => setPayosChecksumKeyInput(e.target.value)}
                      placeholder={
                        cfg.hasPayosChecksumKey ? 'Để trống để giữ khóa cũ...' : 'Nhập Checksum Key...'
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Copy Exact Webhook URL + Test API & Live Listener */}
            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#A68256]/25 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-stone-700">
                    Webhook URL ({cfg.vietqrProvider}):
                  </span>
                  <button
                    type="button"
                    onClick={() => copyUrl(activeVietqrWebhookUrl, 'vietqr-wh')}
                    className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#8C6D46] hover:text-[#1C1917] cursor-pointer"
                  >
                    {copiedId === 'vietqr-wh' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Sao chép</span>
                      </>
                    )}
                  </button>
                </div>
                <code className="block p-2 rounded-lg bg-white border border-stone-200 font-mono text-[10.5px] text-stone-700 break-all select-all">
                  {activeVietqrWebhookUrl}
                </code>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={Boolean(testingProvider)}
                  onClick={() => handleTestConnection(cfg.vietqrProvider)}
                  className="py-2.5 px-3 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-55"
                >
                  {testingProvider === cfg.vietqrProvider ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Activity className="w-3.5 h-3.5" />
                  )}
                  <span>Test API {cfg.vietqrProvider}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleLiveWebhookListener}
                  className={`py-2.5 px-3 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    listeningWebhook
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-[#FAF7F2] text-[#1C1917] border-[#A68256]/40 hover:border-[#A68256]'
                  }`}
                >
                  <Radio className={`w-3.5 h-3.5 ${listeningWebhook ? 'animate-pulse' : 'text-[#A68256]'}`} />
                  <span>
                    {listeningWebhook ? `Đang nghe (${listenSecondsLeft}s)` : 'Chờ Webhook thật'}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* CARD 2: VNPAY (ATM / VISA / MASTERCARD) */}
          <section className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-col justify-between space-y-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#A68256]/30 text-[#1C1917] flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-semibold text-[#1C1917]">
                      2. Cổng VNPay
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      Thẻ ATM nội địa, Visa, Mastercard (v2.1.0)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cfg.vnpayEnabled}
                  onClick={() => setCfg((c) => ({ ...c, vnpayEnabled: !c.vnpayEnabled }))}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    cfg.vnpayEnabled ? 'bg-[#A68256]' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      cfg.vnpayEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Sandbox / Production Toggle */}
              <div className="space-y-1.5 text-xs">
                <label className="block font-semibold text-stone-700">Môi trường vận hành:</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['sandbox', 'production'] as EnvMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCfg((c) => ({ ...c, vnpayMode: mode }))}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        cfg.vnpayMode === mode
                          ? mode === 'production'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-[#A68256]'
                      }`}
                    >
                      {mode === 'sandbox' ? 'Sandbox (Thử)' : 'Production (Thật)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-stone-700 block">
                    VNPay TMN Code (vnp_TmnCode)
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={cfg.vnpayTmnCode}
                    onChange={(e) => setCfg((c) => ({ ...c, vnpayTmnCode: e.target.value }))}
                    placeholder="VD: 2QXUI4J4"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-stone-700">
                      VNPay Hash Secret (HMAC-SHA512)
                    </label>
                    {cfg.hasVnpayHashSecret && (
                      <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        {cfg.vnpayHashSecretMasked}
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={vnpayHashSecretInput}
                    onChange={(e) => setVnpayHashSecretInput(e.target.value)}
                    placeholder={
                      cfg.hasVnpayHashSecret
                        ? 'Để trống để giữ Hash Secret hiện tại...'
                        : 'Nhập VNPAY_HASH_SECRET...'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#A68256]/25 space-y-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-stone-700">VNPay IPN URL:</span>
                  <button
                    type="button"
                    onClick={() => copyUrl(vnpayIpnUrl, 'vnpay-ipn')}
                    className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#8C6D46] hover:text-[#1C1917] cursor-pointer"
                  >
                    {copiedId === 'vnpay-ipn' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Đã chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Sao chép</span>
                      </>
                    )}
                  </button>
                </div>
                <code className="block p-2 rounded-lg bg-white border border-stone-200 font-mono text-[10.5px] text-stone-700 break-all select-all">
                  {vnpayIpnUrl}
                </code>
              </div>
              <div className="flex items-center justify-between text-[10.5px] text-stone-500">
                <span className="truncate pr-2">Return: {vnpayReturnUrl}</span>
                <button
                  type="button"
                  onClick={() => copyUrl(vnpayReturnUrl, 'vnpay-ret')}
                  className="text-[#8C6D46] hover:text-[#1C1917] shrink-0 cursor-pointer"
                >
                  {copiedId === 'vnpay-ret' ? 'Đã chép' : 'Chép Return'}
                </button>
              </div>
              <button
                type="button"
                disabled={Boolean(testingProvider)}
                onClick={() => handleTestConnection('VNPAY')}
                className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#1C1917] hover:text-[#FAF7F2] text-[#1C1917] border border-stone-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-55"
              >
                {testingProvider === 'VNPAY' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Activity className="w-3.5 h-3.5" />
                )}
                <span>Test Cấu Hình VNPay</span>
              </button>
            </div>
          </section>

          {/* CARD 3: VÍ MOMO */}
          <section className="bg-white rounded-3xl border border-stone-200 p-6 flex flex-col justify-between space-y-5 shadow-xs">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-100">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#A68256]/30 text-[#8B2635] flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-serif text-base font-semibold text-[#1C1917]">
                      3. Ví Điện Tử MoMo
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      MoMo Payment API v2 (Quét QR / App MoMo)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={cfg.momoEnabled}
                  onClick={() => setCfg((c) => ({ ...c, momoEnabled: !c.momoEnabled }))}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    cfg.momoEnabled ? 'bg-[#A68256]' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      cfg.momoEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-1.5 text-xs">
                <label className="block font-semibold text-stone-700">Môi trường vận hành:</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['sandbox', 'production'] as EnvMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCfg((c) => ({ ...c, momoMode: mode }))}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        cfg.momoMode === mode
                          ? mode === 'production'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-[#A68256]'
                      }`}
                    >
                      {mode === 'sandbox' ? 'Sandbox (Thử)' : 'Production (Thật)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-stone-700 block">MoMo Partner Code</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={cfg.momoPartnerCode}
                    onChange={(e) => setCfg((c) => ({ ...c, momoPartnerCode: e.target.value }))}
                    placeholder="VD: MOMOBKUN20180529"
                    className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-stone-700">MoMo Access Key</label>
                    {cfg.hasMomoAccessKey && (
                      <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        {cfg.momoAccessKeyMasked}
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={momoAccessKeyInput}
                    onChange={(e) => setMomoAccessKeyInput(e.target.value)}
                    placeholder={
                      cfg.hasMomoAccessKey ? 'Để trống để giữ khóa cũ...' : 'Nhập MOMO_ACCESS_KEY...'
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-stone-700">MoMo Secret Key</label>
                    {cfg.hasMomoSecretKey && (
                      <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        {cfg.momoSecretKeyMasked}
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={momoSecretKeyInput}
                    onChange={(e) => setMomoSecretKeyInput(e.target.value)}
                    placeholder={
                      cfg.hasMomoSecretKey ? 'Để trống để giữ khóa cũ...' : 'Nhập MOMO_SECRET_KEY...'
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-stone-50 border border-stone-200 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#A68256]/25 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-stone-700">MoMo IPN URL:</span>
                <button
                  type="button"
                  onClick={() => copyUrl(momoIpnUrl, 'momo-ipn')}
                  className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#8C6D46] hover:text-[#1C1917] cursor-pointer"
                >
                  {copiedId === 'momo-ipn' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Đã chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Sao chép</span>
                    </>
                  )}
                </button>
              </div>
              <code className="block p-2 rounded-lg bg-white border border-stone-200 font-mono text-[10.5px] text-stone-700 break-all select-all">
                {momoIpnUrl}
              </code>
              <button
                type="button"
                disabled={Boolean(testingProvider)}
                onClick={() => handleTestConnection('MOMO')}
                className="w-full py-2 px-3 rounded-xl bg-white hover:bg-[#1C1917] hover:text-[#FAF7F2] text-[#1C1917] border border-stone-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-55"
              >
                {testingProvider === 'MOMO' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Activity className="w-3.5 h-3.5" />
                )}
                <span>Test Cấu Hình MoMo</span>
              </button>
            </div>
          </section>
        </div>
      </form>

      {/* LIVE WEBHOOK LISTENER BANNER & DIAGNOSTIC RESULT PANEL */}
      {(listeningWebhook || liveIncomingTx) && (
        <section
          className={`rounded-3xl border p-5 sm:p-6 space-y-3 ${
            liveIncomingTx
              ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
              : 'bg-[#FAF7F2] border-[#A68256]/40 text-[#1C1917]'
          }`}
        >
          {liveIncomingTx ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-sm text-emerald-900">
                    KẾT NỐI {liveIncomingTx.provider} THÀNH CÔNG — ĐÃ NHẬN WEBHOOK THẬT!
                  </p>
                  <p className="text-emerald-800">
                    Số tiền:{' '}
                    <strong className="font-mono">+{formatVnd(liveIncomingTx.amount)}</strong> • Mã GD:{' '}
                    <code className="font-mono">{liveIncomingTx.gatewayTransactionId}</code> • Nội dung:{' '}
                    <strong>{liveIncomingTx.transferContent || '—'}</strong> • Thời gian:{' '}
                    {new Date(liveIncomingTx.verifiedAt || liveIncomingTx.createdAt).toLocaleString('vi-VN')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLiveIncomingTx(null)}
                className="px-3 py-1.5 rounded-full bg-white border border-emerald-300 text-xs text-emerald-800 cursor-pointer shrink-0"
              >
                Đóng
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Radio className="w-5 h-5 text-[#A68256] animate-pulse shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-sm">
                    Đang lắng nghe Webhook thật từ {cfg.vietqrProvider} ({listenSecondsLeft}s còn lại)...
                  </p>
                  <p className="text-stone-600">
                    Hãy mở ứng dụng ngân hàng chuyển thử <strong>2.000đ</strong> vào tài khoản nhận của bạn (hoặc bấm nút <strong>Gửi thử Webhook</strong> trên trang quản trị {cfg.vietqrProvider}). Ngay khi server nhận được tín hiệu, màn hình sẽ báo xanh tức thì.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setListeningWebhook(false);
                  setListenSecondsLeft(0);
                }}
                className="px-3.5 py-1.5 rounded-full bg-white border border-stone-300 text-xs text-stone-700 cursor-pointer shrink-0"
              >
                Dừng lắng nghe
              </button>
            </div>
          )}
        </section>
      )}

      {testResult && (
        <section className="bg-white rounded-3xl border border-stone-200 p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-100">
            <div className="flex items-center gap-2.5">
              {testResult.overallStatus === 'pass' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : testResult.overallStatus === 'warn' ? (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1C1917]">
                  Kết Quả Kiểm Tra API &amp; Webhook: {testResult.provider}
                </h3>
                <p className="text-[11px] text-stone-500 font-mono">
                  Kiểm tra lúc {new Date(testResult.checkedAt).toLocaleString('vi-VN')} • {testResult.webhookUrl}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={Boolean(testingProvider)}
                onClick={() => handleTestConnection(testResult.provider)}
                className="px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-stone-200 hover:border-[#A68256] text-[11px] font-medium text-[#1C1917] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${testingProvider ? 'animate-spin' : ''}`} />
                <span>Chạy lại</span>
              </button>
              <button
                type="button"
                onClick={() => setTestResult(null)}
                className="p-1.5 rounded-full text-stone-400 hover:text-[#1C1917] cursor-pointer"
                aria-label="Đóng bảng kiểm tra"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {testResult.checks.map((chk) => (
              <div
                key={chk.id}
                className={`p-3.5 rounded-2xl border text-xs flex items-start gap-3 ${
                  chk.status === 'pass'
                    ? 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
                    : chk.status === 'warn'
                      ? 'bg-amber-50/60 border-amber-200 text-amber-950'
                      : 'bg-red-50/70 border-red-200 text-red-950'
                }`}
              >
                {chk.status === 'pass' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : chk.status === 'warn' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{chk.label}</p>
                    {typeof chk.latencyMs === 'number' && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-white/80 border border-stone-200 text-stone-600">
                        {chk.latencyMs}ms
                      </span>
                    )}
                  </div>
                  <p className="opacity-90 leading-relaxed">{chk.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ====================================================================
          PHẦN 2: SỔ CÁI BIẾN ĐỘNG & ĐỐI SOÁT WEBHOOK (PAYMENT TRANSACTION LEDGER)
      ==================================================================== */}
      <section className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-100">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#A68256] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>IDEMPOTENT TRANSACTION LEDGER</span>
            </p>
            <h2 className="font-serif text-xl text-[#1C1917] mt-0.5">
              Sổ Cái Biến Động &amp; Đối Soát Webhook
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Tự động chống cộng tiền 2 lần theo mã giao dịch cổng. Các khoản tiền khách quên ghi mã đơn được giữ tại mục <strong>Chưa khớp</strong> để gán tay trong 1 click.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fetchLedger()}
            disabled={txLoading}
            className="px-4 py-2 rounded-xl border border-stone-200 hover:border-[#A68256] bg-[#FAF7F2] text-xs font-medium text-[#1C1917] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${txLoading ? 'animate-spin' : ''}`} />
            <span>Làm mới sổ cái</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200/80">
            <p className="text-[10.5px] uppercase tracking-wider text-stone-500 font-medium">
              Tổng Giao Dịch
            </p>
            <p className="font-serif text-2xl font-semibold text-[#1C1917] mt-1">
              {txSummary.total}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80">
            <p className="text-[10.5px] uppercase tracking-wider text-emerald-700 font-medium">
              Đã Khớp Đơn ({txSummary.matched})
            </p>
            <p className="font-mono text-lg font-bold text-emerald-800 mt-1">
              {formatVnd(txSummary.matchedAmount)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
            <p className="text-[10.5px] uppercase tracking-wider text-amber-800 font-medium">
              Chưa Khớp Mã ({txSummary.unmatched})
            </p>
            <p className="font-mono text-lg font-bold text-amber-900 mt-1">
              {formatVnd(txSummary.unmatchedAmount)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200">
            <p className="text-[10.5px] uppercase tracking-wider text-stone-500 font-medium">
              Thất Bại (FAILED)
            </p>
            <p className="font-serif text-2xl font-semibold text-stone-700 mt-1">
              {txSummary.failed}
            </p>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'ALL', label: `Tất cả (${txSummary.total})` },
                { id: 'UNMATCHED', label: `Cần đối soát (${txSummary.unmatched})` },
                { id: 'MATCHED', label: `Đã khớp (${txSummary.matched})` },
                { id: 'FAILED', label: `Thất bại (${txSummary.failed})` },
              ] as Array<{ id: TxFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTxFilter(tab.id);
                  fetchLedger(tab.id, txSearch);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                  txFilter === tab.id
                    ? 'bg-[#1C1917] text-[#FAF7F2]'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={txSearch}
              onChange={(e) => setTxSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') fetchLedger(txFilter, txSearch);
              }}
              placeholder="Tìm mã GD, nội dung, mã đơn..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
            />
          </div>
        </div>

        {/* Ledger Table */}
        {txLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-stone-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
            <span>Đang tải lịch sử biến động...</span>
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center rounded-2xl bg-[#FAF7F2] border border-dashed border-stone-200 space-y-1">
            <p className="text-sm font-serif text-stone-700">
              Chưa có bản ghi giao dịch nào trong bộ lọc hiện tại
            </p>
            <p className="text-xs text-stone-400">
              Mọi biến động tiền vào từ SePay, Casso, PayOS, VNPay và MoMo sẽ tự động ghi nhận tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF7F2] border-b border-stone-200 text-[10.5px] uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4 font-semibold">Thời Gian</th>
                  <th className="py-3 px-4 font-semibold">Cổng / Mã GD</th>
                  <th className="py-3 px-4 font-semibold">Số Tiền</th>
                  <th className="py-3 px-4 font-semibold">Nội Dung Chuyển Khoản</th>
                  <th className="py-3 px-4 font-semibold">Trạng Thái / Đơn Hàng</th>
                  <th className="py-3 px-4 font-semibold text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-stone-500">
                      {new Date(tx.verifiedAt || tx.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-stone-900 text-[#E5C99B] text-[10px] font-mono font-semibold">
                        {tx.provider}
                      </span>
                      <p className="font-mono text-[11px] text-stone-700 mt-1 break-all max-w-[180px]">
                        {tx.gatewayTransactionId}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 text-xs">
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        +{formatVnd(tx.amount)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <p className="text-stone-700 break-words leading-relaxed">
                        {tx.transferContent || '—'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      {tx.status === 'MATCHED' && tx.order ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                            ĐÃ KHỚP • #{tx.order.orderCode}
                          </span>
                          <p className="text-[11px] text-stone-600 font-medium">
                            {tx.order.customerName} ({tx.order.paymentStatus})
                          </p>
                        </div>
                      ) : tx.status === 'UNMATCHED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-[10.5px] font-semibold">
                          CHƯA KHỚP MÃ ĐƠN
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10.5px] font-semibold">
                          THẤT BẠI
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {tx.status === 'UNMATCHED' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReconcileTarget(tx);
                            setSelectedOrderRef(openOrders[0]?.id || '');
                            setManualOrderCode('');
                          }}
                          className="px-3 py-1.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          <span>Gán Vào Đơn Hàng</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-stone-400">Hoàn tất</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 1-CLICK MANUAL RECONCILIATION MODAL */}
      {reconcileTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReconcileTarget(null);
          }}
        >
          <form
            onSubmit={handleReconcileSubmit}
            className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-[#1C1917]">
                Đối Soát &amp; Gán Giao Dịch Vào Đơn
              </h3>
              <button
                type="button"
                onClick={() => setReconcileTarget(null)}
                className="text-stone-400 hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 text-xs space-y-1">
              <p className="text-stone-500">
                Mã GD: <strong className="font-mono text-[#1C1917]">{reconcileTarget.gatewayTransactionId}</strong>
              </p>
              <p className="text-stone-500">
                Số tiền thực nhận:{' '}
                <strong className="font-mono text-emerald-700">
                  +{formatVnd(reconcileTarget.amount)}
                </strong>
              </p>
              <p className="text-stone-500">
                Nội dung CK: <span className="text-stone-800">{reconcileTarget.transferContent || '—'}</span>
              </p>
            </div>

            {openOrders.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <label className="block font-semibold text-stone-700">
                  Chọn đơn hàng chưa thanh toán đủ:
                </label>
                <select
                  value={selectedOrderRef}
                  onChange={(e) => setSelectedOrderRef(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                >
                  <option value="">-- Chọn đơn hàng --</option>
                  {openOrders.map((o) => {
                    const remain = Math.max(0, o.amount - (o.paidAmount || 0));
                    return (
                      <option key={o.id} value={o.id}>
                        #{o.orderCode} • {o.customerName} • Còn thiếu {formatVnd(remain)}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="space-y-1.5 text-xs">
              <label className="block font-semibold text-stone-700">
                Hoặc nhập trực tiếp Mã Đơn / Mã Thanh Toán:
              </label>
              <input
                type="text"
                value={manualOrderCode}
                onChange={(e) => setManualOrderCode(e.target.value.toUpperCase())}
                placeholder="VD: PM839201"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-stone-200 font-mono text-xs uppercase focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReconcileTarget(null)}
                className="px-4 py-2 rounded-full border border-stone-300 text-xs text-stone-600 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={reconciling}
                className="px-5 py-2 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                {reconciling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác Nhận Gán Đơn</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
