import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { fixExistingBlogCaptionsWithVision } from '@/lib/blog-autopilot';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/blog/fix-captions
 * Uses Gemini Vision to inspect inline photos in existing BlogPosts containing robotic
 * template captions ("Chú thích ánh sáng & cảm xúc...", etc.), rewrites bespoke 15–28 word
 * magazine captions matching the actual photo pixels (preserving slugs), and revalidates /blog.
 */
export async function POST(request: Request) {
  try {
    const auth = await requirePermission('BLOG');
    if (!auth.authorized) return auth.response;

    const body = await request.json().catch(() => ({}));
    const postId = typeof body?.postId === 'string' && body.postId.trim() ? body.postId.trim() : undefined;
    const maxCount = Number(body?.maxCount) > 0 ? Number(body.maxCount) : 10;

    const result = await fixExistingBlogCaptionsWithVision({ postId, maxCount });

    return NextResponse.json({
      success: true,
      ...result,
      message:
        result.fixedCount > 0
          ? `✨ Đã dùng Gemini Vision viết lại chú thích tạp chí độc bản cho ${result.fixedCount} bài Blog!`
          : 'Không phát hiện bài viết nào còn chú thích rập khuôn máy móc.',
    });
  } catch (error: any) {
    console.error('[POST_BLOG_FIX_CAPTIONS_ERROR]', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi đồng bộ chú thích ảnh bằng Gemini Vision.' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return POST(request);
}
