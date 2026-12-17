import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { scanProofingFolderImages } from '@/lib/proofing-fs';
import { resolveMediaListDimensions } from '@/lib/server-image-dimensions';
import { scanPublicGoogleDriveFolder } from '@/lib/drive-folder-scanner';

export const dynamic = 'force-dynamic';

interface Props {
  params: { id: string };
}

export async function GET(_request: Request, { params }: Props) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập quản trị.' }, { status: 401 });
    }

    const { id } = params;
    const gallery = await prisma.clientGallery.findUnique({
      where: { id },
    });

    if (!gallery) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy dự án.' }, { status: 404 });
    }

    let photos: any[] = [];
    if (gallery.sourceType === 'GOOGLE_DRIVE') {
      try {
        const parsed = JSON.parse(gallery.drivePhotosJson || '[]');
        photos = Array.isArray(parsed) ? parsed : [];
      } catch {
        photos = [];
      }
    } else {
      const rawPhotos = scanProofingFolderImages(gallery.folderSlug);
      photos = await resolveMediaListDimensions(rawPhotos);
    }

    let selections: Record<string, { photobook?: boolean; portrait?: boolean; note?: string }> = {};
    try {
      selections = JSON.parse(gallery.selectionsJson || '{}');
    } catch {
      selections = {};
    }

    return NextResponse.json({
      success: true,
      gallery,
      photos,
      selections,
    });
  } catch (error: any) {
    console.error('[ADMIN_PROOFING_GET_ID_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi lấy thông tin dự án.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, { params }: Props) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập quản trị.' }, { status: 401 });
    }

    const { id } = params;
    const existing = await prisma.clientGallery.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy dự án.' }, { status: 404 });
    }

    const body = await request.json();
    const updateData: Record<string, any> = {};

    if (body.coupleName !== undefined) {
      const trimmedName = String(body.coupleName).trim();
      if (!trimmedName) {
        return NextResponse.json(
          { success: false, error: 'Tên dự án / Tên dâu rể không được để trống.' },
          { status: 400 }
        );
      }
      updateData.coupleName = trimmedName;
    }

    if (body.studioMessage !== undefined) {
      updateData.studioMessage = body.studioMessage ? String(body.studioMessage).trim() : null;
    }

    if (body.pinCode !== undefined) {
      const pin = String(body.pinCode).trim();
      if (pin) {
        updateData.pinCode = pin;
      }
    }

    const explicitCoverProvided = body.coverImage !== undefined;
    const explicitCoverClean = explicitCoverProvided
      ? String(body.coverImage || '').trim() || null
      : undefined;
    if (explicitCoverProvided) {
      updateData.coverImage = explicitCoverClean;
    }

    if (body.maxRetouch !== undefined) {
      updateData.maxRetouch =
        body.maxRetouch === '' || body.maxRetouch === null
          ? 0
          : Number.isFinite(Number(body.maxRetouch))
            ? Math.max(0, Math.trunc(Number(body.maxRetouch)))
            : 0;
    }
    if (body.maxPhotobook !== undefined) {
      updateData.maxPhotobook =
        body.maxPhotobook === '' || body.maxPhotobook === null
          ? 0
          : Number.isFinite(Number(body.maxPhotobook))
            ? Math.max(0, Math.trunc(Number(body.maxPhotobook)))
            : 0;
    }
    if (body.allowDownload !== undefined) {
      updateData.allowDownload = Boolean(body.allowDownload);
    }

    if (body.status !== undefined) {
      const validStatuses = ['OPEN', 'SUBMITTED', 'COMPLETED'];
      if (validStatuses.includes(body.status)) {
        updateData.status = body.status;
        if (body.status === 'OPEN') {
          updateData.submittedAt = null;
        } else if (body.status === 'SUBMITTED' && !existing.submittedAt) {
          updateData.submittedAt = new Date();
        }
      }
    }

    if (body.expiresAt !== undefined) {
      updateData.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
    }

    // Re-link / Re-sync Media Source (MEDIA_FOLDER or GOOGLE_DRIVE) while STRICTLY preserving existing client selectionsJson
    const nextSourceType =
      body.sourceType === 'GOOGLE_DRIVE' || body.sourceType === 'MEDIA_FOLDER'
        ? body.sourceType
        : existing.sourceType;

    if (body.sourceType !== undefined || body.folderSlug !== undefined || body.driveFolderUrl !== undefined || Array.isArray(body.drivePhotos)) {
      if (nextSourceType === 'GOOGLE_DRIVE') {
        const nextDriveUrl =
          body.driveFolderUrl !== undefined
            ? String(body.driveFolderUrl || '').trim()
            : existing.driveFolderUrl || '';

        if (!nextDriveUrl) {
          return NextResponse.json(
            { success: false, error: 'Vui lòng nhập đường dẫn thư mục Google Drive.' },
            { status: 400 }
          );
        }

        let nextDriveFolderId =
          typeof body.driveFolderId === 'string' && body.driveFolderId.trim()
            ? body.driveFolderId.trim()
            : existing.driveFolderId || null;
        let nextDrivePhotos: any[] | null = Array.isArray(body.drivePhotos) ? body.drivePhotos : null;

        // If Drive URL changed or Admin requested resync without pre-scanned photos, scan Drive now
        if (!nextDrivePhotos && (nextDriveUrl !== (existing.driveFolderUrl || '') || existing.sourceType !== 'GOOGLE_DRIVE')) {
          const scanned = await scanPublicGoogleDriveFolder(nextDriveUrl);
          if (!scanned.photos || scanned.photos.length === 0) {
            return NextResponse.json(
              {
                success: false,
                error: 'Không tìm thấy ảnh hợp lệ trong thư mục Google Drive.',
              },
              { status: 400 }
            );
          }
          nextDriveFolderId = scanned.folderId;
          nextDrivePhotos = scanned.photos;
        }

        updateData.sourceType = 'GOOGLE_DRIVE';
        updateData.driveFolderUrl = nextDriveUrl;
        if (nextDriveFolderId) updateData.driveFolderId = nextDriveFolderId;
        if (nextDrivePhotos && nextDrivePhotos.length > 0) {
          updateData.drivePhotosJson = JSON.stringify(nextDrivePhotos);
          // Auto-fill cover only if Admin left cover empty
          if (!explicitCoverClean && (!existing.coverImage || existing.sourceType !== 'GOOGLE_DRIVE')) {
            updateData.coverImage = nextDrivePhotos[0]?.thumbUrl || nextDrivePhotos[0]?.url || existing.coverImage;
          }
        }
      } else {
        const nextFolderSlug =
          body.folderSlug !== undefined
            ? String(body.folderSlug || '').trim()
            : existing.folderSlug;

        if (!nextFolderSlug) {
          return NextResponse.json(
            { success: false, error: 'Vui lòng chọn thư mục ảnh từ Kho Lưu Trữ Media.' },
            { status: 400 }
          );
        }

        updateData.sourceType = 'MEDIA_FOLDER';
        updateData.folderSlug = nextFolderSlug;

        const folderChanged =
          nextFolderSlug !== existing.folderSlug || existing.sourceType !== 'MEDIA_FOLDER';
        if (folderChanged && !explicitCoverClean) {
          const scannedLocal = scanProofingFolderImages(nextFolderSlug);
          if (scannedLocal.length > 0) {
            updateData.coverImage = scannedLocal[0].thumbUrl || scannedLocal[0].url;
          }
        }
      }
    }

    if (body.resetSelections === true) {
      updateData.selectionsJson = '{}';
      updateData.status = 'OPEN';
      updateData.submittedAt = null;
    }

    const updated = await prisma.clientGallery.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      message: 'Đã lưu thay đổi dự án trả ảnh thành công!',
      gallery: updated,
    });
  } catch (error: any) {
    console.error('[ADMIN_PROOFING_PATCH_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi cập nhật dự án.' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, { params }: Props) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập quản trị.' }, { status: 401 });
    }

    const { id } = params;
    const existing = await prisma.clientGallery.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy dự án cần xóa.' }, { status: 404 });
    }

    // Strictly delete database record only — never delete physical photos on VPS!
    await prisma.clientGallery.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: `Đã xóa dự án "${existing.coupleName}" thành công (ảnh gốc trên máy chủ được giữ nguyên).`,
    });
  } catch (error: any) {
    console.error('[ADMIN_PROOFING_DELETE_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi xóa dự án.' },
      { status: 500 }
    );
  }
}
