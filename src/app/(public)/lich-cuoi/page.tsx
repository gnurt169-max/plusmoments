import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, Sparkles } from 'lucide-react';
import { getTodayVietnamParts } from '@/lib/wedding-calendar';
import {
  getCalendarConceptPhotos,
  getWeddingCalendarMonthData,
} from '@/lib/wedding-calendar-server';
import { getCachedSystemSettings } from '@/lib/cached-queries';
import { BreadcrumbJsonLd } from '@/components/seo/JsonLdSchema';
import { WeddingDemandCalendar } from '@/components/calendar/WeddingDemandCalendar';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCachedSystemSettings();
  const baseUrl = settings.canonicalBaseUrl?.replace(/\/+$/, '') || 'https://plusmoments.vn';

  return {
    title: 'Lịch Đỏ – Lịch Xanh: Tra Cứu Ngày Đẹp & Lịch Chụp Ảnh Cưới | PlusMoments',
    description:
      'Tra cứu ngày Hoàng Đạo cưới hỏi, Âm lịch Việt Nam và mức độ nhu cầu Ekip chụp ảnh cưới (Lịch Đỏ – Lịch Cam – Lịch Xanh) tại PlusMoments Studio TP. Hồ Chí Minh.',
    alternates: {
      canonical: `${baseUrl}/lich-cuoi`,
    },
    openGraph: {
      title: 'Lịch Đỏ – Lịch Xanh: Tra Cứu Ngày Đẹp & Lịch Chụp Ảnh Cưới | PlusMoments',
      description:
        'Xem ngay ngày đại cát cao điểm, ngày đẹp cuối tuần và ngày thoáng lý tưởng chụp Pre-wedding để giữ trọn Ekip chủ lực của PlusMoments.',
      url: `${baseUrl}/lich-cuoi`,
      siteName: 'PlusMoments Wedding Pictures & Films',
      locale: 'vi_VN',
      type: 'website',
    },
  };
}

export default async function WeddingCalendarPublicPage() {
  const today = getTodayVietnamParts();
  const [settings, initialCalendarData, conceptPhotos] = await Promise.all([
    getCachedSystemSettings(),
    getWeddingCalendarMonthData({
      year: today.year,
      month: today.month,
      includeAdminDetails: false,
    }),
    getCalendarConceptPhotos(),
  ]);

  const baseUrl = settings.canonicalBaseUrl?.replace(/\/+$/, '') || 'https://plusmoments.vn';

  const planningTips = [
    {
      num: '01',
      badge: 'Lịch Đỏ — Giữ Ekip Sớm 1–3 Tháng',
      color: 'text-[#9B2C2C]',
      title: 'Tổ Chức Lễ Gia Tiên & Phóng Sự Cưới Ngày Đại Cát',
      desc: 'Các ngày Hoàng Đạo mùa cưới (Tháng 9 – Tháng 3 Âm lịch) và ngày số đẹp (10/10, 11/11, 12/12) thường kín Ekip ảnh + quay rất nhanh. Hãy khóa lịch ngay khi hai gia đình thống nhất ngày lành.',
    },
    {
      num: '02',
      badge: 'Lịch Xanh — Đặc Quyền Riêng Tư',
      color: 'text-[#2F6F5E]',
      title: 'Chụp Pre-Wedding Thoáng Đãng Không Đông Đúc',
      desc: 'Chọn ngày Lịch Xanh trong tuần để chụp Pre-wedding tại Studio Hàn Quốc, phim trường hoặc Đà Lạt giúp hai bạn thong thả đón ánh nắng vàng đẹp nhất mà không phải chờ đợi góc máy.',
    },
    {
      num: '03',
      badge: 'Lịch Cam — Linh Hoạt Cuối Tuần',
      color: 'text-[#B7791F]',
      title: 'Cân Bằng Thời Gian Công Việc & Lịch Hôn Lễ',
      desc: 'Thứ 7, Chủ Nhật và dịp lễ là lựa chọn thuận tiện cho các cặp đôi bận rộn. Liên hệ PlusMoments trước 3–4 tuần để được sắp xếp trọn bộ Ekip Ảnh, Makeup và Stylist đồng hành.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pt-28 sm:pt-32 pb-24">
      <BreadcrumbJsonLd
        items={[
          { name: 'Trang chủ', item: baseUrl },
          { name: 'Lịch Đỏ – Lịch Xanh Mùa Cưới', item: `${baseUrl}/lich-cuoi` },
        ]}
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 space-y-16">
        {/* Editorial Masthead */}
        <header className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
            <span>✦ WEDDING DEMAND &amp; AUSPICIOUS CALENDAR</span>
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
          </div>
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.4rem] font-normal leading-[1.12] tracking-tight text-[#1C1917]">
            Lịch Đỏ – Lịch Xanh{' '}
            <em className="italic font-normal text-[#A68256]">Mùa Cưới PlusMoments</em>
          </h1>
          <p className="text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.78] max-w-[62ch] mx-auto">
            Công cụ tra cứu ngày Âm lịch Việt Nam, ngày Hoàng Đạo cưới hỏi và tình trạng Ekip thực tế — giúp hai bạn chủ động giữ ngày đẹp cho Lễ Thành Hôn và chọn ngày thoáng cho bộ ảnh Pre-wedding.
          </p>
        </header>

        {/* Double Editorial Rule */}
        <div className="space-y-[3px]" aria-hidden="true">
          <div className="h-px w-full bg-[#A68256]/35" />
          <div className="h-px w-full bg-[#A68256]/15" />
        </div>

        {/* Interactive Red/Green Calendar */}
        <WeddingDemandCalendar
          initialData={initialCalendarData}
          conceptPhotos={conceptPhotos}
        />

        {/* Editorial Planning Guide */}
        <section className="pt-8 border-t border-[#A68256]/20 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
              ✦ CẨM NANG CHỌN NGÀY CHỤP &amp; CƯỚI
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917]">
              Kết Hợp Lịch Đỏ &amp; Lịch Xanh Để Trọn Vẹn Cảm Xúc
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {planningTips.map((tip) => (
              <div
                key={tip.num}
                className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/22 p-7 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg text-[#A68256]">{tip.num}</span>
                  <span className={`text-[10px] uppercase tracking-[0.16em] font-semibold ${tip.color}`}>
                    {tip.badge}
                  </span>
                </div>
                <h3 className="font-serif text-xl font-normal text-[#1C1917] leading-snug">
                  {tip.title}
                </h3>
                <p className="text-sm text-[#57534E] font-light leading-relaxed">
                  {tip.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom Conversion Strip */}
        <section className="rounded-2xl bg-[#F3EDE4] border border-[#A68256]/28 p-8 sm:p-12 text-center space-y-5">
          <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>BESPOKE STUDIO CONCIERGE</span>
          </span>
          <h2 className="font-serif text-2xl sm:text-4xl font-normal text-[#1C1917] max-w-2xl mx-auto leading-tight">
            Đã Chọn Được Ngày Đẹp? Hãy Khóa Trọn Ekip PlusMoments Ngay Hôm Nay
          </h2>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <Link
              href="/bang-gia"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full border border-[#A68256]/60 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] hover:border-[#1C1917] transition-all text-xs uppercase tracking-[0.18em] font-medium"
            >
              <span>Xem Các Gói Dịch Vụ</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/lien-he"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] transition-colors text-xs uppercase tracking-[0.18em] font-medium"
            >
              <span>Đặt Lịch Tư Vấn Riêng ✦</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
