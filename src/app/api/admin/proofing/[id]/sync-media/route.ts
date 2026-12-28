import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';
import { triggerPostEditMediaIngestBackground } from '@/lib/proofing-media-ingest';

export const dynamic = 'force-dynamic';

interface Props {
  params: { id: string };
}

/**
 * POST /api/admin/proofing/[id]/sync-media
 * Triggers (or re-runs) automatic Media Library ingestion + Gemini Vision AI Chunking
 * for a Track 2 (POST_EDIT — Sau chỉnh sửa) ClientGallery.
 */
export async function POST(request: Request, { params }: Props) {
  try {
    const originCheck = verifySameOrigin(request);
    if (!originCheck.ok) return originCheck.response;
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;

    const { id } = params;
    const gallery = await prisma.clientGallery.findUnique({ where: { id } });
    if (!gallery) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy dự án trả ảnh.' },
        { status: 404 }
      );
    }

    if (gallery.deliveryType !== 'POST_EDIT') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Chỉ các dự án thuộc Luồng 2 (Trả ảnh sau chỉnh sửa) mới tự động đồng bộ vào Kho Media & AI Chunks.',
        },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const forceRescanDrive = body?.forceRescanDrive !== false;

    if (!gallery.autoIngestToMedia) {
      await prisma.clientGallery.update({
        where: { id: gallery.id },
        data: { autoIngestToMedia: true },
      });
    }

    const launched = await triggerPostEditMediaIngestBackground(gallery.id, {
      uploadedById: auth.session.userId,
      forceRescanDrive,
    });

    return NextResponse.json({
      success: true,
      started: launched.started,
      alreadyRunning: launched.alreadyRunning,
      message: launched.alreadyRunning
        ? 'Tiến trình đồng bộ Kho Media & AI Chunks cho bộ ảnh này đang chạy nền.'
        : 'Đã khởi động đồng bộ ảnh hoàn thiện vào Kho Media & tự động chạy AI Vision Chunks!',
    });
  } catch (error: any) {
    console.error('[ADMIN_PROOFING_SYNC_MEDIA_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi đồng bộ ảnh vào Kho Media.' },
      { status: 500 }
    );
  }
}
