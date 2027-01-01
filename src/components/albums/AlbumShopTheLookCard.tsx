'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ExternalLink, ShoppingBag } from 'lucide-react';
import {
  InlineDateAvailabilityWidget,
  type InlinePackageItem,
} from '@/components/calendar/InlineDateAvailabilityWidget';

export interface AlbumShopTheLookPackage extends InlinePackageItem {
  subtitle?: string | null;
}

interface AlbumShopTheLookCardProps {
  linkedPackage: AlbumShopTheLookPackage | null;
  albumTitle: string;
}

function formatVnd(amount: number): string {
  if (!amount || amount <= 0) return 'Liên hệ báo giá Bespoke';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))}đ`;
}

export function AlbumShopTheLookCard({
  linkedPackage,
  albumTitle,
}: AlbumShopTheLookCardProps) {
  if (!linkedPackage) {
    return (
      <section className="w-full overflow-x-clip rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-5 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#A68256]/18">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] font-medium text-[#A68256]">
              <span className="w-5 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>Kiểm Tra Lịch Ekip Thực Tế</span>
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917]">
              Bạn Yêu Thích Phong Cách Bộ Ảnh {albumTitle}?
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] font-light leading-relaxed max-w-2xl">
              Kiểm tra nhanh ngày cưới hoặc ngày chụp dự kiến còn ekip trống không và khám phá các gói dịch vụ phù hợp nhất tại PlusMoments.
            </p>
          </div>
          <Link
            href="/bang-gia"
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] uppercase tracking-[0.15em] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
          >
            <span>Khám Phá Bảng Giá</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <InlineDateAvailabilityWidget
          variant="album"
          packageItem={null}
          title="Kiểm Tra Suất Ekip Theo Ngày Dự Kiến"
          compact
        />
      </section>
    );
  }

  const hasPromo = Boolean(
    linkedPackage.originalPrice &&
      linkedPackage.price > 0 &&
      linkedPackage.originalPrice > linkedPackage.price
  );
  const discountPercent = hasPromo
    ? Math.round(
        (((linkedPackage.originalPrice as number) - linkedPackage.price) /
          (linkedPackage.originalPrice as number)) *
          100
      )
    : 0;

  return (
    <section className="w-full overflow-x-clip rounded-2xl bg-[#FDFBF7] border border-[#A68256]/28 p-5 sm:p-8 space-y-6">
      {/* Header */}
      <div className="space-y-1.5 pb-4 border-b border-[#A68256]/18">
        <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] font-medium text-[#A68256]">
          <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Shop The Look • Gói Dịch Vụ Thực Hiện Bộ Ảnh Này</span>
        </span>
        <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917] leading-snug">
          Đặt Đúng Gói Dịch Vụ &amp; Giữ Ngày Ekip Ngay
        </h2>
      </div>

      {/* 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Real Package Info from PostgreSQL */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-start gap-4">
            {linkedPackage.coverImage && (
              <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20 shrink-0">
                <img
                  src={linkedPackage.coverImage}
                  alt={linkedPackage.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-[50%_18%]"
                />
              </div>
            )}
            <div className="space-y-1.5 min-w-0 flex-1">
              {linkedPackage.category && (
                <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-[#A68256]">
                  {linkedPackage.category}
                </span>
              )}
              <h3 className="font-serif text-lg sm:text-2xl font-normal text-[#1C1917] leading-snug">
                {linkedPackage.name}
              </h3>

              {/* Price block strictly from DB */}
              <div className="pt-1 flex flex-wrap items-baseline gap-2">
                <span className="font-serif text-xl sm:text-2xl font-medium text-[#8C6D46]">
                  {formatVnd(linkedPackage.price)}
                </span>
                {hasPromo && linkedPackage.originalPrice && (
                  <>
                    <span className="text-xs font-mono text-[#A8A29E] line-through">
                      {formatVnd(linkedPackage.originalPrice)}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] font-mono font-semibold">
                      -{discountPercent}%
                    </span>
                  </>
                )}
              </div>
              {linkedPackage.price > 0 && (
                <span className="block text-[11px] text-[#78716C]">
                  / {linkedPackage.unit || 'trọn gói'}
                </span>
              )}
            </div>
          </div>

          {linkedPackage.subtitle && (
            <p className="text-xs sm:text-sm text-[#57534E] font-light leading-relaxed">
              {linkedPackage.subtitle}
            </p>
          )}

          <div className="pt-1">
            <Link
              href={`/bang-gia/${linkedPackage.slug}`}
              className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/40 text-[#1C1917] text-[11px] uppercase tracking-[0.15em] font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Xem chi tiết gói</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#8C6D46]" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Right: Embedded Real-Time Slot Checker */}
        <div className="lg:col-span-7">
          <InlineDateAvailabilityWidget
            variant="album"
            packageItem={linkedPackage}
            title="Kiểm Tra Ngày Trống & Đặt Giữ Suất Ngay"
            compact
          />
        </div>
      </div>
    </section>
  );
}
