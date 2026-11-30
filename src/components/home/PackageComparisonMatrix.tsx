'use client';

import React, { useState, useMemo } from 'react';
import { Sparkles, ChevronDown, ChevronUp, ArrowRight, Check } from 'lucide-react';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import { extractPackageInclusions, extractPackageHighlights } from '@/lib/package-features';

interface PackageComparisonMatrixProps {
  packages: PricingPackageData[];
  onConsult: (pkg: PricingPackageData) => void;
  darkTheme?: boolean;
}

interface ComparisonDimension {
  title: string;
  category: string;
  keywords: string[];
}

const COMPARISON_DIMENSIONS: ComparisonDimension[] = [
  {
    title: 'Nhiếp ảnh gia & Ekip chụp',
    category: 'NHÂN SỰ & THIẾT BỊ',
    keywords: ['máy chụp', 'nhiếp ảnh', 'thợ chụp', 'photographer', 'ekip', 'nhân sự'],
  },
  {
    title: 'Quay phim phóng sự cưới Cinematic',
    category: 'NHÂN SỰ & THIẾT BỊ',
    keywords: ['máy quay', 'quay phim', 'videographer', 'cinematic', 'phim cưới', 'video'],
  },
  {
    title: 'Quay Flycam trên không (Không gian tiệc/ngoại cảnh)',
    category: 'NHÂN SỰ & THIẾT BỊ',
    keywords: ['flycam', 'drone', 'trên không'],
  },
  {
    title: 'Photobook / Album mỹ thuật cao cấp',
    category: 'SẢN PHẨM BÀN GIAO',
    keywords: ['photobook', 'album', 'sách ảnh', 'mỹ thuật'],
  },
  {
    title: 'Ảnh cổng chào tiệc lớn (Pha lê / Khung gỗ)',
    category: 'SẢN PHẨM BÀN GIAO',
    keywords: ['ảnh cổng', 'pha lê', 'khung gỗ', 'ảnh phóng', 'ảnh ép gỗ', 'khung hình'],
  },
  {
    title: 'Trang phục cưới (Váy thiết kế & Vest chú rể)',
    category: 'DỊCH VỤ ĐI KÈM',
    keywords: ['trang phục', 'váy cưới', 'vest', 'soiree', 'áo dài'],
  },
  {
    title: 'Layout Makeup & Làm tóc cô dâu chuyên nghiệp',
    category: 'DỊCH VỤ ĐI KÈM',
    keywords: ['makeup', 'làm tóc', 'trang điểm', 'dặm phấn'],
  },
  {
    title: 'Bàn giao 100% file gốc chất lượng cao trong 24h',
    category: 'DỊCH VỤ ĐI KÈM',
    keywords: ['file gốc', '24h', 'bàn giao file', 'link drive'],
  },
  {
    title: 'Thời gian & Địa điểm chụp không giới hạn áp lực',
    category: 'DỊCH VỤ ĐI KÈM',
    keywords: ['thời gian', 'địa điểm', 'bối cảnh', 'nửa ngày', 'cả ngày', 'buổi lễ'],
  },
  {
    title: 'Xe đưa đón & Hỗ trợ hậu cần nội thành',
    category: 'DỊCH VỤ ĐI KÈM',
    keywords: ['xe đưa đón', 'di chuyển', 'hậu cần'],
  },
];

export function PackageComparisonMatrix({
  packages,
  onConsult,
  darkTheme = false,
}: PackageComparisonMatrixProps) {
  const [isOpen, setIsOpen] = useState(true);

  // Trích xuất toàn bộ quyền lợi của từng gói
  const packageItemsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    packages.forEach((pkg) => {
      const h = extractPackageHighlights(pkg);
      const inc = extractPackageInclusions(pkg);
      const list: string[] = [];
      const add = (s: string) => {
        if (!s) return;
        const trimmed = s.trim();
        if (trimmed && !list.includes(trimmed)) list.push(trimmed);
      };
      h.forEach(add);
      inc.forEach(add);
      map.set(pkg.id, list);
    });
    return map;
  }, [packages]);

  // Kiểm tra gói có khớp tiêu chí không và trả về chi tiết nếu có
  const checkPackageMatch = (pkgId: string, dim: ComparisonDimension): { matched: boolean; detail?: string } => {
    const items = packageItemsMap.get(pkgId) || [];
    for (const item of items) {
      const lower = item.toLowerCase();
      if (dim.keywords.some((kw) => lower.includes(kw))) {
        return { matched: true, detail: item };
      }
    }
    return { matched: false };
  };

  return (
    <div className="w-full rounded-3xl overflow-hidden border border-[#E8E2D9] bg-[#FAF8F5] shadow-sm">
      {/* HEADER / TOGGLE BAR */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="px-6 py-5 sm:px-8 flex items-center justify-between cursor-pointer select-none bg-[#F5F2EB] hover:bg-[#EFEAE2] transition-colors border-b border-[#E8E2D9]"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#E5C99B]/40 text-[#8C6D46] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#8C6D46]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] tracking-[0.2em] uppercase font-bold text-[#8C6D46]">
                SO SÁNH MINH BẠCH
              </span>
            </div>
            <h3 className="font-serif text-lg sm:text-xl text-[#1C1917] font-medium leading-snug">
              Bảng Đối Chiếu Quyền Lợi Các Gói Dịch Vụ
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-[#78716C]">
          <span className="hidden sm:inline">{isOpen ? 'Thu gọn bảng' : 'Mở rộng đối chiếu'}</span>
          <div className="w-8 h-8 rounded-full bg-white border border-[#E8E2D9] flex items-center justify-center text-[#1C1917] shadow-2xs">
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>
      </div>

      {/* MATRIX TABLE */}
      {isOpen && (
        <div className="p-4 sm:p-6 lg:p-8 space-y-4">
          {/* Mobile Swipe Hint */}
          <div className="md:hidden flex items-center justify-center gap-1.5 text-xs text-stone-500 font-light mb-2">
            <span>👈 Vuốt ngang để so sánh chi tiết các gói 👉</span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white shadow-2xs">
            <table className="w-full border-collapse text-left text-xs sm:text-sm min-w-[640px]">
              {/* TABLE HEADER (PACKAGE COLUMNS) */}
              <thead>
                <tr className="border-b border-[#E8E2D9] bg-[#FAF8F5]">
                  <th className="p-4 sm:p-5 font-serif text-sm sm:text-base font-semibold text-[#1C1917] sticky left-0 bg-[#FAF8F5] z-20 shadow-[2px_0_5px_rgba(0,0,0,0.03)] w-[260px] sm:w-[320px]">
                    Hạng Mục Quyền Lợi & Bàn Giao
                  </th>
                  {packages.map((pkg, idx) => (
                    <th
                      key={pkg.id}
                      className={`p-4 sm:p-5 text-center font-serif text-sm sm:text-base font-semibold transition-colors ${
                        pkg.isFeatured || pkg.isPopular || idx === 1
                          ? 'bg-[#FDFBF7] text-[#8C6D46] border-x border-[#E5C99B]/60'
                          : 'text-[#1C1917]'
                      }`}
                    >
                      <div className="space-y-1">
                        <span className="text-[9px] tracking-widest uppercase font-mono font-bold text-stone-500 block">
                          TIER 0{idx + 1}
                        </span>
                        <span className="font-serif text-base sm:text-lg block tracking-wide">
                          {pkg.name}
                        </span>
                        {(pkg.isFeatured || pkg.isPopular || idx === 1) && (
                          <span className="inline-block px-2 py-0.5 rounded-full text-[8px] uppercase tracking-wider font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            Signature
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              {/* TABLE BODY (DIMENSIONS ROWS) */}
              <tbody className="divide-y divide-[#EFEAE2]">
                {COMPARISON_DIMENSIONS.map((dim, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="hover:bg-[#FAF8F5]/80 transition-colors group"
                  >
                    {/* Sticky Dimension Name Column */}
                    <td className="p-3.5 sm:p-4 text-[#1C1917] font-medium sticky left-0 bg-white group-hover:bg-[#FAF8F5] transition-colors z-10 shadow-[2px_0_5px_rgba(0,0,0,0.03)]">
                      <div className="flex items-center gap-2">
                        <span className="text-[#A68256] text-xs">✦</span>
                        <span>{dim.title}</span>
                      </div>
                    </td>

                    {/* Package Values */}
                    {packages.map((pkg, colIdx) => {
                      const { matched, detail } = checkPackageMatch(pkg.id, dim);
                      const isHighlighted = pkg.isFeatured || pkg.isPopular || colIdx === 1;

                      return (
                        <td
                          key={pkg.id}
                          className={`p-3.5 sm:p-4 text-center align-middle transition-colors ${
                            isHighlighted ? 'bg-[#FDFBF7]/60 border-x border-[#E5C99B]/40' : ''
                          }`}
                        >
                          {matched ? (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <span className="w-6 h-6 rounded-full bg-amber-100/80 text-[#8C6D46] flex items-center justify-center font-bold text-xs shadow-2xs">
                                ✦
                              </span>
                              {detail && detail.length <= 40 && detail !== dim.title && (
                                <span className="text-[10px] sm:text-[11px] text-[#575049] leading-tight font-light max-w-[160px]">
                                  {detail}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-stone-300 font-light text-base select-none">
                              —
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* BOTTOM ACTION ROW */}
                <tr className="bg-[#FAF8F5] border-t-2 border-[#E8E2D9]">
                  <td className="p-4 sm:p-5 font-medium text-[#78716C] sticky left-0 bg-[#FAF8F5] z-10 shadow-[2px_0_5px_rgba(0,0,0,0.03)] text-xs uppercase tracking-wider">
                    Nhận Báo Giá Chi Tiết
                  </td>
                  {packages.map((pkg, idx) => (
                    <td
                      key={pkg.id}
                      className={`p-4 sm:p-5 text-center ${
                        pkg.isFeatured || pkg.isPopular || idx === 1
                          ? 'bg-[#FDFBF7] border-x border-[#E5C99B]/60'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onConsult(pkg)}
                        className={`w-full py-2.5 px-3 rounded-xl text-xs uppercase tracking-wider font-semibold transition-all shadow-xs cursor-pointer active:scale-95 ${
                          pkg.isFeatured || pkg.isPopular || idx === 1
                            ? 'bg-[#B38A4E] hover:bg-[#8C6430] text-white shadow-md'
                            : 'bg-[#231F1D] hover:bg-[#8C6D46] text-white'
                        }`}
                      >
                        Tư Vấn Gói
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default PackageComparisonMatrix;
