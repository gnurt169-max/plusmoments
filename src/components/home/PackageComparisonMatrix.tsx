'use client';

import React, { useState, useMemo } from 'react';
import { Sparkles, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import { extractPackageInclusions, extractPackageHighlights } from '@/lib/package-features';

interface PackageComparisonMatrixProps {
  packages: PricingPackageData[];
  onConsult: (pkg: PricingPackageData) => void;
  darkTheme?: boolean;
}

// Hàm chuẩn hóa chuỗi để so sánh
function normalizeFeature(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/^[-•*✦✓]\s*/, '')
    .replace(/\s+/g, ' ');
}

// Hàm tính độ tương đồng hoặc khớp giữa quyền lợi trong gói và feature mục tiêu
function isFeatureMatching(item: string, targetFeature: string): boolean {
  const normItem = normalizeFeature(item);
  const normTarget = normalizeFeature(targetFeature);

  if (normItem === normTarget) return true;
  if (normItem.includes(normTarget) || normTarget.includes(normItem)) return true;

  // So sánh theo các token từ khóa quan trọng nếu cả 2 chuỗi đều dài
  const itemTokens = normItem.split(/[\s,;()+-]+/).filter((w) => w.length >= 3);
  const targetTokens = normTarget.split(/[\s,;()+-]+/).filter((w) => w.length >= 3);
  if (itemTokens.length >= 2 && targetTokens.length >= 2) {
    const commonTokens = itemTokens.filter((tok) => targetTokens.includes(tok));
    if (commonTokens.length >= Math.min(itemTokens.length, targetTokens.length) * 0.75) {
      return true;
    }
  }

  return false;
}

export function PackageComparisonMatrix({
  packages,
  onConsult,
  darkTheme = false,
}: PackageComparisonMatrixProps) {
  // Mặc định thu gọn theo yêu cầu để trang chủ gọn gàng
  const [isOpen, setIsOpen] = useState(false);

  // 1. Trích xuất toàn bộ quyền lợi (highlights + inclusions) thật của từng gói
  const packageItemsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    packages.forEach((pkg) => {
      const h = extractPackageHighlights(pkg);
      const inc = extractPackageInclusions(pkg);
      const list: string[] = [];
      const add = (s: string) => {
        if (!s || typeof s !== 'string') return;
        const trimmed = s.trim().replace(/^[-•*✦✓]\s*/, '');
        if (trimmed && !list.some((existing) => normalizeFeature(existing) === normalizeFeature(trimmed))) {
          list.push(trimmed);
        }
      };
      h.forEach(add);
      inc.forEach(add);
      map.set(pkg.id, list);
    });
    return map;
  }, [packages]);

  // 2. Tự động sinh danh sách allRealFeatures từ chính dữ liệu thật của các gói
  const dynamicFeatures = useMemo(() => {
    const uniqueFeatures: { title: string; count: number; firstPackageIdx: number }[] = [];

    packages.forEach((pkg, pkgIdx) => {
      const items = packageItemsMap.get(pkg.id) || [];
      items.forEach((item) => {
        const norm = normalizeFeature(item);
        if (!norm) return;

        // Tìm xem đã có feature nào gần tương tự chưa
        const existingIdx = uniqueFeatures.findIndex((f) => {
          const normF = normalizeFeature(f.title);
          return normF === norm || isFeatureMatching(f.title, item);
        });

        if (existingIdx >= 0) {
          uniqueFeatures[existingIdx].count += 1;
        } else {
          uniqueFeatures.push({
            title: item,
            count: 1,
            firstPackageIdx: pkgIdx,
          });
        }
      });
    });

    // Sắp xếp thông minh:
    // - Các hạng mục xuất hiện ở nhiều gói (nền tảng) lên trên (count cao hơn)
    // - Với các hạng mục cùng số gói, ưu tiên theo thứ tự xuất hiện của gói từ trái sang phải
    return uniqueFeatures.sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count; // Ưu tiên các hạng mục phổ biến lên đầu
      }
      return a.firstPackageIdx - b.firstPackageIdx;
    });
  }, [packages, packageItemsMap]);

  // Kiểm tra gói có hạng mục đó hay không
  const checkPackageHasFeature = (pkgId: string, featureTitle: string): boolean => {
    const items = packageItemsMap.get(pkgId) || [];
    return items.some((item) => isFeatureMatching(item, featureTitle));
  };

  if (packages.length < 2 || dynamicFeatures.length === 0) {
    return null;
  }

  return (
    <div className="w-full rounded-2xl xl:rounded-3xl overflow-hidden border border-[#E8E2D9] bg-[#FAF8F5] shadow-xs">
      {/* HEADER / COLLAPSIBLE ACCORDION BUTTON */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full px-5 py-4 sm:px-8 sm:py-5 flex items-center justify-between cursor-pointer select-none bg-[#F5F2EB] hover:bg-[#EFEAE2] transition-colors border-b border-[#E8E2D9] text-left"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#E5C99B]/40 text-[#8C6D46] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#8C6D46]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] tracking-[0.2em] uppercase font-bold text-[#8C6D46]">
                ĐỐI CHIẾU MINH BẠCH
              </span>
            </div>
            <h3 className="font-serif text-base sm:text-lg lg:text-xl text-[#1C1917] font-medium leading-snug">
              ⚖️ So Sánh Nhanh Quyền Lợi Giữa {packages.length} Gói Dịch Vụ
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-[#78716C] shrink-0">
          <span className="hidden sm:inline">
            {isOpen ? 'Thu gọn bảng' : 'Mở rộng đối chiếu chi tiết'}
          </span>
          <div className="w-8 h-8 rounded-full bg-white border border-[#E8E2D9] flex items-center justify-center text-[#1C1917] shadow-2xs">
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>
      </button>

      {/* MATRIX TABLE (HIỂN THỊ KHI MỞ ACCORDION) */}
      {isOpen && (
        <div className="p-3 sm:p-6 lg:p-8 space-y-4">
          {/* Mobile Swipe Hint */}
          <div className="md:hidden flex items-center justify-center gap-1.5 text-xs text-stone-500 font-light mb-1">
            <span>👈 Vuốt ngang để xem toàn bộ {packages.length} gói 👉</span>
          </div>

          <div className="overflow-x-auto rounded-xl sm:rounded-2xl border border-[#E8E2D9] bg-white shadow-2xs">
            <table className="w-full border-collapse text-left text-xs sm:text-sm min-w-[720px]">
              {/* TABLE HEADER (PACKAGE COLUMNS) */}
              <thead>
                <tr className="border-b border-[#E8E2D9] bg-[#FAF8F5]">
                  <th className="p-3 sm:p-4 font-serif text-xs sm:text-sm font-semibold text-[#1C1917] sticky left-0 bg-[#FAF8F5] z-20 shadow-[2px_0_5px_rgba(0,0,0,0.03)] w-[240px] sm:w-[320px]">
                    Hạng Mục Quyền Lợi & Bàn Giao
                  </th>
                  {packages.map((pkg, idx) => {
                    const isSignature = pkg.isFeatured || pkg.isPopular || idx === 1;
                    return (
                      <th
                        key={pkg.id}
                        className={`p-3 sm:p-4 text-center font-serif text-xs sm:text-sm font-semibold transition-colors min-w-[130px] sm:min-w-[150px] ${
                          isSignature
                            ? 'bg-[#FDFBF7] text-[#8C6D46] border-x border-[#E5C99B]/60'
                            : 'text-[#1C1917]'
                        }`}
                      >
                        <div className="space-y-1">
                          <span className="text-[9px] tracking-widest uppercase font-mono font-bold text-stone-500 block">
                            TIER 0{idx + 1}
                          </span>
                          <span className="font-serif text-sm sm:text-base block tracking-wide">
                            {pkg.name}
                          </span>
                          {isSignature && (
                            <span className="inline-block px-2 py-0.2 rounded-full text-[8px] uppercase tracking-wider font-bold bg-amber-100 text-amber-900 border border-amber-300">
                              Signature
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>

              {/* TABLE BODY (DYNAMIC ROWS DERIVED FROM REAL FEATURES) */}
              <tbody className="divide-y divide-[#EFEAE2]">
                {dynamicFeatures.map((feat, rowIdx) => (
                  <tr
                    key={rowIdx}
                    className="hover:bg-[#FAF8F5]/80 transition-colors group"
                  >
                    {/* Sticky Feature Title Column */}
                    <td className="p-3 sm:p-3.5 text-[#1C1917] font-medium sticky left-0 bg-[#FAF7F2] md:bg-white md:group-hover:bg-[#FAF8F5] transition-colors z-10 shadow-[2px_0_5px_rgba(0,0,0,0.04)] text-xs leading-snug">
                      <div className="flex items-start gap-2">
                        <span className="text-[#A68256] text-xs font-bold shrink-0 mt-0.5">✦</span>
                        <span>{feat.title}</span>
                      </div>
                    </td>

                    {/* Package Columns: ✦ if matched, — if not */}
                    {packages.map((pkg, colIdx) => {
                      const hasFeature = checkPackageHasFeature(pkg.id, feat.title);
                      const isHighlighted = pkg.isFeatured || pkg.isPopular || colIdx === 1;

                      return (
                        <td
                          key={pkg.id}
                          className={`p-3 sm:p-3.5 text-center align-middle transition-colors ${
                            isHighlighted ? 'bg-[#FDFBF7]/60 border-x border-[#E5C99B]/40' : ''
                          }`}
                        >
                          {hasFeature ? (
                            <span
                              aria-label="Có quyền lợi này"
                              className="inline-block text-[#A68256] text-base font-bold select-none leading-none"
                            >
                              ✦
                            </span>
                          ) : (
                            <span
                              aria-label="Không có"
                              className="inline-block text-[#D6CFC7] font-light text-base select-none leading-none"
                            >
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
                  <td className="p-3 sm:p-4 font-semibold text-[#78716C] sticky left-0 bg-[#FAF7F2] md:bg-[#FAF8F5] z-10 shadow-[2px_0_5px_rgba(0,0,0,0.04)] text-[11px] uppercase tracking-wider">
                    Nhận Báo Giá Tư Vấn
                  </td>
                  {packages.map((pkg, idx) => {
                    const isSignature = pkg.isFeatured || pkg.isPopular || idx === 1;
                    return (
                      <td
                        key={pkg.id}
                        className={`p-3 sm:p-4 text-center ${
                          isSignature
                            ? 'bg-[#FDFBF7] border-x border-[#E5C99B]/60'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onConsult(pkg)}
                          className={`w-full py-2 px-2.5 rounded-lg text-[10px] sm:text-[11px] uppercase tracking-wider font-semibold transition-all shadow-2xs cursor-pointer active:scale-95 whitespace-nowrap flex items-center justify-center gap-1 ${
                            isSignature
                              ? 'bg-[#B38A4E] hover:bg-[#8C6430] text-white shadow-sm'
                              : 'bg-[#231F1D] hover:bg-[#8C6D46] text-white'
                          }`}
                        >
                          <span>Tư vấn gói này</span>
                          <ArrowRight className="w-3 h-3 text-amber-300" />
                        </button>
                      </td>
                    );
                  })}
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
