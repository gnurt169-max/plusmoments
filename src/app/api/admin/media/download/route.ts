import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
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

/**
 * GET: Proxy single media asset download with Content-Disposition attachment header
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const targetUrl = searchParams.get('url');
    let filename = searchParams.get('filename') || '';

    if (!targetUrl) {
      return NextResponse.json({ error: 'Thiếu đường dẫn tệp (url)' }, { status: 400 });
    }

    if (!filename) {
      filename = path.basename(targetUrl.split('?')[0]) || 'media-download';
    }

    // 1. Local file in /public
    if (targetUrl.startsWith('/') || targetUrl.startsWith('/uploads/')) {
      const cleanPath = targetUrl.split('?')[0];
      const localPath = path.join(process.cwd(), 'public', cleanPath);

      if (fs.existsSync(localPath)) {
        const stats = fs.statSync(localPath);
        const nodeStream = fs.createReadStream(localPath);
        const webStream = Readable.toWeb(nodeStream);

        return new Response(webStream as any, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
            'Content-Length': stats.size.toString(),
          },
        });
      }
    }

    // 2. Remote URL (Cloudinary / S3 / External)
    if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
      const response = await fetch(targetUrl);
      if (!response.ok) {
        return NextResponse.json({ error: 'Không thể tải tệp từ máy chủ từ xa' }, { status: 502 });
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const arrayBuffer = await response.arrayBuffer();

      return new Response(arrayBuffer, {
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
        },
      });
    }

    return NextResponse.json({ error: 'Tệp không tồn tại trên hệ thống' }, { status: 404 });
  } catch (error: any) {
    console.error('[API_MEDIA_DOWNLOAD_GET_ERROR]', error);
    return NextResponse.json({ error: error.message || 'Lỗi xử lý tải xuống' }, { status: 500 });
  }
}

/**
 * POST: Batch Download (Streams ZIP file containing all selected media files)
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Dữ liệu request không hợp lệ' }, { status: 400 });
    }

    const { ids, asZip, orderedFacebookMode = false, slug = '' } = body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'Danh sách ID không hợp lệ' }, { status: 400 });
    }

    // Query matching records from MediaFile table
    const mediaItems = await prisma.mediaFile.findMany({
      where: {
        OR: [{ id: { in: ids } }, { url: { in: ids } }],
      },
    });

    // If caller explicitly asked for JSON single download without zip
    if (mediaItems.length === 1 && asZip === false) {
      const item = mediaItems[0];
      return NextResponse.json({
        downloadUrl: item.url,
        filename: item.name || path.basename(item.url) || 'media-download',
      });
    }

    // STRICTLY PRESERVE EXACT INPUT ORDER (0 -> ids.length - 1) instead of arbitrary DB query order
    const byId = new Map<string, (typeof mediaItems)[0]>();
    const byUrl = new Map<string, (typeof mediaItems)[0]>();
    for (const m of mediaItems) {
      byId.set(m.id, m);
      byUrl.set(m.url, m);
    }

    const allItemsToDownload: Array<{ id: string; name: string; url: string }> = [];
    for (const idOrUrl of ids) {
      if (typeof idOrUrl !== 'string' || !idOrUrl.trim()) continue;
      const trimmed = idOrUrl.trim();
      const matched = byId.get(trimmed) || byUrl.get(trimmed);
      if (matched) {
        allItemsToDownload.push({
          id: matched.id,
          name: matched.name || path.basename(matched.url.split('?')[0]),
          url: matched.url,
        });
      } else if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        allItemsToDownload.push({
          id: trimmed,
          name: path.basename(trimmed.split('?')[0]),
          url: trimmed,
        });
      }
    }

    if (allItemsToDownload.length === 0) {
      return NextResponse.json({ error: 'Không tìm thấy tệp media nào' }, { status: 404 });
    }

    // Sanitize album/post slug for sequential Facebook filenames
    const cleanSlug = String(slug || 'plusmoments')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'plusmoments';

    // Initialize ZIP Archive Stream
    const archive = createZipArchive({ zlib: { level: 6 } });
    const passthrough = new PassThrough();

    archive.pipe(passthrough);

    const usedFilenames = new Set<string>();
    const getSafeFilename = (rawName: string) => {
      let baseName = rawName.trim().replace(/[\\/:*?"<>|]/g, '_');
      if (!baseName) baseName = 'media-file';

      if (!usedFilenames.has(baseName)) {
        usedFilenames.add(baseName);
        return baseName;
      }

      const ext = path.extname(baseName);
      const nameWithoutExt = path.basename(baseName, ext);
      let counter = 1;
      while (usedFilenames.has(`${nameWithoutExt}_${counter}${ext}`)) {
        counter++;
      }
      const uniqueName = `${nameWithoutExt}_${counter}${ext}`;
      usedFilenames.add(uniqueName);
      return uniqueName;
    };

    const resolveExtension = (url: string, name?: string): string => {
      const fromUrl = path.extname(url.split('?')[0]).replace(/^\./, '').toLowerCase();
      if (fromUrl && /^[a-z0-9]{2,5}$/.test(fromUrl)) return fromUrl;
      const fromName = name ? path.extname(name).replace(/^\./, '').toLowerCase() : '';
      if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
      return 'webp';
    };

    // Base timestamp rounded back slightly so ascending +1 minute timestamps stay in the past/present
    const baseTimestamp = Date.now() - allItemsToDownload.length * 60000;

    // Append all media files sequentially (0 -> N-1) with deterministic 01-prefixed names & ascending timestamps
    (async () => {
      try {
        for (let index = 0; index < allItemsToDownload.length; index++) {
          const item = allItemsToDownload[index];
          const ext = resolveExtension(item.url, item.name);
          const entryDate = new Date(baseTimestamp + index * 60000);

          let rawName: string;
          if (orderedFacebookMode) {
            const prefix = String(index + 1).padStart(2, '0');
            if (index === 0) {
              rawName = `${prefix}_bia-chinh_${cleanSlug}.${ext}`;
            } else if (index === 1) {
              rawName = `${prefix}_anh-noi-bat_${cleanSlug}.${ext}`;
            } else {
              rawName = `${prefix}_anh-luoi_${cleanSlug}.${ext}`;
            }
          } else {
            rawName = item.name || path.basename(item.url.split('?')[0]) || `media_${item.id}.${ext}`;
          }

          const entryFilename = getSafeFilename(rawName);

          // 1. Local file in /public — read as Buffer so archiver strictly applies our ascending `entryDate`
          if (item.url.startsWith('/') || item.url.startsWith('/uploads/')) {
            const cleanPath = item.url.split('?')[0];
            const localPath = path.join(process.cwd(), 'public', cleanPath);

            if (fs.existsSync(localPath)) {
              const fileBuffer = await fs.promises.readFile(localPath);
              archive.append(fileBuffer, { name: entryFilename, date: entryDate });
              continue;
            }
          }

          // 2. Remote URL (Cloudinary / S3 / External)
          if (item.url.startsWith('http://') || item.url.startsWith('https://')) {
            try {
              const response = await fetch(item.url);
              if (response.ok) {
                const buffer = Buffer.from(await response.arrayBuffer());
                archive.append(buffer, { name: entryFilename, date: entryDate });
                continue;
              }
            } catch (err) {
              console.error(`[MEDIA_DOWNLOAD_FETCH_ERROR] Lỗi tải tệp remote: ${item.url}`, err);
            }
          }
        }
      } catch (err) {
        console.error('[MEDIA_DOWNLOAD_APPEND_ERROR]', err);
      } finally {
        archive.finalize();
      }
    })();

    const webStream = Readable.toWeb(passthrough);
    const dateStr = new Date().toISOString().slice(0, 10);

    return new Response(webStream as any, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="plusmoments-media-${dateStr}.zip"`,
      },
    });
  } catch (error: any) {
    console.error('[API_MEDIA_DOWNLOAD_ERROR]', error);
    return NextResponse.json({ error: error.message || 'Lỗi xử lý tải xuống' }, { status: 500 });
  }
}

