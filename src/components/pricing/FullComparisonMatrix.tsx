'use client';

import React, { useState, useMemo } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import {
  extractPackageHighlights,
  extractPackageInclusions,
} from '@/lib/package-features';

interface FullComparisonMatrixProps {
  packages: PricingPackageData[];
  onConsult: (pkg: PricingPackageData) => void;
}

interface MatrixRow {
  title: string;
  normalizedKey: string;
  count: number;
  firstPackageIdx: number;
  lastPackageIdx: number;
  originalOrder: number;
}

function normalizeFeatureKey(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/^[-•*✦✓✔▪▸►]+\s*/, '')
    .replace(/[.,;:\s]+$/g, '')
    .replace(/\s+/g, ' ');
}

function getColumnBadge(pkg: PricingPackageData, idx: number) {
  const upper = (pkg.name || '').toUpperCase();
  if (upper.includes('LUXURY') || (idx === 3 && !upper.includes('PREMIUM'))) {
    return { isLuxury: true, isPremium: false, label: '✦ SIGNATURE' };
  }
  if (upper.includes('PREMIUM') || idx >= 4) {
    return { isLuxury: false, isPremium: true, label: '✦ HAUTE COUTURE' };
  }
  return { isLuxury: false, isPremium: false, label: null };
}

export function FullComparisonMatrix({
  packages,
  onConsult,
}: FullComparisonMatrixProps) {
  const [diffOnly, setDiffOnly] = useState<boolean>(false);

  const defaultPair = useMemo(() => {
    const first = packages[0]?.id || '';
    if (packages.length < 2) return { a: first, b: first };
    const luxury = packages.find(
      (p, i) => i > 0 && p.name.toUpperCase().includes('LUXURY')
    );
    const second = luxury || packages[Math.min(3, packages.length - 1)] || packages[1];
    return { a: first, b: second.id };
  }, [packages]);

  const [mobilePkgAId, setMobilePkgAId] = useState<string>(defaultPair.a);
  const [mobilePkgBId, setMobilePkgBId] = useState<string>(defaultPair.b);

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
        const norm = normalizeFeatureKey(cleaned);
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

  const allFeatures = useMemo(() => {
    const map = new Map<string, MatrixRow>();
    let order = 0;

    packages.forEach((pkg, pkgIdx) => {
      const items = packageItemsMap.get(pkg.id) || [];
      items.forEach((item) => {
        const norm = normalizeFeatureKey(item);
        if (!norm) return;
        const existing = map.get(norm);
        if (existing) {
          existing.count += 1;
          existing.lastPackageIdx = Math.max(existing.lastPackageIdx, pkgIdx);
          if (item.length > existing.title.length) {
            existing.title = item;
          }
        } else {
          map.set(norm, {
            title: item,
            normalizedKey: norm,
            count: 1,
            firstPackageIdx: pkgIdx,
            lastPackageIdx: pkgIdx,
            originalOrder: order++,
          });
        }
      });
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.firstPackageIdx !== b.firstPackageIdx) {
        return a.firstPackageIdx - b.firstPackageIdx;
      }
      if (b.count !== a.count) return b.count - a.count;
      if (b.lastPackageIdx !== a.lastPackageIdx) {
        return b.lastPackageIdx - a.lastPackageIdx;
      }
      return a.originalOrder - b.originalOrder;
    });
  }, [packages, packageItemsMap]);

  const hasFeature = (pkgId: string, key: string) => {
    const set = packageNormSetMap.get(pkgId);
    return set ? set.has(key) : false;
  };

  // Desktop visible features: if diffOnly is ON, hide rows present identically in ALL packages
  const desktopRows = useMemo(() => {
    if (!diffOnly) return allFeatures;
    return allFeatures.filter((row) => row.count < packages.length);
  }, [allFeatures, diffOnly, packages.length]);

  const pkgA = packages.find((p) => p.id === mobilePkgAId) || packages[0];
  const pkgB =
    packages.find((p) => p.id === mobilePkgBId) ||
    packages.find((p) => p.id === defaultPair.b) ||
    packages[1];

  const mobileRows = useMemo(() => {
    if (!pkgA || !pkgB) return [];
    return allFeatures.filter((row) => {
      const a = hasFeature(pkgA.id, row.normalizedKey);
      const b = hasFeature(pkgB.id, row.normalizedKey);
      if (diffOnly) return a !== b;
      return a || b;
    });
  }, [allFeatures, pkgA, pkgB, diffOnly, packageNormSetMap]);

  if (packages.length < 2 || allFeatures.length === 0) return null;

  return (
    <div className="space-y-6">
      {/* Control Header with "Chỉ hiển thị điểm nâng cấp khác biệt" Toggle Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Đối Chiếu Toàn Diện {packages.length} Gói</span>
          </div>
          <p className="text-xs sm:text-sm text-[#57534E] font-light">
            Đang hiển thị{' '}
            <strong className="font-medium text-[#1C1917]">
              {desktopRows.length} / {allFeatures.length}
            </strong>{' '}
            tiêu chí quyền lợi &amp; bàn giao thực tế.
          </p>
        </div>

        {/* Toggle Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={diffOnly}
          onClick={() => setDiffOnly((prev) => !prev)}
          className="inline-flex items-center justify-between sm:justify-start gap-3 px-4 py-2.5 rounded-full bg-[#F3EDE4] border border-[#A68256]/30 hover:border-[#A68256] transition-colors cursor-pointer"
        >
          <span className="text-xs font-medium text-[#1C1917]">
            Chỉ hiển thị điểm nâng cấp khác biệt
          </span>
          <span
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
              diffOnly ? 'bg-[#A68256]' : 'bg-[#D6CFC7]'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                diffOnly ? 'translate-x-4.5' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* DESKTOP VIEW: STICKY FIRST COLUMN + 5 PACKAGES MATRIX             */}
      {/* ================================================================= */}
      <div className="hidden md:block rounded-2xl border border-[#A68256]/25 bg-[#FDFBF7] overflow-hidden shadow-[0_10px_30px_rgba(28,25,23,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs lg:text-sm">
            <thead>
              <tr className="border-b border-[#A68256]/25 bg-[#F3EDE4]/75">
                <th className="sticky left-0 z-20 bg-[#F3EDE4] p-5 font-serif text-base font-normal text-[#1C1917] w-[32%] min-w-[270px] border-r border-[#A68256]/20">
                  Hạng Mục Quyền Lợi &amp; Bàn Giao
                </th>
                {packages.map((pkg, idx) => {
                  const badge = getColumnBadge(pkg, idx);
                  return (
                    <th
                      key={pkg.id}
                      className={`p-5 text-center align-top min-w-[140px] ${
                        badge.isLuxury
                          ? 'bg-[#F7F0E4] border-x border-[#A68256]/40'
                          : badge.isPremium
                            ? 'bg-[#FAF5EB]/70'
                            : ''
                      }`}
                    >
                      <div className="flex flex-col items-center gap-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C8275]">
                          TIER 0{idx + 1}
                        </span>
                        <span className="font-serif text-lg font-normal text-[#1C1917]">
                          {pkg.name}
                        </span>
                        {badge.label && (
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[9px] uppercase tracking-[0.16em] font-semibold ${
                              badge.isLuxury
                                ? 'bg-[#A68256] text-[#FAF7F2]'
                                : 'bg-[#1C1917] text-[#E5C99B]'
                            }`}
                          >
                            {badge.label}
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#A68256]/15">
              {desktopRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={packages.length + 1}
                    className="p-10 text-center text-xs text-[#78716C] italic font-serif"
                  >
                    Tất cả các gói hiện có chung danh mục quyền lợi này. Hãy tắt bộ lọc để xem toàn bộ danh sách.
                  </td>
                </tr>
              ) : (
                desktopRows.map((row) => (
                  <tr
                    key={row.normalizedKey}
                    className="hover:bg-[#FAF7F2]/80 transition-colors"
                  >
                    {/* Sticky First Column */}
                    <td className="sticky left-0 z-10 bg-[#FDFBF7] p-4 lg:px-5 text-[#1C1917] font-normal text-xs lg:text-[13px] leading-snug border-r border-[#A68256]/18">
                      <div className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="text-[#A68256] text-[10px] mt-1 shrink-0"
                        >
                          ✦
                        </span>
                        <span>{row.title}</span>
                      </div>
                    </td>

                    {packages.map((pkg, colIdx) => {
                      const included = hasFeature(pkg.id, row.normalizedKey);
                      const isUpgradeHere = included && row.firstPackageIdx === colIdx && colIdx > 0;
                      const badge = getColumnBadge(pkg, colIdx);
                      return (
                        <td
                          key={pkg.id}
                          className={`p-3.5 text-center align-middle ${
                            badge.isLuxury
                              ? 'bg-[#F7F0E4]/70 border-x border-[#A68256]/30'
                              : ''
                          }`}
                        >
                          {included ? (
                            isUpgradeHere ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EFE7DB] border border-[#A68256]/45 text-[#8C6D46] text-[10px] font-semibold whitespace-nowrap">
                                ✦ Nâng cấp
                              </span>
                            ) : (
                              <span
                                aria-label="Có bao gồm"
                                className="inline-block text-[#A68256] text-base font-semibold leading-none"
                              >
                                ✓
                              </span>
                            )
                          ) : (
                            <span
                              aria-label="Không bao gồm"
                              className="inline-block text-[#D6CFC7] font-light text-base leading-none"
                            >
                              —
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}

              {/* Sticky Bottom Action Row */}
              <tr className="bg-[#F3EDE4]/70 border-t border-[#A68256]/25">
                <td className="sticky left-0 z-10 bg-[#F3EDE4] p-5 text-[11px] uppercase tracking-[0.18em] font-medium text-[#78716C] border-r border-[#A68256]/20">
                  Nhận Báo Giá &amp; Lịch Trình
                </td>
                {packages.map((pkg, idx) => {
                  const badge = getColumnBadge(pkg, idx);
                  return (
                    <td
                      key={pkg.id}
                      className={`p-4 text-center ${
                        badge.isLuxury
                          ? 'bg-[#F7F0E4] border-x border-[#A68256]/40'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onConsult(pkg)}
                        className={`w-full py-2.5 px-3 rounded-full text-[10px] uppercase tracking-[0.15em] font-medium transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1 ${
                          badge.isLuxury
                            ? 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2]'
                            : 'bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2]'
                        }`}
                      >
                        <span>Tư Vấn Gói</span>
                        <ArrowRight className="w-3 h-3 text-[#D4B996]" />
                      </button>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MOBILE VIEW: HEAD-TO-HEAD 2-PACKAGE SELECTOR (NO HORIZONTAL SCROLL)*/}
      {/* ================================================================= */}
      <div className="md:hidden space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#FDFBF7] border border-[#A68256]/25 space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#8C8275] block">
              Gói Thứ 1
            </span>
            <select
              aria-label="Chọn gói thứ nhất"
              value={pkgA?.id || ''}
              onChange={(e) => setMobilePkgAId(e.target.value)}
              className="w-full bg-[#FAF7F2] border border-[#A68256]/30 rounded-lg px-2.5 py-2 text-xs font-serif text-[#1C1917] focus:outline-none"
            >
              {packages.map((p, i) => (
                <option key={p.id} value={p.id}>
                  0{i + 1}. {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="p-3 rounded-xl bg-[#F7F0E4] border border-[#A68256]/45 space-y-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#A68256] block">
              Gói Thứ 2
            </span>
            <select
              aria-label="Chọn gói thứ hai"
              value={pkgB?.id || ''}
              onChange={(e) => setMobilePkgBId(e.target.value)}
              className="w-full bg-[#FDFBF7] border border-[#A68256]/45 rounded-lg px-2.5 py-2 text-xs font-serif text-[#1C1917] focus:outline-none"
            >
              {packages.map((p, i) => (
                <option key={p.id} value={p.id}>
                  0{i + 1}. {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2.5">
          {mobileRows.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#FDFBF7] border border-[#A68256]/20 text-center text-xs text-[#78716C] italic font-serif">
              Hai gói đang chọn không có điểm khác biệt ở danh sách này. Hãy chọn 2 gói khác nhau hoặc tắt bộ lọc.
            </div>
          ) : (
            mobileRows.map((row) => {
              const hasA = pkgA ? hasFeature(pkgA.id, row.normalizedKey) : false;
              const hasB = pkgB ? hasFeature(pkgB.id, row.normalizedKey) : false;
              return (
                <div
                  key={row.normalizedKey}
                  className="rounded-xl overflow-hidden border border-[#A68256]/22 bg-[#FDFBF7]"
                >
                  <div className="px-3.5 py-2.5 bg-[#F3EDE4]/75 text-xs text-[#1C1917] font-medium flex items-start gap-2">
                    <span className="text-[#A68256] text-[10px] mt-0.5">✦</span>
                    <span>{row.title}</span>
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-[#A68256]/15 text-[11px]">
                    <div className="py-2.5 px-2 text-center">
                      {hasA ? (
                        <span className="text-[#A68256] font-semibold">✓ Bao gồm</span>
                      ) : (
                        <span className="text-[#A8A29E]">— Chưa gồm</span>
                      )}
                    </div>
                    <div className="py-2.5 px-2 text-center bg-[#F7F0E4]/55">
                      {hasB ? (
                        <span className="text-[#8C6D46] font-semibold">✦ Bao gồm</span>
                      ) : (
                        <span className="text-[#A8A29E]">— Chưa gồm</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {pkgA && pkgB && (
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onConsult(pkgA)}
              className="py-2.5 px-3 rounded-full bg-[#1C1917] text-[#FAF7F2] text-[10px] uppercase tracking-[0.14em] font-medium cursor-pointer truncate"
            >
              Tư vấn {pkgA.name}
            </button>
            <button
              type="button"
              onClick={() => onConsult(pkgB)}
              className="py-2.5 px-3 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] uppercase tracking-[0.14em] font-medium cursor-pointer truncate"
            >
              Tư vấn {pkgB.name}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default FullComparisonMatrix;
