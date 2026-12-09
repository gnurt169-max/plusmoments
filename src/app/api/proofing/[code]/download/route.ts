import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { getProofingCookieName, verifyProofingToken } from '@/lib/proofing-auth';
import { resolveFolderPhysicalDir, scanProofingFolderImages } from '@/lib/proofing-fs';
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

function formatCoupleSlug(coupleName: string): string {
  const cleaned = (coupleName || 'Couple')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return cleaned || 'Wedding';
}

function buildCleanJpgName(coupleSlug: string, index1Based: number): string {
  const num = String(Math.max(1, index1Based)).padStart(3, '0');
  return `PlusMoments-${coupleSlug}-${num}.jpg`;
}

async function ensureHighQualityJpeg(buffer: Buffer, sourceExt?: string): Promise<Buffer> {
  const ext = (sourceExt || '').toLowerCase();
  // Check JPEG magic bytes (FF D8 FF)
  const isAlreadyJpeg =
    (ext === '.jpg' || ext === '.jpeg') &&
    buffer.length > 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  if (isAlreadyJpeg) {
    return buffer;
  }

  return sharp(buffer).jpeg({ quality: 95, mozjpeg: true }).toBuffer();
}

async function fetchDriveOriginalImage(fileId: string): Promise<Buffer | null> {
  const candidates = [
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`,
    `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w2048`,
    `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=w2048`,
  ];

  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(20_000),
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && (ct.startsWith('image/') || ct.includes('octet-stream'))) {
        const arr = await res.arrayBuffer();
        const buf = Buffer.from(arr);
        if (buf.length > 1000) {
          return buf;
        }
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

interface Props {
  params: { code: string };
}

interface DrivePhotoRecord {
  id: string;
  fileName: string;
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

    const cookieStore = cookies();
    const cookieName = getProofingCookieName(gallery.code);
    const clientToken = cookieStore.get(cookieName)?.value;

    if (!verifyProofingToken(gallery.code, gallery.pinCode, clientToken)) {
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

        const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(target.fileName));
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
      const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(safeName));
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
              const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(item.fileName));
              archive.append(jpgBuf, { name: `${zipFolderName}/${cleanJpgName}` });
            }
          } else {
            const filePath = path.join(localResolved!.dir, item.fileName);
            if (fs.existsSync(filePath)) {
              const rawBuf = await fs.promises.readFile(filePath);
              const jpgBuf = await ensureHighQualityJpeg(rawBuf, path.extname(item.fileName));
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
