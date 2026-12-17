import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { enqueueRechunkAllMediaLibrary } from '@/lib/ai-chunk-job-manager';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const { queuedCount } = await enqueueRechunkAllMediaLibrary();
    return NextResponse.json({
      success: true,
      queuedCount,
      message:
        queuedCount > 0
          ? `Đã đưa ${queuedCount} ảnh vào hàng đợi tuần tự để cải tạo Chunks chuẩn 1-1 (tự tạm dừng chờ hồi hạn mức nếu chạm giới hạn).`
          : 'Không có ảnh WEBP nào trong Kho Media để cải tạo Chunks.',
    });
  } catch (err: any) {
    console.error('[RECHUNK_ALL_MEDIA_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi khi kích hoạt cải tạo Chunks.' },
      { status: 500 }
    );
  }
}
