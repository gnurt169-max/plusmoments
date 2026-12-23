/**
 * PRODUCTION-CLEAN PRISMA SEED
 *
 * Initializes ONLY the minimum required records for a clean PlusMoments installation:
 * - Super Admin account (trunglnm)
 * - Default SystemSetting with verified PlusMoments contact info (0901577993)
 * - Default HomePageConfig (no fake mockup metrics, orders, leads, or albums)
 *
 * Safe to run repeatedly (idempotent upsert with empty update so live DB settings are never overwritten).
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const DEFAULT_SUPER_ADMIN_HASH =
  process.env.SUPER_ADMIN_PASSWORD_HASH ||
  '$2b$12$pdyWDpxT2yfoUqgFptpJnO2dTb2r5Icy8mQCUNrbjfVGgRE/R9tEC';

async function main() {
  console.log('--- KHỞI TẠO HỆ THỐNG PLUSMOMENTS (PRODUCTION CLEAN SEED) ---');

  // 1. Ensure Super Admin account exists (never overwrites existing password/role)
  const superAdmin = await prisma.adminUser.upsert({
    where: { username: 'trunglnm' },
    update: {},
    create: {
      username: 'trunglnm',
      fullName: 'Lê Nguyễn Minh Trung',
      email: 'trunglnm@plusmoments.vn',
      passwordHash: DEFAULT_SUPER_ADMIN_HASH,
      role: 'SUPER_ADMIN',
      isActive: true,
    },
  });
  console.log(`✓ AdminUser Super Admin sẵn sàng: ${superAdmin.username}`);

  // 2. Ensure default SystemSetting exists with official PlusMoments contact details
  await prisma.systemSetting.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      siteName: 'PlusMoments Wedding Studio',
      tagline: 'Lưu giữ khoảnh khắc thanh xuân và tình yêu vĩnh cửu',
      defaultMetaTitle: 'PlusMoments | Studio Chụp Ảnh Cưới Phong Cách Luxury & Cảm Xúc',
      defaultMetaDescription:
        'PlusMoments Studio chuyên cung cấp dịch vụ chụp ảnh cưới Pre-Wedding, phóng sự cưới cao cấp với phong cách sang trọng, tự nhiên và đậm chất điện ảnh.',
      defaultOgImage: '',
      canonicalBaseUrl: 'https://plusmoments.vn',
      hotline: '0901577993',
      hotlineDisplay: '0901 577 993',
      zaloNumber: '0901577993',
      zaloUrl: 'https://zalo.me/0901577993',
      messengerUrl: 'https://m.me/plusmoments.vn',
      promoText: 'Đặt Lịch Tư Vấn Riêng',
      email: 'contact@plusmoments.vn',
      studioAddress: '32/35 Cao Thắng, P. Bàn Cờ, Q.3, TP. Hồ Chí Minh',
      openingHours: '09:00 - 21:00 (Thứ 2 - Chủ Nhật)',
      brandNamePart1: 'PLUS',
      brandNamePart2: 'MOMENTS',
      brandSubtitle: 'LUXURY WEDDING STUDIO',
      logoType: 'TEXT',
      footerAboutText:
        'Chúng tôi ghi lại những rung cảm tinh khôi và chân thành nhất trong tình yêu của bạn bằng ngôn ngữ ánh sáng điện ảnh.',
      footerCopyrightText: '© 2026 PlusMoments Wedding Studio. All rights reserved.',
      footerAddress: '32/35 Cao Thắng, P. Bàn Cờ, Q.3, TP. Hồ Chí Minh',
      footerHotline: '0901577993',
      footerEmail: 'contact@plusmoments.vn',
      footerWorkingHours: '09:00 - 21:00 (Thứ 2 - Chủ Nhật)',
    },
  });
  console.log('✓ SystemSetting mặc định sẵn sàng (Hotline/Zalo: 0901577993)');

  // 3. Ensure clean HomePageConfig exists (no fabricated stats)
  await prisma.homePageConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      heroBadge: 'LUXURY WEDDING PHOTOGRAPHY & CINEMATIC ART',
      heroTitle: 'Nơi Tình Yêu Trở Thành Tác Phẩm Nghệ Thuật',
      heroSubtitle:
        'PlusMoments lưu giữ ánh nhìn say đắm, những cái ôm siết chặt và rung cảm thuần khiết nhất của hai bạn trong từng khung hình điện ảnh.',
      heroBannerImage: '',
      statsJson: '[]',
      philosophyTitle: 'Nghệ Thuật Của Những Rung Cảm',
      philosophyText:
        'Chúng tôi ghi lại những khoảnh khắc chân thật và thuần khiết nhất trong ngày trọng đại của hai bạn.',
      showTestimonials: true,
      testimonialsTitle: 'Cảm Xúc Của Các Dâu Rể',
      testimonialsSubtitle:
        'Hạnh phúc của bạn chính là niềm tự hào lớn nhất của ekip sáng tạo PlusMoments',
    },
  });
  console.log('✓ HomePageConfig mặc định sẵn sàng');

  console.log('--- HOÀN TẤT KHỞI TẠO HỆ THỐNG SẠCH (KHÔNG DỮ LIỆU GIẢ) ---');
}

main()
  .catch((e) => {
    console.error('Lỗi khi chạy seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
