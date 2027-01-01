import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import { getSystemSettings } from '@/lib/settings';
import {
  buildGscInspectUrl,
  getCanonicalBaseUrl,
  requestGoogleBatchIndex,
  requestGoogleUrlIndex,
  revalidateSeoPaths,
} from '@/lib/google-indexing';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const session = await getFreshAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }
    if (session.mustChangePassword) {
      return NextResponse.json(
        {
          success: false,
          mustChangePassword: true,
          error: 'Vui lòng đổi mật khẩu lần đầu để kích hoạt tài khoản trước khi thực hiện thao tác.',
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { albumId, slug, url: customUrl, mode } = body as {
      albumId?: string;
      slug?: string;
      url?: string;
      mode?: 'single' | 'all';
    };

    const canIndexAll = hasModulePermission(session, 'ADMIN_ONLY');
    const canIndexSingle =
      canIndexAll ||
      hasModulePermission(session, 'ALBUMS') ||
      hasModulePermission(session, 'BLOG');

    if (mode === 'all' && !canIndexAll) {
      return NextResponse.json(
        { success: false, error: 'Chỉ Quản trị Tổng (Admin) mới có quyền ép Index toàn bộ website.' },
        { status: 403 }
      );
    }
    if (!canIndexSingle) {
      return NextResponse.json(
        { success: false, error: 'Bạn không có quyền gửi yêu cầu Google Index cho phân hệ này.' },
        { status: 403 }
      );
    }

    const settings = await getSystemSettings().catch(() => null);
    const baseUrl = getCanonicalBaseUrl(settings?.canonicalBaseUrl);
    const now = new Date();

    // MODE: RE-INDEX ALL MAIN PAGES & PUBLISHED ALBUMS
    if (mode === 'all') {
      const publishedAlbums = await prisma.album.findMany({
        where: { published: true },
        select: { id: true, slug: true },
      });

      const coreUrls = [
        `${baseUrl}`,
        `${baseUrl}/bo-suu-tap`,
        `${baseUrl}/bang-gia`,
        `${baseUrl}/blog`,
        `${baseUrl}/thiep-cuoi-online`,
        `${baseUrl}/lien-he`,
      ];
      const albumUrls = publishedAlbums.map((a) => `${baseUrl}/bo-suu-tap/${a.slug}`);
      const allUrls = [...coreUrls, ...albumUrls];

      // 1. Revalidate all Next.js caches & sitemap
      revalidateSeoPaths();
      publishedAlbums.forEach((a) => revalidateSeoPaths(a.slug));

      // 2. Call Google Indexing API (or graceful fallback if credentials aren't configured)
      const batch = await requestGoogleBatchIndex(allUrls, baseUrl);
      const nextStatus = batch.configured && batch.succeeded > 0 ? 'INDEX_REQUESTED' : 'PENDING';

      // 3. Persist lastIndexedAt & indexStatus on published albums so sitemap lastModified refreshes immediately
      if (publishedAlbums.length > 0) {
        await prisma.album.updateMany({
          where: { published: true },
          data: {
            lastIndexedAt: now,
            indexStatus: nextStatus,
          },
        });
      }

      const sitemapUrl = `${baseUrl}/sitemap.xml`;
      const gscInspectUrl = buildGscInspectUrl(baseUrl, baseUrl);

      return NextResponse.json({
        success: true,
        mode: 'all',
        url: baseUrl,
        configured: batch.configured,
        status: nextStatus,
        totalUrls: batch.total,
        indexedCount: batch.succeeded,
        failedCount: batch.failed,
        lastIndexedAt: now.toISOString(),
        sitemapUrl,
        gscInspectUrl,
        message: batch.configured
          ? `🔄 Đã xóa cache, làm mới Sitemap và gửi Google Indexing API thành công ${batch.succeeded}/${batch.total} URL!`
          : `🔄 Đã xóa sạch cache Next.js & cập nhật Sitemap.xml (${allUrls.length} URL). Chưa cấu hình GOOGLE_INDEXING_CREDENTIALS — hãy bấm nút mở Google Search Console để gửi Index nhanh.`,
      });
    }

    // MODE: SINGLE ALBUM OR SINGLE URL
    let targetAlbum: { id: string; slug: string; title: string } | null = null;
    if (albumId) {
      targetAlbum = await prisma.album.findUnique({
        where: { id: albumId },
        select: { id: true, slug: true, title: true },
      });
    } else if (slug) {
      targetAlbum = await prisma.album.findUnique({
        where: { slug },
        select: { id: true, slug: true, title: true },
      });
    }

    const effectiveSlug = targetAlbum?.slug || slug;
    const targetUrl =
      customUrl ||
      (effectiveSlug ? `${baseUrl}/bo-suu-tap/${effectiveSlug}` : baseUrl);

    // 1. Revalidate Next.js caches immediately
    revalidateSeoPaths(effectiveSlug);

    // 2. Request Google Indexing API
    const indexResult = await requestGoogleUrlIndex(targetUrl, baseUrl);
    const dbStatus = indexResult.configured && indexResult.ok ? 'INDEX_REQUESTED' : 'PENDING';

    // 3. Update Album status in PostgreSQL
    if (targetAlbum) {
      await prisma.album.update({
        where: { id: targetAlbum.id },
        data: {
          lastIndexedAt: now,
          indexStatus: dbStatus,
        },
      });
    }

    return NextResponse.json({
      success: true,
      mode: 'single',
      albumId: targetAlbum?.id || null,
      slug: effectiveSlug || null,
      url: targetUrl,
      configured: indexResult.configured,
      status: dbStatus,
      httpStatus: indexResult.httpStatus,
      lastIndexedAt: now.toISOString(),
      sitemapUrl: `${baseUrl}/sitemap.xml`,
      gscInspectUrl: indexResult.gscInspectUrl,
      message: indexResult.message,
    });
  } catch (error: any) {
    console.error('[SEO_REQUEST_INDEX_ERROR]', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi gửi yêu cầu Google Index.' },
      { status: 500 }
    );
  }
}
