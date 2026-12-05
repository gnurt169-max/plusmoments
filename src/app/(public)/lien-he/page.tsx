import React from 'react';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { getSystemSettings } from '@/lib/settings';
import { getTodayVietnamParts } from '@/lib/wedding-calendar';
import {
  getCalendarConceptPhotos,
  getWeddingCalendarMonthData,
} from '@/lib/wedding-calendar-server';
import { ContactCalendarSection } from '@/components/contact/ContactCalendarSection';
import { EditorialReveal } from '@/components/ui/EditorialReveal';
import { MapPin, Phone, Mail, Clock, Building, ExternalLink } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Liên Hệ Studio & Tra Cứu Lịch Cưới | PlusMoments Wedding',
  description:
    'Tra cứu Lịch Đỏ – Lịch Xanh ngày đẹp cưới hỏi, kiểm tra lịch Ekip chụp ảnh cưới và đặt lịch ghé thăm PlusMoments Studio tại TP. Hồ Chí Minh.',
  alternates: {
    canonical: 'https://plusmoments.vn/lien-he',
  },
  openGraph: {
    title: 'Liên Hệ Studio & Tra Cứu Lịch Cưới | PlusMoments Wedding',
    description:
      'Tra cứu Lịch Đỏ – Lịch Xanh ngày đẹp cưới hỏi, kiểm tra lịch Ekip chụp ảnh cưới và đặt lịch ghé thăm PlusMoments Studio tại TP. Hồ Chí Minh.',
    url: 'https://plusmoments.vn/lien-he',
    siteName: 'PlusMoments Wedding Pictures & Films',
    locale: 'vi_VN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Liên Hệ Studio & Tra Cứu Lịch Cưới | PlusMoments Wedding',
    description:
      'Tra cứu Lịch Đỏ – Lịch Xanh ngày đẹp cưới hỏi, kiểm tra lịch Ekip chụp ảnh cưới và đặt lịch ghé thăm PlusMoments Studio tại TP. Hồ Chí Minh.',
  },
};

export default async function ContactPage() {
  const today = getTodayVietnamParts();
  const [settings, locations, initialCalendarData, conceptPhotos] = await Promise.all([
    getSystemSettings(),
    prisma.studioLocation
      .findMany({
        where: { published: true },
        orderBy: { orderIndex: 'asc' },
      })
      .catch(() => []),
    getWeddingCalendarMonthData({
      year: today.year,
      month: today.month,
      includeAdminDetails: false,
    }),
    getCalendarConceptPhotos(),
  ]);

  const studioLocationsSlot = (
    <>
      {locations.length > 0 ? (
        locations.map((loc, idx) => (
          <EditorialReveal
            key={loc.id}
            delay={idx * 90}
            className="bg-[#FDFBF7] p-7 rounded-3xl border border-[#A68256]/25 shadow-luxury space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#A68256]/15 pb-3">
              <div className="flex items-center gap-2">
                <Building className="w-4 h-4 text-[#A68256] shrink-0" />
                <h2 className="font-serif text-lg font-medium text-[#1C1917]">
                  {loc.name}
                </h2>
              </div>
              {loc.isHeadquarter && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#F3EDE4] text-[#856740] border border-[#A68256]/25">
                  Trụ Sở Chính
                </span>
              )}
            </div>

            <div className="space-y-3.5 text-xs text-[#57534E]">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" />
                <p className="font-light leading-relaxed">{loc.address}</p>
              </div>

              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#A68256] shrink-0" />
                <a
                  href={`tel:${loc.hotline}`}
                  className="font-mono font-medium text-[#856740] hover:underline"
                >
                  {loc.hotlineDisplay}
                </a>
              </div>

              {loc.email && (
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#A68256] shrink-0" />
                  <a href={`mailto:${loc.email}`} className="text-[#57534E] hover:underline">
                    {loc.email}
                  </a>
                </div>
              )}

              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-[#A68256] shrink-0" />
                <span className="text-[#78716C]">{loc.openingHours}</span>
              </div>

              {loc.googleMapsUrl && (
                <div className="pt-2">
                  <a
                    href={loc.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#856740] font-medium hover:text-[#1C1917] transition-colors"
                  >
                    <span>Xem chỉ đường trên Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </EditorialReveal>
        ))
      ) : (
        <EditorialReveal className="bg-[#FDFBF7] p-8 rounded-3xl border border-[#A68256]/25 shadow-luxury space-y-5">
          <h2 className="font-serif text-2xl font-normal text-[#1C1917]">
            PlusMoments Studio
          </h2>
          <div className="space-y-4 text-xs text-[#57534E]">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" />
              <p className="font-light">{settings.studioAddress}</p>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#A68256] shrink-0" />
              <a href={`tel:${settings.hotline}`} className="font-mono font-medium text-[#856740]">
                {settings.hotlineDisplay}
              </a>
            </div>
          </div>
        </EditorialReveal>
      )}

      {/* Quick Chat Support */}
      <EditorialReveal
        delay={(locations.length || 1) * 90}
        className="bg-[#F3EDE4]/85 border border-[#A68256]/25 rounded-3xl p-6 flex items-center justify-between gap-4"
      >
        <div>
          <p className="font-serif text-base font-normal text-[#1C1917]">
            Chat Tư Vấn Ngay Qua Zalo
          </p>
          <p className="text-xs text-[#57534E] font-light mt-0.5">
            Phản hồi kiểm tra lịch Ekip &amp; gửi catalog trong 5 phút.
          </p>
        </div>
        <a
          href={settings.zaloUrl || `https://zalo.me/${(settings.hotline || '0901577993').replace(/[^0-9]/g, '')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 px-5 py-2.5 bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] rounded-full text-xs uppercase tracking-[0.14em] font-medium transition-colors"
        >
          Chat Zalo
        </a>
      </EditorialReveal>
    </>
  );

  return (
    <div className="pt-28 sm:pt-32 pb-24 max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 space-y-14">
      <EditorialReveal className="text-center max-w-2xl mx-auto space-y-3">
        <p className="text-[11px] uppercase tracking-[0.24em] text-[#A68256] font-medium">
          ✦ GHÉ THĂM STUDIO &amp; ĐẶT LỊCH EKIP
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-normal text-[#1C1917] leading-[1.15]">
          Liên Hệ &amp; <em className="italic text-[#A68256]">Đặt Lịch Hẹn</em>
        </h1>
        <p className="text-sm text-[#57534E] font-light leading-relaxed">
          Tra cứu nhanh ngày đẹp cưới hỏi, kiểm tra tình trạng Ekip PlusMoments và đặt lịch ghé thăm studio để cùng nhau lên ý tưởng cho ngày trọng đại.
        </p>
      </EditorialReveal>

      <ContactCalendarSection
        initialCalendarData={initialCalendarData}
        conceptPhotos={conceptPhotos}
        studioLocationsSlot={studioLocationsSlot}
      />
    </div>
  );
}
