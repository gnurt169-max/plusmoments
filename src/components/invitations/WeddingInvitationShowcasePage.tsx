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
import {
  INVITATION_TEMPLATES,
  resolveInvitationTemplate,
  type FineArtThemeId,
} from '@/lib/invitations/templates';
import {
  CANONICAL_THEME_ORDER,
  ensureSampleInvitationsSeeded,
} from '@/lib/sample-invitations';
import {
  InvitationAtelierHero,
  type HeroSamplePreviewItem,
} from './InvitationAtelierHero';

export async function WeddingInvitationShowcasePage() {
  // Auto-bootstrap 4 real-album sample invitations on first production visit if none exist yet
  await ensureSampleInvitationsSeeded();

  // Query curated sample invitations (mau-thiep-*) + fallback published invitations + real album covers
  const [sampleInvitationsRaw, fallbackInvitations, sampleAlbums] = await Promise.all([
    prisma.weddingInvitation
      .findMany({
        where: {
          isPublished: true,
          slug: { startsWith: 'mau-thiep-' },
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
        take: 4,
        select: {
          coverImage: true,
        },
      })
      .catch(() => []),
  ]);

  // Sort sample invitations in canonical 4-theme order (Silk & Champagne, Imperial Crimson, Noir Velvet, Botanical Sage)
  const sortedSamples = (
    sampleInvitationsRaw.length > 0 ? sampleInvitationsRaw : fallbackInvitations
  ).sort((a, b) => {
    const idxA = CANONICAL_THEME_ORDER.indexOf(resolveInvitationTemplate(a.templateId).id);
    const idxB = CANONICAL_THEME_ORDER.indexOf(resolveInvitationTemplate(b.templateId).id);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  // Deduplicate by resolved theme (keep up to 4 curated sample cards covering the 4 fine-art papers)
  const uniqueThemeSamples: typeof sortedSamples = [];
  const seenThemes = new Set<FineArtThemeId>();
  for (const inv of sortedSamples) {
    const themeId = resolveInvitationTemplate(inv.templateId).id;
    if (!seenThemes.has(themeId)) {
      seenThemes.add(themeId);
      uniqueThemeSamples.push(inv);
    }
  }
  const bespokeSamples =
    uniqueThemeSamples.length > 0 ? uniqueThemeSamples : sortedSamples.slice(0, 5);

  const fallbackCoverImage =
    bespokeSamples[0]?.coverImage ||
    sampleAlbums[0]?.coverImage ||
    '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp';

  // Map real samples by FineArtThemeId for the Hero Interactive Phone Preview
  const samplesByTheme: Partial<Record<FineArtThemeId, HeroSamplePreviewItem>> = {};
  for (const inv of bespokeSamples) {
    const themeId = resolveInvitationTemplate(inv.templateId).id;
    samplesByTheme[themeId] = {
      templateId: themeId,
      slug: inv.slug,
      groomName: inv.groomName,
      brideName: inv.brideName,
      ceremonyTimeText: inv.ceremonyTimeText,
      venueName: inv.venueName,
      coverImage: inv.coverImage,
    };
  }

  // Fallback showcase entries when local DB has no seeded records yet (still strictly using available real/local covers)
  const fallbackThemeCards =
    bespokeSamples.length === 0
      ? CANONICAL_THEME_ORDER.map((themeId, index) => {
          const tpl = INVITATION_TEMPLATES[themeId];
          return {
            id: `fallback-${themeId}`,
            slug: '',
            templateId: themeId,
            groomName:
              index === 0
                ? 'Tuấn Kiệt'
                : index === 1
                  ? 'Hoàng Minh'
                  : index === 2
                    ? 'Gia Huy'
                    : index === 3
                      ? 'Đức Anh'
                      : 'Minh Quân',
            brideName:
              index === 0
                ? 'Minh Anh'
                : index === 1
                  ? 'Khánh Phương'
                  : index === 2
                    ? 'Ngọc Trân'
                    : index === 3
                      ? 'Thảo Vy'
                      : 'Lan Chi',
            coverImage: sampleAlbums[index]?.coverImage || fallbackCoverImage,
            tpl,
          };
        })
      : [];

  const sixPrivileges = [
    {
      number: '01',
      icon: MailOpen,
      title: 'Nghi Thức Mở Niêm Phong Sáp 3D',
      desc: 'Phong bì giấy mỹ thuật dập chữ lồng Monogram xoay mở 3D êm ái, mang lại cảm giác trang trọng như cầm tấm thiệp in ép kim thực thụ.',
    },
    {
      number: '02',
      icon: UserCheck,
      title: 'Cá Nhân Hóa Tên Từng Khách Mời (?to=)',
      desc: 'Tạo đường link riêng gửi Zalo cho từng người thân, tự động hiện trang trọng "Trân trọng kính mời Anh/Chị..." ngay trên bìa phong bì.',
    },
    {
      number: '03',
      icon: Music,
      title: 'Nhạc Nền Dương Cầm & Đĩa Than Xoay',
      desc: 'Giai điệu không lời du dương vang lên ngay khi khách chạm mở dấu sáp, kèm nút đĩa than tinh tế để bật hoặc tắt bất cứ lúc nào.',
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
      title: 'Chọn Chất Liệu Giấy',
      desc: 'Lựa chọn một trong 4 bộ giấy mỹ thuật Haute Couture (Silk & Champagne, Imperial Crimson, Noir Velvet, Botanical Sage) cùng giai điệu dương cầm yêu thích.',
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
          2. BỘ SƯU TẬP THIỆP MẪU BESPOKE TỪ ẢNH CƯỚI THẬT (WARM SAND #F3EDE4)
      ===================================================================== */}
      <section
        id="bo-suu-tap-thiep-mau"
        className="scroll-mt-24 bg-[#F3EDE4] border-y border-[#A68256]/22 py-16 md:py-24"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#A68256]/22">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
                ✦ CURATED REAL-WEDDING SAMPLES
              </p>
              <h2 className="font-serif font-normal text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.15] text-[#1C1917]">
                Bộ Sưu Tập Thiệp Mẫu Bespoke
              </h2>
            </div>
            <p className="text-sm text-[#57534E] font-light leading-relaxed max-w-md">
              Chế tác từ chính kho ảnh cưới thực tế của PlusMoments trên 4 nền giấy mỹ thuật đặc trưng. Mở từng mẫu để tự tay bóc niêm phong sáp 3D.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-7">
            {(bespokeSamples.length > 0
              ? bespokeSamples.map((inv) => ({
                  id: inv.id,
                  slug: inv.slug,
                  groomName: inv.groomName,
                  brideName: inv.brideName,
                  coverImage: inv.coverImage || fallbackCoverImage,
                  tpl: resolveInvitationTemplate(inv.templateId),
                }))
              : fallbackThemeCards
            ).map((item) => {
              const { tpl } = item;
              const palette = tpl.palette;
              const groomInitial =
                (item.groomName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || 'M';
              const brideInitial =
                (item.brideName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || 'P';
              const monogram = `${groomInitial} & ${brideInitial}`;

              const experienceHref = item.slug
                ? `/thiep-cuoi/${item.slug}?to=Qu%C3%BD+Kh%C3%A1ch+Danh+D%E1%BB%B1`
                : `/thiep-cuoi/tao-moi?template=${tpl.id}`;
              const createWithThemeHref = `/thiep-cuoi/tao-moi?template=${tpl.id}`;

              const isNoirPhotobooth = tpl.id === 'noir-photobooth';

              return (
                <article
                  key={item.id}
                  className={`group flex flex-col h-full rounded-2xl overflow-hidden bg-[#FDFBF7] border transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isNoirPhotobooth
                      ? 'border-[#A68256] ring-1 ring-[#A68256]/45 shadow-[0_14px_38px_rgba(166,130,86,0.16)]'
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
                    {/* Fine-Art Theme Pill + Highlight Badge for Noir Photobooth */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5 mb-3">
                      <span
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] uppercase tracking-[0.16em] font-medium"
                        style={{
                          backgroundColor: `${palette.canvas}E6`,
                          color: palette.ink,
                          border: `1px solid ${palette.border}`,
                        }}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: palette.accent }}
                        />
                        <span>{tpl.name}</span>
                      </span>

                      {isNoirPhotobooth && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#A68256] text-[#FAF7F2] text-[9px] uppercase tracking-[0.14em] font-semibold shadow-sm">
                          <span>✦ MẪU MỚI • TƯƠNG TÁC ĐỘC BẢN</span>
                        </span>
                      )}
                    </div>

                    {/* Portrait-Safe Couple Photo (object-[50%_18%]) */}
                    <Link
                      href={experienceHref}
                      target={item.slug ? '_blank' : undefined}
                      rel={item.slug ? 'noopener noreferrer' : undefined}
                      aria-label={`Mở thiệp mẫu ${tpl.name} — ${item.groomName} & ${item.brideName}`}
                      className="relative block aspect-[4/4.6] w-full rounded-xl overflow-hidden"
                      style={{
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.surface,
                      }}
                    >
                      <img
                        src={item.coverImage}
                        alt={`Thiệp cưới mẫu ${tpl.name} — ${item.groomName} & ${item.brideName}`}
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
                      className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 z-10 w-12 h-12 rounded-full flex items-center justify-center font-serif text-xs font-semibold tracking-wider transition-transform duration-500 group-hover:scale-105"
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
                  <div className="p-5 pt-8 flex-1 flex flex-col">
                    <div className="text-center space-y-1.5">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-[#A68256] font-medium">
                        {tpl.vietnameseName}
                      </p>
                      <h3 className="font-serif text-xl sm:text-[22px] font-normal text-[#1C1917] leading-snug">
                        {item.groomName}{' '}
                        <span className="italic font-light text-[#A68256]">&amp;</span>{' '}
                        {item.brideName}
                      </h3>
                      <p className="text-xs text-[#57534E] font-light leading-relaxed line-clamp-2 pt-0.5">
                        {tpl.occasion}
                      </p>
                    </div>

                    <div className="mt-auto pt-5 flex flex-col gap-2.5">
                      <Link
                        href={experienceHref}
                        target={item.slug ? '_blank' : undefined}
                        rel={item.slug ? 'noopener noreferrer' : undefined}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-[0.15em] font-medium transition-colors duration-300"
                      >
                        <span>Mở Thiệp Trải Nghiệm Thật</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#D4B996]" aria-hidden="true" />
                      </Link>

                      <Link
                        href={createWithThemeHref}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/45 text-[#1C1917] text-[11px] uppercase tracking-[0.15em] font-medium transition-colors duration-300"
                      >
                        <span>Chọn Mẫu Này ✦</span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. 6 ĐẶC QUYỀN BESPOKE (MINIMAL 3x2 EDITORIAL GRID ON #FAF7F2)
      ===================================================================== */}
      <section className="py-20 md:py-28 bg-[#FAF7F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              ✦ 6 ĐẶC QUYỀN THIỆP CƯỚI BESPOKE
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
                  className="pt-6 border-t border-[#A68256]/28 space-y-3"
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
      <section className="bg-[#F3EDE4]/85 border-y border-[#A68256]/22 py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2.5">
              <p className="text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
                ✦ QUY TRÌNH TINH GỌN TRONG 3 PHÚT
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
                className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/22 p-7 space-y-3.5"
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
          <div className="rounded-2xl bg-[#F3EDE4] border border-[#A68256]/28 px-6 py-12 sm:px-12 sm:py-16 text-center space-y-5">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] font-medium text-[#A68256]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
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
                <span>Đặt Lịch Tư Vấn Chụp &amp; Thiệp Riêng ✦</span>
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
