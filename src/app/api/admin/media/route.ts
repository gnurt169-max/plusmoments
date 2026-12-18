import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { prisma } from '@/lib/prisma';
import { getAdminSession, requireMediaAdminAction } from '@/lib/auth';
import { AdminRole } from '@prisma/client';

import { cleanupDanglingMediaReferences, purgeLegacyTestArtifacts, revalidateMediaRelatedPaths } from '@/lib/media-cleanup';
import { getImageDimensions, ImageOrientation } from '@/lib/image-dimensions';

export const dynamic = 'force-dynamic';

export interface MediaItemMetadata {
  id: string;
  filename: string;
  name: string;
  url: string;
  size: number;
  formattedSize: string;
  format: string;
  width?: number;
  height?: number;
  orientation?: ImageOrientation;
  createdAt: string;
  modifiedAt: string;
  uploadedById?: string | null;
  uploaderName?: string | null;
  folderId?: string | null;
  aiContextChunk?: any;
  aiStatus?: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';
  chunkName?: string;
  chunkStatus?: 'NOT_CHUNKED' | 'PROCESSING' | 'CHUNKED' | 'FAILED';
  isChunked?: boolean;
  chunkTitle?: string | null;
  chunkGroup?: string | null;
  aiContext?: string | null;
  chunkSummary?: string | null;
  semanticChunks?: any;
  aestheticScore?: number;
  isBestHero?: boolean;
  pineconeSynced?: boolean;
}

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.webp', '.jpg', '.jpeg', '.png', '.avif', '.heic', '.svg']);

function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

async function getMediaFiles(dirPath: string): Promise<MediaItemMetadata[]> {
  let results: MediaItemMetadata[] = [];

  if (!fs.existsSync(dirPath)) {
    return results;
  }

  const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);

    // Skip hidden files, system files, macOS AppleDouble shadow files
    if (
      entry.name.startsWith('.') ||
      entry.name.startsWith('._') ||
      entry.name.includes('.DS_Store')
    ) {
      continue;
    }

    if (entry.isDirectory()) {
      const subResults = await getMediaFiles(fullPath);
      results = results.concat(subResults);
    } else if (entry.isFile()) {
      // Skip auto-generated responsive WebP variants (-sm.webp and -md.webp)
      if (entry.name.endsWith('-sm.webp') || entry.name.endsWith('-md.webp')) {
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
        try {
          const stats = await fs.promises.stat(fullPath);
          if (stats.size > 0) {
            const relativeToPublic = path.relative(path.join(process.cwd(), 'public'), fullPath);
            const publicUrl = `/${relativeToPublic.replace(/\\/g, '/')}`;

            // Clean display name
            const rawName = entry.name.replace(/\.[^/.]+$/, '');
            const displayName = rawName
              .replace(/-\d{10,}-[a-z0-9]+$/, '')
              .replace(/[-_]/g, ' ')
              .trim();

            // Read dimensions & orientation with fast memory cache
            const { width, height, orientation } = await getImageDimensions(fullPath, stats.mtimeMs);

            results.push({
              id: publicUrl,
              filename: entry.name,
              name: displayName || entry.name,
              url: publicUrl,
              size: stats.size,
              formattedSize: formatBytes(stats.size),
              format: ext.replace('.', '').toUpperCase(),
              width,
              height,
              orientation,
              createdAt: stats.birthtime.toISOString(),
              modifiedAt: stats.mtime.toISOString(),
            });
          }
        } catch {
          // Skip if unable to read stats
        }
      }
    }
  }

  return results;
}

export async function GET(request: Request) {
  try {
    await purgeLegacyTestArtifacts();

    const { searchParams } = new URL(request.url);
    const targetFolder = searchParams.get('folder');

    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    const foldersBaseDir = path.join(uploadsDir, 'folders');

    if (!fs.existsSync(uploadsDir)) {
      await fs.promises.mkdir(uploadsDir, { recursive: true });
    }
    if (!fs.existsSync(foldersBaseDir)) {
      await fs.promises.mkdir(foldersBaseDir, { recursive: true });
    }

    const media = await getMediaFiles(uploadsDir);

    // Sort by modifiedAt descending (newest images first)
    media.sort((a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime());

    // Enrich disk files with database ownership & AI chunk info, AND include 100% of DB MediaFile records
    // even when physical .webp files do not exist on localhost disk (PostgreSQL = Source of Truth).
    try {
      const dbFiles = await prisma.mediaFile.findMany({
        select: {
          id: true,
          name: true,
          url: true,
          size: true,
          format: true,
          width: true,
          height: true,
          createdAt: true,
          updatedAt: true,
          folderId: true,
          isChunked: true,
          chunkStatus: true,
          chunkTitle: true,
          chunkGroup: true,
          aiContext: true,
          chunkSummary: true,
          semanticChunks: true,
          aestheticScore: true,
          isBestHero: true,
          pineconeSynced: true,
          aiContextChunk: true,
          uploadedById: true,
          uploadedBy: { select: { fullName: true, username: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      const dbMap = new Map(dbFiles.map((f) => [f.url, f]));
      const seenDiskUrls = new Set<string>();

      for (const item of media) {
        seenDiskUrls.add(item.url);
        const match = dbMap.get(item.url);
        if (match) {
          item.id = match.id || item.id;
          item.folderId = match.folderId || null;
          item.uploadedById = match.uploadedById;
          item.uploaderName = match.uploadedBy?.fullName || match.uploadedBy?.username || null;
          const chunk = (match.aiContextChunk as any) || null;
          item.aiContextChunk = chunk;
          item.aiStatus =
            chunk?.aiStatus ||
            (chunk?.visualDescription || chunk?.mainSubject ? 'DONE' : 'PENDING');
          item.chunkName = match.chunkTitle || chunk?.chunkName || undefined;
          const isChunked =
            Boolean(match.isChunked) ||
            match.chunkStatus === 'CHUNKED' ||
            Boolean(match.chunkTitle) ||
            Boolean(item.chunkName) ||
            item.aiStatus === 'DONE';
          item.isChunked = isChunked;
          item.chunkStatus = isChunked
            ? 'CHUNKED'
            : (match.chunkStatus as any) ||
              (item.aiStatus === 'RUNNING' ? 'PROCESSING' : item.aiStatus === 'FAILED' ? 'FAILED' : 'NOT_CHUNKED');
          item.chunkTitle = match.chunkTitle || item.chunkName || null;
          item.chunkGroup = match.chunkGroup || item.chunkTitle || null;
          item.aiContext = match.aiContext || chunk?.visualDescription || null;
          item.chunkSummary = match.chunkSummary || chunk?.chunkSummary || null;
          item.semanticChunks = match.semanticChunks || chunk?.semanticChunks || null;
          item.aestheticScore = Number(match.aestheticScore || chunk?.aestheticScore || 0);
          item.isBestHero = Boolean(match.isBestHero || chunk?.isBestHero);
          item.pineconeSynced = Boolean(match.pineconeSynced);
        }
      }

      // Append ALL PostgreSQL MediaFile records not present on local disk (essential for localhost snapshot testing)
      for (const dbFile of dbFiles) {
        if (!dbFile.url || seenDiskUrls.has(dbFile.url)) continue;
        if (dbFile.url.endsWith('-sm.webp') || dbFile.url.endsWith('-md.webp')) continue;

        const chunk = (dbFile.aiContextChunk as any) || null;
        const aiStatus: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED' =
          chunk?.aiStatus ||
          (chunk?.visualDescription || chunk?.mainSubject ? 'DONE' : 'PENDING');
        const chunkName = dbFile.chunkTitle || chunk?.chunkName || undefined;
        const isChunked =
          Boolean(dbFile.isChunked) ||
          dbFile.chunkStatus === 'CHUNKED' ||
          Boolean(dbFile.chunkTitle) ||
          Boolean(chunkName) ||
          aiStatus === 'DONE';
        const w = dbFile.width ?? undefined;
        const h = dbFile.height ?? undefined;
        const orientation: ImageOrientation | undefined =
          w && h ? (w > h ? 'landscape' : h > w ? 'portrait' : 'square') : undefined;

        media.push({
          id: dbFile.id,
          filename: path.basename(dbFile.url),
          name: dbFile.name || path.basename(dbFile.url),
          url: dbFile.url,
          size: dbFile.size || 0,
          formattedSize: formatBytes(dbFile.size || 0),
          format: (dbFile.format || 'WEBP').toUpperCase(),
          width: w,
          height: h,
          orientation,
          createdAt: dbFile.createdAt.toISOString(),
          modifiedAt: dbFile.updatedAt.toISOString(),
          uploadedById: dbFile.uploadedById,
          uploaderName: dbFile.uploadedBy?.fullName || dbFile.uploadedBy?.username || null,
          folderId: dbFile.folderId || null,
          aiContextChunk: chunk,
          aiStatus,
          chunkName,
          isChunked,
          chunkStatus: isChunked
            ? 'CHUNKED'
            : (dbFile.chunkStatus as any) ||
              (aiStatus === 'RUNNING' ? 'PROCESSING' : aiStatus === 'FAILED' ? 'FAILED' : 'NOT_CHUNKED'),
          chunkTitle: dbFile.chunkTitle || chunkName || null,
          chunkGroup: dbFile.chunkGroup || dbFile.chunkTitle || null,
          aiContext: dbFile.aiContext || chunk?.visualDescription || null,
          chunkSummary: dbFile.chunkSummary || chunk?.chunkSummary || null,
          semanticChunks: dbFile.semanticChunks || chunk?.semanticChunks || null,
          aestheticScore: Number(dbFile.aestheticScore || chunk?.aestheticScore || 0),
          isBestHero: Boolean(dbFile.isBestHero || chunk?.isBestHero),
          pineconeSynced: Boolean(dbFile.pineconeSynced),
        });
      }

      // Re-sort combined media list by modifiedAt descending
      media.sort((a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime());
    } catch (e) {
      console.warn('[MEDIA_ENRICH_WARN] Could not enrich media with DB owners:', e);
    }

    // Separate Root media (standalone in /uploads/products or /uploads/) vs Folders media
    const rootMedia = media.filter(
      (m) => !m.url.startsWith('/uploads/folders/') && !m.url.startsWith('/uploads/invitations/')
    );

    // Query DB folders to map IDs & guarantee 100% DB folder visibility even when local disk has no folders
    const dbMediaFolders = await prisma.mediaFolder.findMany({
      select: { id: true, slug: true, name: true, createdAt: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    });
    const dbFolderMap = new Map(dbMediaFolders.map((df) => [df.slug, df]));

    // Read list of folders from disk + merge all DB MediaFolder records
    const folderEntries = await fs.promises.readdir(foldersBaseDir, { withFileTypes: true });
    const folders: any[] = [];
    const seenFolderSlugs = new Set<string>();

    for (const entry of folderEntries) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;

      const folderSlug = entry.name;
      seenFolderSlugs.add(folderSlug);
      const folderFullPath = path.join(foldersBaseDir, folderSlug);
      const dbMatch = dbFolderMap.get(folderSlug);

      let folderName = dbMatch?.name || folderSlug.replace(/[-_]/g, ' ');
      let createdAt = dbMatch?.createdAt?.toISOString() || new Date().toISOString();
      let driveFolderId: string | undefined;

      const metaPath = path.join(folderFullPath, 'metadata.json');
      if (fs.existsSync(metaPath)) {
        try {
          const rawMeta = await fs.promises.readFile(metaPath, 'utf-8');
          const parsed = JSON.parse(rawMeta);
          if (parsed.name && !dbMatch?.name) folderName = parsed.name;
          if (parsed.createdAt) createdAt = parsed.createdAt;
          if (parsed.driveFolderId) driveFolderId = parsed.driveFolderId;
        } catch {}
      }

      // Filter images belonging to this folder (matching either DB folderId or URL prefix)
      const folderImages = media.filter(
        (m) =>
          (dbMatch?.id && m.folderId === dbMatch.id) ||
          m.url.startsWith(`/uploads/folders/${folderSlug}/`)
      );

      const totalFolderBytes = folderImages.reduce((sum, img) => sum + img.size, 0);

      folders.push({
        id: dbMatch?.id || folderSlug,
        slug: folderSlug,
        name: folderName,
        path: `/uploads/folders/${folderSlug}`,
        isInvitation: false,
        category: 'album',
        imageCount: folderImages.length,
        totalBytes: totalFolderBytes,
        formattedSize: formatBytes(totalFolderBytes),
        coverImage: folderImages.length > 0 ? folderImages[0].url : null,
        driveFolderId,
        createdAt,
        modifiedAt:
          folderImages.length > 0 ? folderImages[0].modifiedAt : createdAt,
      });
    }

    // Add ALL DB MediaFolder records whose physical directory does not exist on localhost disk
    for (const df of dbMediaFolders) {
      if (seenFolderSlugs.has(df.slug)) continue;
      seenFolderSlugs.add(df.slug);

      const folderImages = media.filter(
        (m) =>
          m.folderId === df.id ||
          m.url.startsWith(`/uploads/folders/${df.slug}/`)
      );
      const totalFolderBytes = folderImages.reduce((sum, img) => sum + img.size, 0);
      const createdAt = df.createdAt.toISOString();

      folders.push({
        id: df.id,
        slug: df.slug,
        name: df.name,
        path: `/uploads/folders/${df.slug}`,
        isInvitation: false,
        category: 'album',
        imageCount: folderImages.length,
        totalBytes: totalFolderBytes,
        formattedSize: formatBytes(totalFolderBytes),
        coverImage: folderImages.length > 0 ? folderImages[0].url : null,
        createdAt,
        modifiedAt:
          folderImages.length > 0
            ? folderImages[0].modifiedAt
            : df.updatedAt.toISOString(),
      });
    }

    // Also include invitations subfolders (/uploads/invitations/[slug])
    const invitationsBaseDir = path.join(uploadsDir, 'invitations');
    if (fs.existsSync(invitationsBaseDir)) {
      try {
        const dbInvitations = await prisma.weddingInvitation.findMany({
          select: { slug: true, groomName: true, brideName: true },
        });
        const invTitleMap = new Map(
          dbInvitations.map((i) => [i.slug, `${i.groomName} & ${i.brideName}`])
        );

        const invEntries = await fs.promises.readdir(invitationsBaseDir, { withFileTypes: true });
        for (const entry of invEntries) {
          if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
          const invSlug = entry.name;
          const folderImages = media.filter((m) =>
            m.url.startsWith(`/uploads/invitations/${invSlug}/`)
          );
          const totalFolderBytes = folderImages.reduce((sum, img) => sum + img.size, 0);
          const coupleTitle = invTitleMap.get(invSlug);
          const folderDisplayName = coupleTitle
            ? `Thiệp: ${coupleTitle} (${invSlug})`
            : `Thiệp: ${invSlug}`;

          folders.push({
            id: `invitation-${invSlug}`,
            slug: `invitation-${invSlug}`,
            name: folderDisplayName,
            path: `/uploads/invitations/${invSlug}`,
            isInvitation: true,
            category: 'invitation',
            invitationSlug: invSlug,
            coupleTitle: coupleTitle || null,
            imageCount: folderImages.length,
            totalBytes: totalFolderBytes,
            formattedSize: formatBytes(totalFolderBytes),
            coverImage: folderImages.length > 0 ? folderImages[0].url : null,
            createdAt: folderImages.length > 0 ? folderImages[0].createdAt : new Date().toISOString(),
            modifiedAt:
              folderImages.length > 0 ? folderImages[0].modifiedAt : new Date().toISOString(),
          });
        }
      } catch (e) {
        console.warn('[MEDIA_INVITATIONS_WARN] Could not scan invitations folder:', e);
      }
    }

    // Sort folders by modifiedAt descending
    folders.sort(
      (a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime()
    );

    // If specific folder was queried
    if (targetFolder) {
      const cleanTarget = targetFolder.replace(/^invitation-/, '');
      const filtered = media.filter((m) =>
        m.url.startsWith(`/uploads/folders/${targetFolder}/`) ||
        m.url.startsWith(`/uploads/invitations/${targetFolder}/`) ||
        m.url.startsWith(`/uploads/invitations/${cleanTarget}/`)
      );
      return NextResponse.json({
        success: true,
        folderSlug: targetFolder,
        totalFiles: filtered.length,
        media: filtered,
      });
    }

    // Calculate aggregated stats
    const totalFiles = media.length;
    const totalBytes = media.reduce((acc, curr) => acc + curr.size, 0);
    const formattedTotalSize = formatBytes(totalBytes);

    const formatsCount: Record<string, number> = {};
    for (const item of media) {
      formatsCount[item.format] = (formatsCount[item.format] || 0) + 1;
    }

    return NextResponse.json({
      success: true,
      stats: {
        totalFiles,
        totalBytes,
        formattedTotalSize,
        totalFolders: folders.length,
        formatsCount,
      },
      folders,
      rootMedia,
      media,
    });
  } catch (error: any) {
    console.error('List media error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi đọc danh sách media trên server.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireMediaAdminAction();
    if (!auth.authorized) return auth.response;
    const session = auth.session;

    const { searchParams } = new URL(request.url);
    let targetUrl = searchParams.get('url');
    let targetId = searchParams.get('id');

    if (!targetUrl && !targetId) {
      try {
        const body = await request.json();
        targetUrl = body.url || body.filename;
        targetId = body.id || body.fileId;
      } catch {}
    }

    if (!targetUrl && !targetId) {
      return NextResponse.json(
        { success: false, error: 'Thiếu thông tin tệp ảnh cần xóa (id hoặc url).' },
        { status: 400 }
      );
    }

    // Try finding by ID first if given
    let dbFile = null;
    if (targetId) {
      dbFile = await prisma.mediaFile.findUnique({
        where: { id: targetId },
      });
    }

    if (!dbFile && targetUrl) {
      dbFile = await prisma.mediaFile.findFirst({
        where: { url: targetUrl },
      });
    }

    // Ownership check: USER can only delete their own uploaded files
    if (dbFile && session.role === AdminRole.USER && dbFile.uploadedById && dbFile.uploadedById !== session.userId) {
      return NextResponse.json(
        { success: false, error: 'Bạn không có quyền xóa tệp media của người khác.' },
        { status: 403 }
      );
    }

    const resolvedUrl = dbFile?.url || targetUrl;
    if (!resolvedUrl) {
      return NextResponse.json(
        { success: true, message: 'File không tồn tại hoặc đã được xóa trước đó.' },
        { status: 200 }
      );
    }

    // Physical delete with graceful try/catch
    try {
      const relativePath = resolvedUrl.replace(/^\/+/, '');
      const fullPath = path.join(process.cwd(), 'public', relativePath);
      if (fs.existsSync(fullPath)) {
        await fs.promises.unlink(fullPath).catch(() => {});
      }
    } catch (fsErr) {
      console.warn('[WARN] Lỗi khi xóa file vật lý:', fsErr);
    }

    // Atomically clean up all dangling references in Album, Package, BlogPost, Testimonial, Settings
    await cleanupDanglingMediaReferences([resolvedUrl]);

    // Delete from MediaFile table
    await prisma.mediaFile.deleteMany({
      where: {
        OR: [
          ...(dbFile ? [{ id: dbFile.id }] : []),
          { url: resolvedUrl },
        ],
      },
    });

    // Revalidate all affected media paths
    revalidateMediaRelatedPaths();

    return NextResponse.json({
      success: true,
      message: 'Đã xóa file ảnh vĩnh viễn khỏi máy chủ VPS và dọn sạch các liên kết liên quan!',
      deletedUrl: resolvedUrl,
    });
  } catch (error: any) {
    console.error('Delete media error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi xóa tệp media.' },
      { status: 500 }
    );
  }
}

