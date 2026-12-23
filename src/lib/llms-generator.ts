import fs from 'fs';
import path from 'path';
import { prisma } from '@/lib/prisma';
import {
  DEFAULT_EMAIL,
  DEFAULT_PHONE,
  DEFAULT_PHONE_DISPLAY,
  DEFAULT_STUDIO_ADDRESS,
  buildZaloUrl,
  normalizePhoneDigits,
} from '@/lib/constants/contact';

interface LlmsContactInfo {
  hotline?: string | null;
  hotlineDisplay?: string | null;
  zaloNumber?: string | null;
  zaloUrl?: string | null;
  studioAddress?: string | null;
  email?: string | null;
}

export function formatLlmsMarkdown(
  packages: Array<{ name: string; price?: any; subtitle?: string | null }> = [],
  posts: Array<{ title: string; slug: string; summary?: string | null }> = [],
  contact?: LlmsContactInfo | null
): string {
  const hotlineDigits = normalizePhoneDigits(contact?.hotline || DEFAULT_PHONE);
  const hotlineDisplay = contact?.hotlineDisplay?.trim() || contact?.hotline?.trim() || DEFAULT_PHONE_DISPLAY;
  const zaloUrl = buildZaloUrl(contact?.zaloUrl, contact?.zaloNumber || hotlineDigits);
  const studioAddress = contact?.studioAddress?.trim() || DEFAULT_STUDIO_ADDRESS;
  const email = contact?.email?.trim() || DEFAULT_EMAIL;

  const packageLines =
    packages.length > 0
      ? packages
          .map((pkg) => {
            const numericPrice = pkg.price != null ? Number(pkg.price) : 0;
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

/**
 * Regenerates public/llms.txt statically on disk.
 * Invoked asynchronously in admin package/post CRUD routes to keep llms.txt always fresh.
 */
export async function regenerateLlmsTxt(): Promise<void> {
  const outputPath = path.join(process.cwd(), 'public', 'llms.txt');

  let packages: any[] = [];
  let posts: any[] = [];
  let contact: LlmsContactInfo | null = null;

  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Prisma query timed out after 3000ms')), 3000)
    );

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
  } catch (err: any) {
    console.warn('[regenerateLlmsTxt] Cảnh báo đọc DB (sử dụng liên hệ mặc định chuẩn):', err?.message);
  }

  const content = formatLlmsMarkdown(packages, posts, contact);

  try {
    const publicDir = path.dirname(outputPath);
    if (!fs.existsSync(publicDir)) {
      await fs.promises.mkdir(publicDir, { recursive: true });
    }
    await fs.promises.writeFile(outputPath, content, 'utf-8');
  } catch (err) {
    console.error('[regenerateLlmsTxt] Không thể ghi file public/llms.txt:', err);
  }
}
