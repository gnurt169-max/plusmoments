import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import { getOrCreateSocialAutoConfig, resolveFacebookCredentials } from '@/lib/social-autopilot';
import {
  analyzeCommentsWithGemini,
  analyzeDirectPostLeadWithGemini,
  fetchPublicFacebookPostSnippets,
  getGroupReaderCookieConfig,
  getRadarHeartbeatStatus,
  parseRawCommentsBlock,
  regenerateReplyForOpportunity,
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

    const [sources, opportunities, config, pendingCount, readerConfig, radarStatus] =
      await Promise.all([
        prisma.monitoredSocialSource.findMany({
          orderBy: { createdAt: 'desc' },
        }),
        prisma.socialCommentOpportunity.findMany({
          orderBy: [{ createdAt: 'desc' }],
          take: 100,
        }),
        getOrCreateSocialAutoConfig(),
        prisma.socialCommentOpportunity.count({
          where: { status: 'PENDING', intentScore: { gte: 5 } },
        }),
        getGroupReaderCookieConfig(),
        getRadarHeartbeatStatus(),
      ]);

    const creds = resolveFacebookCredentials(config);

    return NextResponse.json({
      success: true,
      pendingCount,
      sources,
      opportunities,
      radarStatus,
      config: {
        autoReplyComments: Boolean(config.autoReplyComments),
        autoPrivateReply: Boolean(config.autoPrivateReply),
        webhookVerifyToken:
          config.webhookVerifyToken ||
          process.env.FB_WEBHOOK_VERIFY_TOKEN ||
          'plusmoments_fb_webhook_2026',
        fbConnected: Boolean(creds.pageId && creds.accessToken),
        fbPageId: creds.pageId || null,
        hasGroupReaderCookie: readerConfig.hasCookie,
        groupReaderCookieHint: readerConfig.cookieHint,
        browserIngestKey: readerConfig.ingestKey,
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

    // 1. Analyze Direct Post ("Tìm thợ / Tìm chụp"), Post + Comments, OR Batch Multi-URLs
    if (action === 'analyze_paste') {
      const sourceName = String(body.sourceName || 'Hội Nhóm Cưới Hỏi Facebook').trim();
      const postTitle = String(body.postTitle || '').trim();
      const rawPostUrl = String(body.postUrl || '').trim();
      const postContext = String(body.postContext || postTitle || '').trim();
      const rawCommentsText = String(body.rawCommentsText || '').trim();

      // Detect if user pasted multiple Facebook URLs (Batch URL Mode: 1 URL per line in postUrl or postContext)
      const batchUrlLines = rawPostUrl
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => /^https?:\/\//i.test(l));

      if (!rawPostUrl && !postContext && !rawCommentsText) {
        return NextResponse.json(
          {
            success: false,
            error: 'Vui lòng dán ít nhất Link bài viết tìm thợ, Nội dung bài đăng hoặc Danh sách bình luận.',
          },
          { status: 400 }
        );
      }

      const savedOpportunities: any[] = [];

      // Mode A: Batch Multi-URL Mode (>= 2 URLs pasted)
      if (batchUrlLines.length >= 2) {
        for (const singleUrl of batchUrlLines.slice(0, 10)) {
          const fetched = await fetchPublicFacebookPostSnippets(singleUrl);
          const snippetText =
            fetched.snippets[0]?.text ||
            postContext ||
            `Bài đăng tìm thợ chụp ảnh cưới tại ${singleUrl}`;
          const directLead = await analyzeDirectPostLeadWithGemini({
            postContext: snippetText,
            postUrl: fetched.resolvedUrl || singleUrl,
            sourceName,
          });

          const created = await prisma.socialCommentOpportunity.create({
            data: {
              sourceType: 'EXTERNAL_PAGE_SCAN',
              sourceName,
              postTitle: directLead.detectedDate
                ? `Tìm thợ ngày ${directLead.detectedDate}${directLead.detectedLocation ? ` • ${directLead.detectedLocation}` : ''}`
                : snippetText.slice(0, 110),
              postUrl: fetched.resolvedUrl || singleUrl,
              commenterName: 'Chủ Bài Viết Tìm Thợ (Direct Post Lead)',
              commentText:
                directLead.calendarInsight
                  ? `${snippetText}\n📅 ${directLead.calendarInsight}`
                  : snippetText,
              intentCategory: directLead.intentCategory,
              intentScore: directLead.intentScore,
              matchedContentTitle: directLead.matchedContentTitle,
              matchedContentUrl: directLead.matchedContentUrl,
              suggestedReply: directLead.studioPitchReply,
              privateReplyText: directLead.softShareReply,
              status: 'PENDING',
            },
          });
          savedOpportunities.push(created);
        }

        return NextResponse.json({
          success: true,
          totalScanned: batchUrlLines.length,
          highIntentCount: savedOpportunities.length,
          savedOpportunities,
          message: `✦ Đã phân tích hàng loạt ${savedOpportunities.length} link bài tìm thợ và soạn sẵn 2 phương án câu chào cho từng bài!`,
        });
      }

      const singlePostUrl = batchUrlLines[0] || rawPostUrl || null;

      // Mode B: Direct Post-Level Lead Analysis (runs whenever postUrl or postContext is provided!)
      let directPostLeadCreated = false;
      if (singlePostUrl || postContext) {
        let effectiveContext = postContext;
        if (!effectiveContext && singlePostUrl) {
          const fetched = await fetchPublicFacebookPostSnippets(singlePostUrl);
          effectiveContext =
            fetched.snippets[0]?.text ||
            `Khách đăng bài tìm ekip chụp ảnh cưới tại ${sourceName} (${singlePostUrl})`;
        }

        const directLead = await analyzeDirectPostLeadWithGemini({
          postContext: effectiveContext,
          postUrl: singlePostUrl,
          sourceName,
        });

        if (directLead.isPhotographerRequest || !rawCommentsText) {
          const created = await prisma.socialCommentOpportunity.create({
            data: {
              sourceType: 'EXTERNAL_PAGE_SCAN',
              sourceName,
              postTitle: directLead.detectedDate
                ? `Tìm thợ ngày ${directLead.detectedDate}${directLead.detectedLocation ? ` • ${directLead.detectedLocation}` : ''}`
                : postTitle || effectiveContext.slice(0, 110),
              postUrl: singlePostUrl,
              commenterName: 'Chủ Bài Viết Tìm Thợ (Direct Post Lead)',
              commentText: directLead.calendarInsight
                ? `${effectiveContext}\n📅 ${directLead.calendarInsight}`
                : effectiveContext,
              intentCategory: directLead.intentCategory,
              intentScore: directLead.intentScore,
              matchedContentTitle: directLead.matchedContentTitle,
              matchedContentUrl: directLead.matchedContentUrl,
              suggestedReply: directLead.studioPitchReply,
              privateReplyText: directLead.softShareReply,
              status: 'PENDING',
            },
          });
          savedOpportunities.push(created);
          directPostLeadCreated = true;
        }
      }

      // Mode C: Optional Comment List Analysis (if user also pasted comments below the post)
      let commentHighIntentCount = 0;
      let totalCommentsScanned = 0;
      if (rawCommentsText) {
        const parsedComments = parseRawCommentsBlock(rawCommentsText);
        totalCommentsScanned = parsedComments.length;
        if (parsedComments.length > 0) {
          const analyzedList = await analyzeCommentsWithGemini({
            postContext,
            comments: parsedComments,
            sourceName,
          });

          for (const item of analyzedList) {
            if (item.intentScore >= 6) {
              commentHighIntentCount += 1;
              const created = await prisma.socialCommentOpportunity.create({
                data: {
                  sourceType: 'EXTERNAL_PAGE_SCAN',
                  sourceName,
                  postTitle: postTitle || postContext.slice(0, 120) || 'Bài đăng cộng đồng',
                  postUrl: singlePostUrl,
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
        }
      }

      return NextResponse.json({
        success: true,
        totalScanned: totalCommentsScanned + (directPostLeadCreated ? 1 : 0),
        highIntentCount: savedOpportunities.length,
        savedOpportunities,
        message:
          directPostLeadCreated && commentHighIntentCount > 0
            ? `✦ Đã soạn 2 phương án chào Chủ Bài Viết Tìm Thợ + phát hiện thêm ${commentHighIntentCount} bình luận tiềm năng!`
            : directPostLeadCreated
              ? `✦ Đã phân tích bài đăng tìm thợ (kèm tra cứu Lịch Đỏ–Xanh) và soạn sẵn 2 phương án câu trả lời!`
              : commentHighIntentCount > 0
                ? `✦ AI đã phát hiện ${commentHighIntentCount}/${totalCommentsScanned} bình luận tiềm năng!`
                : 'Chưa phát hiện bình luận nào có nhu cầu chụp cưới rõ ràng (điểm ≥ 6).',
      });
    }

    // 1.5. Saved Group Radar Scanner (Scan 1 specific group or ALL active MonitoredSocialSources)
    if (action === 'scan_sources') {
      const targetSourceId = typeof body.sourceId === 'string' && body.sourceId.trim() ? body.sourceId.trim() : null;
      const targetSources = targetSourceId
        ? await prisma.monitoredSocialSource.findMany({ where: { id: targetSourceId } })
        : await prisma.monitoredSocialSource.findMany({ where: { isActive: true } });

      if (targetSources.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Chưa có Fanpage / Hội nhóm nào trong danh sách theo dõi.' },
          { status: 400 }
        );
      }

      let foundLeadsCount = 0;
      const privateGroupNames: string[] = [];
      const savedOpportunities: any[] = [];

      for (const src of targetSources.slice(0, 8)) {
        const fetched = await fetchPublicFacebookPostSnippets(src.pageUrl);
        if (fetched.requiresLogin) {
          privateGroupNames.push(src.name);
          continue;
        }

        for (const snippet of fetched.snippets.slice(0, 3)) {
          // Deduplicate against already saved opportunities with same commentText
          const exists = await prisma.socialCommentOpportunity.findFirst({
            where: { commentText: { startsWith: snippet.text.slice(0, 80) } },
            select: { id: true },
          });
          if (exists) continue;

          const directLead = await analyzeDirectPostLeadWithGemini({
            postContext: snippet.text,
            postUrl: snippet.url || src.pageUrl,
            sourceName: src.name,
          });

          const created = await prisma.socialCommentOpportunity.create({
            data: {
              sourceType: 'EXTERNAL_PAGE_SCAN',
              sourceName: src.name,
              postTitle: directLead.detectedDate
                ? `Tìm thợ ngày ${directLead.detectedDate}`
                : `Bài tìm thợ từ ${src.name}`,
              postUrl: snippet.url || src.pageUrl,
              commenterName: 'Chủ Bài Viết Tìm Thợ (Direct Post Lead)',
              commentText: directLead.calendarInsight
                ? `${snippet.text}\n📅 ${directLead.calendarInsight}`
                : snippet.text,
              intentCategory: directLead.intentCategory,
              intentScore: directLead.intentScore,
              matchedContentTitle: directLead.matchedContentTitle,
              matchedContentUrl: directLead.matchedContentUrl,
              suggestedReply: directLead.studioPitchReply,
              privateReplyText: directLead.softShareReply,
              status: 'PENDING',
            },
          });
          savedOpportunities.push(created);
          foundLeadsCount += 1;
        }
      }

      const msg =
        foundLeadsCount > 0
          ? `✦ Đã quét ${targetSources.length} nhóm, tìm thấy ${foundLeadsCount} bài đăng tìm thợ mới và soạn sẵn câu trả lời!`
          : privateGroupNames.length > 0
            ? `Đã quét ${targetSources.length} nhóm (${privateGroupNames.join(', ')} đang bật chế độ riêng tư yêu cầu đăng nhập Facebook). Hãy mở nhóm và dán trực tiếp link/nội dung bài tìm thợ vào ô bên trên để AI gen câu trả lời ngay!`
            : `Đã quét ${targetSources.length} nhóm công khai, hiện chưa thấy bài tìm thợ mới nào (bạn có thể dán trực tiếp link bài tìm thợ vào ô bên trên).`;

      return NextResponse.json({
        success: true,
        scannedGroups: targetSources.length,
        foundLeadsCount,
        privateGroupNames,
        savedOpportunities,
        message: msg,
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

    // 4.5. Regenerate an alternative AI reply angle for an existing opportunity ("↻ Viết Lại")
    if (action === 'regenerate_reply') {
      const id = String(body.id || '').trim();
      if (!id) {
        return NextResponse.json({ success: false, error: 'Thiếu ID bài đăng cần viết lại.' }, { status: 400 });
      }
      const updated = await regenerateReplyForOpportunity(id);
      return NextResponse.json({
        success: true,
        opportunity: updated,
        message: '✦ Đã tạo lại câu bình luận theo một góc tiếp cận mới!',
      });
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

    // 7. Save or Clear Read-Only Facebook Group Reader Cookie (FACEBOOK_GROUP_READER_COOKIE)
    if (action === 'save_group_cookie') {
      const clear = Boolean(body.clear);
      const rawCookie = clear ? '' : String(body.cookie || '').replace(/[\r\n]+/g, ' ').trim();

      if (!clear) {
        if (!rawCookie || rawCookie.length < 15) {
          return NextResponse.json(
            {
              success: false,
              error: 'Vui lòng dán chuỗi Cookie Facebook hợp lệ (chứa c_user và xs).',
            },
            { status: 400 }
          );
        }
        if (!/c_user=/i.test(rawCookie) || !/xs=/i.test(rawCookie)) {
          return NextResponse.json(
            {
              success: false,
              error: 'Chuỗi Cookie thiếu khóa bắt buộc "c_user" hoặc "xs". Vui lòng kiểm tra lại theo hướng dẫn 3 bước.',
            },
            { status: 400 }
          );
        }
      }

      await prisma.socialAutoConfig.upsert({
        where: { id: 'default' },
        create: {
          id: 'default',
          fbGroupReaderCookie: rawCookie || null,
        },
        update: {
          fbGroupReaderCookie: rawCookie || null,
        },
      });

      const readerConfig = await getGroupReaderCookieConfig();
      return NextResponse.json({
        success: true,
        hasGroupReaderCookie: readerConfig.hasCookie,
        groupReaderCookieHint: readerConfig.cookieHint,
        message: clear
          ? 'Đã ngắt kết nối phiên Cookie đọc Group (chuyển về chế độ quét công khai).'
          : '✦ Đã lưu bảo mật phiên Cookie đọc Group (chỉ đọc bài đăng, không tự động đăng bình luận)!',
      });
    }

    // 8. Regenerate Browser Bookmarklet Ingest Key
    if (action === 'regenerate_ingest_key') {
      const newKey = `pm_ing_${crypto.randomBytes(16).toString('hex')}`;
      await prisma.socialAutoConfig.upsert({
        where: { id: 'default' },
        create: {
          id: 'default',
          browserIngestKey: newKey,
        },
        update: {
          browserIngestKey: newKey,
        },
      });

      return NextResponse.json({
        success: true,
        browserIngestKey: newKey,
        message: '✦ Đã tạo mã khóa Bookmarklet mới. Hãy kéo lại nút Bookmarklet hoặc copy mã mới!',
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
