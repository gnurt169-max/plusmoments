'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Plus,
  Minus,
  MessageCircle,
  AlertCircle,
} from 'lucide-react';
import { useContact } from '@/context/ContactContext';
import { DEFAULT_PHONE_DISPLAY, buildZaloUrl } from '@/lib/constants/contact';

interface AlbumLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  albumTitle: string;
  conceptName?: string | null;
  coverImage?: string | null;
  slug: string;
}

const formContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.08,
    },
  },
};

const formItemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.36,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

/**
 * AlbumLeadModal: Haute Couture Split Visual Concierge Modal (40:60 Desktop, Compact Mobile).
 * - Built to couture-conversion-modal, editorial-luxury-ui, mobile-luxury-ux & luxury-motion-design standards.
 * - Zero scrollbar on Desktop, warm frosted backdrop, 4 core fields + progressive notes disclosure.
 */
export function AlbumLeadModal({
  isOpen,
  onClose,
  albumTitle,
  conceptName,
  coverImage,
  slug,
}: AlbumLeadModalProps) {
  const { contact } = useContact();
  const zaloHref = buildZaloUrl(contact.zaloUrl, contact.zaloPhone || contact.hotline);
  const displayHotline = contact.hotlineDisplay || DEFAULT_PHONE_DISPLAY;
  const [mounted, setMounted] = useState(false);

  const defaultConceptValue = conceptName
    ? `${albumTitle} (${conceptName})`
    : albumTitle || 'Chụp ảnh cưới Bespoke';

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [conceptInterested, setConceptInterested] = useState(defaultConceptValue);
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setConceptInterested(defaultConceptValue);
  }, [defaultConceptValue]);

  // Lock body scroll & support Escape key when open
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleClose = () => {
    try {
      if (typeof window !== 'undefined' && slug) {
        sessionStorage.setItem('pm_album_popup_' + slug, isSubmitted ? 'submitted' : 'dismissed');
      }
    } catch {
      // ignore storage quota errors
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Vui lòng nhập họ tên dâu & rể (tối thiểu 2 ký tự).');
      return;
    }

    const cleanPhone = phone.replace(/[^0-9+]/g, '');
    if (cleanPhone.length < 9) {
      setErrorMsg('Vui lòng nhập số điện thoại hoặc Zalo hợp lệ.');
      return;
    }

    setSubmitting(true);
    try {
      const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
      const params =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          zalo: phone.trim(),
          weddingDate: weddingDate.trim() || null,
          packageInterested: conceptInterested.trim() || defaultConceptValue,
          expectedPackage: conceptInterested.trim() || defaultConceptValue,
          notes: notes.trim()
            ? `[Từ Lookbook: ${albumTitle}] ${notes.trim()}`
            : `[Từ Lookbook: ${albumTitle}] Khách quan tâm phong cách bộ sưu tập này.`,
          sourceUrl: currentUrl || `album_complete_popup_${slug}`,
          landingPageUrl: currentUrl,
          utmSource: params?.get('utm_source') || undefined,
          utmMedium: params?.get('utm_medium') || undefined,
          utmCampaign: params?.get('utm_campaign') || undefined,
          gclid: params?.get('gclid') || undefined,
          fbclid: params?.get('fbclid') || undefined,
          _hp_website: honeypot,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại.');
      }

      try {
        if (typeof window !== 'undefined' && slug) {
          sessionStorage.setItem('pm_album_popup_' + slug, 'submitted');
        }
        if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
          (window as any).gtag('event', 'generate_lead', {
            event_category: 'album_concierge_modal',
            event_label: albumTitle,
          });
        }
      } catch {}

      setIsSubmitted(true);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!mounted) return null;

  const displayImage = coverImage || '/images/hero-wedding.jpg';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="album-lead-modal-title"
          className="fixed inset-0 z-[60] flex items-end md:items-center justify-center p-0 md:p-6"
        >
          {/* 1. Warm Frosted Backdrop */}
          <motion.div
            key="couture-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            onClick={handleClose}
            className="fixed inset-0 bg-[#1C1917]/55 backdrop-blur-md"
          />

          {/* 2. Split Couture Editorial Card */}
          <motion.div
            key="couture-modal-card"
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-4xl bg-[#FDFBF7] border-t md:border border-[#A68256]/30 rounded-t-2xl md:rounded-2xl shadow-[0_32px_90px_rgba(28,25,23,0.34)] overflow-hidden flex flex-col md:flex-row max-h-[92dvh] md:max-h-none overflow-y-auto md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {/* Close Button Top-Right (>= 44x44px touch target) */}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Đóng cửa sổ tư vấn"
              className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full bg-[#FDFBF7]/90 md:bg-transparent hover:bg-[#F3EDE4] text-[#57534E] hover:text-[#1C1917] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Mobile Compact Visual Header (< 768px) */}
            <div className="md:hidden relative h-32 w-full shrink-0 overflow-hidden bg-[#1C1917]">
              <img
                src={displayImage}
                alt={albumTitle}
                className="w-full h-full object-cover object-[50%_18%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/85 via-[#1C1917]/30 to-transparent" />
              <div className="absolute bottom-3 left-5 right-14">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#D4B996] font-medium">
                  CURATED LOOKBOOK
                </p>
                <p className="font-serif text-lg text-[#FAF7F2] font-normal leading-snug line-clamp-1 mt-0.5">
                  {albumTitle}
                </p>
              </div>
            </div>

            {/* Left Column (40% Desktop — Emotional Lookbook Connection) */}
            <div className="hidden md:block md:w-5/12 relative bg-[#1C1917] min-h-[500px] shrink-0 overflow-hidden">
              <img
                src={displayImage}
                alt={albumTitle}
                className="absolute inset-0 w-full h-full object-cover object-[50%_18%] transition-transform duration-1000 ease-out hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/88 via-[#1C1917]/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-7 space-y-2.5">
                <p className="text-[10px] uppercase tracking-[0.24em] text-[#D4B996] font-medium">
                  CURATED LOOKBOOK
                </p>
                <h4 className="font-serif text-2xl font-normal text-[#FAF7F2] leading-snug">
                  {albumTitle}
                </h4>
                <div className="w-8 h-px bg-[#A68256]/70" />
                <p className="text-xs text-[#E7E2D9]/90 font-light italic leading-relaxed">
                  &ldquo;Mỗi câu chuyện tình yêu đều xứng đáng có một ngôn ngữ ánh sáng riêng.&rdquo;
                </p>
              </div>
            </div>

            {/* Right Column (60% Desktop — Streamlined 4-Field Concierge Form) */}
            <div className="w-full md:w-7/12 bg-[#FDFBF7] p-6 sm:p-8 lg:p-9 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-center">
              {isSubmitted ? (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="py-6 text-center space-y-5"
                >
                  <div className="w-14 h-14 rounded-full bg-[#F3EDE4] border border-[#A68256]/35 text-[#A68256] mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-[#A68256] font-semibold">
                      PLUSMOMENTS CONCIERGE
                    </p>
                    <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917]">
                      Cảm Ơn Hai Bạn Đã Chia Sẻ
                    </h3>
                    <p className="text-sm text-[#57534E] font-light leading-relaxed max-w-md mx-auto">
                      Chuyên viên tư vấn của PlusMoments đã nhận thông tin về phong cách{' '}
                      <strong className="font-medium text-[#1C1917]">{albumTitle}</strong> và sẽ liên hệ gửi gợi ý lịch trình &amp; concept riêng trong ít phút tới.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <a
                      href={zaloHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto min-h-[46px] px-6 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 transition-colors duration-300"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Nhắn Zalo Gặp Chuyên Viên Ngay</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="text-xs text-[#78716C] hover:text-[#1C1917] underline underline-offset-4 py-2 px-4 transition-colors cursor-pointer"
                    >
                      Tiếp tục khám phá
                    </button>
                  </div>
                  <p className="text-[11px] font-mono text-[#8C8275]">
                    Hotline / Zalo trực tiếp: {displayHotline}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  variants={formContainerVariants}
                  initial="hidden"
                  animate="visible"
                  className="space-y-5"
                >
                  {/* Header */}
                  <motion.div variants={formItemVariants} className="space-y-2 pr-8 md:pr-6">
                    <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
                      BẠN VỪA KHÁM PHÁ TRỌN VẸN BỘ SƯU TẬP
                    </p>
                    <h3
                      id="album-lead-modal-title"
                      className="font-serif text-2xl sm:text-[28px] font-normal text-[#1C1917] tracking-tight leading-[1.18]"
                    >
                      Yêu Thích Phong Cách Này?
                    </h3>
                    <p className="text-xs sm:text-[13.5px] text-[#57534E] font-light leading-relaxed">
                      Để lại thông tin ngắn gọn để ekip PlusMoments tư vấn ánh sáng, bối cảnh và gợi ý lịch trình chụp mang dấu ấn riêng cho hai bạn.
                    </p>
                  </motion.div>

                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200/80 text-red-700 text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Streamlined 4-Field Form */}
                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    {/* Honeypot */}
                    <input
                      type="text"
                      name="_hp_website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      className="hidden"
                      aria-hidden="true"
                    />

                    {/* Row 1: Name + Phone */}
                    <motion.div
                      variants={formItemVariants}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                    >
                      <div>
                        <label
                          htmlFor="modal-lead-name"
                          className="block text-[11px] uppercase tracking-[0.14em] font-medium text-[#57534E] mb-1.5"
                        >
                          Họ Tên Dâu &amp; Rể *
                        </label>
                        <input
                          id="modal-lead-name"
                          type="text"
                          required
                          placeholder="VD: Minh Anh & Quốc Bảo"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#A68256]/25 text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#A68256] transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="modal-lead-phone"
                          className="block text-[11px] uppercase tracking-[0.14em] font-medium text-[#57534E] mb-1.5"
                        >
                          Số Điện Thoại / Zalo *
                        </label>
                        <input
                          id="modal-lead-phone"
                          type="tel"
                          required
                          placeholder="09xx xxx xxx"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#A68256]/25 text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#A68256] transition-colors"
                        />
                      </div>
                    </motion.div>

                    {/* Row 2: Wedding Date + Concept */}
                    <motion.div
                      variants={formItemVariants}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                    >
                      <div>
                        <label
                          htmlFor="modal-lead-date"
                          className="block text-[11px] uppercase tracking-[0.14em] font-medium text-[#57534E] mb-1.5"
                        >
                          Ngày Dự Kiến Cưới / Chụp
                        </label>
                        <input
                          id="modal-lead-date"
                          type="text"
                          placeholder="VD: Tháng 12/2026"
                          value={weddingDate}
                          onChange={(e) => setWeddingDate(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#A68256]/25 text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#A68256] transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="modal-lead-concept"
                          className="block text-[11px] uppercase tracking-[0.14em] font-medium text-[#57534E] mb-1.5"
                        >
                          Concept Đang Quan Tâm
                        </label>
                        <input
                          id="modal-lead-concept"
                          type="text"
                          value={conceptInterested}
                          onChange={(e) => setConceptInterested(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg bg-[#F3EDE4]/55 border border-[#A68256]/25 text-[#1C1917] focus:outline-none focus:bg-white focus:border-[#A68256] transition-colors"
                        />
                      </div>
                    </motion.div>

                    {/* Optional Progressive Disclosure Notes */}
                    <motion.div variants={formItemVariants}>
                      <button
                        type="button"
                        onClick={() => setShowNotes((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#8E6D45] hover:text-[#1C1917] transition-colors py-1 cursor-pointer"
                      >
                        {showNotes ? (
                          <Minus className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>Thêm ghi chú riêng hoặc ngân sách dự kiến</span>
                      </button>

                      <AnimatePresence initial={false}>
                        {showNotes && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.25, ease: 'easeOut' }}
                            className="overflow-hidden"
                          >
                            <textarea
                              rows={2}
                              placeholder="VD: Hai bạn thích chụp ánh nắng chiều tự nhiên hoặc muốn kết hợp thêm lễ gia tiên..."
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              className="mt-2 w-full px-3.5 py-2.5 text-sm rounded-lg bg-white border border-[#A68256]/25 text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#A68256] transition-colors resize-none"
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>

                    {/* Luxury Shimmer CTA */}
                    <motion.div variants={formItemVariants} className="pt-1.5 space-y-2.5">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="group relative overflow-hidden w-full min-h-[48px] px-6 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium inline-flex items-center justify-center gap-2 transition-all duration-300 shadow-[0_12px_30px_rgba(28,25,23,0.18)] cursor-pointer disabled:opacity-60"
                      >
                        {/* Subtle Champagne Shimmer Sweep */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/20 to-transparent"
                        />
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Đang Gửi Yêu Cầu...</span>
                          </>
                        ) : (
                          <>
                            <span>NHẬN TƯ VẤN CONCEPT &amp; LỊCH TRÌNH RIÊNG</span>
                            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                          </>
                        )}
                      </button>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] text-[#8C8275] font-light">
                          Bảo mật thông tin • Tư vấn 1:1 cùng chuyên viên
                        </span>
                        <button
                          type="button"
                          onClick={handleClose}
                          className="text-xs text-[#78716C] hover:text-[#1C1917] underline underline-offset-4 transition-colors cursor-pointer"
                        >
                          Tiếp tục xem trang
                        </button>
                      </div>
                    </motion.div>
                  </form>
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export default AlbumLeadModal;
