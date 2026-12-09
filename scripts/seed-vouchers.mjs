import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const vouchers = [
    {
      code: 'WELCOME10',
      description: 'Ưu đãi 10% (tối đa 2.000.000đ) cho cặp đôi đặt dịch vụ trực tuyến',
      discountType: 'PERCENT',
      discountValue: 10,
      minOrderAmount: 5_000_000,
      maxDiscountAmount: 2_000_000,
      startDate: new Date('2026-01-01T00:00:00Z'),
      endDate: new Date('2027-12-31T23:59:59Z'),
      usageLimit: 100,
      applicableTo: 'ALL',
      isActive: true,
    },
    {
      code: 'VIPWEDDING',
      description: 'Giảm trực tiếp 1.500.000đ cho đơn từ 15.000.000đ',
      discountType: 'FIXED',
      discountValue: 1_500_000,
      minOrderAmount: 15_000_000,
      maxDiscountAmount: 1_500_000,
      startDate: new Date('2026-01-01T00:00:00Z'),
      endDate: new Date('2027-12-31T23:59:59Z'),
      usageLimit: 50,
      applicableTo: 'ALL',
      isActive: true,
    },
    {
      code: 'EXPIRED2025',
      description: 'Mã ưu đãi mùa cưới 2025 (đã hết hạn — dùng kiểm thử Boundary/Error Test)',
      discountType: 'PERCENT',
      discountValue: 15,
      minOrderAmount: 5_000_000,
      maxDiscountAmount: 3_000_000,
      startDate: new Date('2025-01-01T00:00:00Z'),
      endDate: new Date('2025-12-31T23:59:59Z'),
      usageLimit: 20,
      applicableTo: 'ALL',
      isActive: true,
    },
  ];

  for (const v of vouchers) {
    await prisma.voucher.upsert({
      where: { code: v.code },
      update: {
        description: v.description,
        discountType: v.discountType,
        discountValue: v.discountValue,
        minOrderAmount: v.minOrderAmount,
        maxDiscountAmount: v.maxDiscountAmount,
        startDate: v.startDate,
        endDate: v.endDate,
        usageLimit: v.usageLimit,
        applicableTo: v.applicableTo,
        isActive: v.isActive,
      },
      create: v,
    });
  }

  console.log('✅ Seeded 3 vouchers: WELCOME10, VIPWEDDING, EXPIRED2025');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
