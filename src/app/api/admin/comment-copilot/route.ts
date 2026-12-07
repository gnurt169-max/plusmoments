import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import { getOrCreateSocialAutoConfig, resolveFacebookCredentials } from '@/lib/social-autopilot';
import {
  analyzeCommentsWithGemini,
  parseRawCommentsBlock,
  sendFacebookCommentReplyAndPrivateMessage,
} from '@/lib/comment-copilot';

export const dynamic = 'force-dynamic';

async function requireCommentCopilotAccess() {
  const session = await getFreshAdminSession();
  if (!session) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        { success: false, error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
        { status: 401 }
      ),
    };
  }

  const allowed =
    hasModulePermission(session, 'ADMIN_ONLY') ||
    hasModulePermission(session, 'CONTACT') ||
    hasModulePermission(session, 'BLOG');

  if (!allowed) {
    return {
      authorized: false as const,
      response: NextResponse.json(
        {
          success: false,
          error: 'Bạn không có quyền truy cập phân hệ AI Kéo Khách Từ Comment.',
        },
        { status: 403 }
      ),
    };
  }

  return { authorized: true as const, session };
}

export async function GET() {
  try {
    const auth = await requireCommentCopilotAccess();
    if (!auth.authorized) return auth.response;

    const [sources, opportunities, config, pendingCount] = await Promise.all([
      prisma.monitoredSocialSource.findMany({
        orderBy: { createdAt: 'desc' },
      }),
      prisma.socialCommentOpportunity.findMany({
        orderBy: [{ createdAt: 'desc' }],
        take: 100,
      }),
      getOrCreateSocialAutoConfig(),
      prisma.socialCommentOpportunity.count({
        where: { status: 'PENDING', intentScore: { gte: 6 } },
      }),
    ]);

    const creds = resolveFacebookCredentials(config);

    return NextResponse.json({
      success: true,
      pendingCount,
      sources,
      opportunities,
      config: {
        autoReplyComments: Boolean(config.autoReplyComments),
        autoPrivateReply: Boolean(config.autoPrivateReply),
        webhookVerifyToken:
          config.webhookVerifyToken ||
          process.env.FB_WEBHOOK_VERIFY_TOKEN ||
          'plusmoments_fb_webhook_2026',
        fbConnected: Boolean(creds.pageId && creds.accessToken),
        fbPageId: creds.pageId || null,
      },
    });
  } catch (error: any) {
    console.error('[GET_COMMENT_COPILOT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi tải dữ liệu AI Comment Copilot.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireCommentCopilotAccess();
    if (!auth.authorized) return auth.response;

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    // 1. Analyze pasted post context + comments from external Facebook Page/Group
    if (action === 'analyze_paste') {
      const sourceName = String(body.sourceName || 'Cộng đồng Cưới Hỏi Facebook').trim();
      const postTitle = String(body.postTitle || '').trim();
      const postUrl = String(body.postUrl || '').trim() || null;
      const postContext = String(body.postContext || postTitle || '').trim();
      const rawCommentsText = String(body.rawCommentsText || '').trim();

      if (!rawCommentsText) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng dán ít nhất 1 bình luận để AI phân tích.' },
          { status: 400 }
        );
      }

      const parsedComments = parseRawCommentsBlock(rawCommentsText);
      if (parsedComments.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Không nhận diện được nội dung bình luận hợp lệ.' },
          { status: 400 }
        );
      }

      const analyzedList = await analyzeCommentsWithGemini({
        postContext,
        comments: parsedComments,
        sourceName,
      });

      const savedOpportunities = [];
      let highIntentCount = 0;

      for (const item of analyzedList) {
        const isHighIntent = item.intentScore >= 6;
        if (isHighIntent) highIntentCount += 1;

        // Persist qualified opportunities (intentScore >= 6) into queue
        if (isHighIntent) {
          const created = await prisma.socialCommentOpportunity.create({
            data: {
              sourceType: 'EXTERNAL_PAGE_SCAN',
              sourceName,
              postTitle: postTitle || postContext.slice(0, 120) || 'Bài đăng cộng đồng',
              postUrl,
              commenterName: item.commenterName,
              commentText: item.commentText,
              intentCategory: item.intentCategory,
              intentScore: item.intentScore,
              matchedContentTitle: item.matchedContentTitle,
              matchedContentUrl: item.matchedContentUrl,
              suggestedReply: item.suggestedReply,
              privateReplyText: item.privateReplyText,
              status: 'PENDING',
            },
          });
          savedOpportunities.push(created);
        }
      }

      return NextResponse.json({
        success: true,
        totalScanned: analyzedList.length,
        highIntentCount,
        ignoredCount: analyzedList.length - highIntentCount,
        savedOpportunities,
        allAnalyzed: analyzedList,
        message:
          highIntentCount > 0
            ? `✨ AI đã phát hiện ${highIntentCount}/${analyzedList.length} bình luận tiềm năng (điểm ≥ 6) và ghép sẵn bài viết PlusMoments khớp nhất!`
            : `Đã quét ${analyzedList.length} bình luận nhưng chưa có bình luận nào có nhu cầu chụp cưới rõ ràng (điểm ≥ 6).`,
      });
    }

    // 2. Add Monitored Social Source
    if (action === 'add_source') {
      const name = String(body.name || '').trim();
      const pageUrl = String(body.pageUrl || '').trim();
      const pageId = String(body.pageId || '').trim() || null;

      if (!name || !pageUrl) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng nhập tên Fanpage/Nhóm và đường dẫn URL.' },
          { status: 400 }
        );
      }

      const created = await prisma.monitoredSocialSource.create({
        data: { name, pageUrl, pageId, isActive: true },
      });

      return NextResponse.json({
        success: true,
        source: created,
        message: `Đã thêm nguồn theo dõi "${name}"!`,
      });
    }

    // 3. Delete Monitored Social Source
    if (action === 'delete_source') {
      const id = String(body.id || '').trim();
      if (!id) {
        return NextResponse.json({ success: false, error: 'Thiếu ID nguồn cần xóa.' }, { status: 400 });
      }
      await prisma.monitoredSocialSource.delete({ where: { id } }).catch(() => {});
      return NextResponse.json({ success: true, message: 'Đã xóa nguồn theo dõi.' });
    }

    // 4. Update Opportunity status or edited reply
    if (action === 'update_status') {
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      const suggestedReply =
        typeof body.suggestedReply === 'string' ? body.suggestedReply.trim() : undefined;

      if (!id || !['PENDING', 'REPLIED', 'IGNORED'].includes(status)) {
        return NextResponse.json({ success: false, error: 'Dữ liệu cập nhật không hợp lệ.' }, { status: 400 });
      }

      const updated = await prisma.socialCommentOpportunity.update({
        where: { id },
        data: {
          status,
          ...(suggestedReply !== undefined ? { suggestedReply } : {}),
        },
      });

      return NextResponse.json({ success: true, opportunity: updated });
    }

    // 5. Send Reply + optional Private Reply on Own Facebook Page
    if (action === 'send_own_page_reply') {
      const id = String(body.id || '').trim();
      const sendPrivate = Boolean(body.sendPrivate);
      const customReply = typeof body.suggestedReply === 'string' ? body.suggestedReply.trim() : '';

      const opp = await prisma.socialCommentOpportunity.findUnique({ where: { id } });
      if (!opp || !opp.commentId) {
        return NextResponse.json(
          { success: false, error: 'Cơ hội này không có Facebook commentId từ Fanpage chính chủ.' },
          { status: 400 }
        );
      }

      const replyText = customReply || opp.suggestedReply;
      const fbRes = await sendFacebookCommentReplyAndPrivateMessage({
        commentId: opp.commentId,
        publicReplyText: replyText,
        privateReplyText: sendPrivate ? opp.privateReplyText || replyText : null,
      });

      if (!fbRes.publicReplyOk) {
        return NextResponse.json(
          {
            success: false,
            error: `Không thể gửi phản hồi qua Facebook Graph API: ${fbRes.error || 'Kiểm tra lại quyền Page Token.'}`,
          },
          { status: 400 }
        );
      }

      const updated = await prisma.socialCommentOpportunity.update({
        where: { id: opp.id },
        data: {
          status: 'REPLIED',
          suggestedReply: replyText,
          privateReplySent: opp.privateReplySent || fbRes.privateReplyOk,
        },
      });

      return NextResponse.json({
        success: true,
        opportunity: updated,
        privateReplyOk: fbRes.privateReplyOk,
        message: fbRes.privateReplyOk
          ? 'Đã trả lời bình luận công khai và gửi tin nhắn riêng Messenger thành công!'
          : 'Đã trả lời bình luận công khai trên Fanpage thành công!',
      });
    }

    // 6. Save Auto-Reply Config for Own Page
    if (action === 'save_config') {
      const autoReplyComments = Boolean(body.autoReplyComments);
      const autoPrivateReply = Boolean(body.autoPrivateReply);
      const webhookVerifyToken =
        String(body.webhookVerifyToken || '').trim() || 'plusmoments_fb_webhook_2026';

      const updated = await prisma.socialAutoConfig.upsert({
        where: { id: 'default' },
        create: {
          id: 'default',
          autoReplyComments,
          autoPrivateReply,
          webhookVerifyToken,
        },
        update: {
          autoReplyComments,
          autoPrivateReply,
          webhookVerifyToken,
        },
      });

      return NextResponse.json({
        success: true,
        config: {
          autoReplyComments: updated.autoReplyComments,
          autoPrivateReply: updated.autoPrivateReply,
          webhookVerifyToken: updated.webhookVerifyToken,
        },
        message: 'Đã lưu cấu hình Tự động trả lời & Inbox Fanpage!',
      });
    }

    return NextResponse.json({ success: false, error: 'Hành động không hợp lệ.' }, { status: 400 });
  } catch (error: any) {
    console.error('[POST_COMMENT_COPILOT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý AI Comment Copilot.' },
      { status: 500 }
    );
  }
}
