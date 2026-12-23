import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outputPath = path.join(rootDir, 'public', 'llms.txt');

const DEFAULT_PHONE = '0901577993';
const DEFAULT_PHONE_DISPLAY = '0901 577 993';
const DEFAULT_ZALO_URL = 'https://zalo.me/0901577993';
const DEFAULT_STUDIO_ADDRESS = '32/35 Cao Thắng, P. Bàn Cờ, Q.3, TP. Hồ Chí Minh';
const DEFAULT_EMAIL = 'contact@plusmoments.vn';

export function formatLlmsMarkdown(packages = [], posts = [], contact = null) {
  const hotlineDisplay = contact?.hotlineDisplay || contact?.hotline || DEFAULT_PHONE_DISPLAY;
  const hotlineDigits = (contact?.hotline || DEFAULT_PHONE).replace(/[^0-9]/g, '') || DEFAULT_PHONE;
  const zaloUrl = contact?.zaloUrl || `https://zalo.me/${hotlineDigits}`;
  const studioAddress = contact?.studioAddress || DEFAULT_STUDIO_ADDRESS;
  const email = contact?.email || DEFAULT_EMAIL;

  const packageLines =
    packages.length > 0
      ? packages
          .map((pkg) => {
            const numericPrice = Number(pkg.price);
            const priceText =
              Number.isFinite(numericPrice) && numericPrice > 0
                ? `Giá từ ${numericPrice.toLocaleString('vi-VN')} VNĐ.`
                : 'Báo giá thiết kế riêng (Bespoke).';
            const subtitleText = pkg.subtitle
              ? pkg.subtitle.replace(/\s+/g, ' ').trim()
              : '';
            return `- [${pkg.name}](https://plusmoments.vn/bang-gia): ${priceText} ${subtitleText}`.trim();
          })
          .join('\n')
      : `- Xem bảng giá và thông tin các gói dịch vụ cập nhật trực tiếp tại [Bảng giá dịch vụ PlusMoments](https://plusmoments.vn/bang-gia).`;

  const postLines =
    posts.length > 0
      ? posts
          .map((post) => {
            const summaryText = post.summary
              ? `: ${post.summary.replace(/\s+/g, ' ').trim()}`
              : '';
            return `- [${post.title}](https://plusmoments.vn/blog/${post.slug})${summaryText}`;
          })
          .join('\n')
      : `- Xem các bài viết cẩm nang cưới mới nhất tại [Cẩm nang cưới PlusMoments](https://plusmoments.vn/blog).`;

  return `# PlusMoments - Studio Chụp Ảnh Cưới & Phóng Sự Cưới Luxury tại TP.HCM

> PlusMoments là thương hiệu nhiếp ảnh cưới cao cấp theo phong cách Cinematic & Fine Art tại Thành phố Hồ Chí Minh, chuyên cung cấp dịch vụ chụp ảnh Pre-Wedding, Phóng sự cưới (Wedding Journalism), trang phục cưới thiết kế và trang điểm cô dâu nghệ thuật.

## Thông Tin Liên Hệ & Studio
- Website chính thức: https://plusmoments.vn
- Hotline: ${hotlineDisplay} (${hotlineDigits})
- Zalo tư vấn trực tiếp: ${zaloUrl}
- Email: ${email}
- Địa chỉ Studio: ${studioAddress}
- Trang liên hệ & đặt lịch tư vấn: https://plusmoments.vn/lien-he

## Danh Mục Trang Chính
- [Trang chủ](https://plusmoments.vn/): Tổng quan phong cách nghệ thuật, các bộ sưu tập tiêu biểu và dịch vụ cưới tại PlusMoments.
- [Bộ sưu tập ảnh cưới](https://plusmoments.vn/bo-suu-tap): Thư viện các album Pre-Wedding và phóng sự cưới thực tế của khách hàng.
- [Bảng giá dịch vụ](https://plusmoments.vn/bang-gia): Thông tin chi tiết các gói chụp ảnh cưới, quyền lợi đi kèm và câu hỏi thường gặp.
- [Cẩm nang cưới](https://plusmoments.vn/blog): Kiến thức, kinh nghiệm chuẩn bị lễ cưới và gợi ý concept chụp ảnh.
- [Liên hệ & Studio](https://plusmoments.vn/lien-he): Đặt lịch hẹn tư vấn trực tiếp và nhận báo giá chi tiết.

## Các Gói Dịch Vụ Nổi Bật
${packageLines}

## Bài Viết Cẩm Nang Cưới Mới Nhất
${postLines}
`;
}

async function main() {
  console.log('⚡ [generate-llms] Đang tạo file tĩnh public/llms.txt...');
  const prisma = new PrismaClient({
    log: ['error'],
  });

  let packages = [];
  let posts = [];
  let contact = null;

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Prisma query timed out after 3000ms')), 3000)
  );

  try {
    const fetchData = Promise.all([
      prisma.servicePackage.findMany({
        where: { published: true },
        select: { name: true, price: true, subtitle: true },
        orderBy: { orderIndex: 'asc' },
        take: 10,
      }),
      prisma.blogPost.findMany({
        where: { published: true },
        select: { title: true, slug: true, summary: true },
        orderBy: { publishedAt: 'desc' },
        take: 10,
      }),
      prisma.systemSetting.findUnique({
        where: { id: 'default' },
        select: {
          hotline: true,
          hotlineDisplay: true,
          zaloNumber: true,
          zaloUrl: true,
          studioAddress: true,
          email: true,
        },
      }),
    ]);

    const [pkgs, pts, setting] = await Promise.race([fetchData, timeoutPromise]);
    packages = pkgs || [];
    posts = pts || [];
    contact = setting || null;
  } catch (err) {
    console.warn('⚠️ [generate-llms] Cảnh báo kết nối DB hoặc timeout (dùng liên hệ mặc định chuẩn):', err.message);
  } finally {
    await prisma.$disconnect().catch(() => {});
  }

  const content = formatLlmsMarkdown(packages, posts, contact);

  const publicDir = path.dirname(outputPath);
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  fs.writeFileSync(outputPath, content, 'utf-8');
  console.log(`✅ [generate-llms] Đã tạo thành công ${outputPath} (${Buffer.byteLength(content, 'utf8')} bytes)`);
}

main().catch((err) => {
  console.error('❌ [generate-llms] Lỗi tạo llms.txt:', err);
  try {
    const fallback = formatLlmsMarkdown([], [], null);
    fs.writeFileSync(outputPath, fallback, 'utf-8');
    console.log('✅ [generate-llms] Đã ghi llms.txt chuẩn vào public/llms.txt');
  } catch {}
  process.exit(0);
});
