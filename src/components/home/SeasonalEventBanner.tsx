'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles, Clock, Ticket, Copy, Check, ArrowRight } from 'lucide-react';

export interface ActiveSeasonalVoucher {
  code: string;
  description: string | null;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  endDate: string;
}

interface SeasonalEventBannerProps {
  voucher?: ActiveSeasonalVoucher | null;
}

export function SeasonalEventBanner({ voucher }: SeasonalEventBannerProps) {
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    const targetMs = voucher?.endDate
      ? new Date(voucher.endDate).getTime()
      : Date.now() + 7 * 24 * 60 * 60 * 1000;

    const updateTimer = () => {
      const diff = Math.max(0, targetMs - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);
      setTimeLeft({ days, hours, mins, secs });
    };

    updateTimer();
    const timer = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(timer);
  }, [voucher?.endDate]);

  if (!voucher) return null;

  const badgeText =
    voucher.discountType === 'PERCENT'
      ? `-${voucher.discountValue}%`
      : `-${new Intl.NumberFormat('vi-VN').format(voucher.discountValue)}đ`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(voucher.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
      <div className="rounded-2xl bg-[#1C1917] text-[#FAF7F2] border border-[#A68256]/40 p-6 sm:p-8 lg:p-10 relative overflow-hidden shadow-[0_20px_50px_rgba(28,25,23,0.16)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#A68256]/15 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#A68256]/20 border border-[#D4B996]/40 text-[#E5C99B] text-[10px] font-mono uppercase tracking-[0.2em]">
              <Sparkles className="w-3 h-3" />
              <span>SỰ KIỆN MÙA CƯỚI • FLASH SHOWCASE {badgeText}</span>
            </div>

            <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#FAF7F2] leading-snug">
              Đặc Quyền Đặt Lịch Trực Tuyến Mùa Cưới 2026
            </h3>
            <p className="text-xs sm:text-sm text-[#D6D3D1] font-light leading-relaxed max-w-xl">
              {voucher.description ||
                'Áp dụng trực tiếp khi đặt gói dịch vụ cưới qua Giỏ Dịch Vụ trực tuyến trên plusmoments.vn.'}
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-4">
            {/* Countdown */}
            <div className="flex items-center gap-2 text-xs font-mono">
              <Clock className="w-4 h-4 text-[#D4B996] shrink-0" />
              {[
                { val: timeLeft.days, label: 'NGÀY' },
                { val: timeLeft.hours, label: 'GIỜ' },
                { val: timeLeft.mins, label: 'PHÚT' },
                { val: timeLeft.secs, label: 'GIÂY' },
              ].map((u) => (
                <div
                  key={u.label}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/15 text-center min-w-[48px]"
                >
                  <div className="text-sm font-semibold text-[#E5C99B]">
                    {String(u.val).padStart(2, '0')}
                  </div>
                  <div className="text-[9px] text-stone-400">{u.label}</div>
                </div>
              ))}
            </div>

            {/* Voucher Copy + CTA */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopy}
                className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-[#D4B996]/45 text-[#FAF7F2] text-xs font-mono inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Ticket className="w-3.5 h-3.5 text-[#D4B996]" />
                <span>{voucher.code}</span>
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-stone-300" />
                )}
              </button>

              <Link
                href="/bang-gia"
                className="px-5 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Chọn Gói Ngay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
