import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import {
  buildVietnamScheduledDate,
  generateSingleAutoPost,
  getOrCreateSocialAutoConfig,
  getVietnamDayBounds,
  publishPostToFacebookGraphAPI,
  resolveFacebookCredentials,
  runDailyAutopilotTick,
  testFacebookConnection,
} from '@/lib/social-autopilot';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const [config, setting] = await Promise.all([
      getOrCreateSocialAutoConfig(),
      prisma.systemSetting.findUnique({ where: { id: 'default' } }),
    ]);

    const { dateStr, startUtc, endUtc } = getVietnamDayBounds();
    const sevenDaysAgo = new Date(startUtc.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [todayPostsRaw, recentHistoryRaw] = await Promise.all([
      prisma.scheduledSocialPost.findMany({
        where: { scheduledFor: { gte: startUtc, lte: endUtc } },
        orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }],
      }),
      prisma.scheduledSocialPost.findMany({
        where: { scheduledFor: { gte: sevenDaysAgo, lt: startUtc } },
        orderBy: { scheduledFor: 'desc' },
        take: 18,
      }),
    ]);

    // Enrich posts with authoritative album.slug & album.title from Album table
    const albumIds = Array.from(
      new Set(
        [...todayPostsRaw, ...recentHistoryRaw]
          .map((p) => p.albumId)
          .filter((id): id is string => Boolean(id))
      )
    );
    const albumMap = new Map<string, { slug: string; title: string }>();
    if (albumIds.length > 0) {
      const albums = await prisma.album.findMany({
        where: { id: { in: albumIds } },
        select: { id: true, slug: true, title: true },
      });
      albums.forEach((a) => albumMap.set(a.id, { slug: a.slug, title: a.title }));
    }

    const enrichPost = <T extends { albumId: string | null; albumSlug: string | null; albumTitle: string | null }>(
      p: T
    ): T => {
      if (!p.albumId) return p;
      const matched = albumMap.get(p.albumId);
      if (!matched) return p;
      return {
        ...p,
        albumSlug: matched.slug || p.albumSlug,
        albumTitle: p.albumTitle || matched.title,
      };
    };

    const todayPosts = todayPostsRaw.map(enrichPost);
    const recentHistory = recentHistoryRaw.map(enrichPost);

    const baseUrl = (setting?.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/+$/, '');
    const cronSecret =
      process.env.CRON_SECRET?.trim() ||
      process.env.SESSION_SECRET?.trim() ||
      'plusmoments_autopilot_cron_2026';

    const fbCreds = resolveFacebookCredentials(config);

    return NextResponse.json({
      success: true,
      vietnamDate: dateStr,
      config,
      todayPosts,
      recentHistory,
      fbConnectionReady: fbCreds.source !== 'none',
      fbCredsSource: fbCreds.source,
      effectiveFbPageId: fbCreds.pageId || '',
      cronCommand: `*/15 * * * * curl -s "${baseUrl}/api/cron/social-autopost?secret=${cronSecret}"`,
      cronEndpointUrl: `${baseUrl}/api/cron/social-autopost?secret=${cronSecret}`,
    });
  } catch (error: any) {
    console.error('[ADMIN_SOCIAL_AUTOPILOT_GET_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể tải dữ liệu Auto-Post.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const {
      isEnabled,
      postsPerDay,
      scheduleTimes,
      autoPublishToFb,
      fbPageId,
      fbAccessToken,
    } = body;

    const cleanTimes = Array.isArray(scheduleTimes)
      ? scheduleTimes
          .map((t: any) => String(t || '').trim())
          .filter((t: string) => /^\d{2}:\d{2}$/.test(t))
      : ['08:30', '13:30', '20:00'];

    const updated = await prisma.socialAutoConfig.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        isEnabled: isEnabled !== undefined ? Boolean(isEnabled) : true,
        postsPerDay: Math.min(6, Math.max(1, Number(postsPerDay) || 3)),
        scheduleTimes: cleanTimes.length > 0 ? cleanTimes : ['08:30', '13:30', '20:00'],
        autoPublishToFb: Boolean(autoPublishToFb),
        fbPageId: typeof fbPageId === 'string' && fbPageId.trim() ? fbPageId.trim() : null,
        fbAccessToken:
          typeof fbAccessToken === 'string' && fbAccessToken.trim() ? fbAccessToken.trim() : null,
      },
      update: {
        ...(isEnabled !== undefined ? { isEnabled: Boolean(isEnabled) } : {}),
        ...(postsPerDay !== undefined
          ? { postsPerDay: Math.min(6, Math.max(1, Number(postsPerDay) || 3)) }
          : {}),
        ...(cleanTimes.length > 0 ? { scheduleTimes: cleanTimes } : {}),
        ...(autoPublishToFb !== undefined ? { autoPublishToFb: Boolean(autoPublishToFb) } : {}),
        ...(fbPageId !== undefined
          ? { fbPageId: typeof fbPageId === 'string' && fbPageId.trim() ? fbPageId.trim() : null }
          : {}),
        ...(fbAccessToken !== undefined
          ? {
              fbAccessToken:
                typeof fbAccessToken === 'string' && fbAccessToken.trim()
                  ? fbAccessToken.trim()
                  : null,
            }
          : {}),
      },
    });

    return NextResponse.json({
      success: true,
      config: updated,
      message: 'Đã lưu cấu hình Auto-Post Fanpage thành công!',
    });
  } catch (error: any) {
    console.error('[ADMIN_SOCIAL_AUTOPILOT_PUT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi lưu cấu hình Auto-Post.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { action } = body;

    if (action === 'generate_today') {
      const result = await runDailyAutopilotTick({
        forceGenerateOnly: true,
        ignoreEnabledFlag: true,
      });
      return NextResponse.json({
        success: true,
        ...result,
        message:
          result.generatedCount > 0
            ? `✨ Đã tạo mới ${result.generatedCount} bài (tổng ${result.posts.length} bài sẵn sàng cho hôm nay)!`
            : `Hôm nay đã có đủ ${result.posts.length} bài trong hàng đợi.`,
      });
    }

    if (action === 'test_connection') {
      const config = await getOrCreateSocialAutoConfig();
      const pageId = (body.fbPageId || config.fbPageId || process.env.FB_PAGE_ID || '').trim();
      const accessToken = (
        body.fbAccessToken ||
        config.fbAccessToken ||
        process.env.FB_PAGE_ACCESS_TOKEN ||
        ''
      ).trim();

      const testRes = await testFacebookConnection(pageId, accessToken);
      if (!testRes.ok) {
        return NextResponse.json(
          { success: false, error: testRes.error || 'Kết nối Facebook thất bại.' },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        pageId: testRes.pageId,
        pageName: testRes.pageName,
        tokenExchanged: testRes.tokenExchanged,
        message: testRes.tokenExchanged
          ? `✅ Kết nối thành công tới Fanpage "${testRes.pageName}" (ID: ${testRes.pageId}) — Đã tự động quy đổi sang Page Access Token & xác thực quyền pages_manage_posts!`
          : `✅ Kết nối thành công tới Fanpage "${testRes.pageName}" (ID: ${testRes.pageId}) — Page Access Token & quyền pages_manage_posts hợp lệ!`,
      });
    }

    if (action === 'publish_post') {
      const postId = String(body.postId || '').trim();
      if (!postId) {
        return NextResponse.json({ success: false, error: 'Thiếu ID bài đăng.' }, { status: 400 });
      }
      const post = await prisma.scheduledSocialPost.findUnique({ where: { id: postId } });
      if (!post) {
        return NextResponse.json({ success: false, error: 'Không tìm thấy bài đăng.' }, { status: 404 });
      }
      const res = await publishPostToFacebookGraphAPI(post);
      if (!res.ok) {
        return NextResponse.json(
          { success: false, error: res.error, post: res.updatedPost },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        fbPostId: res.fbPostId,
        post: res.updatedPost,
        message: `🚀 Đã đăng thành công lên Fanpage Facebook (Post ID: ${res.fbPostId})!`,
      });
    }

    if (action === 'rewrite_post') {
      const postId = String(body.postId || '').trim();
      if (!postId) {
        return NextResponse.json({ success: false, error: 'Thiếu ID bài đăng.' }, { status: 400 });
      }
      const existing = await prisma.scheduledSocialPost.findUnique({ where: { id: postId } });
      if (!existing) {
        return NextResponse.json({ success: false, error: 'Không tìm thấy bài đăng.' }, { status: 404 });
      }
      const refreshPhotos = Boolean(body.refreshPhotos);
      const updated = await generateSingleAutoPost(existing.slotIndex, existing.scheduledFor, {
        existingPostId: existing.id,
        forceAlbumId: refreshPhotos ? null : existing.albumId,
        keepExistingImages: refreshPhotos ? undefined : existing.imageUrls,
        excludeChunks: existing.chunksUsed || [],
      });
      return NextResponse.json({
        success: true,
        post: updated,
        message: refreshPhotos
          ? `✨ AI đã đổi bộ ảnh mới & viết lại Bài #${updated.slotIndex}!`
          : `✨ AI đã viết lại nội dung hoàn toàn mới cho Bài #${updated.slotIndex}!`,
      });
    }

    if (action === 'update_post') {
      const postId = String(body.postId || '').trim();
      if (!postId) {
        return NextResponse.json({ success: false, error: 'Thiếu ID bài đăng.' }, { status: 400 });
      }
      const updateData: Record<string, any> = {};
      if (typeof body.caption === 'string') updateData.caption = body.caption;
      if (typeof body.status === 'string') updateData.status = body.status;
      if (typeof body.timeHHMM === 'string' && /^\d{2}:\d{2}$/.test(body.timeHHMM.trim())) {
        updateData.scheduledFor = buildVietnamScheduledDate(body.timeHHMM.trim());
      }
      const updated = await prisma.scheduledSocialPost.update({
        where: { id: postId },
        data: updateData,
      });
      return NextResponse.json({
        success: true,
        post: updated,
        message: 'Đã lưu thay đổi bài đăng.',
      });
    }

    if (action === 'delete_post') {
      const postId = String(body.postId || '').trim();
      if (!postId) {
        return NextResponse.json({ success: false, error: 'Thiếu ID bài đăng.' }, { status: 400 });
      }
      await prisma.scheduledSocialPost.delete({ where: { id: postId } });
      return NextResponse.json({
        success: true,
        message: 'Đã xóa bài khỏi hàng đợi hôm nay.',
      });
    }

    return NextResponse.json({ success: false, error: 'Hành động không hợp lệ.' }, { status: 400 });
  } catch (error: any) {
    console.error('[ADMIN_SOCIAL_AUTOPILOT_POST_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý yêu cầu Auto-Post.' },
      { status: 500 }
    );
  }
}
