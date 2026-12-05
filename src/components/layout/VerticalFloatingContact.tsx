'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Phone } from 'lucide-react';
import { useContact } from '@/context/ContactContext';
import { trackHotlineClick, trackZaloClick, trackMessengerClick } from '@/lib/tracking';

export function VerticalFloatingContact() {
  const pathname = usePathname();
  const isInvitationGuestPage = /^\/thiep-cuoi\/[^\/]+$/.test(pathname || '') && pathname !== '/thiep-cuoi/tao-moi';
  const { contact } = useContact();
  const [mounted, setMounted] = useState(false);

  // Trì hoãn khởi tạo widget nổi sau khi main-thread rảnh (requestIdleCallback)
  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => setMounted(true));
      return () => window.cancelIdleCallback(id);
    } else {
      const timer = setTimeout(() => setMounted(true), 150);
      return () => clearTimeout(timer);
    }
  }, []);

  if (!mounted || isInvitationGuestPage) return null;

  const handleHotlineClick = () => {
    trackHotlineClick(
      contact.hotline,
      'luxury_concierge_dock',
      contact.googleAdsPhoneConversionLabel
    );
    window.location.href = `tel:${contact.hotline}`;
  };

  const handleZaloClick = () => {
    trackZaloClick(
      contact.zaloPhone,
      'luxury_concierge_dock',
      contact.googleAdsZaloConversionLabel
    );
  };

  const handleMessengerClick = () => {
    trackMessengerClick(
      'luxury_concierge_dock',
      contact.googleAdsMessengerConversionLabel
    );
  };

  return (
    <aside
      aria-label="Khay liên hệ trực tiếp PlusMoments"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center pointer-events-auto select-none"
    >
      {/* QUIET LUXURY CONCIERGE DOCK — Compact, Champagne Hairline #A68256/40, Zero Bounce */}
      <div className="bg-[#181512]/90 backdrop-blur-md border border-[#A68256]/40 rounded-full p-1 sm:p-1.5 flex items-center gap-1 sm:gap-1.5 shadow-[0_12px_32px_rgba(24,21,18,0.28)]">
        {/* NÚT 1 — HOTLINE */}
        <div className="relative group/hotline flex items-center">
          <button
            type="button"
            onClick={handleHotlineClick}
            aria-label={`Gọi ngay hotline ${contact.hotlineDisplay || contact.hotline}`}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 active:scale-95 cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2]" />
          </button>

          <div className="hidden sm:block absolute right-full mr-3 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-[#181512]/95 border border-[#A68256]/35 text-[#FAF7F2] text-[11px] font-mono font-medium rounded-xl opacity-0 pointer-events-none group-hover/hotline:opacity-100 transition-opacity duration-300 whitespace-nowrap shadow-lg">
            Hotline:{' '}
            <span className="text-[#D4B996] font-semibold">
              {contact.hotlineDisplay || contact.hotline}
            </span>
          </div>
        </div>

        {/* NÚT 2 — CHAT ZALO */}
        <div className="relative group/zalo flex items-center">
          <a
            href={contact.zaloUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleZaloClick}
            aria-label={`Chat Zalo với PlusMoments (${contact.zaloPhone})`}
            className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-full hover:bg-[#A68256]/15 text-[#FAF7F2] flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] border border-transparent hover:border-[#A68256]/40 cursor-pointer"
          >
            <span className="font-sans font-semibold text-[11px] tracking-[0.08em] uppercase text-[#D4B996] group-hover/zalo:text-[#FAF7F2] transition-colors select-none">
              Zalo
            </span>
          </a>

          <div className="hidden sm:block absolute right-full mr-3 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-[#181512]/95 border border-[#A68256]/35 text-[#FAF7F2] text-[11px] font-medium rounded-xl opacity-0 pointer-events-none group-hover/zalo:opacity-100 transition-opacity duration-300 whitespace-nowrap shadow-lg">
            Tư vấn Zalo:{' '}
            <span className="text-[#D4B996] font-mono">{contact.zaloPhone}</span>
          </div>
        </div>

        {/* NÚT 3 — MESSENGER */}
        {contact.messengerUrl && (
          <div className="relative group/msgr flex items-center">
            <a
              href={contact.messengerUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleMessengerClick}
              aria-label="Chat Facebook Messenger với PlusMoments"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full hover:bg-[#A68256]/15 text-[#FAF7F2] flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] border border-transparent hover:border-[#A68256]/40 cursor-pointer"
            >
              <svg
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#D4B996] group-hover/msgr:fill-[#FAF7F2] transition-colors"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M12 2C6.477 2 2 6.145 2 11.258c0 2.91 1.455 5.518 3.736 7.214V22l3.373-1.851c.918.254 1.887.391 2.891.391 5.523 0 10-4.145 10-9.258C22 6.145 17.523 2 12 2zm1.066 12.443l-2.617-2.793-5.109 2.793 5.62-5.966 2.68 2.793 5.045-2.793-5.619 5.966z" />
              </svg>
            </a>

            <div className="hidden sm:block absolute right-full mr-3 top-1/2 -translate-y-1/2 px-3 py-1.5 bg-[#181512]/95 border border-[#A68256]/35 text-[#FAF7F2] text-[11px] font-medium rounded-xl opacity-0 pointer-events-none group-hover/msgr:opacity-100 transition-opacity duration-300 whitespace-nowrap shadow-lg">
              Tư vấn Messenger
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

export default VerticalFloatingContact;
