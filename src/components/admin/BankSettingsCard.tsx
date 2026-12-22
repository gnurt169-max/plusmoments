'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  QrCode,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
  Key,
  Building2,
  Copy,
  Check,
  Download,
  Banknote,
  MessageSquareText,
  X,
} from 'lucide-react';

interface BankItem {
  id?: number;
  name: string;
  code: string;
  bin: string;
  shortName: string;
  logo: string;
}

function formatThousandVnd(digitsOnly: string): string {
  const clean = digitsOnly.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
  if (!clean) return '';
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parseAmountDigits(formatted: string): number {
  const clean = formatted.replace(/[^\d]/g, '');
  if (!clean) return 0;
  const num = Number(clean);
  return Number.isFinite(num) && num > 0 ? Math.min(999_999_999_999, Math.floor(num)) : 0;
}

function sanitizeVietQrMessage(raw: string): string {
  return raw
    .replace(/[\r\n\t<>#%{}|\\^~\[\]`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

export function BankSettingsCard() {
  const [banks, setBanks] = useState<BankItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [qrImageLoading, setQrImageLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const [isBankDropdownOpen, setIsBankDropdownOpen] = useState(false);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);

  // Persisted Bank Configuration State (Saved to SystemSetting)
  const [bankBin, setBankBin] = useState('');
  const [bankShortName, setBankShortName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [paymentWebhookKey, setPaymentWebhookKey] = useState('');

  // Quick VietQR Preview & Download Inputs (Local preview tool ONLY — never overrides public checkout)
  const [quickAmountInput, setQuickAmountInput] = useState('');
  const [quickMessageInput, setQuickMessageInput] = useState('');

  // Debounced values (300ms) for smooth real-time VietQR image updates
  const [debouncedQrParams, setDebouncedQrParams] = useState({
    bankBin: '',
    accountNo: '',
    amount: 0,
    addInfo: '',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // 1. Fetch Banks List
  const fetchBanks = async () => {
    try {
      const res = await fetch('/api/admin/payment/banks');
      const data = await res.json();
      if (data.success && Array.isArray(data.banks)) {
        setBanks(data.banks);
      }
    } catch {
      console.warn('Could not fetch bank list');
    }
  };

  // 2. Fetch Current Settings
  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/settings');
      const data = await res.json();
      if (data.success && data.settings) {
        const s = data.settings;
        const loadedBin = s.bankBin || '970422';
        const loadedAcc = s.bankAccountNumber || '';
        setBankBin(loadedBin);
        setBankShortName(s.bankShortName || 'MBBank');
        setBankAccountNumber(loadedAcc);
        setPaymentWebhookKey(s.paymentWebhookKey || '');
        setDebouncedQrParams({
          bankBin: loadedBin,
          accountNo: loadedAcc,
          amount: 0,
          addInfo: '',
        });
      }
    } catch {
      setErrorMessage('Không thể tải cấu hình tài khoản ngân hàng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBanks();
    fetchSettings();
  }, []);

  // Debounce 300ms for real-time QR preview updates
  useEffect(() => {
    const cleanAcc = bankAccountNumber.replace(/\s+/g, '').trim();
    const parsedAmt = parseAmountDigits(quickAmountInput);
    const cleanMsg = sanitizeVietQrMessage(quickMessageInput);

    const timer = window.setTimeout(() => {
      setDebouncedQrParams((prev) => {
        if (
          prev.bankBin === bankBin.trim() &&
          prev.accountNo === cleanAcc &&
          prev.amount === parsedAmt &&
          prev.addInfo === cleanMsg
        ) {
          return prev;
        }
        return {
          bankBin: bankBin.trim(),
          accountNo: cleanAcc,
          amount: parsedAmt,
          addInfo: cleanMsg,
        };
      });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [bankBin, bankAccountNumber, quickAmountInput, quickMessageInput]);

  // Selected Bank Object
  const selectedBank = banks.find((b) => b.bin === bankBin) || {
    bin: bankBin,
    shortName: bankShortName || 'Ngân hàng',
    name: bankShortName || 'Ngân hàng',
    logo: '',
    code: '',
  };

  // Filtered Banks for Search
  const filteredBanks = banks.filter((b) => {
    const q = bankSearch.toLowerCase().trim();
    if (!q) return true;
    return (
      b.shortName.toLowerCase().includes(q) ||
      b.name.toLowerCase().includes(q) ||
      b.bin.includes(q) ||
      b.code.toLowerCase().includes(q)
    );
  });

  // Handle Save Bank Settings (never saves quickAmount/quickMessage into public checkout config)
  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setErrorMessage('');

    try {
      const payload = {
        bankBin: bankBin.trim(),
        bankShortName: bankShortName.trim(),
        bankAccountNumber: bankAccountNumber.replace(/\s+/g, '').trim(),
        paymentWebhookKey: paymentWebhookKey.trim(),
        snapshotSeed: true,
      };

      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lưu cấu hình ngân hàng thất bại.');
      }

      showToast(
        data.message ||
          'Đã lưu cài đặt ngân hàng và đồng bộ thành công vào dữ liệu gốc!'
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi khi lưu cấu hình.');
    } finally {
      setSaving(false);
    }
  };

  // Live VietQR Preview URL (compact2 format, NO accountName parameter)
  const previewQrUrl = useMemo(() => {
    const { bankBin: b, accountNo: a, amount, addInfo } = debouncedQrParams;
    if (!b || !a) return null;
    const params = new URLSearchParams();
    if (amount > 0) params.set('amount', String(amount));
    if (addInfo) params.set('addInfo', addInfo);
    const qs = params.toString();
    return `https://img.vietqr.io/image/${b}-${a}-compact2.png${qs ? `?${qs}` : ''}`;
  }, [debouncedQrParams]);

  useEffect(() => {
    if (previewQrUrl) {
      setQrImageLoading(true);
    }
  }, [previewQrUrl]);

  // 1-Click PNG Download through SSRF-safe internal Admin proxy (/api/admin/vietqr/download)
  const handleDownloadQr = async () => {
    const cleanBin = bankBin.trim();
    const cleanAcc = bankAccountNumber.replace(/\s+/g, '').trim();
    if (!cleanBin || !cleanAcc) {
      setErrorMessage('Vui lòng chọn ngân hàng và nhập số tài khoản trước khi tải mã QR.');
      return;
    }

    const amountNum = parseAmountDigits(quickAmountInput);
    const cleanMsg = sanitizeVietQrMessage(quickMessageInput);

    try {
      setDownloadingQr(true);
      setErrorMessage('');

      const query = new URLSearchParams({
        bankBin: cleanBin,
        accountNo: cleanAcc,
        template: 'compact2',
      });
      if (amountNum > 0) query.set('amount', String(amountNum));
      if (cleanMsg) query.set('addInfo', cleanMsg);

      const res = await fetch(`/api/admin/vietqr/download?${query.toString()}`, {
        method: 'GET',
        cache: 'no-store',
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Không thể tải ảnh mã QR về máy.');
      }

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const nameMatch = disposition.match(/filename="([^"]+)"/i);
      const filename =
        nameMatch?.[1] ||
        `VietQR-PlusMoments-${amountNum > 0 ? amountNum : 'custom'}.png`;

      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 2000);

      showToast(`Đã tải xuống ảnh ${filename} thành công!`);
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi khi tải ảnh mã QR.');
    } finally {
      setDownloadingQr(false);
    }
  };

  const webhookPublicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhooks/payment`
      : 'https://plusmoments.vn/api/webhooks/payment';

  const copyWebhookUrl = () => {
    navigator.clipboard.writeText(webhookPublicUrl);
    setCopiedWebhookUrl(true);
    setTimeout(() => setCopiedWebhookUrl(false), 2500);
  };

  const liveAmountNumber = parseAmountDigits(quickAmountInput);
  const liveCleanMessage = sanitizeVietQrMessage(quickMessageInput);

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-stone-400 bg-white rounded-3xl border border-stone-200">
        <Loader2 className="w-6 h-6 animate-spin text-luxury-600" />
        <p className="text-xs">Đang tải cấu hình ngân hàng &amp; VietQR...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{toastMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN: BANK FORM + LIVE VIETQR QUICK GENERATOR (7 COLS) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200 shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-stone-100">
            <h2 className="font-serif text-base font-semibold text-stone-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-luxury-600" />
              <span>Thông Tin Tài Khoản Ngân Hàng</span>
            </h2>
            <span className="text-[11px] text-stone-400 font-mono">Chuẩn Napas VietQR</span>
          </div>

          <form onSubmit={handleSave} className="space-y-5 text-xs">
            {/* SELECT BANK DROPDOWN */}
            <div className="space-y-1.5 relative">
              <label className="block font-semibold text-stone-700">
                Ngân hàng thụ hưởng *
              </label>
              <div
                onClick={() => setIsBankDropdownOpen(!isBankDropdownOpen)}
                className="w-full p-3 bg-stone-50 hover:bg-stone-100/70 border border-stone-200 rounded-2xl flex items-center justify-between cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3">
                  {selectedBank.logo ? (
                    <img
                      src={selectedBank.logo}
                      alt={selectedBank.shortName}
                      className="h-6 max-w-[80px] object-contain"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-stone-200 flex items-center justify-center font-bold text-stone-600">
                      {selectedBank.shortName.charAt(0)}
                    </div>
                  )}
                  <div>
                    <p className="font-semibold text-stone-900">{selectedBank.shortName}</p>
                    <p className="text-[11px] text-stone-500 truncate max-w-[280px]">
                      {selectedBank.name}
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono bg-stone-200 text-stone-700 px-2 py-0.5 rounded-full">
                  BIN: {selectedBank.bin}
                </span>
              </div>

              {/* Dropdown Menu */}
              {isBankDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-2 bg-white rounded-2xl border border-stone-200 shadow-xl z-50 p-3 space-y-2 max-h-80 overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Tìm kiếm ngân hàng (tên hoặc mã viết tắt)..."
                      value={bankSearch}
                      onChange={(e) => setBankSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-luxury-600"
                      autoFocus
                    />
                  </div>

                  <div className="overflow-y-auto divide-y divide-stone-100 space-y-1 max-h-60 pr-1">
                    {filteredBanks.map((b) => (
                      <div
                        key={b.bin}
                        onClick={() => {
                          setBankBin(b.bin);
                          setBankShortName(b.shortName);
                          setIsBankDropdownOpen(false);
                          setBankSearch('');
                        }}
                        className={`p-2 rounded-xl flex items-center justify-between cursor-pointer hover:bg-stone-50 transition-colors ${
                          b.bin === bankBin ? 'bg-luxury-50 border border-luxury-200' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {b.logo && (
                            <img
                              src={b.logo}
                              alt={b.shortName}
                              className="h-5 max-w-[60px] object-contain"
                            />
                          )}
                          <div>
                            <span className="font-semibold text-stone-800">{b.shortName}</span>
                            <span className="text-stone-400 text-[10px] block truncate max-w-[220px]">
                              {b.name}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-stone-400">BIN: {b.bin}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ACCOUNT NUMBER */}
            <div className="space-y-1.5">
              <label className="block font-semibold text-stone-700">
                Số tài khoản ngân hàng *
              </label>
              <input
                type="text"
                required
                aria-label="Số tài khoản ngân hàng"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value.replace(/\s+/g, ''))}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-luxury-600"
              />
              <p className="text-[11px] text-stone-400">
                Số tài khoản nhận tiền chuyển khoản của Studio (App ngân hàng tự động tra cứu tên chủ tài khoản khi quét VietQR).
              </p>
            </div>

            {/* LIVE VIETQR QUICK AMOUNT & TRANSFER MESSAGE (PREVIEW & DOWNLOAD ONLY) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border border-[#A68256]/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#1C1917] text-xs inline-flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-[#A68256]" />
                  <span>Tạo Nhanh Mã QR Thu Tiền (Cập Nhật Trực Tiếp)</span>
                </span>
                <span className="text-[10px] font-mono text-[#8C6D46] bg-white px-2 py-0.5 rounded-full border border-[#A68256]/25">
                  Chỉ dùng để tạo &amp; tải QR
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Amount (VND) */}
                <div className="space-y-1.5">
                  <label className="block font-semibold text-stone-700 inline-flex items-center gap-1.5">
                    <Banknote className="w-3.5 h-3.5 text-[#A68256]" />
                    <span>Số tiền (VNĐ)</span>
                    <span className="font-normal text-stone-400">(Tùy chọn)</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label="Số tiền VietQR (VNĐ)"
                      placeholder="VD: 2.000.000"
                      value={quickAmountInput}
                      onChange={(e) => setQuickAmountInput(formatThousandVnd(e.target.value))}
                      className="w-full pl-3.5 pr-12 py-2.5 bg-white border border-[#D4B996]/70 rounded-xl font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                    {quickAmountInput ? (
                      <button
                        type="button"
                        onClick={() => setQuickAmountInput('')}
                        aria-label="Xóa số tiền"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-stone-400 pointer-events-none">
                        VNĐ
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-stone-500">
                    Để trống hoặc 0 để khách tự nhập số tiền khi quét.
                  </p>
                </div>

                {/* 2. Transfer Message */}
                <div className="space-y-1.5">
                  <label className="block font-semibold text-stone-700 inline-flex items-center gap-1.5">
                    <MessageSquareText className="w-3.5 h-3.5 text-[#A68256]" />
                    <span>Tin nhắn / Nội dung CK</span>
                    <span className="font-normal text-stone-400">(Tùy chọn)</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      maxLength={100}
                      aria-label="Tin nhắn hoặc nội dung chuyển khoản"
                      placeholder="VD: Coc chup anh cuoi Minh & Lan"
                      value={quickMessageInput}
                      onChange={(e) => setQuickMessageInput(e.target.value)}
                      className="w-full pl-3.5 pr-8 py-2.5 bg-white border border-[#D4B996]/70 rounded-xl text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                    {quickMessageInput && (
                      <button
                        type="button"
                        onClick={() => setQuickMessageInput('')}
                        aria-label="Xóa nội dung chuyển khoản"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[10.5px] text-stone-500">
                    Tự động gắn vào mã QR xem trước &amp; file tải về.
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-[#57534E] leading-relaxed">
                Lưu ý: 2 ô <strong>Số tiền</strong> &amp; <strong>Tin nhắn</strong> chỉ phục vụ tạo nhanh và tải ảnh mã QR gửi khách qua Zalo — hoàn toàn không ghi đè số tiền hay mã đơn tự động khi khách đặt lịch ngoài website.
              </p>
            </div>

            {/* WEBHOOK SECRET */}
            <div className="space-y-1.5 pt-3 border-t border-stone-100">
              <div className="flex items-center justify-between">
                <label className="block font-semibold text-stone-700 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-luxury-600" />
                  <span>Webhook API Secret Token</span>
                </label>
                <span className="text-[10px] text-stone-400">Tùy chọn bảo mật</span>
              </div>
              <input
                type="password"
                placeholder="Nhập secret token đã cấu hình trên SePay hoặc Casso..."
                value={paymentWebhookKey}
                onChange={(e) => setPaymentWebhookKey(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-luxury-600"
              />
              <p className="text-[11px] text-stone-400">
                Dùng để xác thực tính toàn vẹn khi cổng SePay/Casso đẩy thông báo giao dịch về website.
              </p>
            </div>

            {/* WEBHOOK URL HELPER */}
            <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200/80 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-stone-700 text-[11px]">
                  URL Webhook nhận biến động số dư:
                </span>
                <button
                  type="button"
                  onClick={copyWebhookUrl}
                  className="inline-flex items-center gap-1 text-[10px] text-luxury-600 hover:text-luxury-800 font-medium cursor-pointer"
                >
                  {copiedWebhookUrl ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Sao chép URL</span>
                    </>
                  )}
                </button>
              </div>
              <code className="block p-2 bg-white rounded-lg border border-stone-200 font-mono text-[11px] text-stone-700 break-all select-all">
                {webhookPublicUrl}
              </code>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-charcoal-900 hover:bg-stone-800 text-white font-semibold text-xs uppercase tracking-wider shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-champagne-gold" />
                    <span>Đang lưu cài đặt...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-champagne-gold" />
                    <span>Lưu Cài Đặt Ngân Hàng</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: LIVE VIETQR PREVIEW + SUMMARY + 1-CLICK DOWNLOAD (5 COLS) */}
        <div className="lg:col-span-5 flex flex-col items-center justify-start w-full">
          {previewQrUrl ? (
            <div className="w-full max-w-sm bg-[#FDFBF7] p-5 rounded-3xl shadow-md border border-[#A68256]/30 flex flex-col items-center space-y-4">
              {/* QR Image Box */}
              <div className="relative w-full bg-white p-3 rounded-2xl border border-stone-200/80 shadow-xs flex items-center justify-center min-h-[280px]">
                {qrImageLoading && (
                  <div className="absolute inset-0 z-10 bg-white/75 backdrop-blur-[2px] rounded-2xl flex flex-col items-center justify-center gap-2 text-stone-500">
                    <Loader2 className="w-5 h-5 animate-spin text-[#A68256]" />
                    <span className="text-[11px] font-medium">Đang cập nhật mã QR...</span>
                  </div>
                )}
                <img
                  key={previewQrUrl}
                  ref={(el) => {
                    if (el && el.complete && el.naturalWidth > 0) {
                      setQrImageLoading(false);
                    }
                  }}
                  src={previewQrUrl}
                  alt="VietQR Live Preview"
                  onLoad={() => setQrImageLoading(false)}
                  onError={() => setQrImageLoading(false)}
                  className="w-full max-w-[270px] sm:max-w-[290px] h-auto object-contain rounded-xl block"
                />
              </div>

              {/* Crisp Summary Below QR */}
              <div className="w-full p-3.5 rounded-2xl bg-white border border-[#A68256]/20 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-stone-500 shrink-0">Ngân hàng / STK:</span>
                  <span className="font-mono font-semibold text-[#1C1917] text-right truncate">
                    {selectedBank.shortName} • {bankAccountNumber}
                  </span>
                </div>

                {liveAmountNumber > 0 && (
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-stone-100">
                    <span className="text-stone-500 shrink-0">Số tiền:</span>
                    <span className="font-mono font-bold text-[#8C6D46] text-right">
                      {new Intl.NumberFormat('vi-VN').format(liveAmountNumber)}đ
                    </span>
                  </div>
                )}

                {liveCleanMessage && (
                  <div className="flex items-start justify-between gap-2 pt-1.5 border-t border-stone-100">
                    <span className="text-stone-500 shrink-0">Nội dung CK:</span>
                    <span className="font-medium text-[#1C1917] text-right break-words max-w-[200px]">
                      {liveCleanMessage}
                    </span>
                  </div>
                )}

                {liveAmountNumber === 0 && !liveCleanMessage && (
                  <p className="text-[11px] text-stone-400 pt-1 border-t border-stone-100 text-center">
                    Mã QR mở — khách tự nhập số tiền &amp; lời nhắn khi quét.
                  </p>
                )}
              </div>

              {/* 1-Click Download PNG Button */}
              <button
                type="button"
                onClick={handleDownloadQr}
                disabled={downloadingQr}
                className="w-full py-3 px-5 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] font-semibold text-xs uppercase tracking-[0.14em] shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {downloadingQr ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang Tải Mã QR...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Tải Mã QR Về (.PNG)</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="w-64 sm:w-72 h-64 sm:h-72 rounded-2xl border-2 border-dashed border-stone-300 flex flex-col items-center justify-center text-stone-400 gap-2 p-6 text-center">
              <QrCode className="w-12 h-12 text-stone-300" />
              <p className="text-xs">Vui lòng nhập số tài khoản để xem trước mã QR</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
