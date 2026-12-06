import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { deduplicateExistingBlogCovers } from '@/lib/blog-media-selector';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/blog/deduplicate-images
 * Scans all existing BlogPost records from oldest to newest and reassigns unique,
 * unused real images from published Albums to any post with a duplicate coverImage,
 * then revalidates /blog and /.
 */
export async function POST() {
  try {
    const auth = await requirePermission('BLOG');
    if (!auth.authorized) return auth.response;

    const result = await deduplicateExistingBlogCovers();

    return NextResponse.json({
      success: true,
      ...result,
      message:
        result.updatedCount > 0
          ? `Đã tự động cập nhật ảnh bìa mới không trùng lặp cho ${result.updatedCount}/${result.checkedPosts} bài viết Cẩm Nang Cưới!`
          : `Tất cả ${result.checkedPosts} bài viết hiện tại đều đang sử dụng ảnh bìa độc nhất, không có bài nào bị trùng lặp.`,
    });
  } catch (error: any) {
    console.error('[POST_BLOG_DEDUP_IMAGES_ERROR]', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi dọn trùng lặp ảnh bìa Blog.' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return POST();
}
