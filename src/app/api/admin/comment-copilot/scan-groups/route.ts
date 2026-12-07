import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import {
  analyzeDirectPostLeadWithGemini,
  fetchPublicFacebookPostSnippets,
  getGroupReaderCookieConfig,
} from '@/lib/comment-copilot';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/comment-copilot/scan-groups
 * Scans 1 specific MonitoredSocialSource (via sourceId) or ALL active saved Facebook Groups,
 * fetches public member posts seeking wedding photography/services, runs Gemini AI intent
 * analysis + real plusmoments.vn Blog/Album matching, deduplicates, and saves new opportunities.
 */
export async function POST(request: Request) {
  try {
    const session = await getFreshAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const allowed =
      hasModulePermission(session, 'ADMIN_ONLY') ||
      hasModulePermission(session, 'CONTACT') ||
      hasModulePermission(session, 'BLOG');
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const sourceId =
      typeof body?.sourceId === 'string' && body.sourceId.trim() ? body.sourceId.trim() : null;

    const targetSources = sourceId
      ? await prisma.monitoredSocialSource.findMany({ where: { id: sourceId } })
      : await prisma.monitoredSocialSource.findMany({
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
        });

    if (targetSources.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Chưa có link Facebook Group nào trong danh sách theo dõi. Vui lòng thêm ít nhất 1 Group ở cột trái.',
        },
        { status: 400 }
      );
    }

    const { cookie: readerCookie, hasCookie } = await getGroupReaderCookieConfig();

    let foundLeadsCount = 0;
    let anyCookieExpired = false;
    const privateGroupNames: string[] = [];
    const savedOpportunities: any[] = [];

    for (const src of targetSources.slice(0, 10)) {
      const fetched = await fetchPublicFacebookPostSnippets(src.pageUrl, {
        cookie: readerCookie || undefined,
      });
      if (fetched.cookieExpired) {
        anyCookieExpired = true;
        privateGroupNames.push(src.name);
        continue;
      }
      if (fetched.requiresLogin) {
        privateGroupNames.push(src.name);
        continue;
      }

      for (const snippet of fetched.snippets.slice(0, 5)) {
        // Anti-duplicate guard by content prefix
        const exists = await prisma.socialCommentOpportunity.findFirst({
          where: {
            OR: [
              { commentText: { startsWith: snippet.text.slice(0, 80) } },
              ...(snippet.url && snippet.url !== src.pageUrl ? [{ postUrl: snippet.url }] : []),
            ],
          },
          select: { id: true },
        });
        if (exists) continue;

        const analysis = await analyzeDirectPostLeadWithGemini({
          postContext: snippet.text,
          postUrl: snippet.url || src.pageUrl,
          sourceName: src.name,
        });

        if (!analysis.isPhotographerRequest || analysis.intentScore < 6) continue;

        const created = await prisma.socialCommentOpportunity.create({
          data: {
            sourceType: 'EXTERNAL_PAGE_SCAN',
            sourceName: src.name,
            postTitle: analysis.needSummary,
            postUrl: snippet.url || src.pageUrl,
            commenterName: snippet.authorName || 'Thành viên Group Facebook',
            commentText: analysis.calendarInsight
              ? `${snippet.text}\n📅 ${analysis.calendarInsight}`
              : snippet.text,
            intentCategory: analysis.intentCategory,
            intentScore: analysis.intentScore,
            matchedContentTitle: analysis.matchedContentTitle,
            matchedContentUrl: analysis.matchedContentUrl,
            suggestedReply: analysis.studioPitchReply,
            privateReplyText: analysis.softShareReply,
            status: 'PENDING',
          },
        });
        savedOpportunities.push(created);
        foundLeadsCount += 1;
      }
    }

    const message =
      foundLeadsCount > 0
        ? `✦ Đã quét ${targetSources.length} Group${hasCookie ? ' (bằng phiên đọc Group)' : ''}, phát hiện ${foundLeadsCount} bài đăng tiềm năng mới và soạn sẵn bình luận duyệt tay!`
        : anyCookieExpired
          ? 'Phiên Cookie đọc Group đã hết hạn, vui lòng cập nhật lại Cookie mới hoặc dùng nút Bookmarklet trên trình duyệt.'
          : privateGroupNames.length > 0
            ? `Đã kiểm tra ${targetSources.length} Group (${privateGroupNames.join(', ')} yêu cầu đăng nhập Facebook). Hãy bấm "🔑 Kết Nối Phiên Đọc Group" hoặc dùng "⚡ Bookmarklet 1-Chạm" để lấy bài đăng ngay!`
            : `Đã quét ${targetSources.length} Group${hasCookie ? ' (đã kết nối phiên đọc)' : ' công khai'} — hiện chưa có bài đăng tìm dịch vụ cưới mới nào (hoặc các bài đã được đưa vào danh sách).`;

    return NextResponse.json({
      success: true,
      scannedGroups: targetSources.length,
      foundLeadsCount,
      cookieExpired: anyCookieExpired,
      hasCookie,
      privateGroupNames,
      savedOpportunities,
      message,
    });
  } catch (error: any) {
    console.error('[SCAN_GROUPS_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi quét bài đăng từ Group Facebook.' },
      { status: 500 }
    );
  }
}
