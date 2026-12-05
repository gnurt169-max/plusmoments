import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import {
  Sparkles,
  MailOpen,
  UserCheck,
  QrCode,
  CalendarPlus,
  Heart,
  Music,
  ArrowRight,
  ExternalLink,
} from 'lucide-react';
import { resolveInvitationTemplate } from '@/lib/invitations/templates';
import {
  CANONICAL_THEME_ORDER,
  ensureSampleInvitationsSeeded,
} from '@/lib/sample-invitations';
import { InvitationThemeShowcase } from './InvitationThemeShowcase';
import { InvitationLandingHeroActions } from './InvitationLandingHeroActions';

export async function WeddingInvitationShowcasePage() {
  // Auto-bootstrap 4 real-album sample invitations on first production visit if none exist yet
  await ensureSampleInvitationsSeeded();

  // Query curated sample invitations (mau-thiep-*) + fallback published invitations + real album photos
  const [sampleInvitationsRaw, fallbackInvitations, sampleAlbums] = await Promise.all([
    prisma.weddingInvitation
      .findMany({
        where: {
          isPublished: true,
          slug: { startsWith: 'mau-thiep-' },
        },
        orderBy: { updatedAt: 'desc' },
        take: 8,
        select: {
          id: true,
          slug: true,
          templateId: true,
          groomName: true,
          brideName: true,
          ceremonyDate: true,
          ceremonyTimeText: true,
          venueName: true,
          coverImage: true,
        },
      })
      .catch(() => []),
    prisma.weddingInvitation
      .findMany({
        where: { isPublished: true },
        orderBy: { createdAt: 'desc' },
        take: 4,
        select: {
          id: true,
          slug: true,
          templateId: true,
          groomName: true,
          brideName: true,
          ceremonyDate: true,
          ceremonyTimeText: true,
          venueName: true,
          coverImage: true,
        },
      })
      .catch(() => []),
    prisma.album
      .findMany({
        where: { published: true },
        orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }],
        take: 3,
        select: {
          coverImage: true,
          media: {
            select: { url: true },
            orderBy: { orderIndex: 'asc' },
            take: 4,
          },
        },
      })
      .catch(() => []),
  ]);

  // Sort sample invitations in canonical 4-theme order (Silk & Champagne, Imperial Crimson, Noir Velvet, Botanical Sage)
  const bespokeSamples = (
    sampleInvitationsRaw.length > 0 ? sampleInvitationsRaw : fallbackInvitations
  ).sort((a, b) => {
    const idxA = CANONICAL_THEME_ORDER.indexOf(
      resolveInvitationTemplate(a.templateId).id
    );
    const idxB = CANONICAL_THEME_ORDER.indexOf(
      resolveInvitationTemplate(b.templateId).id
    );
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  const sampleCoverImage =
    bespokeSamples[0]?.coverImage ||
    sampleAlbums[0]?.coverImage ||
    '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp';

  const sampleGalleryImages = Array.from(
    new Set(
      [
        ...(sampleAlbums[0]?.media.map((m) => m.url) || []),
        ...(sampleAlbums[1]?.media.map((m) => m.url) || []),
        ...(sampleAlbums[2]?.media.map((m) => m.url) || []),
        sampleCoverImage,
      ].filter(Boolean)
    )
  ).slice(0, 4);

  const chapterHighlights = [
    {
      icon: MailOpen,
      chapter: 'Nghi Thức Mở Đầu',
      title: 'Phong Bì Niêm Phong Sáp 3D',
      desc: 'Mở nắp phong bì giấy mỹ thuật theo trục 3D với con dấu sáp dập chữ lồng Monogram và nhạc nền dương cầm.',
    },
    {
      icon: UserCheck,
      chapter: 'Cá Nhân Hóa ?to=',
      title: 'In Tên Riêng Từng Khách Mời',
      desc: 'Gửi mỗi vị khách một đường link riêng qua Zalo hiển thị trang trọng "Trân trọng kính mời Anh/Chị..." trên bìa phong bì.',
    },
    {
      icon: CalendarPlus,
      chapter: 'Tiện Ích 1-Chạm',
      title: 'Google Maps & Lưu Lịch (.ics)',
      desc: 'Tự động dẫn đường đến sảnh tiệc và lưu lịch nhắc hẹn trực tiếp vào Apple Calendar / Google Calendar.',
    },
    {
      icon: Heart,
      chapter: 'Tương Tác Trực Tuyến',
      title: 'RSVP & Sổ Lưu Bút Lời Chúc',
      desc: 'Thống kê số lượng khách tham dự theo Nhà Trai — Nhà Gái, ghi chú ăn chay và lưu giữ trọn vẹn lời chúc phúc.',
    },
    {
      icon: QrCode,
      chapter: 'Thanh Lịch Tuyệt Đối',
      title: 'Hộp Mừng Cưới Dạng Modal Ẩn',
      desc: 'Giữ trọn nét trang nhã trên mặt thiệp chính; chỉ hiển thị QR Nhà Trai / Nhà Gái khi khách chủ động bấm mở.',
    },
    {
      icon: Music,
      chapter: 'Cảm Xúc Điện Ảnh',
      title: 'Đĩa Than Nhạc Nền & Lookbook',
      desc: 'Dàn trang ảnh cưới chống cắt đầu kết hợp Cinema Lightbox toàn màn hình và đĩa than xoay bật/tắt nhạc tinh tế.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pt-28 md:pt-32 pb-24">
      {/* ================================================================= */}
      {/* 1. EDITORIAL HERO SECTION                                         */}
      {/* ================================================================= */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6 pb-12 border-b border-[#A68256]/20">
        <span className="inline-flex items-center gap-2.5 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
          <span>✦ Đặc Quyền Thiệp Cưới Điện Tử Bespoke • PlusMoments</span>
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
        </span>

        <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-6xl leading-[1.12] tracking-tight text-[#1C1917] max-w-4xl mx-auto">
          Thiệp Cưới Điện Tử Cao Cấp{' '}
          <span className="italic font-light text-[#A68256] block sm:inline">
            Chuẩn Giấy Mỹ Thuật Haute Couture
          </span>
        </h1>

        <p className="text-sm sm:text-base text-[#57534E] font-light leading-[1.85] max-w-2xl mx-auto">
          Đặc quyền thiết kế riêng &amp; tặng kèm cho cặp đôi tại PlusMoments: nghi thức mở phong bì dấu sáp 3D, cá nhân hóa tên từng vị khách mời, 4 chất liệu giấy mỹ thuật tinh tuyển, bộ ảnh cưới chống cắt đầu và quản lý RSVP trực tuyến.
        </p>

        {/* Primary CTA + Quick Builder / PIN Edit */}
        <div className="pt-2">
          <InvitationLandingHeroActions />
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. BỘ SƯU TẬP THIỆP MẪU BESPOKE (4 REAL-ALBUM SAMPLE CARDS)       */}
      {/* ================================================================= */}
      {bespokeSamples.length > 0 && (
        <section
          id="bo-suu-tap-thiep-mau"
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 md:pt-24 pb-10 space-y-12"
        >
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>✦ Curated Real-Wedding Samples</span>
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
            </span>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-[#1C1917]">
              Bộ Sưu Tập Thiệp Mẫu Bespoke
            </h2>
            <p className="text-sm sm:text-[15px] text-[#57534E] font-light leading-relaxed">
              Được chế tác trực tiếp từ kho ảnh cưới thật của PlusMoments trên 4 nền giấy mỹ thuật đặc trưng. Nhấn mở để tự tay bóc niêm phong sáp 3D và lắng nghe nhạc nền.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {bespokeSamples.map((inv) => {
              const tpl = resolveInvitationTemplate(inv.templateId);
              const palette = tpl.palette;
              const groomInitial =
                (inv.groomName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || '';
              const brideInitial =
                (inv.brideName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || '';
              const monogram =
                groomInitial && brideInitial
                  ? `${groomInitial} & ${brideInitial}`
                  : '✦';
              const experienceHref = `/thiep-cuoi/${inv.slug}?to=Qu%C3%BD+Kh%C3%A1ch+Danh+D%E1%BB%B1`;

              return (
                <article
                  key={inv.id}
                  className="group rounded-2xl overflow-hidden bg-[#FDFBF7] border border-[#A68256]/22 transition-colors hover:border-[#A68256]/55 flex flex-col"
                >
                  {/* Visual Split: Real Couple Photo (object-[50%_18%]) + Mini Wax-Seal Envelope Preview */}
                  <div className="relative aspect-[16/11] overflow-hidden bg-[#F3EDE4]">
                    {inv.coverImage ? (
                      <img
                        src={inv.coverImage}
                        alt={`Mẫu thiệp ${tpl.name} — ${inv.groomName} & ${inv.brideName}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-serif italic text-[#8C8275]">
                        PlusMoments
                      </div>
                    )}

                    {/* Subtle Gradient Veil */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12100E]/55 via-transparent to-[#12100E]/15"
                    />

                    {/* Top-Left Fine-Art Theme Pill */}
                    <span
                      className="absolute top-4 left-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[10px] uppercase tracking-[0.18em] font-medium backdrop-blur-md"
                      style={{
                        backgroundColor: `${palette.canvas}EB`,
                        color: palette.ink,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: palette.accent }}
                      />
                      <span>{tpl.name}</span>
                    </span>

                    {/* Floating Mini Envelope & Wax Seal Preview Card (Bottom Right) */}
                    <div
                      className="absolute bottom-3.5 right-3.5 w-36 sm:w-40 rounded-xl p-3 text-center shadow-lg transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1"
                      style={{
                        background: `linear-gradient(170deg, ${palette.envelopeTop} 0%, ${palette.envelopeBottom} 100%)`,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <div
                        className="w-8 h-8 rounded-full mx-auto mb-1.5 flex items-center justify-center font-serif text-[10px] font-semibold tracking-wider"
                        style={{
                          background: `radial-gradient(circle at 32% 32%, ${palette.waxSealFrom} 0%, ${palette.waxSealMid} 55%, ${palette.waxSealTo} 100%)`,
                          color: palette.waxSealInk,
                          boxShadow: '0 4px 10px rgba(0,0,0,0.28)',
                        }}
                      >
                        {monogram}
                      </div>
                      <div
                        className="text-[8px] font-mono uppercase tracking-[0.2em]"
                        style={{ color: palette.accent }}
                      >
                        Kính Mời
                      </div>
                      <div
                        className="font-serif italic text-[11px] truncate mt-0.5"
                        style={{ color: palette.ink }}
                      >
                        Quý Khách Danh Dự
                      </div>
                    </div>
                  </div>

                  {/* Card Details & Dual Actions */}
                  <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em] text-[#A68256]">
                        <span>{tpl.vietnameseName}</span>
                        <span className="font-mono text-[#78716C] text-[10px]">
                          {tpl.badge}
                        </span>
                      </div>
                      <h3 className="font-serif text-2xl sm:text-[26px] font-normal text-[#1C1917] leading-snug">
                        {inv.groomName}{' '}
                        <span className="italic font-light text-[#A68256]">&amp;</span>{' '}
                        {inv.brideName}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-relaxed">
                        {tpl.description}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-[#A68256]/15">
                      <Link
                        href={experienceHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-[0.16em] font-medium transition-colors"
                      >
                        <span>Mở Thiệp Trải Nghiệm Thật</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#D4B996]" />
                      </Link>
                      <Link
                        href={`/lien-he?subject=thiep-cuoi-bespoke&theme=${tpl.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/40 text-[#1C1917] text-[11px] uppercase tracking-[0.16em] font-medium transition-colors shrink-0"
                      >
                        <span>Đặt Mẫu Thiệp Này ✦</span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 3. LIVE INTERACTIVE 4-THEME PHONE PREVIEW                         */}
      {/* ================================================================= */}
      <InvitationThemeShowcase
        sampleCoverImage={sampleCoverImage}
        sampleGalleryImages={sampleGalleryImages}
      />

      {/* ================================================================= */}
      {/* 4. 7-CHAPTER BESPOKE CRAFTSMANSHIP HIGHLIGHTS                     */}
      {/* ================================================================= */}
      <section className="bg-[#F3EDE4]/70 border-y border-[#A68256]/20 py-16 md:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <span>✦ Kiến Trúc 7 Chương Kể Chuyện</span>
            </span>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl text-[#1C1917]">
              Trải Nghiệm Trang Trọng Như Tấm Thiệp Ép Kim Thực Thụ
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {chapterHighlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-7 rounded-xl bg-[#FDFBF7] border border-[#A68256]/20 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-[0.2em] font-medium text-[#A68256]">
                      {item.chapter}
                    </span>
                    <Icon className="w-4 h-4 text-[#A68256]" />
                  </div>
                  <h3 className="font-serif text-xl font-normal text-[#1C1917]">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 5. BESPOKE INVITATION CONSULTATION BANNER                         */}
      {/* ================================================================= */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="rounded-xl bg-[#F3EDE4]/90 border border-[#A68256]/25 p-8 sm:p-12 text-center space-y-5">
          <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Bespoke Concierge</span>
          </span>
          <h2 className="font-serif font-normal text-2xl sm:text-4xl text-[#1C1917] max-w-xl mx-auto leading-tight">
            Để PlusMoments Chế Tác Tấm Thiệp Cưới Mang Dấu Ấn Riêng Của Hai Bạn
          </h2>
          <p className="text-sm text-[#57534E] font-light max-w-lg mx-auto leading-relaxed">
            Đặc quyền thiết kế trọn gói đi kèm album cưới tại PlusMoments — đồng bộ hoàn hảo từ màu ảnh, phông chữ đến từng đường chỉ vàng đồng.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <Link
              href="/lien-he?subject=thiep-cuoi-bespoke"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium transition-colors"
            >
              <span>Đặt Thiết Kế Thiệp Riêng Với PlusMoments ✦</span>
            </Link>
            <Link
              href="/thiep-cuoi/tao-moi"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#FDFBF7] hover:bg-[#FAF7F2] border border-[#A68256]/40 text-[#1C1917] text-xs uppercase tracking-[0.16em] font-medium transition-colors"
            >
              <span>Tự Tạo Thiệp Nhanh</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A68256]" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default WeddingInvitationShowcasePage;
