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
import { InvitationThemeShowcase } from './InvitationThemeShowcase';
import { InvitationLandingHeroActions } from './InvitationLandingHeroActions';

export async function WeddingInvitationShowcasePage() {
  // Fetch real published invitations + real album photos for live showcase (zero mockup images)
  const [publishedInvitations, sampleAlbums] = await Promise.all([
    prisma.weddingInvitation
      .findMany({
        where: { isPublished: true },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          slug: true,
          templateId: true,
          groomName: true,
          brideName: true,
          ceremonyDate: true,
          venueName: true,
          coverImage: true,
        },
      })
      .catch(() => []),
    prisma.album
      .findMany({
        where: { published: true },
        orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }],
        take: 2,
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

  const sampleCoverImage =
    publishedInvitations[0]?.coverImage ||
    sampleAlbums[0]?.coverImage ||
    '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp';

  const sampleGalleryImages = Array.from(
    new Set(
      [
        ...(sampleAlbums[0]?.media.map((m) => m.url) || []),
        ...(sampleAlbums[1]?.media.map((m) => m.url) || []),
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
      {/* 2. LIVE INTERACTIVE 4-THEME PHONE PREVIEW                         */}
      {/* ================================================================= */}
      <InvitationThemeShowcase
        sampleCoverImage={sampleCoverImage}
        sampleGalleryImages={sampleGalleryImages}
      />

      {/* ================================================================= */}
      {/* 3. 7-CHAPTER BESPOKE CRAFTSMANSHIP HIGHLIGHTS                     */}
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
      {/* 4. REAL PUBLIC WEDDING INVITATIONS GALLERY                        */}
      {/* ================================================================= */}
      {publishedInvitations.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>✦ Live Wedding Showcase</span>
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
            </span>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl text-[#1C1917]">
              Mở Xem Thử Các Tấm Thiệp Thực Tế
            </h2>
            <p className="text-sm text-[#57534E] font-light">
              Nhấn vào bất kỳ tấm thiệp nào bên dưới để trải nghiệm đầy đủ hiệu ứng mở dấu sáp 3D, nhạc nền và bố cục 7 chương.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {publishedInvitations.map((inv) => {
              const tpl = resolveInvitationTemplate(inv.templateId);
              const dateLabel = new Intl.DateTimeFormat('vi-VN', {
                timeZone: 'Asia/Ho_Chi_Minh',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
              }).format(new Date(inv.ceremonyDate));

              return (
                <Link
                  key={inv.id}
                  href={`/thiep-cuoi/${inv.slug}?to=Quý+Khách+Trải+Nghiệm`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-xl overflow-hidden bg-[#FDFBF7] border border-[#A68256]/22 transition-colors hover:border-[#A68256]/55"
                >
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#F3EDE4]">
                    {inv.coverImage ? (
                      <img
                        src={inv.coverImage}
                        alt={`Thiệp cưới ${inv.groomName} & ${inv.brideName}`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-serif italic text-[#8C8275]">
                        PlusMoments
                      </div>
                    )}
                    <span
                      className="absolute top-3 left-3 px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.16em] font-medium backdrop-blur-sm"
                      style={{
                        backgroundColor: `${tpl.palette.canvas}EB`,
                        color: tpl.palette.ink,
                        border: `1px solid ${tpl.palette.border}`,
                      }}
                    >
                      {tpl.name}
                    </span>
                  </div>

                  <div className="p-5 space-y-2 text-center">
                    <div className="font-serif text-xl text-[#1C1917] group-hover:text-[#A68256] transition-colors">
                      {inv.groomName} &amp; {inv.brideName}
                    </div>
                    <div className="text-xs text-[#78716C] font-light">
                      {dateLabel} • {inv.venueName}
                    </div>
                    <div className="pt-2 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#A68256] font-medium">
                      <span>Mở Thiệp Trải Nghiệm</span>
                      <ExternalLink className="w-3 h-3" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 5. BESPOKE INVITATION CONSULTATION BANNER                         */}
      {/* ================================================================= */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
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
