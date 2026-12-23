import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import {
  Aperture,
  MailOpen,
  UserCheck,
  QrCode,
  CalendarPlus,
  Heart,
  Music,
  ArrowRight,
} from 'lucide-react';
import {
  resolveInvitationTemplate,
  type FineArtThemeId,
} from '@/lib/invitations/templates';
import {
  CANONICAL_THEME_ORDER,
  SAMPLE_INVITATION_SLUGS,
  ensureSampleInvitationsSeeded,
} from '@/lib/sample-invitations';
import {
  InvitationAtelierHero,
  type HeroSamplePreviewItem,
} from './InvitationAtelierHero';
import {
  InvitationShowcaseFilterGrid,
  type ShowcaseCardItem,
} from './InvitationShowcaseFilterGrid';

export async function WeddingInvitationShowcasePage() {
  // Auto-bootstrap all 10 real-album showcase invitations if not seeded yet
  await ensureSampleInvitationsSeeded();

  const [showcaseInvitationsRaw, fallbackInvitations, sampleAlbums] = await Promise.all([
    prisma.weddingInvitation
      .findMany({
        where: {
          isPublished: true,
          OR: [
            { isShowcase: true },
            { slug: { in: Object.values(SAMPLE_INVITATION_SLUGS) } },
          ],
        },
        orderBy: { updatedAt: 'desc' },
        take: 24,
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
        take: 10,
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
        take: 10,
        select: {
          coverImage: true,
        },
      })
      .catch(() => []),
  ]);

  const pool =
    showcaseInvitationsRaw.length > 0 ? showcaseInvitationsRaw : fallbackInvitations;

  // Map best real showcase record per canonical template ID (ensuring all 10 appear in order)
  const recordByTheme = new Map<FineArtThemeId, (typeof pool)[number]>();
  for (const inv of pool) {
    const resolvedId = resolveInvitationTemplate(inv.templateId).id;
    const isExactCanonicalSlug = inv.slug === SAMPLE_INVITATION_SLUGS[resolvedId];
    if (!recordByTheme.has(resolvedId) || isExactCanonicalSlug) {
      recordByTheme.set(resolvedId, inv);
    }
  }

  const fallbackCoverImage =
    pool[0]?.coverImage ||
    sampleAlbums[0]?.coverImage ||
    '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp';

  // Build ordered 10-card showcase items + Hero live preview map
  const showcaseItems: ShowcaseCardItem[] = [];
  const samplesByTheme: Partial<Record<FineArtThemeId, HeroSamplePreviewItem>> = {};

  CANONICAL_THEME_ORDER.forEach((themeId, index) => {
    const rec = recordByTheme.get(themeId);
    const cover =
      rec?.coverImage ||
      sampleAlbums[index % Math.max(sampleAlbums.length, 1)]?.coverImage ||
      fallbackCoverImage;

    const item: ShowcaseCardItem = {
      id: rec?.id || `showcase-${themeId}`,
      slug: rec?.slug || '',
      templateId: themeId,
      groomName: rec?.groomName || 'Hoàng Minh',
      brideName: rec?.brideName || 'Khánh Phương',
      coverImage: cover,
    };
    showcaseItems.push(item);

    samplesByTheme[themeId] = {
      templateId: themeId,
      slug: rec?.slug || '',
      groomName: item.groomName,
      brideName: item.brideName,
      ceremonyTimeText: rec?.ceremonyTimeText || null,
      venueName: rec?.venueName || null,
      coverImage: cover,
    };
  });

  const sixPrivileges = [
    {
      number: '01',
      icon: MailOpen,
      title: '10 Phong Cách Độc Bản & Mở Dấu Sáp 3D',
      desc: 'Từ Photobooth nhả dải phim đen trắng, Tạp chí Vogue Editorial, Đông Dương Tân Cổ Điển đến Dấu Sáp 3D chuẩn giấy mỹ thuật ép kim.',
    },
    {
      number: '02',
      icon: UserCheck,
      title: 'Cá Nhân Hóa Tên Từng Khách Mời (?to=)',
      desc: 'Tạo đường link riêng gửi Zalo cho từng người thân, tự động hiện trang trọng "Trân trọng kính mời Anh/Chị..." ngay trên bìa thiệp.',
    },
    {
      number: '03',
      icon: Music,
      title: 'Nhạc Nền Dương Cầm & Đĩa Than Xoay',
      desc: 'Giai điệu không lời du dương vang lên ngay khi khách mở thiệp, kèm nút đĩa than tinh tế để bật hoặc tắt bất cứ lúc nào.',
    },
    {
      number: '04',
      icon: CalendarPlus,
      title: 'Bản Đồ Google Maps & Lưu Lịch .ics',
      desc: 'Chỉ đường trực tiếp đến sảnh tiệc chỉ với một chạm và tải lịch nhắc hẹn chuẩn về Apple Calendar hoặc Google Calendar.',
    },
    {
      number: '05',
      icon: Heart,
      title: 'Sổ Lưu Bút & Thống Kê RSVP Trực Tuyến',
      desc: 'Khách xác nhận tham dự, số lượng người đi cùng theo Nhà Trai — Nhà Gái và để lại những lời chúc phúc lưu giữ trọn đời.',
    },
    {
      number: '06',
      icon: QrCode,
      title: 'Hộp Mừng Cưới QR Tinh Tế Ẩn Gọn',
      desc: 'Giữ trọn vẻ thanh lịch trên mặt thiệp chính; mã VietQR tách riêng Nhà Trai / Nhà Gái chỉ hiển thị kín đáo trong hộp thoại khi khách bấm mở.',
    },
  ];

  const creationSteps = [
    {
      step: '01',
      title: 'Chọn 1 Trong 10 Mẫu Bespoke',
      desc: 'Lựa chọn phong cách đồng điệu với tiệc cưới của bạn — từ Ballroom sang trọng, Vogue Editorial, Đông Dương Gia Tiên đến Tiệc Vườn & Cưới Biển.',
    },
    {
      step: '02',
      title: 'Nhập Thông Tin & Chọn Ảnh Cưới',
      desc: 'Điền tên hai bạn, gia đình hai họ, thời gian, địa điểm Google Maps, tải lên bộ ảnh cưới yêu thích và tùy chọn mã QR mừng cưới kín đáo.',
    },
    {
      step: '03',
      title: 'Xuất Link Mời Cá Nhân Hóa Gửi Zalo',
      desc: 'Xuất bản tức thì với mã PIN quản trị riêng, tạo đường dẫn in tên từng khách mời (?to=...) gửi Zalo và theo dõi RSVP trực tiếp theo thời gian thực.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      {/* =====================================================================
          1. SPLIT ATELIER HERO (60% EDITORIAL COPY : 40% LIVE PHONE MOCKUP)
      ===================================================================== */}
      <InvitationAtelierHero
        samplesByTheme={samplesByTheme}
        fallbackCoverImage={fallbackCoverImage}
      />

      {/* =====================================================================
          2. BỘ SƯU TẬP 10 MẪU THIỆP BESPOKE TỪ ẢNH CƯỚI THẬT (#F3EDE4)
      ===================================================================== */}
      <section
        id="bo-suu-tap-thiep-mau"
        className="scroll-mt-24 bg-[#F3EDE4] border-y border-[#A68256]/25 py-16 md:py-24"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#A68256]/25">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
                10 BESPOKE REAL-WEDDING SHOWCASE DEMOS
              </p>
              <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.15] text-[#1C1917]">
                Bộ Sưu Tập 10 Mẫu Thiệp Cưới Online Cao Cấp
              </h2>
            </div>
            <p className="text-sm text-[#57534E] font-light leading-relaxed max-w-md">
              Chế tác từ chính kho ảnh cưới thực tế của PlusMoments với 10 bố cục &amp; trải nghiệm tương tác riêng biệt. Bấm mở từng mẫu để trải nghiệm thật như khách mời.
            </p>
          </div>

          <InvitationShowcaseFilterGrid items={showcaseItems} />
        </div>
      </section>

      {/* =====================================================================
          3. 6 ĐẶC QUYỀN BESPOKE (MINIMAL 3x2 EDITORIAL GRID ON #FAF7F2)
      ===================================================================== */}
      <section className="py-20 md:py-28 bg-[#FAF7F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              6 ĐẶC QUYỀN THIỆP CƯỚI BESPOKE
            </p>
            <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-[2.65rem] leading-[1.16] text-[#1C1917]">
              Trải Nghiệm Trang Trọng Như Tấm Thiệp Ép Kim Thực Thụ
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-9 gap-y-10">
            {sixPrivileges.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.number}
                  className="pt-6 border-t border-[#A68256]/30 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-lg text-[#A68256]">
                      {item.number}
                    </span>
                    <Icon className="w-4 h-4 text-[#A68256]" aria-hidden="true" />
                  </div>
                  <h3 className="font-serif text-xl sm:text-[22px] font-normal text-[#1C1917] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#57534E] font-light leading-[1.75]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. QUY TRÌNH 3 BƯỚC TỰ TẠO THIỆP TRONG 3 PHÚT
      ===================================================================== */}
      <section className="bg-[#F3EDE4]/85 border-y border-[#A68256]/25 py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2.5">
              <p className="text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
                QUY TRÌNH TINH GỌN TRONG 3 PHÚT
              </p>
              <h2 className="font-serif font-normal text-3xl sm:text-4xl text-[#1C1917] leading-tight">
                Ba Bước Tự Tạo Tấm Thiệp Mang Dấu Ấn Riêng
              </h2>
            </div>

            <Link
              href="/thiep-cuoi/tao-moi"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-medium text-[#1C1917] hover:text-[#A68256] pb-1 border-b border-[#A68256]/55 transition-colors self-start md:self-auto"
            >
              <span>Bắt Đầu Tạo Thiệp Ngay</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {creationSteps.map((step) => (
              <div
                key={step.step}
                className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-7 space-y-3.5"
              >
                <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
                  <span>Bước {step.step}</span>
                  <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
                </div>
                <h3 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917] leading-snug">
                  {step.title}
                </h3>
                <p className="text-sm text-[#57534E] font-light leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. BANNER CHUYỂN ĐỔI CUỐI TRANG (BESPOKE PHOTO + INVITATION SUITE)
      ===================================================================== */}
      <section className="py-20 md:py-24 bg-[#FAF7F2]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#F3EDE4] border border-[#A68256]/30 px-6 py-12 sm:px-12 sm:py-16 text-center space-y-5">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <Aperture className="w-3.5 h-3.5" aria-hidden="true" />
              <span>PLUSMOMENTS BESPOKE SUITE</span>
            </span>

            <h2 className="font-serif font-normal text-2xl sm:text-4xl text-[#1C1917] max-w-2xl mx-auto leading-[1.22]">
              Đặt Chụp Ảnh Cưới Tại PlusMoments — Nhận Trọn Gói Thiệp Cưới Đồng Bộ Màu Sắc
            </h2>

            <p className="text-sm sm:text-[15px] text-[#57534E] font-light max-w-xl mx-auto leading-[1.78]">
              Ekip nghệ sĩ hình ảnh và thiết kế PlusMoments sẽ chế tác riêng tấm thiệp cưới điện tử hòa quyện hoàn hảo với tông màu, ánh sáng và cảm xúc của bộ ảnh cưới hai bạn.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-3">
              <Link
                href="/lien-he?subject=thiep-cuoi-bespoke"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium transition-colors duration-300"
              >
                <span>Đặt Lịch Tư Vấn Chụp &amp; Thiệp Riêng</span>
              </Link>
              <Link
                href="/thiep-cuoi/tao-moi"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#FDFBF7] hover:bg-[#FAF7F2] border border-[#A68256]/55 text-[#1C1917] text-xs uppercase tracking-[0.18em] font-medium transition-colors duration-300"
              >
                <span>Tự Tạo Thiệp Miễn Phí Ngay</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#A68256]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default WeddingInvitationShowcasePage;
