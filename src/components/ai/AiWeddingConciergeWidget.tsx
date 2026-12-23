'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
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
  ArrowRight,
  BookOpen,
  AlertTriangle,
  RotateCcw,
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

interface ConciergeResponseData {
  provider: 'GEMINI_AI' | 'GROUNDED_FALLBACK';
  model?: string;
  summary: string;
  recommendedPackage: {
    id: string;
    name: string;
    slug: string;
    category: string;
    price: number;
    originalPrice: number | null;
    unit: string;
    coverImage: string;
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

const DYNAMIC_INSPIRATION_PROMPTS = [
  'Tổ chức lễ gia tiên tại TP.HCM và tiệc tối 200 khách, ngân sách khoảng 20 triệu, thích phong cách phóng sự tự nhiên',
  'Chụp Pre-Wedding ngoại cảnh Đà Lạt 1 ngày, ánh nắng sớm đồi thông, ngân sách khoảng 15 triệu',
  'Đám cưới thân mật tại tư gia 80 khách ở Quận 3, cần gói chụp phóng sự tinh gọn dưới 15 triệu',
  'Tiệc cưới buổi tối tại khách sạn 5 sao 300 khách, cần 2 máy chụp phóng sự và 1 máy quay phim highlight',
  'Gợi ý bảng giá chụp phóng sự cưới trọn ngày Gia Tiên + Tiệc Tối tại Sài Gòn mùa cưới cuối năm',
  'Chụp ảnh cưới Studio tối giản phông trơn Hàn Quốc kết hợp áo dài truyền thống, ngân sách 12–15 triệu',
  'Hỏi timeline chụp lễ Gia Tiên sáng 7h đến 11h để tận dụng ánh sáng tự nhiên đẹp nhất',
  'Hai vợ chồng khá ngại ống kính, muốn chụp Pre-Wedding ngoại cảnh Sài Gòn thật tự nhiên không gượng',
  'Đám cưới sân vườn ngoài trời chiều hoàng hôn 150 khách, thích tone màu phim điện ảnh ấm áp',
  'Tư vấn chọn chất liệu áo dài gia tiên và váy cưới ăn ảnh nhất dưới ánh đèn sảnh tiệc tối',
  'Chụp Pre-Wedding nửa ngày tại bảo tàng & kiến trúc cổ điển TP.HCM, ngân sách khoảng 10 triệu',
  'Lễ nhà thờ sáng và tiệc tối nhà hàng 250 khách, cần ekip chụp quay đồng bộ giao ảnh nhanh',
  'Tổ chức lễ đính hôn nhỏ gọn 50 khách tại nhà riêng, cần 1 nhiếp ảnh gia phóng sự chuyên nghiệp',
  'Chụp ảnh cưới ngoại cảnh biển Hồ Tràm 1 ngày, ưu tiên khoảnh khắc tự nhiên lúc hoàng hôn',
  'Cần tư vấn gói quay phim phóng sự cưới kết hợp chụp hình trọn ngày tại TP.HCM tầm 25 triệu',
  'Đám cưới mùa mưa TP.HCM, nhờ tư vấn phương án ánh sáng và lịch trình chụp không bị gián đoạn',
  'Muốn chụp bộ ảnh Pre-Wedding phong cách Editorial tối giản tại Studio, giữ màu bền đẹp 10–20 năm',
  'Lễ rước dâu từ Thủ Đức sang Quận 1 và tiệc trưa 180 khách, nên chọn gói dịch vụ nào hợp lý?',
];

const SEEN_PROMPTS_STORAGE_KEY = 'pm_concierge_seen_prompts_v1';

function pickNextNonRepeatingPrompt(): string {
  if (typeof window === 'undefined') return DYNAMIC_INSPIRATION_PROMPTS[0];
  try {
    const raw = window.localStorage.getItem(SEEN_PROMPTS_STORAGE_KEY);
    let seen: number[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(seen)) seen = [];
    let unseen = DYNAMIC_INSPIRATION_PROMPTS.map((_, i) => i).filter((i) => !seen.includes(i));
    if (unseen.length === 0) {
      seen = [];
      unseen = DYNAMIC_INSPIRATION_PROMPTS.map((_, i) => i);
    }
    const chosenIdx = unseen[Math.floor(Math.random() * unseen.length)];
    seen.push(chosenIdx);
    window.localStorage.setItem(SEEN_PROMPTS_STORAGE_KEY, JSON.stringify(seen));
    return DYNAMIC_INSPIRATION_PROMPTS[chosenIdx];
  } catch {
    return DYNAMIC_INSPIRATION_PROMPTS[Math.floor(Math.random() * DYNAMIC_INSPIRATION_PROMPTS.length)];
  }
}

function formatVnd(n: number): string {
  if (!n || n <= 0) return 'Báo giá thiết kế riêng';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))}đ`;
}

export function AiWeddingConciergeWidget() {
  const router = useRouter();
  const { addItem } = useCart();
  const { contact } = useContact();
  const zaloHref = buildZaloUrl(contact.zaloUrl, contact.zaloPhone || contact.hotline);
  const displayHotline = contact.hotlineDisplay || normalizePhoneDigits(contact.hotline) || DEFAULT_PHONE_DISPLAY;

  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [dynamicSuggestion, setDynamicSuggestion] = useState(DYNAMIC_INSPIRATION_PROMPTS[0]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ConciergeResponseData | null>(null);
  const [addedToCart, setAddedToCart] = useState(false);
  const [consultOpen, setConsultOpen] = useState(false);

  // Lock background page scroll while AI Concierge Modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const handleSubmit = async (customPrompt?: string) => {
    const query = (customPrompt ?? prompt).trim();
    if (query.length < 6) {
      setErrorMsg('Vui lòng mô tả ngắn gọn mong muốn của hai bạn (tối thiểu 6 ký tự).');
      return;
    }

    setPrompt(query);
    setLoading(true);
    setErrorMsg('');
    setResult(null);
    setAddedToCart(false);

    try {
      const res = await fetch('/api/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: query }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể kết nối AI Concierge lúc này.');
      }
      setResult(json.data);
    } catch (err: any) {
      setResult(null);
      setErrorMsg(err.message || 'Đã xảy ra lỗi kết nối tới Trợ lý AI.');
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

  return (
    <>
      {/* Floating Launcher Pill (Bottom-Left on Desktop, Above Mobile Bar on Mobile) */}
      <button
        type="button"
        onClick={() => {
          setDynamicSuggestion(pickNextNonRepeatingPrompt());
          setIsOpen(true);
        }}
        aria-label="Mở Trợ Lý AI Tư Vấn Concept Cưới"
        className="fixed left-4 bottom-20 md:bottom-6 z-40 px-4 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] border border-[#D4B996]/50 shadow-[0_12px_32px_rgba(28,25,23,0.3)] inline-flex items-center gap-2 text-xs font-medium tracking-wide transition-all cursor-pointer"
      >
        <Aperture className="w-4 h-4 text-[#E5C99B] shrink-0" />
        <span className="hidden sm:inline">AI Tư Vấn Concept</span>
        <span className="sm:hidden">AI Tư Vấn</span>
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
            className="relative flex flex-col w-full max-w-2xl max-h-[88vh] overflow-hidden rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#1C1917] text-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#D4B996]">
                  PLUSMOMENTS AI WEDDING CONCIERGE
                </p>
                <h2 className="font-serif text-lg sm:text-xl font-normal truncate">
                  Trợ Lý AI Gợi Ý Concept &amp; Gói Dịch Vụ Cưới
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Đóng AI Concierge"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 space-y-5">
              {/* Prompt Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmit();
                }}
                className="space-y-3"
              >
                <label className="block text-xs text-[#57534E] font-medium">
                  Chia sẻ ngân sách, quy mô khách mời, địa điểm &amp; phong cách hai bạn yêu thích:
                </label>
                <div className="relative">
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        if (prompt.trim() && !loading) handleSubmit();
                      }
                    }}
                    placeholder="VD: Tổ chức lễ gia tiên tại TP.HCM và tiệc tối 200 khách, ngân sách khoảng 20 triệu, thích phong cách điện ảnh tự nhiên..."
                    className="w-full p-3.5 pr-12 rounded-xl bg-white border border-[#D4B996]/70 text-xs sm:text-sm text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    aria-label="Gửi yêu cầu AI tư vấn"
                    className="absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-white flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* 1-Line Dynamic Non-Repeating Inspiration */}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleSubmit(dynamicSuggestion)}
                  className="w-full text-left text-[11px] px-3.5 py-2 rounded-xl bg-[#F3EDE4]/90 hover:bg-[#E7DCCB] text-[#57534E] border border-[#A68256]/25 transition-colors cursor-pointer flex items-center justify-between gap-2 group"
                >
                  <span className="truncate">
                    <strong className="text-[#8C6D46] font-medium">Gợi ý nhanh:</strong>{' '}
                    {dynamicSuggestion}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#A68256] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-2.5">
                    <div className="flex items-start gap-2 text-xs text-red-700 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                      <span>{errorMsg}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSubmit()}
                        disabled={loading}
                        className="px-3 py-1.5 rounded-full bg-white border border-red-200 hover:bg-red-100/60 text-red-800 text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Thử phân tích lại</span>
                      </button>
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
              </form>

              {/* Smooth Analyzing State */}
              {loading && (
                <div className="p-5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/30 flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-10 h-10 rounded-full bg-[#1C1917] text-[#E5C99B] flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                  <p className="font-serif text-sm sm:text-base text-[#1C1917]">
                    Đang phân tích bối cảnh, ánh sáng &amp; đối chiếu gói dịch vụ PlusMoments...
                  </p>
                  <p className="text-[11px] text-[#8C8275]">
                    Trợ lý AI đang đọc trực tiếp kho gói dịch vụ và bộ sưu tập thực tế của studio
                  </p>
                </div>
              )}

              {/* Grounded AI Result */}
              {result && !loading && (
                <div className="space-y-4 pt-2 border-t border-[#A68256]/20 animate-fadeIn">
                  <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D46] font-semibold">
                        Phân Tích Đề Xuất Cá Nhân Hóa
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>PlusMoments AI</span>
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed">
                      {result.summary}
                    </p>
                  </div>

                  {/* 1. Recommended Package Card */}
                  {result.recommendedPackage && (
                    <div className="p-4 rounded-xl bg-white border border-[#A68256]/40 shadow-xs space-y-3">
                      <div className="flex items-center gap-3.5">
                        {result.recommendedPackage.coverImage && (
                          <img
                            src={result.recommendedPackage.coverImage}
                            alt={result.recommendedPackage.name}
                            className="w-16 h-20 rounded-lg object-cover object-[50%_18%] shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-mono uppercase text-[#A68256]">
                            Gói Dịch Vụ Phù Hợp Nhất
                          </span>
                          <h3 className="font-serif text-lg text-[#1C1917] truncate">
                            {result.recommendedPackage.name}
                          </h3>
                          <p className="text-sm font-semibold text-[#8C6D46]">
                            {formatVnd(result.recommendedPackage.price)}
                          </p>
                          <p className="text-[11px] text-[#57534E] mt-1 leading-relaxed">
                            {result.recommendedPackage.reason}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-stone-100">
                        <button
                          type="button"
                          onClick={handleAddRecommendedToCart}
                          className="flex-1 py-2.5 px-4 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-wider font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          {addedToCart ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Đã Thêm Vào Giỏ Dịch Vụ</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-3.5 h-3.5 text-[#D4B996]" />
                              <span>Thêm Gói Vào Giỏ</span>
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
                            className="flex-1 py-2.5 px-4 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-[11px] uppercase tracking-wider font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <span>Đi Tới Checkout</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConsultOpen(true)}
                            className="flex-1 py-2.5 px-4 rounded-full border border-[#A68256]/50 text-[#1C1917] hover:bg-[#F3EDE4] text-[11px] uppercase tracking-wider font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <CalendarHeart className="w-3.5 h-3.5 text-[#A68256]" />
                            <span>Đặt Lịch Tư Vấn Ngay</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* 2. Concept Plan */}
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
                        <span>Trang Phục Đề Xuất</span>
                      </p>
                      <p className="text-[#57534E] leading-relaxed">
                        {result.conceptPlan.attireSuggestion}
                      </p>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/20 space-y-1.5 text-xs">
                    <p className="font-semibold text-[#1C1917] inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#A68256]" />
                      <span>Gợi Ý Lịch Trình Ghi Hình</span>
                    </p>
                    <ul className="space-y-1 text-[#57534E]">
                      {result.conceptPlan.timelineSuggestion.map((step, i) => (
                        <li key={i}>• {step}</li>
                      ))}
                    </ul>
                  </div>

                  {/* 3. Reference Real Album & Related Wedding Guide */}
                  {result.referenceAlbum && (
                    <Link
                      href={`/bo-suu-tap/${result.referenceAlbum.slug}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-[#A68256]/25 hover:border-[#A68256] transition-colors text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase text-[#A68256]">
                          Album Tham Khảo Thực Tế
                        </span>
                        <p className="font-serif text-sm text-[#1C1917] truncate">
                          {result.referenceAlbum.title} ({result.referenceAlbum.location})
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#A68256] shrink-0" />
                    </Link>
                  )}

                  {result.secondaryPackage && (
                    <Link
                      href={`/bang-gia/${result.secondaryPackage.slug}`}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white border border-stone-200 hover:border-[#A68256] transition-colors text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase text-stone-500">
                          Gói Dự Phòng / Nâng Cấp Phù Hợp
                        </span>
                        <p className="font-serif text-sm text-[#1C1917] truncate">
                          {result.secondaryPackage.name} — {formatVnd(result.secondaryPackage.price)}
                        </p>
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
                            Cẩm Nang Cưới Liên Quan • {result.referenceBlog.category}
                          </span>
                          <p className="font-medium text-xs sm:text-sm text-[#1C1917] truncate">
                            {result.referenceBlog.title}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#A68256] shrink-0" />
                    </Link>
                  )}

                  {/* Direct Zalo & Consultation Concierge Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={zaloHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-w-[160px] py-2.5 px-4 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-white text-xs font-semibold text-center transition-colors"
                    >
                      Nhắn Zalo Tư Vấn Ngay ({displayHotline})
                    </a>
                    <button
                      type="button"
                      onClick={() => setConsultOpen(true)}
                      className="py-2.5 px-4 rounded-xl border border-[#A68256]/50 hover:bg-[#FAF7F2] text-[#1C1917] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Đặt Lịch Tư Vấn
                    </button>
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
