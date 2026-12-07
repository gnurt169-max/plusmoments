import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isCorruptedFirstComment } from '@/lib/facebook-editorial-engine';
import {
  buildVietnamScheduledDate,
  generateSingleAutoPost,
  getOrCreateSocialAutoConfig,
  getVietnamDayBounds,
  publishPostToFacebookGraphAPI,
  regenerateFirstCommentForPost,
  resolveFacebookCredentials,
  runDailyAutopilotTick,
  testFacebookConnection,
} from '@/lib/social-autopilot';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const view = (searchParams.get('view') || '').trim().toLowerCase();
    const statusFilter = (searchParams.get('status') || 'ALL').trim().toUpperCase();
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, Number(searchParams.get('page')) || 1);
    const limit = Math.min(50, Math.max(5, Number(searchParams.get('limit')) || 20));

    const { dateStr, startUtc, endUtc } = getVietnamDayBounds();

    // Build history query scope: all processed posts (PUBLISHED/FAILED) or posts from previous days
    const baseHistoryCondition: any = {
      OR: [{ status: { in: ['PUBLISHED', 'FAILED'] } }, { scheduledFor: { lt: startUtc } }],
    };

    let statusWhere: any = baseHistoryCondition;
    if (statusFilter === 'PUBLISHED') {
      statusWhere = { status: 'PUBLISHED' };
    } else if (statusFilter === 'FAILED') {
      statusWhere = { status: 'FAILED' };
    }

    const historyWhere: any = search
      ? {
          AND: [
            statusWhere,
            {
              OR: [
                { albumTitle: { contains: search, mode: 'insensitive' } },
                { caption: { contains: search, mode: 'insensitive' } },
                { fbPostId: { contains: search, mode: 'insensitive' } },
                { errorMessage: { contains: search, mode: 'insensitive' } },
              ],
            },
          ],
        }
      : statusWhere;

    const enrichPostsWithAlbums = async <
      T extends { albumId: string | null; albumSlug: string | null; albumTitle: string | null }
    >(
      posts: T[]
    ): Promise<T[]> => {
      const albumIds = Array.from(
        new Set(posts.map((p) => p.albumId).filter((id): id is string => Boolean(id)))
      );
      if (albumIds.length === 0) return posts;
      const albums = await prisma.album.findMany({
        where: { id: { in: albumIds } },
        select: { id: true, slug: true, title: true },
      });
      const albumMap = new Map(albums.map((a) => [a.id, { slug: a.slug, title: a.title }]));
      return posts.map((p) => {
        if (!p.albumId) return p;
        const matched = albumMap.get(p.albumId);
        if (!matched) return p;
        return {
          ...p,
          albumSlug: matched.slug || p.albumSlug,
          albumTitle: p.albumTitle || matched.title,
        };
      });
    };

    const [
      historyRaw,
      historyFilteredTotal,
      historyAllCount,
      historyPublishedCount,
      historyFailedCount,
    ] = await Promise.all([
      prisma.scheduledSocialPost.findMany({
        where: historyWhere,
        orderBy: [{ publishedAt: 'desc' }, { scheduledFor: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.scheduledSocialPost.count({ where: historyWhere }),
      prisma.scheduledSocialPost.count({ where: baseHistoryCondition }),
      prisma.scheduledSocialPost.count({ where: { status: 'PUBLISHED' } }),
      prisma.scheduledSocialPost.count({ where: { status: 'FAILED' } }),
    ]);

    const historyItems = await enrichPostsWithAlbums(historyRaw);
    const historyPayload = {
      items: historyItems,
      total: historyFilteredTotal,
      totalAll: historyAllCount,
      counts: {
        all: historyAllCount,
        published: historyPublishedCount,
        failed: historyFailedCount,
      },
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(historyFilteredTotal / limit)),
    };

    // Fast path when UI specifically fetches paginated/filtered history tab
    if (view === 'history') {
      return NextResponse.json({
        success: true,
        vietnamDate: dateStr,
        history: historyPayload,
      });
    }

    const [config, setting, todayPostsRaw] = await Promise.all([
      getOrCreateSocialAutoConfig(),
      prisma.systemSetting.findUnique({ where: { id: 'default' } }),
      prisma.scheduledSocialPost.findMany({
        where: { scheduledFor: { gte: startUtc, lte: endUtc } },
        orderBy: [{ slotIndex: 'asc' }, { scheduledFor: 'asc' }],
      }),
    ]);

    let todayPosts = await enrichPostsWithAlbums(todayPostsRaw);

    // Auto-repair any existing post in Today's Queue whose firstComment is missing, corrupted (e.g. "16) ..."), or truncated mid-sentence
    const corruptedOrMissing = todayPosts.filter((p) => isCorruptedFirstComment(p.firstComment));
    if (corruptedOrMissing.length > 0) {
      const backfilledMap = new Map<string, string | null>();
      await Promise.all(
        corruptedOrMissing.slice(0, 6).map(async (p) => {
          try {
            const updated = await regenerateFirstCommentForPost(p.id);
            backfilledMap.set(p.id, updated.firstComment);
          } catch {}
        })
      );
      if (backfilledMap.size > 0) {
        todayPosts = todayPosts.map((p) =>
          backfilledMap.has(p.id) ? { ...p, firstComment: backfilledMap.get(p.id) ?? p.firstComment } : p
        );
      }
    }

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
      recentHistory: historyItems,
      history: historyPayload,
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
        process.env.FB_ACCESS_TOKEN ||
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
      const res = await publishPostToFacebookGraphAPI(post, undefined, 'MANUAL');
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
      if (typeof body.firstComment === 'string') updateData.firstComment = body.firstComment.trim();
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

    if (action === 'regenerate_first_comment') {
      const postId = String(body.postId || '').trim();
      if (!postId) {
        return NextResponse.json({ success: false, error: 'Thiếu ID bài đăng.' }, { status: 400 });
      }
      const customCaption = typeof body.caption === 'string' ? body.caption : undefined;
      const updated = await regenerateFirstCommentForPost(postId, customCaption);
      return NextResponse.json({
        success: true,
        post: updated,
        firstComment: updated.firstComment,
        message: `✦ AI đã viết lại bình luận đầu tiên khớp 100% ngữ cảnh cho Bài #${updated.slotIndex}!`,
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
