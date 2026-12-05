'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { Sparkles, MailOpen, Eye, ArrowRight, RotateCcw, UserCheck } from 'lucide-react';
import {
  INVITATION_TEMPLATES,
  type FineArtThemeId,
} from '@/lib/invitations/templates';
import { WeddingInvitationView, type InvitationViewData } from './WeddingInvitationView';

interface InvitationThemeShowcaseProps {
  sampleCoverImage: string;
  sampleGalleryImages: string[];
}

export function InvitationThemeShowcase({
  sampleCoverImage,
  sampleGalleryImages,
}: InvitationThemeShowcaseProps) {
  const [activeTheme, setActiveTheme] = useState<FineArtThemeId>('silk-champagne');
  const [showEnvelope, setShowEnvelope] = useState<boolean>(true);
  const [previewGuestName, setPreviewGuestName] = useState<string>('Anh Minh & Gia Đình');
  const [envelopeCycleKey, setEnvelopeCycleKey] = useState<number>(0);

  const themeList = Object.values(INVITATION_TEMPLATES);
  const currentTheme = INVITATION_TEMPLATES[activeTheme];

  const previewData: InvitationViewData = useMemo(
    () => ({
      slug: 'bespoke-preview',
      templateId: activeTheme,
      themeColor: currentTheme.defaultThemeColor,
      fontFamily: 'cormorant',
      groomName: 'Hoàng Minh',
      brideName: 'Khánh Phương',
      groomParents: 'Ông Nguyễn Hoàng Nam\nBà Trần Thị Thu Hà',
      brideParents: 'Ông Lê Quốc Khánh\nBà Phạm Ngọc Lan',
      ceremonyDate: '2026-12-12T18:00:00+07:00',
      ceremonyTimeText: '18:00 — Thứ Bảy, 12.12.2026',
      venueName: 'Gem Center — Grand Ballroom',
      venueAddress: '08 Nguyễn Bỉnh Khiêm, Quận 1, TP. Hồ Chí Minh',
      googleMapsUrl: 'https://maps.google.com/?q=Gem+Center+Ho+Chi+Minh',
      storyTitle: 'Từ Một Ánh Nhìn Đến Hành Trình Trăm Năm',
      storyText:
        'Chúng mình gặp nhau vào một buổi chiều mưa Sài Gòn, để rồi nhận ra mọi khoảnh khắc bình dị nhất đều trở nên rực rỡ khi có nhau đồng hành.',
      coverImage: sampleCoverImage,
      galleryImages: sampleGalleryImages.slice(0, 4).map((url, idx) => ({
        id: `demo-img-${idx}`,
        url,
        width: idx % 3 === 0 ? 1200 : 900,
        height: idx % 3 === 0 ? 800 : 1200,
        orientation: idx % 3 === 0 ? 'landscape' : 'portrait',
        caption:
          idx === 0
            ? 'Ánh nắng chiều dịu nhẹ bên nhau'
            : idx === 1
              ? 'Khoảnh khắc giao thoa cảm xúc'
              : undefined,
      })),
      musicPreset: 'romantic-piano',
      bankId: 'VCB',
      bankAccount: '1029384756',
      bankOwner: 'NGUYEN HOANG MINH',
      brideBankId: 'TCB',
      brideBankAccount: '1903847562',
      brideBankOwner: 'LE KHANH PHUONG',
      rsvps: [
        {
          id: 'demo-rsvp-1',
          guestName: 'Gia đình Anh Tuấn',
          attendance: 'ATTENDING',
          guestCount: 2,
          side: 'BOTH',
          wishMessage: 'Chúc hai em trăm năm hạnh phúc, mãi giữ trọn nụ cười rạng rỡ như hôm nay!',
          createdAt: new Date().toISOString(),
        },
      ],
    }),
    [activeTheme, currentTheme.defaultThemeColor, sampleCoverImage, sampleGalleryImages]
  );

  const handleSelectTheme = (id: FineArtThemeId) => {
    setActiveTheme(id);
    setShowEnvelope(true);
    setEnvelopeCycleKey((k) => k + 1);
  };

  return (
    <section
      id="live-theme-preview"
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* LEFT COLUMN: 4 FINE-ART THEMES SELECTOR & PERSONALIZATION TEST */}
        <div className="lg:col-span-7 space-y-8">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>✦ Live Interactive Theme Preview</span>
            </span>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-[#1C1917] leading-[1.15]">
              Trải Nghiệm 4 Chất Liệu Giấy Mỹ Thuật Haute Couture
            </h2>
            <p className="text-sm sm:text-[15px] text-[#57534E] font-light leading-relaxed max-w-xl">
              Chạm chọn từng bảng màu giấy mỹ thuật bên dưới, nhập thử tên khách mời và chạm vào con dấu sáp trên màn hình điện thoại để trực tiếp cảm nhận chuyển động mở phong bì 3D.
            </p>
          </div>

          {/* 4 Curated Fine-Art Theme Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {themeList.map((tpl) => {
              const isSelected = activeTheme === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTheme(tpl.id)}
                  className={`text-left p-5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#FDFBF7] border-[#A68256] ring-1 ring-[#A68256]/40'
                      : 'bg-[#FDFBF7]/75 border-[#A68256]/20 hover:border-[#A68256]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] uppercase tracking-[0.18em] font-medium text-[#A68256]">
                      {tpl.badge}
                    </span>
                    {/* Fine-Art Paper & Accent Swatches */}
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: tpl.palette.canvas }}
                        title="Màu giấy nền"
                      />
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ backgroundColor: tpl.palette.accent }}
                        title="Màu chỉ ánh kim"
                      />
                    </div>
                  </div>

                  <div className="font-serif text-xl text-[#1C1917] leading-snug">
                    {tpl.name}
                  </div>
                  <div className="text-[11px] font-medium text-[#A68256] mt-0.5">
                    {tpl.vietnameseName}
                  </div>
                  <p className="text-xs text-[#57534E] font-light leading-relaxed mt-2 line-clamp-2">
                    {tpl.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Interactive Personalized Guest Name Tester */}
          <div className="p-5 rounded-xl bg-[#F3EDE4]/80 border border-[#A68256]/22 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="preview-guest-input"
                className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] font-medium text-[#1C1917]"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#A68256]" />
                <span>Thử Cá Nhân Hóa Tên Khách Mời Trên Phong Bì</span>
              </label>
              <span className="text-[10px] font-mono text-[#78716C]">?to=...</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="preview-guest-input"
                type="text"
                value={previewGuestName}
                onChange={(e) => setPreviewGuestName(e.target.value)}
                placeholder="Nhập tên khách mời (VD: Chị Lan & Gia Đình)"
                className="flex-1 h-10 px-3.5 rounded-lg bg-[#FDFBF7] border border-[#A68256]/25 text-sm text-[#1C1917] focus:outline-none focus:border-[#A68256]"
              />
              <button
                type="button"
                onClick={() => {
                  setShowEnvelope((prev) => !prev);
                  setEnvelopeCycleKey((k) => k + 1);
                }}
                className="h-10 px-4 rounded-lg bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                {showEnvelope ? (
                  <>
                    <Eye className="w-3.5 h-3.5 text-[#D4B996]" />
                    <span>Xem Nội Dung 7 Chương</span>
                  </>
                ) : (
                  <>
                    <MailOpen className="w-3.5 h-3.5 text-[#D4B996]" />
                    <span>Xem Lại Phong Bì 3D</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Primary & Secondary Showcase CTAs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
            <Link
              href="/lien-he?subject=thiep-cuoi-bespoke"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4B996]" />
              <span>Đặt Thiết Kế Thiệp Riêng Với PlusMoments ✦</span>
            </Link>

            <Link
              href={`/thiep-cuoi/tao-moi?template=${activeTheme}`}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#FDFBF7] hover:bg-[#F3EDE4] border border-[#A68256]/40 text-[#1C1917] text-xs uppercase tracking-[0.16em] font-medium transition-colors"
            >
              <span>Dùng Mẫu Này</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A68256]" />
            </Link>
          </div>
        </div>

        {/* RIGHT COLUMN: SLEEK SMARTPHONE MOCKUP FRAME */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-full max-w-[360px]">
            {/* Phone Outer Bezel */}
            <div className="rounded-[44px] bg-[#161412] p-3 border-[3px] border-[#A68256]/35 shadow-[0_28px_65px_rgba(28,25,23,0.22)]">
              {/* Top Speaker Notch */}
              <div className="flex items-center justify-center pb-2">
                <div className="w-24 h-5 rounded-full bg-[#0A0908] flex items-center justify-center gap-2">
                  <span className="w-10 h-1 rounded-full bg-white/15" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A68256]/40" />
                </div>
              </div>

              {/* Scrollable Interactive Phone Viewport */}
              <div
                data-lenis-prevent
                className="relative h-[610px] w-full rounded-[32px] overflow-y-auto overflow-x-hidden bg-[#FAF7F2] scrollbar-none"
              >
                <WeddingInvitationView
                  key={`${activeTheme}-${envelopeCycleKey}`}
                  data={previewData}
                  recipientName={previewGuestName}
                  isPreview
                  showEnvelopePreview={showEnvelope}
                  onEnvelopeClose={() => setShowEnvelope(false)}
                />
              </div>
            </div>

            {/* Quick Reset Envelope Button Under Phone */}
            <div className="mt-4 flex items-center justify-center gap-3 text-xs text-[#78716C]">
              <span>
                Đang xem: <strong className="text-[#1C1917]">{currentTheme.name}</strong>
              </span>
              <span>•</span>
              <button
                type="button"
                onClick={() => {
                  setShowEnvelope(true);
                  setEnvelopeCycleKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1 text-[#A68256] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Mở lại phong bì 3D</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default InvitationThemeShowcase;
