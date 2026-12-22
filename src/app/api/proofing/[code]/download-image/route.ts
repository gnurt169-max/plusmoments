import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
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

export const dynamic = 'force-dynamic';

interface Props {
  params: { code: string };
}

export async function GET(request: Request, { params }: Props) {
  try {
    const code = (params.code || '').toLowerCase().trim();
    if (!code) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã bộ sưu tập.' },
        { status: 400 }
      );
    }

    const gallery = await prisma.clientGallery.findUnique({
      where: { code },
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
          error: 'Tính năng tải ảnh đang tạm khóa cho bộ sưu tập này. Vui lòng liên hệ Studio.',
        },
        { status: 403 }
      );
    }

    const url = new URL(request.url);
    const requestedFile = (url.searchParams.get('file') || url.searchParams.get('id') || '').trim();
    const explicitIndex = parseInt(url.searchParams.get('idx') || '0', 10);

    if (!requestedFile) {
      return NextResponse.json(
        { success: false, error: 'Thiếu thông tin tệp ảnh cần tải.' },
        { status: 400 }
      );
    }

    const safeName = path.basename(requestedFile);
    const coupleSlug = formatCoupleSlug(gallery.coupleName);
    const isDrive = gallery.sourceType === 'GOOGLE_DRIVE';

    let jpgBuf: Buffer;
    let downloadName: string;

    if (isDrive) {
      let drivePhotos: DrivePhotoRecord[] = [];
      try {
        const parsed = JSON.parse(gallery.drivePhotosJson || '[]');
        drivePhotos = Array.isArray(parsed) ? parsed : [];
      } catch {
        drivePhotos = [];
      }

      const foundIdx = drivePhotos.findIndex(
        (p) => p.fileName === safeName || p.id === requestedFile || p.id === safeName
      );
      const target = foundIdx >= 0 ? drivePhotos[foundIdx] : null;

      if (!target) {
        return NextResponse.json(
          { success: false, error: 'Không tìm thấy ảnh yêu cầu trên Google Drive.' },
          { status: 404 }
        );
      }

      const rawBuf = await fetchDriveOriginalImage(target.id);
      if (!rawBuf) {
        return NextResponse.json(
          { success: false, error: 'Không thể tải ảnh gốc từ Google Drive. Vui lòng thử lại.' },
          { status: 502 }
        );
      }

      jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(target.fileName), 92);
      downloadName = buildCleanJpgName(
        coupleSlug,
        explicitIndex > 0 ? explicitIndex : foundIdx + 1
      );
    } else {
      const localResolved = resolveFolderPhysicalDir(gallery.folderSlug);
      if (!localResolved) {
        return NextResponse.json(
          { success: false, error: 'Thư mục ảnh không tồn tại trên hệ thống.' },
          { status: 404 }
        );
      }

      const filePath = path.resolve(localResolved.dir, safeName);
      const baseDir = path.resolve(localResolved.dir);
      if (!filePath.startsWith(baseDir + path.sep) && filePath !== baseDir) {
        return NextResponse.json(
          { success: false, error: 'Đường dẫn ảnh không hợp lệ.' },
          { status: 400 }
        );
      }

      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        return NextResponse.json(
          { success: false, error: 'Không tìm thấy tệp ảnh yêu cầu.' },
          { status: 404 }
        );
      }

      const rawBuf = await fs.promises.readFile(filePath);
      jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(safeName), 92);

      const localPhotos = scanProofingFolderImages(gallery.folderSlug);
      const foundIdx = localPhotos.findIndex((p) => p.fileName === safeName);
      downloadName = buildCleanJpgName(
        coupleSlug,
        explicitIndex > 0 ? explicitIndex : foundIdx >= 0 ? foundIdx + 1 : 1
      );
    }

    const headers = new Headers({
      'Content-Type': 'image/jpeg',
      'Content-Disposition': `attachment; filename="${downloadName}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
      'Content-Length': String(jpgBuf.length),
      'Cache-Control': 'private, max-age=3600',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
    });

    const response = new NextResponse(new Uint8Array(jpgBuf), {
      status: 200,
      headers,
    });

    if (auth.shouldSetCookie && auth.token) {
      response.cookies.set(auth.cookieName, auth.token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error: any) {
    console.error('[PROOFING_DOWNLOAD_IMAGE_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi khi xuất ảnh chất lượng cao.' },
      { status: 500 }
    );
  }
}
