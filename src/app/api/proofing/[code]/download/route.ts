import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { resolveFolderPhysicalDir, scanProofingFolderImages } from '@/lib/proofing-fs';
import {
  buildCleanJpgName,
  DrivePhotoRecord,
  ensureHighQualityJpeg,
  fetchDriveOriginalImage,
  formatCoupleSlug,
  verifyProofingAccess,
} from '@/lib/proofing-image-export';
import * as archiverModule from 'archiver';
import path from 'path';
import fs from 'fs';
import { PassThrough, Readable } from 'stream';

export const dynamic = 'force-dynamic';

function createZipArchive(options?: any) {
  const mod: any = archiverModule;
  if (typeof mod === 'function') return mod('zip', options);
  if (typeof mod.default === 'function') return mod.default('zip', options);
  if (mod.ZipArchive) return new mod.ZipArchive(options);
  throw new Error('Không thể khởi tạo Zip Archive');
}

interface Props {
  params: { code: string };
}

export async function GET(request: Request, { params }: Props) {
  try {
    const { code } = params;
    const gallery = await prisma.clientGallery.findUnique({
      where: { code: code.toLowerCase().trim() },
    });

    if (!gallery) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy bộ sưu tập.' },
        { status: 404 }
      );
    }

    const auth = verifyProofingAccess(request, gallery);
    if (!auth.authorized) {
      return NextResponse.json(
        { success: false, error: 'Phiên đăng nhập hết hạn hoặc chưa nhập mã PIN.' },
        { status: 401 }
      );
    }

    if (!gallery.allowDownload) {
      return NextResponse.json(
        {
          success: false,
          error: 'Tính năng tải ảnh đã bị vô hiệu hóa cho bộ sưu tập này. Vui lòng liên hệ Studio.',
        },
        { status: 403 }
      );
    }

    const isDrive = gallery.sourceType === 'GOOGLE_DRIVE';
    const coupleSlug = formatCoupleSlug(gallery.coupleName);
    const url = new URL(request.url);
    const singleFileName = url.searchParams.get('file');
    const explicitIndex = parseInt(url.searchParams.get('idx') || '0', 10);

    // Load full list of photos for ordering & lookup
    let drivePhotos: DrivePhotoRecord[] = [];
    let localResolved: { dir: string } | null = null;
    let localPhotos: Array<{ fileName: string }> = [];

    if (isDrive) {
      try {
        const parsed = JSON.parse(gallery.drivePhotosJson || '[]');
        drivePhotos = Array.isArray(parsed) ? parsed : [];
      } catch {
        drivePhotos = [];
      }
    } else {
      localResolved = resolveFolderPhysicalDir(gallery.folderSlug);
      if (!localResolved) {
        return NextResponse.json(
          { success: false, error: 'Thư mục ảnh không tồn tại trên hệ thống.' },
          { status: 404 }
        );
      }
      localPhotos = scanProofingFolderImages(gallery.folderSlug);
    }

    // 1. SINGLE FILE DOWNLOAD (ALWAYS HIGH-QUALITY .JPG)
    if (singleFileName) {
      const safeName = path.basename(singleFileName);

      if (isDrive) {
        const foundIdx = drivePhotos.findIndex((p) => p.fileName === safeName || p.id === safeName);
        const target = foundIdx >= 0 ? drivePhotos[foundIdx] : null;
        if (!target) {
          return NextResponse.json(
            { success: false, error: 'Không tìm thấy ảnh trên Google Drive.' },
            { status: 404 }
          );
        }

        const rawBuf = await fetchDriveOriginalImage(target.id);
        if (!rawBuf) {
          return NextResponse.json(
            { success: false, error: 'Không thể tải ảnh gốc từ Google Drive.' },
            { status: 502 }
          );
        }

        const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(target.fileName), 92);
        const downloadName = buildCleanJpgName(
          coupleSlug,
          explicitIndex > 0 ? explicitIndex : foundIdx + 1
        );

        return new Response(new Uint8Array(jpgBuf), {
          headers: {
            'Content-Type': 'image/jpeg',
            'Content-Disposition': `attachment; filename="${downloadName}"`,
            'Content-Length': jpgBuf.length.toString(),
            'Cache-Control': 'private, max-age=3600',
            Vary: 'Cookie',
          },
        });
      }

      // Local Media Folder -> convert .webp to high-quality .jpg
      const filePath = path.join(localResolved!.dir, safeName);
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        return NextResponse.json(
          { success: false, error: 'Không tìm thấy tệp ảnh yêu cầu.' },
          { status: 404 }
        );
      }

      const rawBuf = await fs.promises.readFile(filePath);
      const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(safeName), 92);
      const foundIdx = localPhotos.findIndex((p) => p.fileName === safeName);
      const downloadName = buildCleanJpgName(
        coupleSlug,
        explicitIndex > 0 ? explicitIndex : foundIdx >= 0 ? foundIdx + 1 : 1
      );

      return new Response(new Uint8Array(jpgBuf), {
        headers: {
          'Content-Type': 'image/jpeg',
          'Content-Disposition': `attachment; filename="${downloadName}"`,
          'Content-Length': jpgBuf.length.toString(),
          'Cache-Control': 'private, max-age=3600',
          Vary: 'Cookie',
        },
      });
    }

    // 2. ZIP ARCHIVE DOWNLOAD (ALL FILES CONVERTED TO HIGH-QUALITY .JPG)
    const downloadType = url.searchParams.get('type') || 'selected'; // 'selected' | 'all'

    let selections: Record<
      string,
      { retouch?: boolean; photobook?: boolean; portrait?: boolean; note?: string }
    > = {};
    try {
      selections = JSON.parse(gallery.selectionsJson || '{}');
    } catch {
      selections = {};
    }

    const isSelectedItem = (fileName: string) => {
      const s = selections[fileName];
      return Boolean(s?.retouch || s?.photobook || s?.portrait || s?.note?.trim());
    };

    const itemsToZip = isDrive
      ? drivePhotos
          .map((p, idx) => ({ id: p.id, fileName: p.fileName, idx: idx + 1 }))
          .filter((p) => (downloadType === 'selected' ? isSelectedItem(p.fileName) : true))
      : localPhotos
          .map((p, idx) => ({ id: '', fileName: p.fileName, idx: idx + 1 }))
          .filter((p) => (downloadType === 'selected' ? isSelectedItem(p.fileName) : true));

    if (itemsToZip.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Chưa có ảnh nào trong danh sách tải xuống.' },
        { status: 404 }
      );
    }

    const archive = createZipArchive({ zlib: { level: 3 } });
    const passthrough = new PassThrough();
    archive.pipe(passthrough);

    const zipFolderName = `PlusMoments-${coupleSlug}-${
      downloadType === 'selected' ? 'DaChon' : 'ToanBo'
    }`;

    (async () => {
      try {
        for (const item of itemsToZip) {
          const cleanJpgName = buildCleanJpgName(coupleSlug, item.idx);
          if (isDrive) {
            const rawBuf = await fetchDriveOriginalImage(item.id);
            if (rawBuf) {
              const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(item.fileName), 95);
              archive.append(jpgBuf, { name: `${zipFolderName}/${cleanJpgName}` });
            }
          } else {
            const filePath = path.join(localResolved!.dir, item.fileName);
            if (fs.existsSync(filePath)) {
              const rawBuf = await fs.promises.readFile(filePath);
              const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(item.fileName), 95);
              archive.append(jpgBuf, { name: `${zipFolderName}/${cleanJpgName}` });
            }
          }
        }
      } catch (err) {
        console.error('[PROOFING_CLIENT_ZIP_ERR]', err);
      } finally {
        archive.finalize();
      }
    })();

    const webStream = Readable.toWeb(passthrough);

    return new Response(webStream as any, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${zipFolderName}.zip"`,
      },
    });
  } catch (error: any) {
    console.error('[PROOFING_DOWNLOAD_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi tải ảnh.' },
      { status: 500 }
    );
  }
}
