import { prisma } from '@/lib/prisma';

export interface VoucherValidationResult {
  valid: boolean;
  error?: string;
  voucher?: {
    id: string;
    code: string;
    description: string | null;
    discountType: 'PERCENT' | 'FIXED';
    discountValue: number;
    minOrderAmount: number;
    maxDiscountAmount: number | null;
    applicableTo: string | null;
  };
  discountAmount: number;
  finalSubtotal: number;
}

export interface VoucherRuleInput {
  id: string;
  code: string;
  description: string | null;
  discountType: 'PERCENT' | 'FIXED';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  startDate: Date;
  endDate: Date;
  usageLimit: number;
  usedCount: number;
  applicableTo: string | null;
  isActive: boolean;
}

/**
 * Pure server-side voucher eligibility & discount calculator (unit-testable without DB).
 */
export function evaluateVoucherRule(
  voucher: VoucherRuleInput,
  params: { subtotal: number; categories?: string[] },
  now: Date = new Date()
): VoucherValidationResult {
  const cleanCode = voucher.code.trim().toUpperCase();
  const subtotal = Math.max(0, Math.floor(Number(params.subtotal) || 0));

  if (!voucher.isActive) {
    return {
      valid: false,
      error: `Mã "${cleanCode}" hiện đang tạm ngưng áp dụng.`,
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  if (now < voucher.startDate) {
    return {
      valid: false,
      error: `Mã "${cleanCode}" chưa đến thời gian áp dụng.`,
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  if (now > voucher.endDate) {
    return {
      valid: false,
      error: `Mã "${cleanCode}" đã hết hạn sử dụng.`,
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  if (voucher.usageLimit > 0 && voucher.usedCount >= voucher.usageLimit) {
    return {
      valid: false,
      error: `Mã "${cleanCode}" đã hết lượt sử dụng.`,
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  if (voucher.minOrderAmount > 0 && subtotal < voucher.minOrderAmount) {
    const formattedMin = new Intl.NumberFormat('vi-VN').format(
      voucher.minOrderAmount
    );
    return {
      valid: false,
      error: `Mã "${cleanCode}" chỉ áp dụng cho đơn từ ${formattedMin}đ trở lên.`,
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  if (
    voucher.applicableTo &&
    voucher.applicableTo !== 'ALL' &&
    Array.isArray(params.categories) &&
    params.categories.length > 0
  ) {
    const target = voucher.applicableTo.toUpperCase();
    const matchesCategory = params.categories.some((c) =>
      c.toUpperCase().includes(target)
    );
    if (!matchesCategory) {
      return {
        valid: false,
        error: `Mã "${cleanCode}" chỉ áp dụng cho nhóm dịch vụ ${voucher.applicableTo}.`,
        discountAmount: 0,
        finalSubtotal: subtotal,
      };
    }
  }

  let discountAmount =
    voucher.discountType === 'PERCENT'
      ? Math.round((subtotal * voucher.discountValue) / 100)
      : voucher.discountValue;

  if (
    voucher.maxDiscountAmount &&
    voucher.maxDiscountAmount > 0 &&
    discountAmount > voucher.maxDiscountAmount
  ) {
    discountAmount = voucher.maxDiscountAmount;
  }

  discountAmount = Math.min(subtotal, Math.max(0, discountAmount));

  return {
    valid: true,
    voucher: {
      id: voucher.id,
      code: voucher.code,
      description: voucher.description,
      discountType: voucher.discountType,
      discountValue: voucher.discountValue,
      minOrderAmount: voucher.minOrderAmount,
      maxDiscountAmount: voucher.maxDiscountAmount,
      applicableTo: voucher.applicableTo,
    },
    discountAmount,
    finalSubtotal: Math.max(0, subtotal - discountAmount),
  };
}

export async function validateVoucherCode(params: {
  code: string;
  subtotal: number;
  categories?: string[];
}): Promise<VoucherValidationResult> {
  const cleanCode = String(params.code || '').trim().toUpperCase();
  const subtotal = Math.max(0, Math.floor(Number(params.subtotal) || 0));

  if (!cleanCode) {
    return {
      valid: false,
      error: 'Vui lòng nhập mã giảm giá.',
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  const voucher = await prisma.voucher.findUnique({
    where: { code: cleanCode },
  });

  if (!voucher) {
    return {
      valid: false,
      error: `Mã giảm giá "${cleanCode}" không tồn tại trong hệ thống.`,
      discountAmount: 0,
      finalSubtotal: subtotal,
    };
  }

  return evaluateVoucherRule(voucher, {
    subtotal,
    categories: params.categories,
  });
}
