import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { scanProofingFolderImages } from '@/lib/proofing-fs';
import { fetchDriveOriginalImage } from '@/lib/proofing-image-export';
import { scanPublicGoogleDriveFolder, type ScannedDrivePhoto } from '@/lib/drive-folder-scanner';
import {
  generateResponsiveWebPVariants,
  generateTinyBlurDataUrl,
} from '@/lib/image-variants';
import {
  enqueueAutoVisionChunking,
  isMediaRecordChunked,
} from '@/lib/ai-chunk-job-manager';

const globalForIngest = globalThis as unknown as {
  __pmActiveProofingIngests?: Set<string>;
};

function getActiveIngestSet(): Set<string> {
  if (!globalForIngest.__pmActiveProofingIngests) {
    globalForIngest.__pmActiveProofingIngests = new Set<string>();
  }
  return globalForIngest.__pmActiveProofingIngests;
}

function slugifySegment(input: string): string {
  return (
    (input || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 52) || 'bo-anh-hoan-thien'
  );
}

async function ensurePhysicalFolderDir(folderSlug: string, folderName: string): Promise<string> {
  const targetDir = path.join(process.cwd(), 'public', 'uploads', 'folders', folderSlug);
  if (!fs.existsSync(targetDir)) {
    await fs.promises.mkdir(targetDir, { recursive: true });
  }
  const metaPath = path.join(targetDir, 'metadata.json');
  if (!fs.existsSync(metaPath)) {
    const nowIso = new Date().toISOString();
    await fs.promises
      .writeFile(
        metaPath,
        JSON.stringify(
          {
            name: folderName,
            slug: folderSlug,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          null,
          2
        ),
        'utf-8'
      )
      .catch(() => {});
  }
  return targetDir;
}

async function ensureDestinationMediaFolder(params: {
  coupleName: string;
  code: string;
  existingFolderId?: string | null;
  existingFolderSlug?: string | null;
  preferredSlug?: string | null;
}): Promise<{ id: string; slug: string; name: string; targetDir: string }> {
  // 1. Reuse explicitly synced folder if still exists
  if (params.existingFolderId) {
    const found = await prisma.mediaFolder.findUnique({
      where: { id: params.existingFolderId },
    });
    if (found) {
      const targetDir = await ensurePhysicalFolderDir(found.slug, found.name);
      return { id: found.id, slug: found.slug, name: found.name, targetDir };
    }
  }

  const candidateSlug = (params.existingFolderSlug || params.preferredSlug || '').trim();
  if (candidateSlug) {
    const foundBySlug = await prisma.mediaFolder.findUnique({
      where: { slug: candidateSlug },
    });
    if (foundBySlug) {
      const targetDir = await ensurePhysicalFolderDir(foundBySlug.slug, foundBySlug.name);
      return {
        id: foundBySlug.id,
        slug: foundBySlug.slug,
        name: foundBySlug.name,
        targetDir,
      };
    }

    // If preferredSlug already exists physically on disk (e.g. legacy Media folder), register it cleanly
    if (params.preferredSlug) {
      const displayName = params.coupleName.trim() || candidateSlug.replace(/[-_]/g, ' ');
      const targetDir = await ensurePhysicalFolderDir(candidateSlug, displayName);
      const created = await prisma.mediaFolder.create({
        data: {
          name: displayName,
          slug: candidateSlug,
        },
      });
      return { id: created.id, slug: created.slug, name: created.name, targetDir };
    }
  }

  // 2. Create a dedicated MediaFolder for this post-edit gallery
  const folderName = `${params.coupleName.trim()} (Hoàn Thiện)`;
  let baseSlug = slugifySegment(`hoan-thien-${params.code || params.coupleName}`);
  let finalSlug = baseSlug;
  const existing = await prisma.mediaFolder.findUnique({ where: { slug: finalSlug } });
  if (existing) {
    finalSlug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
  }

  const targetDir = await ensurePhysicalFolderDir(finalSlug, folderName);
  const created = await prisma.mediaFolder.create({
    data: {
      name: folderName,
      slug: finalSlug,
    },
  });

  return { id: created.id, slug: created.slug, name: created.name, targetDir };
}

export interface PostEditIngestResult {
  galleryId: string;
  status: 'SYNCED' | 'PARTIAL' | 'FAILED' | 'SKIPPED';
  folderId: string | null;
  folderSlug: string | null;
  syncedCount: number;
  queuedChunkCount: number;
  failedCount: number;
  error?: string | null;
}

/**
 * Automatically ingests a Track 2 (POST_EDIT — Sau chỉnh sửa) ClientGallery into the Studio
 * Media Library (`MediaFolder` + `MediaFile` + WebP variants) and enqueues every unchunked
 * photo into the sequential Gemini Vision AI Chunking queue (10-Key Pool) so the retouched
 * photos immediately become curated assets for Albums, Blog SEO AI, Auto-Post Fanpage, and Ads.
 */
export async function ingestPostEditGalleryToMedia(
  galleryId: string,
  options?: { uploadedById?: string | null; forceRescanDrive?: boolean }
): Promise<PostEditIngestResult> {
  const activeSet = getActiveIngestSet();
  if (activeSet.has(galleryId)) {
    return {
      galleryId,
      status: 'SKIPPED',
      folderId: null,
      folderSlug: null,
      syncedCount: 0,
      queuedChunkCount: 0,
      failedCount: 0,
      error: 'Tiến trình đồng bộ dự án này đang chạy.',
    };
  }

  activeSet.add(galleryId);

  try {
    const gallery = await prisma.clientGallery.findUnique({
      where: { id: galleryId },
    });

    if (!gallery || gallery.deliveryType !== 'POST_EDIT' || !gallery.autoIngestToMedia) {
      return {
        galleryId,
        status: 'SKIPPED',
        folderId: null,
        folderSlug: null,
        syncedCount: 0,
        queuedChunkCount: 0,
        failedCount: 0,
      };
    }

    await prisma.clientGallery.update({
      where: { id: gallery.id },
      data: {
        mediaSyncStatus: 'SYNCING',
        mediaSyncError: null,
      },
    });

    // -------------------------------------------------------------------------
    // SOURCE A: MEDIA_FOLDER — register any missing disk files + trigger Vision Chunks
    // -------------------------------------------------------------------------
    if (gallery.sourceType !== 'GOOGLE_DRIVE') {
      const folderSlug = (gallery.folderSlug || '').trim();
      if (!folderSlug) {
        await prisma.clientGallery.update({
          where: { id: gallery.id },
          data: {
            mediaSyncStatus: 'FAILED',
            mediaSyncError: 'Chưa liên kết thư mục Kho Media cho dự án này.',
          },
        });
        return {
          galleryId: gallery.id,
          status: 'FAILED',
          folderId: null,
          folderSlug: null,
          syncedCount: 0,
          queuedChunkCount: 0,
          failedCount: 0,
          error: 'Chưa liên kết thư mục Kho Media.',
        };
      }

      const folder = await ensureDestinationMediaFolder({
        coupleName: gallery.coupleName,
        code: gallery.code,
        existingFolderId: gallery.mediaSyncedFolderId,
        existingFolderSlug: gallery.mediaSyncedFolderSlug,
        preferredSlug: folderSlug,
      });

      const diskImages = scanProofingFolderImages(folder.slug);
      const existingDbFiles = await prisma.mediaFile.findMany({
        where: {
          OR: [{ folderId: folder.id }, { url: { startsWith: `/uploads/folders/${folder.slug}/` } }],
        },
      });
      const existingByUrl = new Map(existingDbFiles.map((f) => [f.url, f]));

      for (const img of diskImages) {
        if (existingByUrl.has(img.url)) {
          const found = existingByUrl.get(img.url)!;
          if (!found.folderId) {
            await prisma.mediaFile
              .update({ where: { id: found.id }, data: { folderId: folder.id } })
              .catch(() => {});
          }
          continue;
        }

        const absFilePath = path.join(process.cwd(), 'public', img.url.replace(/^\/+/, ''));
        let width: number | undefined;
        let height: number | undefined;
        let blurDataUrl: string | undefined;
        try {
          const buf = await fs.promises.readFile(absFilePath);
          const meta = await sharp(buf).metadata();
          width = meta.width;
          height = meta.height;
          blurDataUrl = await generateTinyBlurDataUrl(buf);
        } catch {
          // non-fatal
        }

        const ext = path.extname(img.fileName).replace('.', '').toUpperCase() || 'WEBP';
        const displayName = img.fileName.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
        const created = await prisma.mediaFile.create({
          data: {
            name: displayName,
            url: img.url,
            size: img.sizeBytes || 0,
            format: ext,
            width,
            height,
            folderId: folder.id,
            uploadedById: options?.uploadedById || null,
            chunkStatus: 'PENDING',
            aiContextChunk: {
              ...(blurDataUrl ? { blurDataUrl } : {}),
              aiStatus: 'PENDING',
              source: 'PROOFING_POST_EDIT',
              galleryCode: gallery.code,
            } as any,
          },
        });
        existingByUrl.set(created.url, created);
      }

      const allFolderFiles = await prisma.mediaFile.findMany({
        where: {
          folderId: folder.id,
          AND: [
            { url: { not: { endsWith: '-sm.webp' } } },
            { url: { not: { endsWith: '-md.webp' } } },
          ],
        },
        select: {
          id: true,
          isChunked: true,
          chunkStatus: true,
          chunkSummary: true,
          aiContext: true,
          chunkTitle: true,
        },
      });

      const unchunkedIds = allFolderFiles.filter((f) => !isMediaRecordChunked(f)).map((f) => f.id);
      if (unchunkedIds.length > 0) {
        await prisma.mediaFile.updateMany({
          where: { id: { in: unchunkedIds } },
          data: { chunkStatus: 'PENDING' },
        });
        await prisma.aiJobQueue
          .create({
            data: {
              jobType: 'MEDIA_CHUNK',
              status: 'PROCESSING',
              label: `Tự động Chunk ảnh hoàn thiện "${gallery.coupleName}" (${unchunkedIds.length} ảnh)`,
              targetId: folder.id,
              attempts: 1,
            },
          })
          .catch(() => {});
        enqueueAutoVisionChunking(unchunkedIds);
      }

      await prisma.clientGallery.update({
        where: { id: gallery.id },
        data: {
          mediaSyncStatus: 'SYNCED',
          mediaSyncedFolderId: folder.id,
          mediaSyncedFolderSlug: folder.slug,
          mediaSyncedCount: allFolderFiles.length,
          mediaSyncError: null,
          mediaSyncedAt: new Date(),
        },
      });

      try {
        revalidatePath('/admin/media');
        revalidatePath('/admin/proofing');
      } catch {}

      return {
        galleryId: gallery.id,
        status: 'SYNCED',
        folderId: folder.id,
        folderSlug: folder.slug,
        syncedCount: allFolderFiles.length,
        queuedChunkCount: unchunkedIds.length,
        failedCount: 0,
      };
    }

    // -------------------------------------------------------------------------
    // SOURCE B: GOOGLE_DRIVE — download retouched photos into Media Library + Vision Chunks
    // -------------------------------------------------------------------------
    let drivePhotos: ScannedDrivePhoto[] = [];
    if (options?.forceRescanDrive && gallery.driveFolderUrl) {
      try {
        const rescanned = await scanPublicGoogleDriveFolder(gallery.driveFolderUrl);
        if (rescanned.photos.length > 0) {
          drivePhotos = rescanned.photos;
          await prisma.clientGallery.update({
            where: { id: gallery.id },
            data: {
              driveFolderId: rescanned.folderId,
              drivePhotosJson: JSON.stringify(rescanned.photos),
            },
          });
        }
      } catch (scanErr: any) {
        console.warn('[PROOFING_INGEST_DRIVE_RESCAN_WARN]:', scanErr?.message || scanErr);
      }
    }

    if (drivePhotos.length === 0) {
      try {
        const parsed = JSON.parse(gallery.drivePhotosJson || '[]');
        drivePhotos = Array.isArray(parsed) ? parsed : [];
      } catch {
        drivePhotos = [];
      }
    }

    if (drivePhotos.length === 0) {
      await prisma.clientGallery.update({
        where: { id: gallery.id },
        data: {
          mediaSyncStatus: 'FAILED',
          mediaSyncError: 'Không có ảnh nào trong thư mục Google Drive để lưu vào Kho Media.',
        },
      });
      return {
        galleryId: gallery.id,
        status: 'FAILED',
        folderId: null,
        folderSlug: null,
        syncedCount: 0,
        queuedChunkCount: 0,
        failedCount: 0,
        error: 'Không có ảnh từ Google Drive.',
      };
    }

    const destFolder = await ensureDestinationMediaFolder({
      coupleName: gallery.coupleName,
      code: gallery.code,
      existingFolderId: gallery.mediaSyncedFolderId,
      existingFolderSlug: gallery.mediaSyncedFolderSlug,
    });

    // Save destination folder reference early so UI can show link & live counter immediately
    await prisma.clientGallery.update({
      where: { id: gallery.id },
      data: {
        mediaSyncedFolderId: destFolder.id,
        mediaSyncedFolderSlug: destFolder.slug,
      },
    });

    let syncedCount = 0;
    let queuedChunkCount = 0;
    let failedCount = 0;
    const failedNames: string[] = [];

    for (let i = 0; i < drivePhotos.length; i++) {
      const photo = drivePhotos[i];
      if (!photo?.id) continue;

      try {
        // Deduplicate by unique Google Drive file ID
        const existingMedia = await prisma.mediaFile.findUnique({
          where: { driveFileId: photo.id },
        });

        if (existingMedia) {
          if (!existingMedia.folderId) {
            await prisma.mediaFile
              .update({
                where: { id: existingMedia.id },
                data: { folderId: destFolder.id },
              })
              .catch(() => {});
          }
          syncedCount += 1;
          if (!isMediaRecordChunked(existingMedia)) {
            await prisma.mediaFile
              .update({
                where: { id: existingMedia.id },
                data: { chunkStatus: 'PENDING' },
              })
              .catch(() => {});
            enqueueAutoVisionChunking([existingMedia.id]);
            queuedChunkCount += 1;
          }
        } else {
          const rawBuf = await fetchDriveOriginalImage(photo.id);
          if (!rawBuf || rawBuf.length < 1000) {
            failedCount += 1;
            if (failedNames.length < 5) failedNames.push(photo.fileName || photo.id);
            continue;
          }

          let image = sharp(rawBuf).rotate();
          const meta = await image.metadata();
          const origWidth = meta.width;
          const origHeight = meta.height;

          if (origWidth && origWidth > 2048) {
            image = image.resize({
              width: 2048,
              withoutEnlargement: true,
              fit: 'inside',
            });
          } else if (origHeight && origHeight > 2048) {
            image = image.resize({
              height: 2048,
              withoutEnlargement: true,
              fit: 'inside',
            });
          }

          const finalBuffer = await image.webp({ quality: 86, effort: 4 }).toBuffer();
          const finalMeta = await sharp(finalBuffer).metadata().catch(() => meta);
          const cleanBase = slugifySegment(
            (photo.fileName || `photo-${i + 1}`).replace(/\.[^/.]+$/, '')
          );
          const fileName = `${cleanBase}-${photo.id.slice(-6)}.webp`;
          const finalFilePath = path.join(destFolder.targetDir, fileName);

          await fs.promises.writeFile(finalFilePath, finalBuffer);
          const [, blurDataUrl] = await Promise.all([
            generateResponsiveWebPVariants(finalBuffer, finalFilePath),
            generateTinyBlurDataUrl(finalBuffer),
          ]);

          const publicUrl = `/uploads/folders/${destFolder.slug}/${fileName}`;
          const displayName = (photo.fileName || `Ảnh ${i + 1}`)
            .replace(/\.[^/.]+$/, '')
            .replace(/[-_]+/g, ' ')
            .trim();

          const createdMedia = await prisma.mediaFile.create({
            data: {
              name: displayName || `${gallery.coupleName} #${i + 1}`,
              url: publicUrl,
              size: finalBuffer.length,
              format: 'WEBP',
              width: finalMeta.width || origWidth || null,
              height: finalMeta.height || origHeight || null,
              folderId: destFolder.id,
              driveFileId: photo.id,
              uploadedById: options?.uploadedById || null,
              chunkStatus: 'PENDING',
              aiContextChunk: {
                blurDataUrl,
                aiStatus: 'PENDING',
                source: 'PROOFING_POST_EDIT_DRIVE',
                galleryCode: gallery.code,
              } as any,
            },
          });

          syncedCount += 1;
          queuedChunkCount += 1;
          // Immediately enqueue for sequential 1-to-1 Gemini Vision chunking (10-Key Pool)
          enqueueAutoVisionChunking([createdMedia.id]);
        }

        // Persist incremental sync count every 3 photos for live Admin progress bar
        if (syncedCount % 3 === 0 || i === drivePhotos.length - 1) {
          await prisma.clientGallery
            .update({
              where: { id: gallery.id },
              data: { mediaSyncedCount: syncedCount },
            })
            .catch(() => {});
        }
      } catch (itemErr: any) {
        failedCount += 1;
        if (failedNames.length < 5) failedNames.push(photo.fileName || photo.id);
        console.warn(
          `[PROOFING_INGEST_ITEM_WARN] gallery=${gallery.code} file=${photo.fileName}:`,
          itemErr?.message || itemErr
        );
      }
    }

    if (queuedChunkCount > 0) {
      await prisma.aiJobQueue
        .create({
          data: {
            jobType: 'MEDIA_CHUNK',
            status: 'PROCESSING',
            label: `Tự động Chunk ảnh hoàn thiện "${gallery.coupleName}" (${queuedChunkCount} ảnh)`,
            targetId: destFolder.id,
            attempts: 1,
          },
        })
        .catch(() => {});
    }

    const finalStatus: 'SYNCED' | 'PARTIAL' | 'FAILED' =
      syncedCount === 0 ? 'FAILED' : failedCount > 0 ? 'PARTIAL' : 'SYNCED';

    const syncErrorMsg =
      failedCount > 0
        ? `Không tải được ${failedCount}/${drivePhotos.length} ảnh từ Google Drive${
            failedNames.length > 0 ? ` (${failedNames.join(', ')})` : ''
          }.`
        : null;

    await prisma.clientGallery.update({
      where: { id: gallery.id },
      data: {
        mediaSyncStatus: finalStatus,
        mediaSyncedFolderId: destFolder.id,
        mediaSyncedFolderSlug: destFolder.slug,
        mediaSyncedCount: syncedCount,
        mediaSyncError: syncErrorMsg,
        mediaSyncedAt: new Date(),
      },
    });

    try {
      revalidatePath('/admin/media');
      revalidatePath('/admin/proofing');
    } catch {}

    console.log(
      `[PROOFING_POST_EDIT_INGEST] gallery="${gallery.coupleName}" folder="${destFolder.slug}" synced=${syncedCount}/${drivePhotos.length} queuedChunks=${queuedChunkCount} failed=${failedCount}`
    );

    return {
      galleryId: gallery.id,
      status: finalStatus,
      folderId: destFolder.id,
      folderSlug: destFolder.slug,
      syncedCount,
      queuedChunkCount,
      failedCount,
      error: syncErrorMsg,
    };
  } catch (err: any) {
    console.error('[PROOFING_POST_EDIT_INGEST_FATAL]:', err);
    await prisma.clientGallery
      .update({
        where: { id: galleryId },
        data: {
          mediaSyncStatus: 'FAILED',
          mediaSyncError: err?.message || 'Lỗi đồng bộ ảnh vào Kho Media.',
        },
      })
      .catch(() => {});
    return {
      galleryId,
      status: 'FAILED',
      folderId: null,
      folderSlug: null,
      syncedCount: 0,
      queuedChunkCount: 0,
      failedCount: 0,
      error: err?.message || 'Lỗi đồng bộ ảnh vào Kho Media.',
    };
  } finally {
    activeSet.delete(galleryId);
  }
}

/**
 * Non-blocking launcher: marks gallery as SYNCING immediately and executes
 * Media Library ingestion + Gemini Vision auto-chunking in the background.
 */
export async function triggerPostEditMediaIngestBackground(
  galleryId: string,
  options?: { uploadedById?: string | null; forceRescanDrive?: boolean }
): Promise<{ started: boolean; alreadyRunning: boolean }> {
  const activeSet = getActiveIngestSet();
  if (activeSet.has(galleryId)) {
    return { started: false, alreadyRunning: true };
  }

  await prisma.clientGallery
    .update({
      where: { id: galleryId },
      data: {
        mediaSyncStatus: 'SYNCING',
        mediaSyncError: null,
      },
    })
    .catch(() => {});

  setTimeout(() => {
    ingestPostEditGalleryToMedia(galleryId, options).catch((err) => {
      console.error('[PROOFING_INGEST_BG_CRASH]:', err);
    });
  }, 40);

  return { started: true, alreadyRunning: false };
}

export interface FolderChunkStats {
  folderId: string;
  folderSlug: string;
  totalFiles: number;
  chunkedFiles: number;
  pendingFiles: number;
}

/**
 * Computes live Media Library & AI Vision Chunking statistics for POST_EDIT galleries
 * in a single batched Prisma query.
 */
export async function getMediaChunkStatsForGalleries(
  galleries: Array<{
    mediaSyncedFolderId?: string | null;
    mediaSyncedFolderSlug?: string | null;
    folderSlug?: string | null;
    deliveryType?: string | null;
  }>
): Promise<Map<string, FolderChunkStats>> {
  const folderIds = new Set<string>();
  const folderSlugs = new Set<string>();

  for (const g of galleries) {
    if (g.deliveryType !== 'POST_EDIT') continue;
    if (g.mediaSyncedFolderId) folderIds.add(g.mediaSyncedFolderId);
    if (g.mediaSyncedFolderSlug) folderSlugs.add(g.mediaSyncedFolderSlug);
    if (g.folderSlug) folderSlugs.add(g.folderSlug);
  }

  const result = new Map<string, FolderChunkStats>();
  if (folderIds.size === 0 && folderSlugs.size === 0) return result;

  const folders = await prisma.mediaFolder.findMany({
    where: {
      OR: [
        ...(folderIds.size > 0 ? [{ id: { in: Array.from(folderIds) } }] : []),
        ...(folderSlugs.size > 0 ? [{ slug: { in: Array.from(folderSlugs) } }] : []),
      ],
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
          isChunked: true,
          chunkStatus: true,
          chunkSummary: true,
          aiContext: true,
          chunkTitle: true,
        },
      },
    },
  });

  for (const f of folders) {
    const totalFiles = f.files.length;
    const chunkedFiles = f.files.filter((file) => isMediaRecordChunked(file)).length;
    const stats: FolderChunkStats = {
      folderId: f.id,
      folderSlug: f.slug,
      totalFiles,
      chunkedFiles,
      pendingFiles: Math.max(0, totalFiles - chunkedFiles),
    };
    result.set(f.id, stats);
    result.set(f.slug, stats);
  }

  return result;
}
