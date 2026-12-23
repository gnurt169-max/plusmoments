/**
 * SAFE ONE-TIME DATABASE CONTACT SYNC & MOCK DATA AUDIT SCRIPT
 *
 * 1. Automatically synchronizes studio contact settings (SystemSetting & StudioLocation)
 *    so ALL hotline, hotlineDisplay, zaloNumber, zaloUrl, footerHotline, and email body
 *    templates use ONLY 0901577993 / 0901 577 993 / https://zalo.me/0901577993.
 * 2. Audits business tables (Order, LeadBooking, Testimonial, Album, BlogPost, ServicePackage,
 *    ClientGallery, WeddingInvitation, Customer, PackageReview, HomePageConfig) for suspected
 *    test/mock records and prints a clear report for Super Admin review.
 *    STRICTLY READ-ONLY on customer/business records — NEVER auto-deletes any user data.
 *
 * Usage:
 *   npx tsx scripts/cleanup-contact-and-mock.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const OFFICIAL_PHONE = '0901577993';
const OFFICIAL_PHONE_DISPLAY = '0901 577 993';
const OFFICIAL_ZALO_URL = 'https://zalo.me/0901577993';
const OFFICIAL_ADDRESS = '32/35 Cao Thắng, P. Bàn Cờ, Q.3, TP. Hồ Chí Minh';

const LEGACY_PHONE_REGEX =
  /(?:0903[\s.-]?768[\s.-]?871|0908[\s.-]?123[\s.-]?456|0900[\s.-]?000[\s.-]?000|0912[\s.-]?345[\s.-]?678)/g;
const LEGACY_ZALO_REGEX =
  /https?:\/\/zalo\.me\/(?:0903768871|0908123456|0900000000|0912345678)/gi;

const SUSPECT_TEXT_REGEX =
  /\b(test|testing|demo|mock|mockup|dummy|lorem|ipsum|example\.com|test@|demo@)\b|nguyễn văn a|trần thị b|minh anh\s*&\s*quốc bảo|0903[\s.-]?768[\s.-]?871|0908[\s.-]?123[\s.-]?456|0900[\s.-]?000[\s.-]?000|0123456789/i;

function replaceLegacyContactsInText(value: string | null | undefined): string | null | undefined {
  if (!value) return value;
  return value
    .replace(LEGACY_ZALO_REGEX, OFFICIAL_ZALO_URL)
    .replace(LEGACY_PHONE_REGEX, OFFICIAL_PHONE_DISPLAY);
}

function normalizeDigits(val: string | null | undefined): string {
  return (val || '').replace(/[^0-9]/g, '');
}

async function syncStudioContacts() {
  console.log('\n============================================================');
  console.log('1. ĐỒNG BỘ THÔNG TIN LIÊN HỆ STUDIO -> 0901577993');
  console.log('============================================================');

  // 1A. SystemSetting
  const settings = await prisma.systemSetting.findMany();
  if (settings.length === 0) {
    console.log('ℹ️ Không có bản ghi SystemSetting nào trong DB.');
  }

  for (const s of settings) {
    const updates: Record<string, any> = {};
    const changedFields: string[] = [];

    if (normalizeDigits(s.hotline) !== OFFICIAL_PHONE) {
      updates.hotline = OFFICIAL_PHONE;
      changedFields.push(`hotline: "${s.hotline}" -> "${OFFICIAL_PHONE}"`);
    }
    if (normalizeDigits(s.hotlineDisplay) !== OFFICIAL_PHONE || s.hotlineDisplay !== OFFICIAL_PHONE_DISPLAY) {
      updates.hotlineDisplay = OFFICIAL_PHONE_DISPLAY;
      changedFields.push(`hotlineDisplay: "${s.hotlineDisplay}" -> "${OFFICIAL_PHONE_DISPLAY}"`);
    }
    if (normalizeDigits(s.zaloNumber) !== OFFICIAL_PHONE) {
      updates.zaloNumber = OFFICIAL_PHONE;
      changedFields.push(`zaloNumber: "${s.zaloNumber}" -> "${OFFICIAL_PHONE}"`);
    }
    if ((s.zaloUrl || '').trim() !== OFFICIAL_ZALO_URL) {
      updates.zaloUrl = OFFICIAL_ZALO_URL;
      changedFields.push(`zaloUrl: "${s.zaloUrl}" -> "${OFFICIAL_ZALO_URL}"`);
    }
    if (normalizeDigits(s.footerHotline) !== OFFICIAL_PHONE) {
      updates.footerHotline = OFFICIAL_PHONE;
      changedFields.push(`footerHotline: "${s.footerHotline}" -> "${OFFICIAL_PHONE}"`);
    }

    // Replace legacy addresses if still present
    if (s.studioAddress && /31\s*hùng\s*vương|123\s*đường\s*hoa\s*lan/i.test(s.studioAddress)) {
      updates.studioAddress = OFFICIAL_ADDRESS;
      changedFields.push(`studioAddress: "${s.studioAddress}" -> "${OFFICIAL_ADDRESS}"`);
    }
    if (s.footerAddress && /31\s*hùng\s*vương|123\s*đường\s*hoa\s*lan/i.test(s.footerAddress)) {
      updates.footerAddress = OFFICIAL_ADDRESS;
      changedFields.push(`footerAddress: "${s.footerAddress}" -> "${OFFICIAL_ADDRESS}"`);
    }

    // Replace legacy phone/Zalo strings inside email templates or footer copy
    const textFields = [
      'consultLeadEmailBody',
      'packageOrderEmailBody',
      'footerAboutText',
      'thankYouMessage',
    ] as const;

    for (const field of textFields) {
      const orig = s[field];
      const cleaned = replaceLegacyContactsInText(orig);
      if (orig && cleaned !== orig) {
        updates[field] = cleaned;
        changedFields.push(`${field}: đã thay thế số điện thoại/Zalo cũ -> ${OFFICIAL_PHONE_DISPLAY}`);
      }
    }

    if (changedFields.length > 0) {
      await prisma.systemSetting.update({
        where: { id: s.id },
        data: updates,
      });
      console.log(`✅ Đã cập nhật SystemSetting (id=${s.id}):`);
      for (const change of changedFields) {
        console.log(`   - ${change}`);
      }
    } else {
      console.log(`✓ SystemSetting (id=${s.id}) đã chuẩn 0901577993, không cần cập nhật.`);
    }
  }

  // 1B. StudioLocation
  const locations = await prisma.studioLocation.findMany();
  if (locations.length === 0) {
    console.log('ℹ️ Không có bản ghi StudioLocation nào trong DB.');
  }
  for (const loc of locations) {
    const updates: Record<string, any> = {};
    const changedFields: string[] = [];

    if (normalizeDigits(loc.hotline) !== OFFICIAL_PHONE) {
      updates.hotline = OFFICIAL_PHONE;
      changedFields.push(`hotline: "${loc.hotline}" -> "${OFFICIAL_PHONE}"`);
    }
    if (normalizeDigits(loc.hotlineDisplay) !== OFFICIAL_PHONE) {
      updates.hotlineDisplay = OFFICIAL_PHONE_DISPLAY;
      changedFields.push(`hotlineDisplay: "${loc.hotlineDisplay}" -> "${OFFICIAL_PHONE_DISPLAY}"`);
    }
    if (loc.address && /31\s*hùng\s*vương|123\s*đường\s*hoa\s*lan/i.test(loc.address)) {
      updates.address = OFFICIAL_ADDRESS;
      changedFields.push(`address: "${loc.address}" -> "${OFFICIAL_ADDRESS}"`);
    }

    if (changedFields.length > 0) {
      await prisma.studioLocation.update({
        where: { id: loc.id },
        data: updates,
      });
      console.log(`✅ Đã cập nhật StudioLocation (${loc.name}, id=${loc.id}):`);
      for (const change of changedFields) {
        console.log(`   - ${change}`);
      }
    } else {
      console.log(`✓ StudioLocation (${loc.name}) đã chuẩn 0901577993.`);
    }
  }
}

async function auditMockRecords() {
  console.log('\n============================================================');
  console.log('2. BÁO CÁO RÀ SOÁT DỮ LIỆU NGHI NGỜ TEST / MOCK (READ-ONLY)');
  console.log('   (Không tự ý xóa — chỉ liệt kê để Super Admin kiểm duyệt)');
  console.log('============================================================');

  let totalFlagged = 0;

  // Orders
  const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectOrders = orders.filter((o) => {
    const blob = [o.orderCode, o.customerName, o.customerEmail, o.customerPhone, o.packageName, o.notes].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob) || o.amount >= 500_000_000 || o.amount <= 10_000;
  });
  console.log(`\n[Order] Tổng: ${orders.length} | Nghi ngờ test/mock: ${suspectOrders.length}`);
  for (const o of suspectOrders) {
    totalFlagged++;
    console.log(
      `   ⚠️ Order ${o.orderCode} (id=${o.id}) | ${o.customerName} | SĐT: ${o.customerPhone} | Email: ${o.customerEmail} | Số tiền: ${o.amount.toLocaleString('vi-VN')}đ | Status: ${o.status}`
    );
  }

  // LeadBookings
  const leads = await prisma.leadBooking.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectLeads = leads.filter((l) => {
    const blob = [l.fullName, l.phone, l.email, l.customerEmail, l.zalo, l.notes, l.packageInterested].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob);
  });
  console.log(`\n[LeadBooking] Tổng: ${leads.length} | Nghi ngờ test/mock: ${suspectLeads.length}`);
  for (const l of suspectLeads) {
    totalFlagged++;
    console.log(
      `   ⚠️ Lead id=${l.id} | ${l.fullName} | SĐT: ${l.phone} | Email: ${l.email || l.customerEmail || '-'} | Status: ${l.status}`
    );
  }

  // Customers
  const customers = await prisma.customer.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectCustomers = customers.filter((c) => {
    const blob = [c.fullName, c.email, c.phone, c.address].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob);
  });
  console.log(`\n[Customer] Tổng: ${customers.length} | Nghi ngờ test/mock: ${suspectCustomers.length}`);
  for (const c of suspectCustomers) {
    totalFlagged++;
    console.log(`   ⚠️ Customer id=${c.id} | ${c.fullName} | Email: ${c.email} | SĐT: ${c.phone}`);
  }

  // Testimonials
  const testimonials = await prisma.testimonial.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectTestimonials = testimonials.filter((t) => {
    const blob = [t.coupleNames, t.quote, t.content, t.coverImageUrl, t.avatarUrl].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob) || /unsplash\.com/i.test(blob);
  });
  console.log(`\n[Testimonial] Tổng: ${testimonials.length} | Nghi ngờ test/mock: ${suspectTestimonials.length}`);
  for (const t of suspectTestimonials) {
    totalFlagged++;
    console.log(`   ⚠️ Testimonial id=${t.id} | ${t.coupleNames} | "${t.quote.slice(0, 70)}..."`);
  }

  // PackageReviews
  const reviews = await prisma.packageReview.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectReviews = reviews.filter((r) => {
    const blob = [r.authorName, r.authorEmail, r.comment].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob);
  });
  console.log(`\n[PackageReview] Tổng: ${reviews.length} | Nghi ngờ test/mock: ${suspectReviews.length}`);
  for (const r of suspectReviews) {
    totalFlagged++;
    console.log(`   ⚠️ Review id=${r.id} | ${r.authorName} (${r.authorEmail || '-'}) | "${r.comment.slice(0, 60)}..."`);
  }

  // Albums
  const albums = await prisma.album.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectAlbums = albums.filter((a) => {
    const blob = [a.title, a.slug, a.coupleNames, a.coverImage, a.description].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob) || /unsplash\.com/i.test(blob);
  });
  console.log(`\n[Album] Tổng: ${albums.length} | Nghi ngờ test/mock: ${suspectAlbums.length}`);
  for (const a of suspectAlbums) {
    totalFlagged++;
    console.log(`   ⚠️ Album id=${a.id} | slug=${a.slug} | ${a.title}`);
  }

  // ServicePackages
  const packages = await prisma.servicePackage.findMany({ orderBy: { orderIndex: 'asc' } });
  const suspectPackages = packages.filter((p) => {
    const blob = [p.name, p.slug, p.subtitle, p.deliverables, p.highlightPoints, p.coverImage].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob) || /unsplash\.com/i.test(blob);
  });
  console.log(`\n[ServicePackage] Tổng: ${packages.length} | Nghi ngờ test/mock: ${suspectPackages.length}`);
  for (const p of suspectPackages) {
    totalFlagged++;
    console.log(`   ⚠️ ServicePackage id=${p.id} | slug=${p.slug} | ${p.name}`);
  }

  // BlogPosts
  const posts = await prisma.blogPost.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectPosts = posts.filter((p) => {
    const blob = [p.title, p.slug, p.summary, p.coverImage].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob) || /unsplash\.com/i.test(blob);
  });
  console.log(`\n[BlogPost] Tổng: ${posts.length} | Nghi ngờ test/mock: ${suspectPosts.length}`);
  for (const p of suspectPosts) {
    totalFlagged++;
    console.log(`   ⚠️ BlogPost id=${p.id} | slug=${p.slug} | ${p.title}`);
  }

  // ClientGalleries (Proofing)
  const galleries = await prisma.clientGallery.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectGalleries = galleries.filter((g) => {
    const blob = [g.code, g.coupleName, g.studioMessage].join(' ');
    return SUSPECT_TEXT_REGEX.test(blob);
  });
  console.log(`\n[ClientGallery] Tổng: ${galleries.length} | Nghi ngờ test/mock: ${suspectGalleries.length}`);
  for (const g of suspectGalleries) {
    totalFlagged++;
    console.log(`   ⚠️ ClientGallery id=${g.id} | code=${g.code} | ${g.coupleName}`);
  }

  // WeddingInvitations
  const invitations = await prisma.weddingInvitation.findMany({ orderBy: { createdAt: 'desc' } });
  const suspectInvitations = invitations.filter((inv) => {
    const blob = [inv.slug, inv.groomName, inv.brideName, inv.venueName, inv.venueAddress].join(' ');
    // Exclude curated CMS sample invitations (mau-thiep-*) unless containing legacy phones/test markers
    if (inv.slug.startsWith('mau-thiep-') && !LEGACY_PHONE_REGEX.test(blob)) {
      return false;
    }
    return SUSPECT_TEXT_REGEX.test(blob);
  });
  console.log(`\n[WeddingInvitation] Tổng: ${invitations.length} | Nghi ngờ test/mock: ${suspectInvitations.length}`);
  for (const inv of suspectInvitations) {
    totalFlagged++;
    console.log(`   ⚠️ WeddingInvitation id=${inv.id} | slug=${inv.slug} | ${inv.groomName} & ${inv.brideName}`);
  }

  // HomePageConfig statsJson check
  const homeConfigs = await prisma.homePageConfig.findMany();
  for (const hc of homeConfigs) {
    if (hc.statsJson && /500\+/.test(hc.statsJson)) {
      console.log(`\n[HomePageConfig] Lưu ý: id=${hc.id} đang chứa chỉ số "500+" trong statsJson:`);
      console.log(`   ℹ️ ${hc.statsJson}`);
    }
    if (hc.heroBannerImage && /unsplash\.com/i.test(hc.heroBannerImage)) {
      totalFlagged++;
      console.log(`   ⚠️ HomePageConfig id=${hc.id} heroBannerImage trỏ tới Unsplash: ${hc.heroBannerImage}`);
    }
  }

  console.log('\n============================================================');
  console.log(`KẾT QUẢ RÀ SOÁT: Tổng cộng ${totalFlagged} bản ghi nghi ngờ cần Super Admin xem xét.`);
  console.log('============================================================\n');
}

async function main() {
  try {
    await syncStudioContacts();
    await auditMockRecords();
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('❌ Lỗi khi chạy cleanup-contact-and-mock:', err);
  process.exit(1);
});
