import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getOrCreateSocialAutoConfig, resolveFacebookCredentials } from '@/lib/social-autopilot';
import {
  analyzeCommentsWithGemini,
  sendFacebookCommentReplyAndPrivateMessage,
} from '@/lib/comment-copilot';

export const dynamic = 'force-dynamic';

/**
 * GET /api/webhooks/facebook
 * Meta Webhook verification handshake (hub.mode, hub.verify_token, hub.challenge)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('hub.mode');
    const token = searchParams.get('hub.verify_token');
    const challenge = searchParams.get('hub.challenge');

    const config = await getOrCreateSocialAutoConfig();
    const expectedToken =
      config.webhookVerifyToken?.trim() ||
      process.env.FB_WEBHOOK_VERIFY_TOKEN?.trim() ||
      'plusmoments_fb_webhook_2026';

    if (mode === 'subscribe' && token === expectedToken && challenge) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { 'Content-Type': 'text/plain' },
      });
    }

    return NextResponse.json({ error: 'Invalid webhook verify token' }, { status: 403 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Webhook verification error' }, { status: 500 });
  }
}

/**
 * POST /api/webhooks/facebook
 * Receives real-time comment events on PlusMoments' OWN Fanpage.
 * 1. Ignores comments authored by the Page itself (zero self-reply loops)
 * 2. Deduplicates by commentId
 * 3. Runs Gemini AI 3-step context-to-content analysis
 * 4. Saves to SocialCommentOpportunity
 * 5. If autoReplyComments is ON & intentScore >= 6 -> sends public reply + optional Private Reply (Messenger)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || body.object !== 'page' || !Array.isArray(body.entry)) {
      return NextResponse.json({ received: true, ignored: true });
    }

    const config = await getOrCreateSocialAutoConfig();
    const { pageId } = resolveFacebookCredentials(config);

    let processedCount = 0;

    for (const entry of body.entry) {
      const changes = Array.isArray(entry.changes) ? entry.changes : [];
      for (const change of changes) {
        if (change?.field !== 'feed') continue;
        const val = change?.value;
        if (!val || val.item !== 'comment' || val.verb !== 'add') continue;

        const commentId = String(val.comment_id || '').trim();
        const commentText = String(val.message || '').trim();
        const senderId = String(val.from?.id || '').trim();
        const commenterName = String(val.from?.name || 'Khách hàng Facebook').trim();
        const postId = String(val.post_id || '').trim();

        if (!commentId || !commentText) continue;

        // Ignore comments made by the Page itself
        if (pageId && senderId === pageId) continue;
        if (entry.id && senderId === String(entry.id)) continue;

        // Idempotency guard: never process the same commentId twice
        const existing = await prisma.socialCommentOpportunity.findFirst({
          where: { commentId },
          select: { id: true },
        });
        if (existing) continue;

        const postUrl = postId ? `https://www.facebook.com/${postId}` : null;

        const [analyzed] = await analyzeCommentsWithGemini({
          postContext: `Bình luận trên Fanpage chính chủ Plus Moments - Phóng Sự Cưới (Bài viết ID: ${postId})`,
          comments: [{ commentId, commenterName, commentText }],
          sourceName: 'Plus Moments - Phóng Sự Cưới',
        });

        if (!analyzed) continue;

        let finalStatus = 'PENDING';
        let privateReplySent = false;

        if (config.autoReplyComments && analyzed.intentScore >= 6) {
          const replyRes = await sendFacebookCommentReplyAndPrivateMessage({
            commentId,
            publicReplyText: analyzed.suggestedReply,
            privateReplyText:
              config.autoPrivateReply && analyzed.intentScore >= 7
                ? analyzed.privateReplyText || analyzed.suggestedReply
                : null,
          });
          if (replyRes.publicReplyOk) {
            finalStatus = 'REPLIED';
          }
          privateReplySent = replyRes.privateReplyOk;
        } else if (analyzed.intentScore <= 3) {
          finalStatus = 'IGNORED';
        }

        await prisma.socialCommentOpportunity.create({
          data: {
            sourceType: 'OWN_PAGE_WEBHOOK',
            sourceName: 'Plus Moments - Phóng Sự Cưới',
            postTitle: postId ? `Bài đăng Fanpage (${postId})` : 'Fanpage PlusMoments',
            postUrl,
            commentId,
            commenterName,
            commentText,
            intentCategory: analyzed.intentCategory,
            intentScore: analyzed.intentScore,
            matchedContentTitle: analyzed.matchedContentTitle,
            matchedContentUrl: analyzed.matchedContentUrl,
            suggestedReply: analyzed.suggestedReply,
            privateReplyText: analyzed.privateReplyText,
            privateReplySent,
            status: finalStatus,
          },
        });

        processedCount += 1;
      }
    }

    return NextResponse.json({ received: true, processedCount });
  } catch (err: any) {
    console.error('[FB_WEBHOOK_POST_ERROR]:', err);
    return NextResponse.json({ received: true, error: err?.message }, { status: 200 });
  }
}
