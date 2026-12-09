import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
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

function toJpgFileName(originalName: string): string {
  const base = path.basename(originalName, path.extname(originalName));
  return `${base}.jpg`;
}

async function ensureHighQualityJpeg(buffer: Buffer, sourceExt?: string): Promise<Buffer> {
  const ext = (sourceExt || '').toLowerCase();
  const isAlreadyJpeg =
    (ext === '.jpg' || ext === '.jpeg') &&
    buffer.length > 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  if (isAlreadyJpeg) return buffer;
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
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 1000) return buf;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

interface Props {
  params: { id: string };
}

interface SelectionEntry {
  retouch?: boolean;
  photobook?: boolean;
  portrait?: boolean; // legacy alias
  note?: string;
}

export async function GET(request: Request, { params }: Props) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Chưa đăng nhập quản trị.' },
        { status: 401 }
      );
    }

    const { id } = params;
    const gallery = await prisma.clientGallery.findUnique({
      where: { id },
    });

    if (!gallery) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy dự án.' },
        { status: 404 }
      );
    }

    const url = new URL(request.url);
    const filterType = url.searchParams.get('type') || 'selected'; // 'selected' | 'retouch' | 'photobook' | 'all'
    const isDrive = gallery.sourceType === 'GOOGLE_DRIVE';

    let drivePhotos: Array<{ id: string; fileName: string }> = [];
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
          { success: false, error: 'Thư mục ảnh không tồn tại.' },
          { status: 404 }
        );
      }
      localPhotos = scanProofingFolderImages(gallery.folderSlug);
    }

    let selections: Record<string, SelectionEntry> = {};
    try {
      selections = JSON.parse(gallery.selectionsJson || '{}');
    } catch {
      selections = {};
    }

    const isRetouch = (fileName: string) => {
      const s = selections[fileName];
      return Boolean(s?.retouch || s?.portrait || s?.note?.trim());
    };
    const isPhotobook = (fileName: string) => Boolean(selections[fileName]?.photobook);

    const allItems = isDrive
      ? drivePhotos.map((p) => ({ id: p.id, fileName: p.fileName }))
      : localPhotos.map((p) => ({ id: '', fileName: p.fileName }));

    const retouchItems = allItems.filter((item) => isRetouch(item.fileName));
    const photobookItems = allItems.filter((item) => isPhotobook(item.fileName));

    const targetSelectedItems = allItems.filter((item) => {
      if (filterType === 'retouch') return isRetouch(item.fileName);
      if (filterType === 'photobook') return isPhotobook(item.fileName);
      if (filterType === 'all') return true;
      return isRetouch(item.fileName) || isPhotobook(item.fileName);
    });

    if (targetSelectedItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Không có tệp ảnh nào phù hợp với bộ lọc đã chọn.' },
        { status: 404 }
      );
    }

    const archive = createZipArchive({ zlib: { level: 3 } });
    const passthrough = new PassThrough();
    archive.pipe(passthrough);

    const safeCoupleName =
      gallery.coupleName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[đĐ]/g, 'd')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'Khach-Hang';

    const zipRootName = `PlusMoments-${safeCoupleName}-JPG`;

    const loadJpgBuffer = async (item: { id: string; fileName: string }): Promise<Buffer | null> => {
      if (isDrive) {
        const rawBuf = await fetchDriveOriginalImage(item.id);
        if (!rawBuf) return null;
        return ensureHighQualityJpeg(rawBuf, path.extname(item.fileName));
      }
      const filePath = path.join(localResolved!.dir, item.fileName);
      if (!fs.existsSync(filePath)) return null;
      const rawBuf = await fs.promises.readFile(filePath);
      return ensureHighQualityJpeg(rawBuf, path.extname(item.fileName));
    };

    (async () => {
      try {
        if (filterType === 'selected') {
          // Cache converted buffers so photos in both groups are only converted once
          const convertedCache = new Map<string, Buffer>();

          for (const item of retouchItems) {
            const jpgBuf = await loadJpgBuffer(item);
            if (jpgBuf) {
              convertedCache.set(item.fileName, jpgBuf);
              archive.append(jpgBuf, {
                name: `${zipRootName}/01_Chinh_Anh_Retouch/${toJpgFileName(item.fileName)}`,
              });
            }
          }

          for (const item of photobookItems) {
            const jpgBuf = convertedCache.get(item.fileName) || (await loadJpgBuffer(item));
            if (jpgBuf) {
              archive.append(jpgBuf, {
                name: `${zipRootName}/02_In_Photobook/${toJpgFileName(item.fileName)}`,
              });
            }
          }
        } else {
          for (const item of targetSelectedItems) {
            const jpgBuf = await loadJpgBuffer(item);
            if (jpgBuf) {
              archive.append(jpgBuf, {
                name: `${zipRootName}/${toJpgFileName(item.fileName)}`,
              });
            }
          }
        }

        // Append Ghi_Chu_Retouch.txt if any photo has notes or clientNote exists
        const noteLines: string[] = [];
        for (const item of allItems) {
          const note = selections[item.fileName]?.note?.trim();
          if (note) {
            noteLines.push(`- ${toJpgFileName(item.fileName)}: ${note}`);
          }
        }

        if (noteLines.length > 0 || gallery.clientNote?.trim()) {
          const txtParts = [
            `=== GHI CHÚ RETOUCH — ${gallery.coupleName} ===`,
            `Chỉnh Ảnh (Retouch): ${retouchItems.length} ảnh`,
            `In Photobook: ${photobookItems.length} ảnh`,
            '',
          ];
          if (gallery.clientNote?.trim()) {
            txtParts.push(`LỜI NHẮN CHUNG CỦA DÂU RỂ:\n${gallery.clientNote.trim()}\n`);
          }
          if (noteLines.length > 0) {
            txtParts.push(`GHI CHÚ CHI TIẾT TỪNG ẢNH (${noteLines.length}):\n${noteLines.join('\n')}`);
          }
          archive.append(Buffer.from(txtParts.join('\n'), 'utf-8'), {
            name: `${zipRootName}/Ghi_Chu_Retouch.txt`,
          });
        }
      } catch (err) {
        console.error('[PROOFING_ADMIN_ZIP_PROCESS_ERR]', err);
      } finally {
        archive.finalize();
      }
    })();

    const webStream = Readable.toWeb(passthrough);

    return new Response(webStream as any, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${zipRootName}.zip"`,
      },
    });
  } catch (error: any) {
    console.error('[ADMIN_PROOFING_ZIP_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi tạo file zip.' },
      { status: 500 }
    );
  }
}
