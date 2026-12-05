'use client';

import React, { useState } from 'react';
import { Sparkles, CalendarCheck2 } from 'lucide-react';
import {
  WeddingDemandCalendar,
  type CalendarConceptPhotosProp,
} from '@/components/calendar/WeddingDemandCalendar';
import { ConsultationForm } from '@/components/home/ConsultationForm';
import type {
  WeddingCalendarDay,
  WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

interface ContactCalendarSectionProps {
  initialCalendarData: WeddingCalendarMonthSummary;
  conceptPhotos?: CalendarConceptPhotosProp;
  studioLocationsSlot: React.ReactNode;
}

export function ContactCalendarSection({
  initialCalendarData,
  conceptPhotos,
  studioLocationsSlot,
}: ContactCalendarSectionProps) {
  const [selectedHoldDate, setSelectedHoldDate] = useState<string>('');
  const [selectedLunarHint, setSelectedLunarHint] = useState<string>('');

  const handleSelectHoldDate = (day: WeddingCalendarDay) => {
    setSelectedHoldDate(day.displayDate);
    setSelectedLunarHint(day.lunar.fullLabel);

    const formEl = document.getElementById('form-tu-van');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="space-y-16">
      {/* 1. TRA CỨU LỊCH ĐỎ - LỊCH XANH TRƯỚC KHI ĐẶT LỊCH */}
      <WeddingDemandCalendar
        initialData={initialCalendarData}
        conceptPhotos={conceptPhotos}
        onSelectHoldDate={handleSelectHoldDate}
        title="Tra Cứu Ngày Đẹp & Lịch Ekip Trước Khi Đặt Lịch"
        subtitle="Chọn ngày cưới hoặc ngày chụp dự kiến để xem ngày Âm lịch, mức độ nhu cầu (Lịch Đỏ / Lịch Xanh) và điền tự động vào biểu mẫu giữ lịch bên dưới."
      />

      {/* 2. ĐỊA CHỈ STUDIO + BIỂU MẪU ĐĂNG KÝ TƯ VẤN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start pt-4 border-t border-[#A68256]/20">
        <div className="lg:col-span-5 space-y-6">{studioLocationsSlot}</div>

        <div
          id="form-tu-van"
          className="scroll-mt-28 lg:col-span-7 bg-[#FDFBF7] p-7 sm:p-10 rounded-3xl border border-[#A68256]/25 shadow-luxury"
        >
          <div className="space-y-2 mb-7">
            <div className="inline-flex items-center gap-1.5 text-[#A68256] text-xs uppercase tracking-[0.2em] font-semibold">
              <Sparkles className="w-4 h-4" />
              <span>Đăng Ký Tư Vấn Trực Tiếp</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917]">
              Gửi Yêu Cầu Cho PlusMoments
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] font-light">
              Chúng tôi sẽ phản hồi kèm thông tin lịch Ekip và báo giá chi tiết trong vòng 15 phút.
            </p>

            {selectedHoldDate && (
              <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F3EDE4] border border-[#A68256]/35 text-xs text-[#1C1917]">
                <CalendarCheck2 className="w-4 h-4 text-[#A68256] shrink-0" />
                <span>
                  Đã chọn giữ lịch ngày <strong>{selectedHoldDate}</strong>
                  {selectedLunarHint ? ` (${selectedLunarHint})` : ''}
                </span>
              </div>
            )}
          </div>

          <ConsultationForm
            defaultWeddingDate={selectedHoldDate}
            source="lien_he_calendar"
          />
        </div>
      </div>
    </div>
  );
}

export default ContactCalendarSection;
