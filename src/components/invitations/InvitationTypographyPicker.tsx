'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Type } from 'lucide-react';
import {
  INVITATION_AMPERSAND_FONTS,
  INVITATION_FONTS,
  INVITATION_GOOGLE_FONTS_HREF,
  resolveInvitationTypography,
  serializeInvitationFontSetting,
  type InvitationFontCategory,
} from '@/lib/invitations/templates';

interface InvitationTypographyPickerProps {
  value: string;
  onChange: (nextValue: string) => void;
  groomName?: string;
  brideName?: string;
  accentColor?: string;
  compact?: boolean;
}

const CATEGORY_TABS: Array<{ id: 'all' | InvitationFontCategory; label: string }> = [
  { id: 'all', label: 'Tất cả (12)' },
  { id: 'serif', label: 'Serif Sang Trọng' },
  { id: 'sans', label: 'Hiện Đại Tối Giản' },
  { id: 'script', label: 'Thư Pháp' },
];

export function InvitationTypographyPicker({
  value,
  onChange,
  groomName,
  brideName,
  accentColor = '#A68256',
  compact = false,
}: InvitationTypographyPickerProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | InvitationFontCategory>('all');

  const resolved = useMemo(() => resolveInvitationTypography(value), [value]);
  const { fontOption, ampersandSelectionId, ampersandOption } = resolved;

  const filteredFonts = useMemo(() => {
    if (activeCategory === 'all') return INVITATION_FONTS;
    return INVITATION_FONTS.filter((f) => f.category === activeCategory);
  }, [activeCategory]);

  const previewGroom = groomName?.trim() || 'Hoàng Minh';
  const previewBride = brideName?.trim() || 'Khánh Phương';

  const handleSelectMainFont = (nextFontId: string) => {
    onChange(serializeInvitationFontSetting(nextFontId, ampersandSelectionId));
  };

  const handleSelectAmpersand = (nextAmpId: string) => {
    onChange(serializeInvitationFontSetting(fontOption.id, nextAmpId));
  };

  return (
    <div className="space-y-4">
      {/* Load full wedding typography set so Admin & creator preview renders live fonts */}
      <link rel="stylesheet" href={INVITATION_GOOGLE_FONTS_HREF} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium text-stone-700 flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-[#8C6D46]" />
          <span>Font Chữ Chủ Đạo &amp; Chữ &ldquo;&amp;&rdquo; Cặp Đôi</span>
        </label>
        <span className="text-[10px] text-stone-500 font-mono">
          100% chuẩn dấu tiếng Việt
        </span>
      </div>

      {/* Live Couple Name + Sculptural "&" Specimen Preview */}
      <div className="rounded-xl border border-[#D4B996]/50 bg-[#FAF7F2] px-4 py-4 text-center space-y-2">
        <div className="text-[9px] font-mono uppercase tracking-[0.24em] text-[#8C6D46]">
          Xem Trước Tên Cặp Đôi &amp; Ký Tự &ldquo;&amp;&rdquo;
        </div>
        <div
          className={`${compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'} leading-[1.2] text-[#1C1917] px-2 break-words`}
          style={{
            fontFamily: fontOption.fontFamily,
            fontStyle: 'normal',
          }}
        >
          <span>{previewGroom}</span>
          <span
            className="inline-block mx-2.5 sm:mx-3.5 align-middle"
            style={{
              color: accentColor,
              fontFamily: ampersandOption.fontFamily,
              fontStyle: ampersandOption.fontStyle,
              fontWeight: ampersandOption.fontWeight,
              fontSize: `calc(1em * ${ampersandOption.scale})`,
              lineHeight: 0.85,
              verticalAlign: '-0.02em',
            }}
          >
            &amp;
          </span>
          <span>{previewBride}</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 text-[10px] text-[#57534E]">
          <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200/90">
            Font chữ: <strong className="text-[#1C1917]">{fontOption.name}</strong>
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200/90">
            Chữ &amp;:{' '}
            <strong className="text-[#8C6D46]">
              {ampersandSelectionId === 'auto'
                ? `Tự động (${ampersandOption.name})`
                : ampersandOption.name}
            </strong>
          </span>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORY_TABS.map((tab) => {
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCategory(tab.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1C1917] text-[#FAF7F2]'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200/80'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Primary Wedding Font Cards */}
      <div
        className={`grid gap-2 ${
          compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {filteredFonts.map((font) => {
          const isSelected = fontOption.id === font.id;
          return (
            <button
              key={font.id}
              type="button"
              onClick={() => handleSelectMainFont(font.id)}
              className={`cursor-pointer p-2.5 sm:p-3 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'border-[#8C6D46] bg-[#FAF7F2] ring-2 ring-[#8C6D46]/20'
                  : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/70'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <span
                  className={`${
                    font.isScript ? 'text-base leading-tight' : 'text-[13px] font-semibold leading-snug'
                  } text-stone-900 truncate`}
                  style={{ fontFamily: font.fontFamily }}
                >
                  {font.name}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {font.isNew && (
                    <span className="px-1.5 py-0.5 rounded bg-[#A68256]/15 text-[#8C6D46] text-[9px] font-mono uppercase tracking-wider font-semibold">
                      Mới
                    </span>
                  )}
                  {isSelected && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#8C6D46] shrink-0" />
                  )}
                </div>
              </div>
              <div className="text-[10px] text-stone-500 truncate mt-0.5">
                {font.styleName}
              </div>
              <div
                className={`${
                  font.isScript ? 'text-base leading-snug' : 'text-xs'
                } text-[#8C6D46] mt-1.5 truncate`}
                style={{ fontFamily: font.fontFamily }}
              >
                {font.sampleText}
              </div>
            </button>
          );
        })}
      </div>

      {/* Dedicated "&" Ampersand Fine-Tuning Picker */}
      <div className="pt-3 border-t border-stone-200/75 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-medium text-stone-800 block">
              Tinh Chỉnh Font Chữ &ldquo;&amp;&rdquo; Giữa Tên Cô Dâu &amp; Chú Rể
            </span>
            <span className="text-[10px] text-stone-500">
              Chọn kiểu chữ &amp; nghệ thuật riêng để làm điểm nhấn trang bìa thiệp cưới
            </span>
          </div>
          {ampersandSelectionId !== 'auto' && (
            <button
              type="button"
              onClick={() => handleSelectAmpersand('auto')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-[10px] font-medium text-stone-600 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Tự động</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {INVITATION_AMPERSAND_FONTS.map((amp) => {
            const isSelected = ampersandSelectionId === amp.id;
            const previewStyle =
              amp.id === 'auto'
                ? resolveInvitationTypography(fontOption.id).ampersandOption
                : amp.id === 'match'
                  ? {
                      fontFamily: fontOption.fontFamily,
                      fontStyle: (fontOption.isScript ? 'normal' : 'italic') as 'normal' | 'italic',
                      fontWeight: 400,
                    }
                  : amp;

            return (
              <button
                key={amp.id}
                type="button"
                onClick={() => handleSelectAmpersand(amp.id)}
                className={`cursor-pointer px-2.5 py-2 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                  isSelected
                    ? 'border-[#8C6D46] bg-[#FAF7F2] ring-2 ring-[#8C6D46]/20'
                    : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50/70'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="w-8 h-8 rounded-lg bg-[#F3EDE4] border border-[#D4B996]/40 flex items-center justify-center text-xl shrink-0 leading-none"
                  style={{
                    color: accentColor,
                    fontFamily: previewStyle.fontFamily,
                    fontStyle: previewStyle.fontStyle,
                    fontWeight: previewStyle.fontWeight,
                  }}
                >
                  &amp;
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-stone-900 truncate">
                    {amp.name}
                  </div>
                  <div className="text-[9.5px] text-stone-500 truncate">
                    {amp.styleName}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default InvitationTypographyPicker;
