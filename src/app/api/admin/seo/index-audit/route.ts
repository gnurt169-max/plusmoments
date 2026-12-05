import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { getSystemSettings } from '@/lib/settings';
import {
  getCanonicalBaseUrl,
  getGscSiteUrl,
  resolveGoogleIndexingCredentials,
  parseServiceAccountJsonString,
  inspectGoogleUrlsBatch,
  requestGoogleBatchIndex,
  testGoogleSearchConsoleConnection,
} from '@/lib/google-indexing';
import { revalidateTag } from 'next/cache';

export const dynamic = 'force-dynamic';

type UrlCategory = 'CORE' | 'ALBUM' | 'BLOG' | 'INVITATION';

interface InventoryEntry {
  url: string;
  category: UrlCategory;
  title: string;
}

async function collectDynamicUrlInventory(baseUrl: string): Promise<InventoryEntry[]> {
  const cleanBase = baseUrl.replace(/\/+$/, '');

  const corePages: InventoryEntry[] = [
    { url: `${cleanBase}`, category: 'CORE', title: 'Trang Chủ — PlusMoments Studio' },
    { url: `${cleanBase}/bo-suu-tap`, category: 'CORE', title: 'Bộ Sưu Tập Ảnh Cưới' },
    { url: `${cleanBase}/bang-gia`, category: 'CORE', title: 'Bảng Giá & Gói Dịch Vụ Cưới' },
    { url: `${cleanBase}/blog`, category: 'CORE', title: 'Cẩm Nang Cưới (Blog)' },
    { url: `${cleanBase}/thiep-cuoi-online`, category: 'CORE', title: 'Thiệp Cưới Online Bespoke' },
    { url: `${cleanBase}/lien-he`, category: 'CORE', title: 'Liên Hệ & Đặt Lịch Tư Vấn' },
  ];

  const [albums, blogPosts, invitations] = await Promise.all([
    prisma.album.findMany({
      where: { published: true },
      orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }, { updatedAt: 'desc' }],
      select: { slug: true, title: true, coupleNames: true },
    }),
    prisma.blogPost.findMany({
      where: { published: true },
      orderBy: { publishedAt: 'desc' },
      select: { slug: true, title: true },
    }),
    prisma.weddingInvitation.findMany({
      where: { isPublished: true },
      orderBy: { updatedAt: 'desc' },
      select: { slug: true, groomName: true, brideName: true },
    }),
  ]);

  const albumEntries: InventoryEntry[] = albums.map((a) => ({
    url: `${cleanBase}/bo-suu-tap/${a.slug}`,
    category: 'ALBUM',
    title: a.coupleNames && a.coupleNames !== 'Cô dâu & Chú rể'
      ? `${a.title} (${a.coupleNames})`
      : a.title,
  }));

  const blogEntries: InventoryEntry[] = blogPosts.map((b) => ({
    url: `${cleanBase}/blog/${b.slug}`,
    category: 'BLOG',
    title: b.title,
  }));

  const invitationEntries: InventoryEntry[] = invitations.map((inv) => ({
    url: `${cleanBase}/thiep-cuoi/${inv.slug}`,
    category: 'INVITATION',
    title: `${inv.slug.startsWith('mau-thiep-') ? '[Mẫu] ' : ''}Thiệp cưới ${inv.groomName} & ${inv.brideName}`,
  }));

  const deduped = new Map<string, InventoryEntry>();
  for (const item of [...corePages, ...albumEntries, ...blogEntries, ...invitationEntries]) {
    if (!deduped.has(item.url)) {
      deduped.set(item.url, item);
    }
  }

  return Array.from(deduped.values());
}

async function syncInventoryToDatabase(baseUrl: string) {
  const entries = await collectDynamicUrlInventory(baseUrl);
  const validUrls = new Set(entries.map((e) => e.url));

  // Upsert all current public URLs while preserving existing audit results
  for (const entry of entries) {
    await prisma.urlIndexStatus.upsert({
      where: { url: entry.url },
      update: {
        category: entry.category,
        title: entry.title,
      },
      create: {
        url: entry.url,
        category: entry.category,
        title: entry.title,
        isIndexed: false,
        verdict: null,
      },
    });
  }

  // Clean up unpublished/deleted URLs no longer in inventory
  const existing = await prisma.urlIndexStatus.findMany({ select: { id: true, url: true } });
  const staleIds = existing.filter((row) => !validUrls.has(row.url)).map((row) => row.id);
  if (staleIds.length > 0) {
    await prisma.urlIndexStatus.deleteMany({
      where: { id: { in: staleIds } },
    });
  }

  return entries.length;
}

const CATEGORY_ORDER: Record<string, number> = {
  CORE: 0,
  ALBUM: 1,
  BLOG: 2,
  INVITATION: 3,
};

async function loadAuditSnapshot(baseUrl: string) {
  const rows = await prisma.urlIndexStatus.findMany({
    orderBy: [{ updatedAt: 'desc' }],
  });

  rows.sort((a, b) => {
    const ca = CATEGORY_ORDER[a.category] ?? 9;
    const cb = CATEGORY_ORDER[b.category] ?? 9;
    if (ca !== cb) return ca - cb;
    return a.url.localeCompare(b.url);
  });

  const total = rows.length;
  const indexed = rows.filter((r) => r.isIndexed).length;
  const unchecked = rows.filter((r) => !r.lastCheckedAt).length;
  const notIndexed = rows.filter((r) => r.lastCheckedAt && !r.isIndexed).length;
  const canonicalIssues = rows.filter((r) => r.canonicalMismatch).length;
  const indexedPercent = total > 0 ? Math.round((indexed / total) * 100) : 0;

  const { account, source } = await resolveGoogleIndexingCredentials();

  return {
    configured: Boolean(account),
    credentialSource: source,
    serviceAccountEmail: account?.client_email || null,
    baseUrl,
    siteUrl: getGscSiteUrl(baseUrl),
    stats: {
      total,
      indexed,
      notIndexed,
      unchecked,
      canonicalIssues,
      indexedPercent,
    },
    items: rows.map((r) => ({
      ...r,
      lastCrawlTime: r.lastCrawlTime ? r.lastCrawlTime.toISOString() : null,
      lastCheckedAt: r.lastCheckedAt ? r.lastCheckedAt.toISOString() : null,
      lastRequestedAt: r.lastRequestedAt ? r.lastRequestedAt.toISOString() : null,
      updatedAt: r.updatedAt.toISOString(),
    })),
  };
}

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập quản trị' }, { status: 401 });
    }

    const settings = await getSystemSettings().catch(() => null);
    const baseUrl = getCanonicalBaseUrl(settings?.canonicalBaseUrl);

    const existingCount = await prisma.urlIndexStatus.count();
    if (existingCount === 0) {
      await syncInventoryToDatabase(baseUrl);
    }

    const snapshot = await loadAuditSnapshot(baseUrl);
    return NextResponse.json({ success: true, ...snapshot });
  } catch (error: any) {
    console.error('[SEO_INDEX_AUDIT_GET]', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi tải dữ liệu kiểm tra Index' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập quản trị' }, { status: 401 });
    }

    const settings = await getSystemSettings().catch(() => null);
    const baseUrl = getCanonicalBaseUrl(settings?.canonicalBaseUrl);
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'sync');

    // 1. SYNC ALL PUBLIC URLS FROM DATABASE & CORE PAGES
    if (action === 'sync') {
      const syncedCount = await syncInventoryToDatabase(baseUrl);
      const snapshot = await loadAuditSnapshot(baseUrl);
      return NextResponse.json({
        success: true,
        action: 'sync',
        syncedCount,
        message: `Đã đồng bộ thành công ${syncedCount} URL công khai từ hệ thống.`,
        ...snapshot,
      });
    }

    // 2. INSPECT BATCH (UP TO 10 URLS/CALL) VIA GOOGLE URL INSPECTION API
    if (action === 'inspect') {
      const urls: string[] = Array.isArray(body.urls)
        ? body.urls.map((u: unknown) => String(u || '').trim()).filter(Boolean).slice(0, 10)
        : [];

      if (urls.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Danh sách URL cần kiểm tra trống.' },
          { status: 400 }
        );
      }

      const inspectRes = await inspectGoogleUrlsBatch(urls, baseUrl);
      if (!inspectRes.configured) {
        return NextResponse.json({
          success: true,
          action: 'inspect',
          configured: false,
          siteUrl: inspectRes.siteUrl,
          message: inspectRes.message,
          results: [],
        });
      }

      const now = new Date();
      for (const item of inspectRes.results) {
        await prisma.urlIndexStatus
          .update({
            where: { url: item.url },
            data: {
              isIndexed: item.isIndexed,
              verdict: item.verdict,
              coverageState: item.coverageState,
              userCanonical: item.userCanonical,
              googleCanonical: item.googleCanonical,
              canonicalMismatch: item.canonicalMismatch,
              lastCrawlTime: item.lastCrawlTime ? new Date(item.lastCrawlTime) : null,
              lastCheckedAt: now,
            },
          })
          .catch(() => {});
      }

      const snapshot = await loadAuditSnapshot(baseUrl);
      return NextResponse.json({
        success: true,
        action: 'inspect',
        inspectedCount: inspectRes.results.length,
        results: inspectRes.results,
        ...snapshot,
      });
    }

    // 3. REQUEST GOOGLE INDEXING API (URL_UPDATED) FOR UNINDEXED URLS
    if (action === 'request-index') {
      const urls: string[] = Array.isArray(body.urls)
        ? body.urls.map((u: unknown) => String(u || '').trim()).filter(Boolean).slice(0, 25)
        : [];

      if (urls.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Chưa chọn URL nào để ép Google Index.' },
          { status: 400 }
        );
      }

      const batchResult = await requestGoogleBatchIndex(urls, baseUrl);
      const now = new Date();

      if (batchResult.configured) {
        const succeededUrls = batchResult.results.filter((r) => r.ok).map((r) => r.url);
        if (succeededUrls.length > 0) {
          await prisma.urlIndexStatus.updateMany({
            where: { url: { in: succeededUrls } },
            data: { lastRequestedAt: now },
          });
        }
      }

      const snapshot = await loadAuditSnapshot(baseUrl);
      return NextResponse.json({
        success: true,
        action: 'request-index',
        batchResult,
        message: batchResult.configured
          ? `Đã gửi yêu cầu Google Index cho ${batchResult.succeeded}/${batchResult.total} URL.`
          : 'Chưa cấu hình GOOGLE_INDEXING_CREDENTIALS — hãy dùng nút "Soi trên GSC" để gửi yêu cầu Index trực tiếp.',
        ...snapshot,
      });
    }

    // 4. MANUAL STATUS MARK (FALLBACK WHEN SERVICE ACCOUNT IS NOT YET CONFIGURED)
    if (action === 'mark-manual') {
      const targetUrl = String(body.url || '').trim();
      const isIndexed = Boolean(body.isIndexed);
      if (!targetUrl) {
        return NextResponse.json({ success: false, error: 'Thiếu URL' }, { status: 400 });
      }

      await prisma.urlIndexStatus.update({
        where: { url: targetUrl },
        data: {
          isIndexed,
          verdict: isIndexed ? 'PASS' : 'NEUTRAL',
          coverageState: isIndexed
            ? 'Đã xác nhận Index (Kiểm tra thủ công)'
            : 'Chưa Index (Kiểm tra thủ công)',
          lastCheckedAt: new Date(),
        },
      });

      const snapshot = await loadAuditSnapshot(baseUrl);
      return NextResponse.json({
        success: true,
        action: 'mark-manual',
        message: isIndexed ? 'Đã đánh dấu URL là Đã Index.' : 'Đã đánh dấu URL là Chưa Index.',
        ...snapshot,
      });
    }

    // 5. SAVE GOOGLE SERVICE ACCOUNT JSON TO DB & TEST LIVE GSC CONNECTION
    if (action === 'save-and-test-credentials' || action === 'test-credentials') {
      const rawJson =
        typeof body.googleServiceAccountJson === 'string'
          ? body.googleServiceAccountJson.trim()
          : '';

      if (action === 'save-and-test-credentials') {
        if (rawJson) {
          const parsed = parseServiceAccountJsonString(rawJson);
          if (!parsed) {
            return NextResponse.json(
              {
                success: false,
                error:
                  'File Google Service Account JSON không đúng định dạng (thiếu client_email hoặc private_key).',
              },
              { status: 400 }
            );
          }
        }

        await prisma.systemSetting.upsert({
          where: { id: 'default' },
          update: { googleServiceAccountJson: rawJson || null },
          create: { id: 'default', googleServiceAccountJson: rawJson || null },
        });
        try {
          revalidateTag('settings');
        } catch {}
      }

      const testRes = await testGoogleSearchConsoleConnection(
        rawJson || undefined,
        baseUrl
      );
      const snapshot = await loadAuditSnapshot(baseUrl);

      return NextResponse.json({
        success: true,
        action,
        testResult: testRes,
        message: testRes.message,
        ...snapshot,
      });
    }

    return NextResponse.json(
      { success: false, error: `Hành động không hợp lệ: ${action}` },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('[SEO_INDEX_AUDIT_POST]', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý kiểm tra Google Index' },
      { status: 500 }
    );
  }
}
