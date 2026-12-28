import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';
import { scanProofingFolderImages } from '@/lib/proofing-fs';
import { scanPublicGoogleDriveFolder } from '@/lib/drive-folder-scanner';
import {
  getMediaChunkStatsForGalleries,
  triggerPostEditMediaIngestBackground,
} from '@/lib/proofing-media-ingest';

export const dynamic = 'force-dynamic';

function slugifyName(name: string): string {
  if (!name) return 'proofing';
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'proofing'
  );
}

function generateRandomPin(): string {
  // Generate random 6-digit PIN
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function generateRandomSuffix(len = 4): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let str = '';
  for (let i = 0; i < len; i++) {
    str += chars[Math.floor(Math.random() * chars.length)];
  }
  return str;
}

export async function GET() {
  try {
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;
    const session = auth.session;

    const galleries = await prisma.clientGallery.findMany({
      orderBy: { createdAt: 'desc' },
    });

    const chunkStatsMap = await getMediaChunkStatsForGalleries(galleries);

    const enrichedGalleries = galleries.map((g) => {
      let selections: Record<string, { photobook?: boolean; portrait?: boolean; note?: string }> = {};
      try {
        selections = JSON.parse(g.selectionsJson || '{}');
      } catch {
        selections = {};
      }

      let retouchCount = 0;
      let photobookCount = 0;
      let notesCount = 0;

      for (const key of Object.keys(selections)) {
        const item = selections[key] as {
          retouch?: boolean;
          photobook?: boolean;
          portrait?: boolean;
          note?: string;
        };
        if (item?.retouch || item?.portrait) retouchCount++;
        if (item?.photobook) photobookCount++;
        if (item?.note && item.note.trim()) notesCount++;
      }

      // Check photo count from either Google Drive JSON or local Media Folder
      let totalPhotos = 0;
      if (g.sourceType === 'GOOGLE_DRIVE') {
        try {
          const parsedDrive = JSON.parse(g.drivePhotosJson || '[]');
          totalPhotos = Array.isArray(parsedDrive) ? parsedDrive.length : 0;
        } catch {
          totalPhotos = 0;
        }
      } else {
        const images = scanProofingFolderImages(g.folderSlug);
        totalPhotos = images.length;
      }

      const folderStats =
        (g.mediaSyncedFolderId && chunkStatsMap.get(g.mediaSyncedFolderId)) ||
        (g.mediaSyncedFolderSlug && chunkStatsMap.get(g.mediaSyncedFolderSlug)) ||
        (g.folderSlug && chunkStatsMap.get(g.folderSlug)) ||
        null;

      return {
        ...g,
        totalPhotos,
        retouchCount,
        photobookCount,
        portraitCount: retouchCount,
        notesCount,
        selectionsCount: Object.keys(selections).length,
        mediaTotalCount: folderStats?.totalFiles ?? g.mediaSyncedCount ?? 0,
        mediaChunkedCount: folderStats?.chunkedFiles ?? 0,
        mediaPendingChunkCount: folderStats?.pendingFiles ?? 0,
      };
    });

    return NextResponse.json({
      success: true,
      galleries: enrichedGalleries,
    });
  } catch (error: any) {
    console.error('[ADMIN_PROOFING_LIST_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi lấy danh sách dự án proofing.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const originCheck = verifySameOrigin(request);
    if (!originCheck.ok) return originCheck.response;
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;
    const session = auth.session;

    const body = await request.json();
    const {
      coupleName,
      deliveryType = 'PRE_EDIT',
      autoIngestToMedia,
      sourceType = 'MEDIA_FOLDER',
      folderSlug,
      driveFolderUrl,
      driveFolderId,
      drivePhotos,
      studioMessage,
      coverImage,
      maxRetouch,
      maxPhotobook,
      allowDownload,
      expiresAt,
    } = body;

    const trimmedName = (coupleName || '').trim();
    const resolvedDeliveryType: 'PRE_EDIT' | 'POST_EDIT' =
      deliveryType === 'POST_EDIT' ? 'POST_EDIT' : 'PRE_EDIT';
    // Track 2 (POST_EDIT) defaults to auto-ingest into Media Library & AI Vision Chunking;
    // Track 1 (PRE_EDIT) stays strictly untouched (never auto-ingests raw unedited photos)
    const shouldAutoIngest =
      resolvedDeliveryType === 'POST_EDIT'
        ? autoIngestToMedia !== undefined
          ? Boolean(autoIngestToMedia)
          : true
        : false;
    const resolvedSourceType = sourceType === 'GOOGLE_DRIVE' ? 'GOOGLE_DRIVE' : 'MEDIA_FOLDER';
    const trimmedFolder = (folderSlug || '').trim();
    const trimmedDriveUrl = (driveFolderUrl || '').trim();

    if (!trimmedName) {
      return NextResponse.json(
        { success: false, error: 'Tên dâu rể là bắt buộc.' },
        { status: 400 }
      );
    }

    let finalDriveFolderId: string | null = null;
    let finalDrivePhotos: Array<{
      id: string;
      fileName: string;
      url: string;
      thumbUrl: string;
      smallUrl: string;
      sizeBytes: number;
    }> = [];
    let folderPhotos: Array<{ url: string }> = [];

    if (resolvedSourceType === 'GOOGLE_DRIVE') {
      if (!trimmedDriveUrl) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng nhập đường dẫn thư mục Google Drive.' },
          { status: 400 }
        );
      }

      if (Array.isArray(drivePhotos) && drivePhotos.length > 0 && driveFolderId) {
        finalDriveFolderId = String(driveFolderId).trim();
        finalDrivePhotos = drivePhotos;
      } else {
        const scanned = await scanPublicGoogleDriveFolder(trimmedDriveUrl);
        finalDriveFolderId = scanned.folderId;
        finalDrivePhotos = scanned.photos;
      }
    } else {
      if (!trimmedFolder) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng chọn thư mục ảnh từ Kho Media.' },
          { status: 400 }
        );
      }
      folderPhotos = scanProofingFolderImages(trimmedFolder);
      if (folderPhotos.length === 0) {
        return NextResponse.json(
          { success: false, error: `Thư mục "${trimmedFolder}" không tồn tại hoặc chưa có ảnh.` },
          { status: 400 }
        );
      }
    }

    // Auto-generate code slug
    let baseSlug = body.code ? slugifyName(body.code) : slugifyName(trimmedName);
    let code = baseSlug;
    let attempts = 0;

    while (attempts < 10) {
      const existing = await prisma.clientGallery.findUnique({
        where: { code },
      });
      if (!existing) break;
      code = `${baseSlug}-${generateRandomSuffix(3)}`;
      attempts++;
    }

    // PIN code: accept any custom string from Admin, or auto-generate 6 digits if empty
    const rawPin = body.pinCode !== undefined && body.pinCode !== null ? String(body.pinCode).trim() : '';
    const pinCode = rawPin || generateRandomPin();

    // Cover image: custom or fallback to first photo in folder
    const finalCoverImage =
      coverImage && typeof coverImage === 'string' && coverImage.trim()
        ? coverImage.trim()
        : resolvedSourceType === 'GOOGLE_DRIVE'
          ? finalDrivePhotos[0]?.smallUrl || finalDrivePhotos[0]?.url || null
          : folderPhotos[0]?.url || null;

    const parsedMaxRetouch =
      maxRetouch === '' || maxRetouch === null || maxRetouch === undefined
        ? 0
        : Number.isFinite(Number(maxRetouch))
          ? Math.max(0, Math.trunc(Number(maxRetouch)))
          : 0;

    const parsedMaxPhotobook =
      maxPhotobook === '' || maxPhotobook === null || maxPhotobook === undefined
        ? 0
        : Number.isFinite(Number(maxPhotobook))
          ? Math.max(0, Math.trunc(Number(maxPhotobook)))
          : 0;

    const parsedExpiresAt = expiresAt ? new Date(expiresAt) : null;

    const gallery = await prisma.clientGallery.create({
      data: {
        code,
        pinCode,
        coupleName: trimmedName,
        shootDate: null,
        deliveryType: resolvedDeliveryType,
        autoIngestToMedia: shouldAutoIngest,
        mediaSyncStatus: shouldAutoIngest ? 'SYNCING' : 'NONE',
        mediaSyncedFolderSlug:
          shouldAutoIngest && resolvedSourceType === 'MEDIA_FOLDER' ? trimmedFolder : null,
        sourceType: resolvedSourceType,
        folderSlug: resolvedSourceType === 'MEDIA_FOLDER' ? trimmedFolder : '',
        driveFolderUrl: resolvedSourceType === 'GOOGLE_DRIVE' ? trimmedDriveUrl : null,
        driveFolderId: resolvedSourceType === 'GOOGLE_DRIVE' ? finalDriveFolderId : null,
        drivePhotosJson:
          resolvedSourceType === 'GOOGLE_DRIVE' ? JSON.stringify(finalDrivePhotos) : null,
        studioMessage: studioMessage ? String(studioMessage).trim() : null,
        coverImage: finalCoverImage,
        maxRetouch: resolvedDeliveryType === 'POST_EDIT' ? 0 : parsedMaxRetouch,
        maxPhotobook: resolvedDeliveryType === 'POST_EDIT' ? 0 : parsedMaxPhotobook,
        allowDownload: allowDownload !== undefined ? Boolean(allowDownload) : true,
        status: resolvedDeliveryType === 'POST_EDIT' ? 'COMPLETED' : 'OPEN',
        selectionsJson: '{}',
        expiresAt: parsedExpiresAt,
      },
    });

    if (resolvedDeliveryType === 'POST_EDIT' && shouldAutoIngest) {
      await triggerPostEditMediaIngestBackground(gallery.id, {
        uploadedById: session.userId,
      });
    }

    return NextResponse.json({
      success: true,
      message:
        resolvedDeliveryType === 'POST_EDIT' && shouldAutoIngest
          ? 'Đã tạo cổng trả ảnh hoàn thiện! Hệ thống đang tự động lưu vào Kho Media & chạy AI Vision Chunks nền cho Album & Blog.'
          : 'Khởi tạo dự án trả ảnh thành công!',
      gallery,
    });
  } catch (error: any) {
    console.error('[ADMIN_PROOFING_CREATE_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi tạo dự án proofing.' },
      { status: 500 }
    );
  }
}
