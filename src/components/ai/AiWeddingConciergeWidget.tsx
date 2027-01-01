'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import {
  Aperture,
  X,
  Send,
  Loader2,
  ShoppingBag,
  CalendarHeart,
  Sun,
  Shirt,
  Clock,
  CheckCircle2,
  Check,
  Copy,
  Plus,
  ArrowRight,
  BookOpen,
  AlertTriangle,
  RotateCcw,
  Tag,
  MessageSquare,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useContact } from '@/context/ContactContext';
import {
  DEFAULT_PHONE_DISPLAY,
  buildZaloUrl,
  normalizePhoneDigits,
} from '@/lib/constants/contact';

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

interface ConciergeHistoryEntry {
  role: 'user' | 'assistant';
  text: string;
}

interface ConciergeResponseData {
  provider: 'GEMINI_AI' | 'GROUNDED_FALLBACK';
  model?: string;
  summary: string;
  conversionHighlight?: string;
  closingQuestion?: string;
  recommendedPackage: {
    id: string;
    name: string;
    slug: string;
    category: string;
    price: number;
    originalPrice: number | null;
    unit: string;
    coverImage: string;
    highlights?: string[];
    inclusions?: string[];
    deliverables?: string;
    reason: string;
  } | null;
  secondaryPackage?: {
    id: string;
    name: string;
    slug: string;
    category: string;
    price: number;
    originalPrice: number | null;
    unit: string;
    coverImage: string;
    reason?: string;
  } | null;
  recommendedAddon?: {
    id: string;
    name: string;
    description: string;
    price: number;
    unit: string;
    reason: string;
  } | null;
  voucher?: {
    code: string;
    note: string;
  } | null;
  conceptPlan: {
    lightingAndMood: string;
    attireSuggestion: string;
    timelineSuggestion: string[];
  };
  referenceAlbum: {
    title: string;
    slug: string;
    concept: string;
    location: string;
    coverImage: string;
  } | null;
  referenceBlog?: {
    title: string;
    slug: string;
    category: string;
  } | null;
}

function formatVnd(n: number): string {
  if (!n || n <= 0) return 'Báo giá thiết kế riêng (Bespoke)';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))}đ`;
}

export function AiWeddingConciergeWidget() {
  const router = useRouter();
  const pathname = usePathname();
  const isInvitationGuestPage =
    /^\/thiep-cuoi\/[^\/]+$/.test(pathname || '') &&
    pathname !== '/thiep-cuoi/tao-moi';
  const { addItem } = useCart();
  const { contact } = useContact();
  const zaloHref = buildZaloUrl(contact.zaloUrl, contact.zaloPhone || contact.hotline);
  const displayHotline =
    contact.hotlineDisplay || normalizePhoneDigits(contact.hotline) || DEFAULT_PHONE_DISPLAY;

  const [isOpen, setIsOpen] = useState(false);
  const [isMobileLauncherVisible, setIsMobileLauncherVisible] = useState(true);
  const lastScrollYRef = useRef(0);
  const tickingRef = useRef(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [prompt, setPrompt] = useState('');
  const [lastAskedPrompt, setLastAskedPrompt] = useState('');
  const [history, setHistory] = useState<ConciergeHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ConciergeResponseData | null>(null);
  const [addedToCart, setAddedToCart] = useState(false);
  const [addedAddon, setAddedAddon] = useState(false);
  const [copiedVoucher, setCopiedVoucher] = useState(false);
  const [consultOpen, setConsultOpen] = useState(false);

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync mobile launcher auto-hide with VerticalFloatingContact so bottom screen stays uncluttered while scrolling
  useEffect(() => {
    if (isInvitationGuestPage) return;
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      if (tickingRef.current) return;
      tickingRef.current = true;
      window.requestAnimationFrame(() => {
        const currentY = window.scrollY;
        const delta = currentY - lastScrollYRef.current;

        if (currentY < 80) {
          setIsMobileLauncherVisible(true);
        } else if (delta > 12) {
          setIsMobileLauncherVisible(false);
        } else if (delta < -8) {
          setIsMobileLauncherVisible(true);
        }

        if (Math.abs(delta) > 8) {
          lastScrollYRef.current = currentY;
        }
        tickingRef.current = false;
      });

      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => setIsMobileLauncherVisible(true), 800);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [isInvitationGuestPage]);

  // Lock background page scroll while AI Concierge Modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const handleResetConversation = () => {
    setPrompt('');
    setLastAskedPrompt('');
    setHistory([]);
    setResult(null);
    setErrorMsg('');
    setAddedToCart(false);
    setAddedAddon(false);
    setCopiedVoucher(false);
    setTimeout(() => textareaRef.current?.focus(), 60);
  };

  const handleSubmit = async (retryPrompt?: string) => {
    const query = (retryPrompt ?? prompt).trim();
    if (query.length < 4) {
      setErrorMsg('Vui lòng chia sẻ ngắn gọn mong muốn của hai bạn (tối thiểu 4 ký tự).');
      return;
    }

    setLastAskedPrompt(query);
    setLoading(true);
    setErrorMsg('');
    setAddedToCart(false);
    setAddedAddon(false);
    setCopiedVoucher(false);

    try {
      const res = await fetch('/api/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: query,
          history: history.slice(-6),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể kết nối AI Tư Vấn lúc này.');
      }

      const data: ConciergeResponseData = json.data;
      setResult(data);
      setPrompt('');
      setHistory((prev) => [
        ...prev.slice(-4),
        { role: 'user', text: query },
        {
          role: 'assistant',
          text: `${data.summary}${data.recommendedPackage ? ` (Đề xuất gói ${data.recommendedPackage.name})` : ''}`,
        },
      ]);

      setTimeout(() => {
        scrollBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }, 60);
    } catch (err: any) {
      setErrorMsg(err.message || 'Đã xảy ra lỗi kết nối tới Trợ lý tư vấn.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddRecommendedToCart = () => {
    if (!result?.recommendedPackage) return;
    const pkg = result.recommendedPackage;
    addItem({
      id: pkg.id,
      type: 'PACKAGE',
      slug: pkg.slug,
      name: pkg.name,
      price: pkg.price,
      originalPrice: pkg.originalPrice,
      unit: pkg.unit || 'trọn gói',
      coverImage: pkg.coverImage || undefined,
    });
    setAddedToCart(true);
  };

  const handleAddRecommendedAddon = () => {
    if (!result?.recommendedAddon) return;
    const addon = result.recommendedAddon;
    addItem({
      id: addon.id,
      type: 'ADDON',
      slug: `addon-${addon.id}`,
      name: addon.name,
      price: addon.price,
      unit: addon.unit || '/ buổi',
    });
    setAddedAddon(true);
  };

  const handleCopyVoucher = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setCopiedVoucher(true);
      setTimeout(() => setCopiedVoucher(false), 2500);
    }
  };

  const isBespokePkg = Boolean(result?.recommendedPackage && result.recommendedPackage.price <= 0);

  if (isInvitationGuestPage) return null;

  return (
    <>
      {/* Floating Launcher Pill: Compact auto-hide chip on Mobile, Full Editorial Pill on Desktop */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Mở Trợ Lý AI Tư Vấn Concept Cưới"
        className={`fixed left-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 z-40 h-10 px-3 md:h-auto md:px-4 md:py-2.5 rounded-full bg-[#1C1917]/[0.94] hover:bg-[#A68256] backdrop-blur-md text-[#FAF7F2] border border-[#D4B996]/45 shadow-[0_12px_32px_rgba(28,25,23,0.3)] inline-flex items-center gap-1.5 md:gap-2 text-[11px] md:text-xs font-medium tracking-wide transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
          isMobileLauncherVisible
            ? 'translate-y-0 opacity-100'
            : 'translate-y-4 opacity-0 pointer-events-none md:translate-y-0 md:opacity-100 md:pointer-events-auto'
        }`}
      >
        <Aperture className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#E5C99B] shrink-0" />
        <span className="hidden md:inline">AI Tư Vấn Concept</span>
        <span className="md:hidden uppercase tracking-[0.12em]">AI</span>
      </button>

      {/* AI Concierge Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div
            data-lenis-prevent
            className="relative flex flex-col w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#1C1917] text-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#D4B996]">
                  PLUSMOMENTS WEDDING CONCIERGE
                </p>
                <h2 className="font-serif text-lg sm:text-xl font-normal truncate">
                  Tư Vấn Concept &amp; Chọn Gói Phóng Sự Cưới Riêng
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {result && !loading && (
                  <button
                    type="button"
                    onClick={handleResetConversation}
                    title="Bắt đầu cuộc tư vấn mới"
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] text-[#FAF7F2] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span className="hidden sm:inline">Tư vấn mới</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Đóng AI Tư Vấn"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div
              ref={scrollBodyRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-5"
            >
              {/* Initial Empty State Prompt Form (Zero static suggestions) */}
              {!result && !loading && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSubmit();
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <label className="block text-xs sm:text-sm text-[#1C1917] font-medium">
                      Hai bạn đang chuẩn bị lễ cưới như thế nào?
                    </label>
                    <p className="text-xs text-[#78716C] font-light leading-relaxed">
                      Chia sẻ ngắn gọn ngày cưới dự kiến, số lượng khách, địa điểm tổ chức (gia tiên / tiệc tối / ngoại cảnh) hoặc điều hai bạn đang băn khoăn — chuyên gia PlusMoments sẽ phân tích ekip phù hợp nhất kèm lịch trình ánh sáng cụ thể.
                    </p>
                  </div>

                  <div className="relative">
                    <textarea
                      ref={textareaRef}
                      rows={4}
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault();
                          if (prompt.trim() && !loading) handleSubmit();
                        }
                      }}
                      placeholder="Nhập nhu cầu của hai bạn (VD: ngày cưới, số bàn tiệc, muốn chụp phóng sự hay quay phim highlight...)"
                      className="w-full p-4 pr-14 rounded-xl bg-white border border-[#D4B996]/80 text-xs sm:text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#A68256] resize-none"
                    />
                    <button
                      type="submit"
                      disabled={loading || !prompt.trim()}
                      aria-label="Gửi yêu cầu tư vấn"
                      className="absolute right-3 bottom-3 w-10 h-10 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] flex items-center justify-center cursor-pointer disabled:opacity-40 transition-colors"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#8C8275]">
                    <span>Nhấn Enter để gửi • Shift + Enter để xuống dòng</span>
                    <button
                      type="button"
                      onClick={() => setConsultOpen(true)}
                      className="text-[#8C6D46] hover:text-[#1C1917] underline underline-offset-2 cursor-pointer"
                    >
                      Hoặc đặt lịch gọi tư vấn 1-1
                    </button>
                  </div>
                </form>
              )}

              {/* Error State */}
              {errorMsg && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-red-700 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{errorMsg}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {lastAskedPrompt && (
                      <button
                        type="button"
                        onClick={() => handleSubmit(lastAskedPrompt)}
                        disabled={loading}
                        className="px-3 py-1.5 rounded-full bg-white border border-red-200 hover:bg-red-100/60 text-red-800 text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Thử phân tích lại</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConsultOpen(true)}
                      className="px-3 py-1.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CalendarHeart className="w-3 h-3 text-[#D4B996]" />
                      <span>Đặt Lịch Tư Vấn Trực Tiếp</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Analyzing State */}
              {loading && (
                <div className="p-6 rounded-xl bg-[#FAF7F2] border border-[#A68256]/30 flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#1C1917] text-[#E5C99B] flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                  <p className="font-serif text-base text-[#1C1917]">
                    Chuyên gia PlusMoments đang thiết kế phương án riêng cho hai bạn...
                  </p>
                  <p className="text-[11px] text-[#8C8275] max-w-md">
                    Đang đối chiếu cấu hình ekip chụp/quay, lịch trình ánh sáng và bộ sưu tập thực tế phù hợp nhất với yêu cầu của hai bạn.
                  </p>
                </div>
              )}

              {/* Consultative High-Converting Result */}
              {result && !loading && (
                <div className="space-y-4 animate-fadeIn">
                  {/* Echo what the user asked */}
                  {lastAskedPrompt && (
                    <div className="flex justify-end">
                      <div className="max-w-[85%] px-3.5 py-2.5 rounded-2xl rounded-tr-sm bg-[#1C1917] text-[#FAF7F2] text-xs leading-relaxed">
                        {lastAskedPrompt}
                      </div>
                    </div>
                  )}

                  {/* 1. Expert Direct Analysis + Conversion Value Hook */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF7F2] border border-[#A68256]/30 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#8C6D46] font-semibold">
                        Góc Nhìn Chuyên Gia PlusMoments
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>Tư vấn riêng 1-1</span>
                      </span>
                    </div>

                    <p className="text-xs sm:text-[13.5px] text-[#1C1917] leading-relaxed whitespace-pre-line">
                      {result.summary}
                    </p>

                    {result.conversionHighlight && (
                      <div className="p-3 rounded-xl bg-[#F3EDE4] border-l-2 border-[#A68256] text-xs text-[#292524] font-medium leading-relaxed">
                        {result.conversionHighlight}
                      </div>
                    )}
                  </div>

                  {/* 2. Recommended Package Conversion Card */}
                  {result.recommendedPackage && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-white border border-[#A68256]/50 shadow-xs space-y-4">
                      <div className="flex items-start gap-3.5">
                        {result.recommendedPackage.coverImage && (
                          <img
                            src={result.recommendedPackage.coverImage}
                            alt={result.recommendedPackage.name}
                            className="w-20 h-24 rounded-xl object-cover object-[50%_18%] shrink-0 border border-[#D4B996]/40"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="inline-block text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FAF7F2] text-[#8C6D46] border border-[#A68256]/30">
                            Phương Án Tối Ưu Nhất
                          </span>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="font-serif text-xl text-[#1C1917]">
                              Gói {result.recommendedPackage.name}
                            </h3>
                            <p className="text-sm font-semibold text-[#8C6D46]">
                              {formatVnd(result.recommendedPackage.price)}
                            </p>
                          </div>
                          <p className="text-xs text-[#44403C] leading-relaxed">
                            {result.recommendedPackage.reason}
                          </p>
                        </div>
                      </div>

                      {/* Concrete Crew & Deliverables Checklist (Real DB proof) */}
                      {((result.recommendedPackage.highlights &&
                        result.recommendedPackage.highlights.length > 0) ||
                        result.recommendedPackage.deliverables) && (
                        <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E7DDD0] space-y-2">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D46] font-semibold">
                            Quyền Lợi &amp; Ekip Trong Gói {result.recommendedPackage.name}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {(result.recommendedPackage.highlights || []).map((item, idx) => (
                              <div
                                key={idx}
                                className="flex items-start gap-1.5 text-[11.5px] text-[#292524]"
                              >
                                <Check className="w-3.5 h-3.5 text-[#A68256] shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </div>
                            ))}
                          </div>
                          {result.recommendedPackage.deliverables && (
                            <p className="text-[11px] text-[#78716C] pt-1.5 border-t border-[#E7DDD0]/80">
                              Thời gian bàn giao: {result.recommendedPackage.deliverables}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Active Real DB Voucher Strip (only if DB returned a valid voucher) */}
                      {result.voucher && (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F3EDE4]/80 border border-[#A68256]/35 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <Tag className="w-3.5 h-3.5 text-[#8C6D46] shrink-0" />
                            <span className="text-[#292524] truncate">
                              Mã ưu đãi áp dụng:{' '}
                              <strong className="font-mono text-[#1C1917]">
                                {result.voucher.code}
                              </strong>
                              {result.voucher.note ? ` — ${result.voucher.note}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyVoucher(result.voucher!.code)}
                            className="px-2.5 py-1 rounded-lg bg-white border border-[#A68256]/40 hover:border-[#1C1917] text-[11px] font-medium text-[#1C1917] inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            {copiedVoucher ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span>Đã chép</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3 text-[#A68256]" />
                                <span>Chép mã</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Conversion Action Buttons */}
                      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                        {isBespokePkg ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setConsultOpen(true)}
                              className="flex-1 py-2.5 px-4 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <CalendarHeart className="w-3.5 h-3.5 text-[#E5C99B]" />
                              <span>Giữ Lịch &amp; Nhận Báo Giá Gói Này</span>
                            </button>
                            <Link
                              href={`/bang-gia/${result.recommendedPackage.slug}`}
                              onClick={() => setIsOpen(false)}
                              className="sm:w-auto py-2.5 px-4 rounded-full border border-[#A68256]/60 text-[#1C1917] hover:bg-[#F3EDE4] text-[11px] uppercase tracking-wider font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                            >
                              <span>Xem Chi Tiết</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={handleAddRecommendedToCart}
                              className="flex-1 py-2.5 px-4 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              {addedToCart ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>Đã Thêm Vào Giỏ Dịch Vụ</span>
                                </>
                              ) : (
                                <>
                                  <ShoppingBag className="w-3.5 h-3.5 text-[#D4B996]" />
                                  <span>Chọn Gói &amp; Giữ Lịch Ngay</span>
                                </>
                              )}
                            </button>

                            {addedToCart ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setIsOpen(false);
                                  router.push('/checkout');
                                }}
                                className="flex-1 py-2.5 px-4 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-[11px] uppercase tracking-wider font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <span>Đi Tới Đặt Lịch</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConsultOpen(true)}
                                className="flex-1 py-2.5 px-4 rounded-full border border-[#A68256]/60 text-[#1C1917] hover:bg-[#F3EDE4] text-[11px] uppercase tracking-wider font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <CalendarHeart className="w-3.5 h-3.5 text-[#A68256]" />
                                <span>Tư Vấn Riêng 1-1</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 3. Recommended Add-on Upsell (only if AI picked a real relevant DB addon) */}
                  {result.recommendedAddon && (
                    <div className="p-3.5 rounded-xl bg-white border border-[#D4B996]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D46] font-semibold">
                          Gợi Ý Nâng Tầm Bộ Ảnh / Phim
                        </span>
                        <p className="text-xs sm:text-sm font-medium text-[#1C1917]">
                          {result.recommendedAddon.name}{' '}
                          <span className="text-[#8C6D46] font-semibold">
                            (+{formatVnd(result.recommendedAddon.price)}{' '}
                            {result.recommendedAddon.unit})
                          </span>
                        </p>
                        {result.recommendedAddon.reason && (
                          <p className="text-[11px] text-[#57534E] leading-relaxed">
                            {result.recommendedAddon.reason}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleAddRecommendedAddon}
                        className="px-3.5 py-2 rounded-full bg-[#FAF7F2] hover:bg-[#1C1917] hover:text-white border border-[#A68256]/50 text-[#1C1917] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
                      >
                        {addedAddon ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Đã thêm</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Thêm vào giỏ</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* 4. Expert Concept Blueprint */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/20 space-y-1">
                      <p className="font-semibold text-[#1C1917] inline-flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-[#A68256]" />
                        <span>Ánh Sáng &amp; Tone Màu</span>
                      </p>
                      <p className="text-[#57534E] leading-relaxed">
                        {result.conceptPlan.lightingAndMood}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/20 space-y-1">
                      <p className="font-semibold text-[#1C1917] inline-flex items-center gap-1.5">
                        <Shirt className="w-3.5 h-3.5 text-[#A68256]" />
                        <span>Trang Phục Ăn Ảnh Nhất</span>
                      </p>
                      <p className="text-[#57534E] leading-relaxed">
                        {result.conceptPlan.attireSuggestion}
                      </p>
                    </div>
                  </div>

                  {result.conceptPlan.timelineSuggestion.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/20 space-y-1.5 text-xs">
                      <p className="font-semibold text-[#1C1917] inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#A68256]" />
                        <span>Gợi Ý Lịch Trình Bấm Máy</span>
                      </p>
                      <ul className="space-y-1 text-[#57534E]">
                        {result.conceptPlan.timelineSuggestion.map((step, i) => (
                          <li key={i} className="leading-relaxed">
                            • {step}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 5. Secondary Comparison Package & Real Proof Links */}
                  {result.secondaryPackage && (
                    <Link
                      href={`/bang-gia/${result.secondaryPackage.slug}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-stone-200 hover:border-[#A68256] transition-colors text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <span className="text-[10px] font-mono uppercase text-stone-500">
                          Phương Án So Sánh / Nâng Cấp
                        </span>
                        <p className="font-serif text-sm text-[#1C1917]">
                          Gói {result.secondaryPackage.name}
                          {result.secondaryPackage.price > 0
                            ? ` — ${formatVnd(result.secondaryPackage.price)}`
                            : ''}
                        </p>
                        {result.secondaryPackage.reason && (
                          <p className="text-[11px] text-[#57534E] line-clamp-2">
                            {result.secondaryPackage.reason}
                          </p>
                        )}
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#A68256] shrink-0" />
                    </Link>
                  )}

                  {result.referenceAlbum && (
                    <Link
                      href={`/bo-suu-tap/${result.referenceAlbum.slug}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#A68256]/25 hover:border-[#A68256] transition-colors text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {result.referenceAlbum.coverImage && (
                          <img
                            src={result.referenceAlbum.coverImage}
                            alt={result.referenceAlbum.title}
                            className="w-12 h-14 rounded-lg object-cover object-[50%_18%] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono uppercase text-[#A68256]">
                            Xem Gu Ảnh Thực Tế Từ Studio
                          </span>
                          <p className="font-serif text-sm text-[#1C1917] truncate">
                            {result.referenceAlbum.title}
                          </p>
                          <p className="text-[11px] text-[#78716C] truncate">
                            {result.referenceAlbum.concept} • {result.referenceAlbum.location}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#A68256] shrink-0" />
                    </Link>
                  )}

                  {result.referenceBlog && (
                    <Link
                      href={`/blog/${result.referenceBlog.slug}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF7F2] border border-[#A68256]/20 hover:border-[#A68256] transition-colors text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <BookOpen className="w-4 h-4 text-[#A68256] shrink-0" />
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono uppercase text-[#8C6D46]">
                            Cẩm Nang Liên Quan • {result.referenceBlog.category}
                          </span>
                          <p className="font-medium text-xs sm:text-sm text-[#1C1917] truncate">
                            {result.referenceBlog.title}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#A68256] shrink-0" />
                    </Link>
                  )}

                  {/* 6. Natural Closing Question + Multi-turn Follow-up Input + Direct Zalo Close */}
                  <div className="pt-3 border-t border-[#A68256]/25 space-y-3">
                    {result.closingQuestion && (
                      <div className="flex items-start gap-2 text-xs text-[#292524] leading-relaxed">
                        <MessageSquare className="w-3.5 h-3.5 text-[#A68256] shrink-0 mt-0.5" />
                        <p className="font-medium">{result.closingQuestion}</p>
                      </div>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSubmit();
                      }}
                      className="flex items-end gap-2"
                    >
                      <textarea
                        rows={2}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            if (prompt.trim() && !loading) handleSubmit();
                          }
                        }}
                        placeholder="Trả lời hoặc hỏi tiếp về lịch trống, số máy, báo giá chi tiết..."
                        className="flex-1 p-3 rounded-xl bg-white border border-[#D4B996]/80 text-xs text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:ring-2 focus:ring-[#A68256] resize-none"
                      />
                      <button
                        type="submit"
                        disabled={loading || !prompt.trim()}
                        aria-label="Gửi câu hỏi tiếp theo"
                        className="h-10 w-10 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-white flex items-center justify-center cursor-pointer disabled:opacity-40 transition-colors shrink-0 mb-0.5"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={zaloHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 min-w-[180px] py-2.5 px-4 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-white text-xs font-semibold text-center transition-colors"
                      >
                        Nhắn Zalo Check Lịch Trống Ngay ({displayHotline})
                      </a>
                      <button
                        type="button"
                        onClick={() => setConsultOpen(true)}
                        className="py-2.5 px-4 rounded-xl border border-[#A68256]/60 hover:bg-[#FAF7F2] text-[#1C1917] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Đặt Lịch Tư Vấn
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pre-filled Consultation Modal */}
      {consultOpen && (
        <ConsultationModal
          isOpen={consultOpen}
          onClose={() => setConsultOpen(false)}
          defaultPackage={result?.recommendedPackage?.name || ''}
          source="ai-concierge"
        />
      )}
    </>
  );
}
