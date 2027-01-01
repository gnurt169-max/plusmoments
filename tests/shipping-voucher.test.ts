import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateShippingFee, SHIPPING_ZONES } from '../src/lib/shipping';
import { evaluateVoucherRule, type VoucherRuleInput } from '../src/lib/voucher';

describe('Shipping Fee Zone Calculator', () => {
  it('returns 0đ for empty/null or TP.HCM Nội thành', () => {
    assert.equal(calculateShippingFee(null).fee, 0);
    assert.equal(calculateShippingFee('').fee, 0);
    assert.equal(calculateShippingFee(SHIPPING_ZONES[0].province).fee, 0);
    assert.equal(calculateShippingFee('TP.HCM nội thành').fee, 0);
  });

  it('returns exact fees for Ngoại thành, Tỉnh lân cận, and Ngoại cảnh / Toàn quốc', () => {
    assert.equal(calculateShippingFee(SHIPPING_ZONES[1].province).fee, 300_000);
    assert.equal(calculateShippingFee('Khu vực ngoại thành HCM').fee, 300_000);

    assert.equal(calculateShippingFee(SHIPPING_ZONES[2].province).fee, 800_000);
    assert.equal(calculateShippingFee('Đồng Nai').fee, 800_000);
    assert.equal(calculateShippingFee('Bình Dương').fee, 800_000);

    assert.equal(calculateShippingFee(SHIPPING_ZONES[3].province).fee, 1_500_000);
    assert.equal(calculateShippingFee('TP. Đà Lạt').fee, 1_500_000);
    assert.equal(calculateShippingFee('Hà Nội').fee, 1_500_000);
  });
});

describe('Server-Side Voucher Rule Evaluation', () => {
  const now = new Date('2026-10-15T10:00:00.000Z');
  const baseVoucher: VoucherRuleInput = {
    id: 'v_1',
    code: 'AUTUMN10',
    description: 'Giảm 10% mùa cưới',
    discountType: 'PERCENT',
    discountValue: 10,
    minOrderAmount: 5_000_000,
    maxDiscountAmount: 1_500_000,
    startDate: new Date('2026-10-01T00:00:00.000Z'),
    endDate: new Date('2026-10-31T23:59:59.000Z'),
    usageLimit: 50,
    usedCount: 10,
    applicableTo: 'ALL',
    isActive: true,
  };

  it('calculates PERCENT discount and respects maxDiscountAmount cap', () => {
    const uncapped = evaluateVoucherRule(baseVoucher, { subtotal: 10_000_000 }, now);
    assert.equal(uncapped.valid, true);
    assert.equal(uncapped.discountAmount, 1_000_000);
    assert.equal(uncapped.finalSubtotal, 9_000_000);

    const capped = evaluateVoucherRule(baseVoucher, { subtotal: 30_000_000 }, now);
    assert.equal(capped.valid, true);
    assert.equal(capped.discountAmount, 1_500_000);
    assert.equal(capped.finalSubtotal, 28_500_000);
  });

  it('calculates FIXED discount and never allows finalSubtotal below 0', () => {
    const fixedVoucher: VoucherRuleInput = {
      ...baseVoucher,
      code: 'FIXED2M',
      discountType: 'FIXED',
      discountValue: 2_000_000,
      minOrderAmount: 0,
      maxDiscountAmount: null,
    };

    const normal = evaluateVoucherRule(fixedVoucher, { subtotal: 8_000_000 }, now);
    assert.equal(normal.valid, true);
    assert.equal(normal.discountAmount, 2_000_000);
    assert.equal(normal.finalSubtotal, 6_000_000);

    const floored = evaluateVoucherRule(fixedVoucher, { subtotal: 1_200_000 }, now);
    assert.equal(floored.valid, true);
    assert.equal(floored.discountAmount, 1_200_000);
    assert.equal(floored.finalSubtotal, 0);
  });

  it('rejects inactive, not-yet-started, expired, exhausted, below-min, and wrong-category vouchers', () => {
    assert.equal(
      evaluateVoucherRule({ ...baseVoucher, isActive: false }, { subtotal: 10_000_000 }, now).valid,
      false
    );
    assert.equal(
      evaluateVoucherRule(
        { ...baseVoucher, startDate: new Date('2026-11-01T00:00:00.000Z') },
        { subtotal: 10_000_000 },
        now
      ).valid,
      false
    );
    assert.equal(
      evaluateVoucherRule(
        { ...baseVoucher, endDate: new Date('2026-10-10T00:00:00.000Z') },
        { subtotal: 10_000_000 },
        now
      ).valid,
      false
    );
    assert.equal(
      evaluateVoucherRule(
        { ...baseVoucher, usageLimit: 10, usedCount: 10 },
        { subtotal: 10_000_000 },
        now
      ).valid,
      false
    );
    assert.equal(
      evaluateVoucherRule(baseVoucher, { subtotal: 4_999_000 }, now).valid,
      false
    );
    assert.equal(
      evaluateVoucherRule(
        { ...baseVoucher, applicableTo: 'PRE-WEDDING' },
        { subtotal: 10_000_000, categories: ['PHONG-SU-CUOI'] },
        now
      ).valid,
      false
    );
    assert.equal(
      evaluateVoucherRule(
        { ...baseVoucher, applicableTo: 'PRE-WEDDING' },
        { subtotal: 10_000_000, categories: ['Pre-Wedding Ngoại Cảnh'] },
        now
      ).valid,
      true
    );
  });
});
