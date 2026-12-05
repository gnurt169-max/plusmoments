'use client';

import React, { useState, useMemo } from 'react';
import { Sparkles, ChevronDown, ArrowRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import { extractPackageInclusions, extractPackageHighlights } from '@/lib/package-features';

interface PackageComparisonMatrixProps {
  packages: PricingPackageData[];
  onConsult: (pkg: PricingPackageData) => void;
  darkTheme?: boolean;
  controlledIsOpen?: boolean;
  onToggleOpen?: () => void;
  hideAccordionHeader?: boolean;
}

interface DynamicFeatureRow {
  title: string;
  normalizedKey: string;
  count: number;
  firstPackageIdx: number;
  lastPackageIdx: number;
  originalOrder: number;
}

interface PackageHighlightMeta {
  isHighlighted: boolean;
  badgeText: string | null;
  tierType: 'premium' | 'signature' | 'popular' | 'standard';
}

// Chuẩn hóa chuỗi quyền lợi chặt chẽ (case-insensitive, trim, xóa bullet đầu dòng & khoảng trắng thừa)
// Không gộp nhầm các cụm từ khác nhau như "máy chụp" vs "máy quay"
function normalizeFeature(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/^[-•*✦✓✔▪▸►]+\s*/, '')
    .replace(/[.,;:\s]+$/g, '')
    .replace(/\s+/g, ' ');
}

// Xác định mức độ nổi bật cho từng cột gói trên Desktop (ưu tiên làm nổi bật LUXURY & PREMIUM)
function getColumnHighlightMeta(
  pkg: PricingPackageData,
  idx: number,
  total: number
): PackageHighlightMeta {
  const upperName = (pkg.name || '').toUpperCase();

  if (upperName.includes('PREMIUM')) {
    return {
      isHighlighted: true,
      badgeText: '★ CAO CẤP',
      tierType: 'premium',
    };
  }

  if (upperName.includes('LUXURY')) {
    return {
      isHighlighted: true,
      badgeText: '✦ SIGNATURE',
      tierType: 'signature',
    };
  }

  // Fallback nếu tên gói không chứa chữ LUXURY/PREMIUM nhưng có flag hoặc là gói cao nhất
  if (pkg.isFeatured) {
    return {
      isHighlighted: true,
      badgeText: '✦ SIGNATURE',
      tierType: 'signature',
    };
  }

  if (total >= 4 && idx === total - 1) {
    return {
      isHighlighted: true,
      badgeText: '★ CAO CẤP',
      tierType: 'premium',
    };
  }

  if (pkg.isPopular) {
    return {
      isHighlighted: true,
      badgeText: '✦ PHỔ BIẾN',
      tierType: 'popular',
    };
  }

  return {
    isHighlighted: false,
    badgeText: null,
    tierType: 'standard',
  };
}

export function PackageComparisonMatrix({
  packages,
  onConsult,
  controlledIsOpen,
  onToggleOpen,
  hideAccordionHeader = false,
}: PackageComparisonMatrixProps) {
  // Hỗ trợ cả controlled (từ Action Bar) và uncontrolled standalone
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalOpen;
  const toggleOpen = () => {
    if (onToggleOpen) {
      onToggleOpen();
    } else {
      setInternalOpen((prev) => !prev);
    }
  };

  // Tìm gói mặc định cho Mobile: Gói A = gói đầu tiên (CLASSIC), Gói B = LUXURY (hoặc DELUXE / gói cao cấp)
  const defaultMobileSelection = useMemo(() => {
    const pkgA = packages[0]?.id || '';
    if (packages.length < 2) {
      return { pkgA, pkgB: pkgA };
    }

    const luxuryPkg = packages.find(
      (p, idx) => idx > 0 && p.name.toUpperCase().includes('LUXURY')
    );
    const deluxePkg = packages.find(
      (p, idx) => idx > 0 && p.name.toUpperCase().includes('DELUXE')
    );
    const fallbackPkg = packages[Math.min(3, packages.length - 1)] || packages[1];

    return {
      pkgA,
      pkgB: (luxuryPkg || deluxePkg || fallbackPkg).id,
    };
  }, [packages]);

  const [mobilePkgAId, setMobilePkgAId] = useState<string>(defaultMobileSelection.pkgA);
  const [mobilePkgBId, setMobilePkgBId] = useState<string>(defaultMobileSelection.pkgB);

  // 1. Trích xuất toàn bộ quyền lợi thật (highlights + inclusions) cho từng gói
  const { packageItemsMap, packageNormSetMap } = useMemo(() => {
    const itemsMap = new Map<string, string[]>();
    const normSetMap = new Map<string, Set<string>>();

    packages.forEach((pkg) => {
      const h = extractPackageHighlights(pkg);
      const inc = extractPackageInclusions(pkg);
      const list: string[] = [];
      const normSet = new Set<string>();

      const add = (raw: string) => {
        if (!raw || typeof raw !== 'string') return;
        const cleaned = raw.trim().replace(/^[-•*✦✓✔▪▸►]+\s*/, '');
        const norm = normalizeFeature(cleaned);
        if (cleaned && norm && !normSet.has(norm)) {
          normSet.add(norm);
          list.push(cleaned);
        }
      };

      h.forEach(add);
      inc.forEach(add);

      itemsMap.set(pkg.id, list);
      normSetMap.set(pkg.id, normSet);
    });

    return { packageItemsMap: itemsMap, packageNormSetMap: normSetMap };
  }, [packages]);

  // 2. Sinh danh sách quyền lợi thật & Sắp xếp theo "Bậc Thang Giá Trị" (Value Staircase Sort)
  const dynamicFeatures = useMemo(() => {
    const featureMap = new Map<string, DynamicFeatureRow>();
    let orderCounter = 0;

    packages.forEach((pkg, pkgIdx) => {
      const items = packageItemsMap.get(pkg.id) || [];
      items.forEach((item) => {
        const norm = normalizeFeature(item);
        if (!norm) return;

        const existing = featureMap.get(norm);
        if (existing) {
          existing.count += 1;
          existing.lastPackageIdx = Math.max(existing.lastPackageIdx, pkgIdx);
          // Giữ lại văn bản hiển thị rõ ràng, đầy đủ dấu câu nhất
          if (item.length > existing.title.length) {
            existing.title = item;
          }
        } else {
          featureMap.set(norm, {
            title: item,
            normalizedKey: norm,
            count: 1,
            firstPackageIdx: pkgIdx,
            lastPackageIdx: pkgIdx,
            originalOrder: orderCounter++,
          });
        }
      });
    });

    // Value Staircase Sort:
    // 1) Nhóm theo bậc gói xuất hiện đầu tiên tăng dần (TIER 01 -> TIER 02 -> TIER 03 -> TIER 04 -> TIER 05)
    //    => Các quyền lợi nền tảng từ CLASSIC luôn ở đầu bảng; tiếp theo là quyền lợi mở rộng từ BASIC, DELUXE, LUXURY, PREMIUM
    // 2) Trong cùng một bậc khởi đầu: sắp xếp độ phủ (count) từ cao xuống thấp
    //    => Các quyền lợi phủ rộng sang tất cả gói cao hơn đứng trên cùng, tạo hình bậc thang kim cương ✦ phủ dày dần về bên phải
    // 3) Cùng độ phủ: ưu tiên quyền lợi vươn tới gói cao hơn (lastPackageIdx giảm dần)
    return Array.from(featureMap.values()).sort((a, b) => {
      if (a.firstPackageIdx !== b.firstPackageIdx) {
        return a.firstPackageIdx - b.firstPackageIdx;
      }
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      if (b.lastPackageIdx !== a.lastPackageIdx) {
        return b.lastPackageIdx - a.lastPackageIdx;
      }
      return a.originalOrder - b.originalOrder;
    });
  }, [packages, packageItemsMap]);

  const checkPackageHasFeature = (pkgId: string, normalizedKey: string): boolean => {
    const normSet = packageNormSetMap.get(pkgId);
    return normSet ? normSet.has(normalizedKey) : false;
  };

  if (packages.length < 2 || dynamicFeatures.length === 0) {
    return null;
  }

  // Giải quyết 2 gói đang chọn trên Mobile
  const activeMobilePkgA =
    packages.find((p) => p.id === mobilePkgAId) || packages[0];
  const activeMobilePkgB =
    packages.find((p) => p.id === mobilePkgBId) ||
    packages.find((p) => p.id === defaultMobileSelection.pkgB) ||
    packages[1];

  const pkgAIndex = packages.findIndex((p) => p.id === activeMobilePkgA.id);
  const pkgBIndex = packages.findIndex((p) => p.id === activeMobilePkgB.id);

  // Trên Mobile: chỉ hiển thị các tiêu chí có mặt ở ít nhất 1 trong 2 gói đang so sánh (giữ nguyên thứ tự bậc thang)
  const mobileVisibleFeatures = dynamicFeatures.filter(
    (feat) =>
      checkPackageHasFeature(activeMobilePkgA.id, feat.normalizedKey) ||
      checkPackageHasFeature(activeMobilePkgB.id, feat.normalizedKey)
  );

  const pkgAFeatureCount = (packageItemsMap.get(activeMobilePkgA.id) || []).length;
  const pkgBFeatureCount = (packageItemsMap.get(activeMobilePkgB.id) || []).length;

  return (
    <div
      className={`w-full rounded-2xl overflow-hidden transition-colors ${
        hideAccordionHeader && !isOpen
          ? 'border-0 bg-transparent shadow-none'
          : 'border border-[#A68256]/25 bg-[#FDFBF7] shadow-[0_8px_28px_rgba(28,25,23,0.03)]'
      }`}
    >
      {/* HEADER / COLLAPSIBLE ACCORDION BUTTON */}
      {!hideAccordionHeader && (
        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={isOpen}
          className="w-full px-4 py-4 sm:px-8 sm:py-5 flex items-center justify-between gap-3 cursor-pointer select-none bg-[#EFE7DB]/80 hover:bg-[#EFE7DB] transition-colors border-b border-[#A68256]/22 text-left"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#A68256]/15 text-[#A68256] border border-[#A68256]/25 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#A68256]" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] tracking-[0.22em] uppercase font-semibold text-[#A68256] block">
                ✦ ĐỐI CHIẾU MINH BẠCH
              </span>
              <h3 className="font-serif text-base sm:text-lg lg:text-xl text-[#1C1917] font-normal leading-snug">
                So Sánh Nhanh Quyền Lợi Giữa {packages.length} Gói Dịch Vụ
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E] shrink-0">
            <span className="hidden sm:inline">
              {isOpen ? 'Thu gọn bảng' : 'Mở rộng đối chiếu chi tiết'}
            </span>
            <motion.div
              animate={{ rotate: isOpen ? 180 : 0 }}
              transition={{ duration: 0.38, ease: LUXURY_EASE }}
              className="w-8 h-8 rounded-full bg-[#FDFBF7] border border-[#A68256]/25 flex items-center justify-center text-[#1C1917]"
            >
              <ChevronDown className="w-4 h-4" />
            </motion.div>
          </div>
        </button>
      )}

      {/* BODY CONTENT (MỞ/ĐÓNG MƯỢT VỚI ANIMATEPRESENCE + DYNAMIC HEIGHT) */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="comparison-matrix-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: LUXURY_EASE }}
            className="overflow-hidden"
          >
            <div className="p-3.5 sm:p-6 lg:p-8">
          {/* =================================================================
              1. MOBILE VIEW (< 768px): ĐỐI CHIẾU 2 GÓI TRỰC DIỆN (KHÔNG CUỘN NGANG)
          ================================================================= */}
          <div className="md:hidden space-y-4">
            {/* Thanh chọn 2 gói song song */}
            <div className="grid grid-cols-2 gap-2.5">
              {/* Selector Gói A */}
              <div className="bg-white rounded-xl p-2.5 border border-[#E8E2D9] shadow-2xs space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-500">
                    TIER 0{pkgAIndex + 1}
                  </span>
                  <span className="text-[10px] font-medium text-stone-500">
                    {pkgAFeatureCount} quyền lợi
                  </span>
                </div>
                <select
                  aria-label="Chọn gói thứ nhất để so sánh"
                  value={activeMobilePkgA.id}
                  onChange={(e) => setMobilePkgAId(e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#E2D9CC] rounded-lg px-2.5 py-2 text-xs font-serif font-semibold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                >
                  {packages.map((pkg, idx) => (
                    <option key={pkg.id} value={pkg.id}>
                      0{idx + 1}. {pkg.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Selector Gói B */}
              <div className="bg-[#FAF6EE] rounded-xl p-2.5 border border-[#E5C99B]/80 shadow-2xs space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8C6D46]">
                    TIER 0{pkgBIndex + 1}
                  </span>
                  <span className="text-[10px] font-semibold text-[#8C6D46]">
                    {pkgBFeatureCount} quyền lợi
                  </span>
                </div>
                <select
                  aria-label="Chọn gói thứ hai để so sánh"
                  value={activeMobilePkgB.id}
                  onChange={(e) => setMobilePkgBId(e.target.value)}
                  className="w-full bg-white border border-[#C5A059]/70 rounded-lg px-2.5 py-2 text-xs font-serif font-semibold text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#C5A059]"
                >
                  {packages.map((pkg, idx) => (
                    <option key={pkg.id} value={pkg.id}>
                      0{idx + 1}. {pkg.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Danh sách tiêu chí trải rộng 100% + 2 ô đối chiếu song song bên dưới */}
            <div className="space-y-2.5">
              {mobileVisibleFeatures.map((feat, idx) => {
                const hasA = checkPackageHasFeature(activeMobilePkgA.id, feat.normalizedKey);
                const hasB = checkPackageHasFeature(activeMobilePkgB.id, feat.normalizedKey);

                return (
                  <div key={idx} className="rounded-lg overflow-hidden shadow-2xs">
                    {/* Tiêu đề quyền lợi trải rộng 100% chiều ngang */}
                    <div className="text-xs font-medium text-[#1C1917] bg-[#F6F2EB] px-3 py-2 rounded-t-lg border border-[#EAE3D9] flex items-start gap-2 leading-relaxed">
                      <span className="text-[#A68256] font-bold shrink-0 mt-0.5 text-[11px]">
                        ✦
                      </span>
                      <span>{feat.title}</span>
                    </div>

                    {/* 2 ô đối chiếu song song bên dưới */}
                    <div className="grid grid-cols-2 divide-x divide-[#EAE3D9] border border-t-0 border-[#EAE3D9] rounded-b-lg bg-white">
                      {/* Ô Gói A */}
                      <div
                        className={`px-2.5 py-2.5 text-center text-[11px] flex items-center justify-center gap-1 ${
                          hasA ? 'bg-white' : 'bg-stone-50/40'
                        }`}
                      >
                        {hasA ? (
                          <span className="font-semibold text-[#8C6D46]">
                            ✦ Có bao gồm
                          </span>
                        ) : (
                          <span className="font-normal text-[#A8A29E]">
                            — Không gồm
                          </span>
                        )}
                      </div>

                      {/* Ô Gói B */}
                      <div
                        className={`px-2.5 py-2.5 text-center text-[11px] flex items-center justify-center gap-1 ${
                          hasB ? 'bg-[#FAF6EE]/80' : 'bg-stone-50/40'
                        }`}
                      >
                        {hasB ? (
                          <span className="font-semibold text-[#8C6D46]">
                            ✦ Có bao gồm
                          </span>
                        ) : (
                          <span className="font-normal text-[#A8A29E]">
                            — Không gồm
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Nút CTA đôi ở đáy khung Mobile */}
            <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3 border-t border-[#E8E2D9]">
              <button
                type="button"
                onClick={() => onConsult(activeMobilePkgA)}
                className="w-full py-2.5 px-3 rounded-xl bg-[#231F1D] hover:bg-[#8C6D46] text-white text-[11px] font-semibold uppercase tracking-wider transition-all shadow-xs active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1"
              >
                <span className="truncate">Tư vấn {activeMobilePkgA.name}</span>
                <ArrowRight className="w-3 h-3 text-amber-300 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onConsult(activeMobilePkgB)}
                className="w-full py-2.5 px-3 rounded-xl bg-[#B38A4E] hover:bg-[#8C6430] text-white text-[11px] font-semibold uppercase tracking-wider transition-all shadow-sm active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1"
              >
                <span className="truncate">Tư vấn {activeMobilePkgB.name}</span>
                <ArrowRight className="w-3 h-3 text-amber-200 shrink-0" />
              </button>
            </div>
          </div>

          {/* =================================================================
              2. DESKTOP VIEW (>= 768px): BẢNG BẬC THANG GIÁ TRỊ ĐẦY ĐỦ 5 GÓI
          ================================================================= */}
          <div className="hidden md:block">
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white shadow-2xs">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                {/* TABLE HEADER (PACKAGE COLUMNS) */}
                <thead>
                  <tr className="border-b border-[#E8E2D9] bg-[#FAF8F5]">
                    <th className="p-4 lg:p-5 font-serif text-sm font-semibold text-[#1C1917] w-[32%] min-w-[260px]">
                      Hạng Mục Quyền Lợi & Bàn Giao
                    </th>
                    {packages.map((pkg, idx) => {
                      const meta = getColumnHighlightMeta(pkg, idx, packages.length);
                      const isTopHighlight =
                        meta.tierType === 'premium' || meta.tierType === 'signature';

                      return (
                        <th
                          key={pkg.id}
                          className={`p-4 lg:p-5 text-center font-serif font-semibold transition-colors align-top ${
                            isTopHighlight
                              ? 'bg-[#FAF6EE] text-[#8C6D46] border-x border-[#E5C99B]/55'
                              : meta.isHighlighted
                              ? 'bg-[#FDFBF7] text-[#8C6D46] border-x border-[#E5C99B]/40'
                              : 'text-[#1C1917]'
                          }`}
                        >
                          <div className="space-y-1.5 flex flex-col items-center">
                            <span className="text-[10px] tracking-[0.16em] uppercase font-mono font-bold text-stone-500 block">
                              TIER 0{idx + 1}
                            </span>
                            <span className="font-serif text-base lg:text-lg block tracking-wide text-[#1C1917]">
                              {pkg.name}
                            </span>
                            {meta.badgeText && (
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[9px] uppercase tracking-wider font-bold border ${
                                  meta.tierType === 'premium'
                                    ? 'bg-gradient-to-r from-[#B38A4E] to-[#8C6430] text-white border-[#C5A059] shadow-2xs'
                                    : 'bg-amber-100/90 text-amber-900 border-amber-300'
                                }`}
                              >
                                {meta.badgeText}
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                {/* TABLE BODY (VALUE STAIRCASE ROWS) */}
                <tbody className="divide-y divide-[#EFEAE2]">
                  {dynamicFeatures.map((feat, rowIdx) => (
                    <tr
                      key={feat.normalizedKey || rowIdx}
                      className="hover:bg-[#FAF8F5]/80 transition-colors"
                    >
                      {/* Feature Title Column */}
                      <td className="p-3.5 lg:px-5 text-[#1C1917] font-medium text-xs lg:text-[13px] leading-snug">
                        <div className="flex items-start gap-2">
                          <span className="text-[#A68256] text-xs font-bold shrink-0 mt-0.5 select-none">
                            ✦
                          </span>
                          <span>{feat.title}</span>
                        </div>
                      </td>

                      {/* Package Columns: ✦ if matched, — if not */}
                      {packages.map((pkg, colIdx) => {
                        const hasFeature = checkPackageHasFeature(pkg.id, feat.normalizedKey);
                        const meta = getColumnHighlightMeta(pkg, colIdx, packages.length);
                        const isTopHighlight =
                          meta.tierType === 'premium' || meta.tierType === 'signature';

                        return (
                          <td
                            key={pkg.id}
                            className={`p-3.5 text-center align-middle transition-colors ${
                              isTopHighlight
                                ? 'bg-[#FAF6EE]/70 border-x border-[#E5C99B]/40'
                                : meta.isHighlighted
                                ? 'bg-[#FDFBF7]/60 border-x border-[#E5C99B]/30'
                                : ''
                            }`}
                          >
                            {hasFeature ? (
                              feat.firstPackageIdx === colIdx && colIdx > 0 ? (
                                <span
                                  aria-label="Nâng cấp mới tại gói này"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3EDE4] border border-[#A68256]/40 text-[#8C6D46] text-[10px] font-semibold tracking-wide whitespace-nowrap"
                                >
                                  <span>✦ Nâng cấp</span>
                                </span>
                              ) : (
                                <span
                                  aria-label="Có bao gồm"
                                  className="inline-block text-[#A68256] text-base font-semibold select-none leading-none"
                                >
                                  ✓
                                </span>
                              )
                            ) : (
                              <span
                                aria-label="Không bao gồm"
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
                    <td className="p-4 lg:p-5 font-semibold text-[#78716C] text-[11px] uppercase tracking-wider">
                      Nhận Báo Giá Tư Vấn
                    </td>
                    {packages.map((pkg, idx) => {
                      const meta = getColumnHighlightMeta(pkg, idx, packages.length);
                      const isTopHighlight =
                        meta.tierType === 'premium' || meta.tierType === 'signature';

                      return (
                        <td
                          key={pkg.id}
                          className={`p-3.5 lg:p-4 text-center ${
                            isTopHighlight
                              ? 'bg-[#FAF6EE] border-x border-[#E5C99B]/55'
                              : meta.isHighlighted
                              ? 'bg-[#FDFBF7] border-x border-[#E5C99B]/40'
                              : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onConsult(pkg)}
                            className={`w-full py-2.5 px-3 rounded-lg text-[11px] uppercase tracking-wider font-semibold transition-all shadow-2xs cursor-pointer active:scale-95 whitespace-nowrap flex items-center justify-center gap-1 ${
                              isTopHighlight
                                ? 'bg-[#B38A4E] hover:bg-[#8C6430] text-white shadow-sm'
                                : 'bg-[#231F1D] hover:bg-[#8C6D46] text-white'
                            }`}
                          >
                            <span>Tư vấn gói này</span>
                            <ArrowRight className="w-3 h-3 text-amber-300 shrink-0" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default PackageComparisonMatrix;
