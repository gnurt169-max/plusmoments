'use client';

import React, { useState, useMemo } from 'react';
import { Aperture, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { LUXURY_EASE } from '@/lib/motion-tokens';
import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import { FullComparisonMatrix } from '@/components/pricing/FullComparisonMatrix';
import { buildPackageComparisonModel } from '@/lib/package-comparison';

interface PackageComparisonMatrixProps {
  packages: PricingPackageData[];
  onConsult: (pkg: PricingPackageData) => void;
  darkTheme?: boolean;
  controlledIsOpen?: boolean;
  onToggleOpen?: () => void;
  hideAccordionHeader?: boolean;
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

  const { allRows } = useMemo(
    () => buildPackageComparisonModel(packages),
    [packages]
  );

  if (packages.length < 2 || allRows.length === 0) {
    return null;
  }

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
              <Aperture className="w-4 h-4 text-[#A68256]" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] tracking-[0.22em] uppercase font-semibold text-[#A68256] block">
                ĐỐI CHIẾU MINH BẠCH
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

      {/* BODY CONTENT: Tái sử dụng chung FullComparisonMatrix (nhất quán 100% giữa Trang chủ & /bang-gia) */}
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
            <div className="p-3.5 sm:p-6 lg:p-8 bg-[#FAF7F2]/60">
              <FullComparisonMatrix packages={packages} onConsult={onConsult} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default PackageComparisonMatrix;
