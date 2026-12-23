'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, ArrowRight } from 'lucide-react';
import {
  INVITATION_TEMPLATES,
  TEMPLATE_STYLE_FILTERS,
  type FineArtThemeId,
  type TemplateStyleCategory,
} from '@/lib/invitations/templates';

export interface ShowcaseCardItem {
  id: string;
  slug: string;
  templateId: FineArtThemeId;
  groomName: string;
  brideName: string;
  coverImage: string;
}

interface InvitationShowcaseFilterGridProps {
  items: ShowcaseCardItem[];
}

export function InvitationShowcaseFilterGrid({
  items,
}: InvitationShowcaseFilterGridProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | TemplateStyleCategory>('all');

  const categoryCounts = useMemo(() => {
    const counts: Record<'all' | TemplateStyleCategory, number> = {
      all: items.length,
      ballroom: 0,
      editorial: 0,
      heritage: 0,
      outdoor: 0,
    };
    for (const item of items) {
      const cat = INVITATION_TEMPLATES[item.templateId]?.category;
      if (cat) counts[cat] += 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'all') return items;
    return items.filter(
      (item) => INVITATION_TEMPLATES[item.templateId]?.category === activeCategory
    );
  }, [items, activeCategory]);

  return (
    <div className="space-y-9">
      {/* 1-Row Swipeable Category Filter Bar (Mobile-First Thumb-Zone UX) */}
      <div
        role="tablist"
        aria-label="Lọc mẫu thiệp cưới theo phong cách"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar snap-x pb-1"
      >
        {TEMPLATE_STYLE_FILTERS.map((filter) => {
          const isActive = activeCategory === filter.id;
          const count = categoryCounts[filter.id];
          return (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategory(filter.id)}
              className={`snap-start shrink-0 min-h-[42px] px-4 sm:px-5 py-2 rounded-full text-xs font-medium tracking-wide transition-all duration-300 cursor-pointer border ${
                isActive
                  ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917] shadow-xs'
                  : 'bg-[#FDFBF7] text-[#57534E] border-[#A68256]/25 hover:border-[#A68256]/60 hover:text-[#1C1917]'
              }`}
            >
              <span>{filter.label}</span>
              <span
                className={`ml-1.5 text-[11px] font-mono ${
                  isActive ? 'text-[#D4B996]' : 'text-[#8C8275]'
                }`}
              >
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Balanced Responsive Grid for 10 Bespoke Templates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredItems.map((item) => {
          const tpl = INVITATION_TEMPLATES[item.templateId];
          const palette = tpl.palette;
          const groomInitial =
            (item.groomName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || 'M';
          const brideInitial =
            (item.brideName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || 'P';
          const monogram = `${groomInitial} & ${brideInitial}`;

          // Clean SEO-crawlable internal link directly to canonical showcase URL
          const experienceHref = item.slug
            ? `/thiep-cuoi/${item.slug}`
            : `/thiep-cuoi/tao-moi?theme=${tpl.id}&template=${tpl.id}`;
          const createWithThemeHref = `/thiep-cuoi/tao-moi?theme=${tpl.id}&template=${tpl.id}`;

          const isFlagshipInteractive = tpl.id === 'noir-photobooth';

          return (
            <article
              key={item.id}
              className={`group flex flex-col h-full rounded-2xl overflow-hidden bg-[#FDFBF7] border transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isFlagshipInteractive
                  ? 'border-[#A68256] ring-1 ring-[#A68256]/40 shadow-[0_14px_38px_rgba(166,130,86,0.14)]'
                  : 'border-[#A68256]/25 hover:border-[#A68256]/60'
              }`}
            >
              {/* Envelope-Inspired Portrait Showcase */}
              <div
                className="relative p-3.5 pb-7"
                style={{
                  background: `linear-gradient(170deg, ${palette.envelopeTop} 0%, ${palette.envelopeBottom} 100%)`,
                  borderBottom: `1px solid ${palette.border}`,
                }}
              >
                {/* Template Name Pill + Category/Feature Badge */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-3">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] uppercase tracking-[0.14em] font-medium max-w-full"
                    style={{
                      backgroundColor: `${palette.canvas}EB`,
                      color: palette.ink,
                      border: `1px solid ${palette.border}`,
                    }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: palette.accent }}
                    />
                    <span className="truncate">{tpl.name}</span>
                  </span>

                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] uppercase tracking-[0.12em] font-semibold ${
                      isFlagshipInteractive
                        ? 'bg-[#A68256] text-[#FAF7F2]'
                        : 'bg-[#1C1917]/75 text-[#FAF7F2]'
                    }`}
                  >
                    {tpl.badge}
                  </span>
                </div>

                {/* Portrait-Safe Couple Photo (object-[50%_18%]) */}
                <Link
                  href={experienceHref}
                  aria-label={`Mở thiệp mẫu ${tpl.name} — ${item.groomName} & ${item.brideName}`}
                  className="relative block aspect-[4/4.6] w-full rounded-xl overflow-hidden"
                  style={{
                    border: `1px solid ${palette.border}`,
                    backgroundColor: palette.surface,
                  }}
                >
                  <img
                    src={item.coverImage}
                    alt={`Mẫu thiệp cưới online ${tpl.name} — ${item.groomName} & ${item.brideName}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
                  />
                </Link>

                {/* Center Wax-Seal Monogram Medallion */}
                <div
                  aria-hidden="true"
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 z-10 w-11 h-11 rounded-full flex items-center justify-center font-serif text-[11px] font-semibold tracking-wider transition-transform duration-500 group-hover:scale-105"
                  style={{
                    background: `radial-gradient(circle at 30% 28%, ${palette.waxSealFrom} 0%, ${palette.waxSealMid} 56%, ${palette.waxSealTo} 100%)`,
                    color: palette.waxSealInk,
                    boxShadow: '0 8px 18px rgba(28,25,23,0.22)',
                  }}
                >
                  {monogram}
                </div>
              </div>

              {/* Card Typography & Equal-Height Bottom Actions */}
              <div className="p-5 pt-7 flex-1 flex flex-col">
                <div className="text-center space-y-1.5">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#A68256] font-medium">
                    {tpl.categoryLabel}
                  </p>
                  <h3 className="font-serif text-xl font-normal text-[#1C1917] leading-snug">
                    {tpl.name}
                  </h3>
                  <p className="text-xs text-[#57534E] font-light leading-relaxed line-clamp-2 pt-0.5">
                    {tpl.vietnameseName} • {tpl.occasion}
                  </p>
                </div>

                <div className="mt-auto pt-5 flex flex-col gap-2">
                  <Link
                    href={experienceHref}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-[0.14em] font-medium transition-colors duration-300"
                  >
                    <span>Mở Thiệp Trải Nghiệm Thật</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#D4B996]" aria-hidden="true" />
                  </Link>

                  <Link
                    href={createWithThemeHref}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/45 text-[#1C1917] text-[11px] uppercase tracking-[0.14em] font-medium transition-colors duration-300"
                  >
                    <span>Chọn Mẫu Này</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default InvitationShowcaseFilterGrid;
