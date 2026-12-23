'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MessageCircle, X, Layers } from 'lucide-react';
import { DEFAULT_PHONE_DISPLAY, DEFAULT_ZALO_URL } from '@/lib/constants/contact';
import type { FineArtThemeId } from '@/lib/invitations/templates';

interface ShowcaseModeFloatingBarProps {
  templateId: FineArtThemeId;
  templateName: string;
}

export function ShowcaseModeFloatingBar({
  templateId,
  templateName,
}: ShowcaseModeFloatingBarProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (collapsed) {
    return (
      <div className="fixed bottom-4 right-4 z-[60] pb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1C1917]/95 backdrop-blur-xl text-[#FAF7F2] border border-[#A68256]/50 shadow-[0_12px_32px_rgba(0,0,0,0.35)] text-xs font-medium hover:bg-[#A68256] transition-colors cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-[#D4B996]" aria-hidden="true" />
          <span>Chọn mẫu {templateName}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Thanh chế độ xem mẫu thiệp cưới"
      className="fixed bottom-3 sm:bottom-5 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[60] w-auto sm:w-max sm:max-w-[94vw] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4 px-4 py-3 sm:px-5 sm:py-2.5 rounded-2xl sm:rounded-full bg-[#1C1917]/95 backdrop-blur-xl text-[#FAF7F2] border border-[#A68256]/45 shadow-[0_18px_50px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-full bg-[#D4B996] shrink-0"
              aria-hidden="true"
            />
            <p className="text-[11px] sm:text-xs text-[#E7E5E4] leading-snug truncate">
              Đang xem mẫu{' '}
              <strong className="font-semibold text-[#FAF7F2]">{templateName}</strong>
              <span className="hidden md:inline text-[#D6D3D1]">
                {' '}
                • Muốn thiết kế thiệp này?
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Thu gọn thanh xem mẫu"
            className="sm:hidden p-1 rounded-full text-[#A8A29E] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/thiep-cuoi/tao-moi?theme=${encodeURIComponent(templateId)}&template=${encodeURIComponent(templateId)}`}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-semibold transition-colors whitespace-nowrap"
          >
            <span>Chọn Mẫu Này</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>

          <a
            href={DEFAULT_ZALO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-[#D4B996]/40 text-[#FAF7F2] text-[11px] font-medium transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#D4B996]" aria-hidden="true" />
            <span>Zalo {DEFAULT_PHONE_DISPLAY}</span>
          </a>

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Thu gọn thanh xem mẫu"
            className="hidden sm:inline-flex p-1.5 rounded-full text-[#A8A29E] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}

export default ShowcaseModeFloatingBar;
