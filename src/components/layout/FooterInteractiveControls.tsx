'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { ArrowRight, ExternalLink, MapPin, Navigation, X } from 'lucide-react';

const ConsultationModal = dynamic(
  () => import('@/components/common/ConsultationModal'),
  { ssr: false }
);

interface FooterConsultCtaProps {
  className?: string;
}

export function FooterConsultCta({ className = '' }: FooterConsultCtaProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`luxury-cta-shimmer group inline-flex items-center justify-center gap-2.5 h-11 px-6 rounded-full border border-[#C8AA76]/75 bg-transparent hover:bg-[#C8AA76] text-[#FAF7F2] hover:text-[#11100E] text-[11px] font-semibold uppercase tracking-[0.18em] transition-all duration-300 cursor-pointer whitespace-nowrap ${className}`}
      >
        <span>Đặt Lịch Tư Vấn Riêng</span>
        <ArrowRight
          className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1"
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <ConsultationModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          title="Đặt Lịch Tư Vấn Concept Riêng"
          subtitle="Chia sẻ ngày cưới dự kiến và mong muốn của hai bạn — chuyên viên PlusMoments sẽ liên hệ tư vấn lịch trình và gói dịch vụ phù hợp nhất."
          source="footer_cta"
        />
      )}
    </>
  );
}

interface FooterMapActionsProps {
  embedUrl?: string;
  shareUrl?: string;
  address: string;
  studioName: string;
}

/**
 * 1 hàng 2 nút gọn gàng ngay dưới địa chỉ:
 * - "Bản Đồ Tương Tác" mở modal bản đồ lazy-load (không tải 800KB JS lúc mới mở trang)
 * - "Chỉ Đường ↗" mở Google Maps trực tiếp
 */
export function FooterMapActions({
  embedUrl,
  shareUrl,
  address,
  studioName,
}: FooterMapActionsProps) {
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mapModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMapModalOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [mapModalOpen]);

  const fallbackEmbed =
    embedUrl?.trim() ||
    `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`;
  const fallbackShare =
    shareUrl?.trim() ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => setMapModalOpen(true)}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#C8AA76]/45 bg-[#C8AA76]/10 hover:bg-[#C8AA76]/20 text-[#E5C585] text-[11px] font-medium tracking-wide transition-colors cursor-pointer whitespace-nowrap"
        >
          <Navigation className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Bản Đồ Tương Tác</span>
        </button>

        <a
          href={fallbackShare}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 h-8 px-3 rounded-full border border-white/15 bg-white/5 hover:border-[#C8AA76]/60 hover:text-[#E5C585] text-[#E6E0D6]/85 text-[11px] font-medium tracking-wide transition-colors whitespace-nowrap"
        >
          <span>Chỉ Đường</span>
          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
        </a>
      </div>

      {mounted &&
        mapModalOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Bản đồ vị trí ${studioName}`}
            onClick={() => setMapModalOpen(false)}
            className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl rounded-2xl overflow-hidden bg-[#181512] border border-[#C8AA76]/30 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MapPin className="w-4 h-4 text-[#C8AA76] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-[0.18em] text-[#C8AA76] font-medium truncate">
                      {studioName}
                    </p>
                    <p className="text-xs text-[#E6E0D6]/80 truncate mt-0.5">{address}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={fallbackShare}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#C8AA76]/45 text-[#E5C585] hover:bg-[#C8AA76]/15 text-[11px] font-medium transition-colors"
                  >
                    <span>Mở Google Maps</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    aria-label="Đóng bản đồ"
                    onClick={() => setMapModalOpen(false)}
                    className="w-8 h-8 rounded-full border border-white/15 text-[#E6E0D6]/80 hover:text-white hover:border-white/35 inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="w-full h-[60vh] max-h-[480px] bg-[#11100E]">
                <iframe
                  src={fallbackEmbed}
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={`Bản đồ ${studioName}`}
                  className="w-full h-full"
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
