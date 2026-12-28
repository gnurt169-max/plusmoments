import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';
import { scanProofingFolderImages } from '@/lib/proofing-fs';
import { resolveMediaListDimensions } from '@/lib/server-image-dimensions';
import { scanPublicGoogleDriveFolder } from '@/lib/drive-folder-scanner';
import { isMediaRecordChunked } from '@/lib/ai-chunk-job-manager';
import { triggerPostEditMediaIngestBackground } from '@/lib/proofing-media-ingest';

export const dynamic = 'force-dynamic';

interface Props {
  params: { id: string };
}

export async function GET(_request: Request, { params }: Props) {
  try {
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;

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

    // For Track 2 (POST_EDIT), enrich each photo with live Media Library & AI Chunk status
    let mediaChunkStats: {
      totalFiles: number;
      chunkedFiles: number;
      pendingFiles: number;
      folderSlug: string | null;
    } | null = null;

    if (gallery.deliveryType === 'POST_EDIT') {
      const folderLookup =
        gallery.mediaSyncedFolderId || gallery.mediaSyncedFolderSlug || gallery.folderSlug;
      if (folderLookup) {
        const folder = await prisma.mediaFolder.findFirst({
          where: {
            OR: [{ id: folderLookup }, { slug: folderLookup }],
          },
          select: {
            id: true,
            slug: true,
            files: {
              where: {
                AND: [
                  { url: { not: { endsWith: '-sm.webp' } } },
                  { url: { not: { endsWith: '-md.webp' } } },
                ],
              },
              select: {
                id: true,
                url: true,
                driveFileId: true,
                isChunked: true,
                chunkStatus: true,
                chunkTitle: true,
                chunkSummary: true,
                aiContext: true,
                aestheticScore: true,
                isAdWorthy: true,
              },
            },
          },
        });

        if (folder) {
          const byUrl = new Map(folder.files.map((f) => [f.url, f]));
          const byDriveId = new Map(
            folder.files.filter((f) => f.driveFileId).map((f) => [f.driveFileId!, f])
          );

          photos = photos.map((p) => {
            const matched = (p.id && byDriveId.get(p.id)) || (p.url && byUrl.get(p.url)) || null;
            return {
              ...p,
              mediaSynced: Boolean(matched),
              isChunked: matched ? isMediaRecordChunked(matched) : false,
              chunkStatus: matched?.chunkStatus || 'NOT_SYNCED',
              chunkTitle: matched?.chunkTitle || null,
              aestheticScore: matched?.aestheticScore || 0,
              isAdWorthy: Boolean(matched?.isAdWorthy),
            };
          });

          const chunkedFiles = folder.files.filter((f) => isMediaRecordChunked(f)).length;
          mediaChunkStats = {
            totalFiles: folder.files.length,
            chunkedFiles,
            pendingFiles: Math.max(0, folder.files.length - chunkedFiles),
            folderSlug: folder.slug,
          };
        }
      }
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
      mediaChunkStats,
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
    const originCheck = verifySameOrigin(request);
    if (!originCheck.ok) return originCheck.response;
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;
    const session = auth.session;

    const { id } = params;
    const existing = await prisma.clientGallery.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Không tìm thấy dự án.' }, { status: 404 });
    }

    const body = await request.json();
    const updateData: Record<string, any> = {};

    const nextDeliveryType: 'PRE_EDIT' | 'POST_EDIT' =
      body.deliveryType === 'POST_EDIT' || body.deliveryType === 'PRE_EDIT'
        ? body.deliveryType
        : existing.deliveryType === 'POST_EDIT'
          ? 'POST_EDIT'
          : 'PRE_EDIT';

    if (body.deliveryType !== undefined) {
      updateData.deliveryType = nextDeliveryType;
      if (nextDeliveryType === 'PRE_EDIT') {
        updateData.autoIngestToMedia = false;
      } else if (body.autoIngestToMedia === undefined) {
        updateData.autoIngestToMedia = true;
      }
    }

    if (body.autoIngestToMedia !== undefined) {
      updateData.autoIngestToMedia =
        nextDeliveryType === 'POST_EDIT' ? Boolean(body.autoIngestToMedia) : false;
    }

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

    const sourceChanged =
      (updateData.sourceType && updateData.sourceType !== existing.sourceType) ||
      (updateData.folderSlug && updateData.folderSlug !== existing.folderSlug) ||
      (updateData.driveFolderUrl && updateData.driveFolderUrl !== existing.driveFolderUrl) ||
      Boolean(updateData.drivePhotosJson);
    const switchedToPostEdit =
      updated.deliveryType === 'POST_EDIT' && existing.deliveryType !== 'POST_EDIT';
    const newlyEnabledIngest = updated.autoIngestToMedia && !existing.autoIngestToMedia;

    if (
      updated.deliveryType === 'POST_EDIT' &&
      updated.autoIngestToMedia &&
      (switchedToPostEdit || newlyEnabledIngest || sourceChanged || body.triggerMediaSync === true)
    ) {
      await triggerPostEditMediaIngestBackground(updated.id, {
        uploadedById: session.userId,
      });
    }

    return NextResponse.json({
      success: true,
      message:
        updated.deliveryType === 'POST_EDIT' && updated.autoIngestToMedia && (switchedToPostEdit || newlyEnabledIngest || sourceChanged)
          ? 'Đã lưu thay đổi & tự động đồng bộ ảnh hoàn thiện vào Kho Media + AI Chunks!'
          : 'Đã lưu thay đổi dự án trả ảnh thành công!',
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

export async function DELETE(request: Request, { params }: Props) {
  try {
    const originCheck = verifySameOrigin(request);
    if (!originCheck.ok) return originCheck.response;
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;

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
