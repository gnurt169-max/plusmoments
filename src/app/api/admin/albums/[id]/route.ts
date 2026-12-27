import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';
import { AdminRole } from '@prisma/client';
import { resolvePublicUrlBlurDataUrl } from '@/lib/image-variants';
import { normalizeLocationLabel } from '@/lib/album-utils';
import {
  getCanonicalBaseUrl,
  isGoogleIndexingConfigured,
  requestGoogleUrlIndex,
  revalidateSeoPaths,
} from '@/lib/google-indexing';

export const dynamic = 'force-dynamic';

const ALLOWED_ALBUM_FIELDS = [
  'title',
  'slug',
  'subtitle',
  'concept',
  'location',
  'coupleNames',
  'shootingDate',
  'description',
  'coverImage',
  'videoUrl',
  'videoLinks',
  'featured',
  'orderIndex',
  'published',
  'views',
  'metaTitle',
  'metaDescription',
  'seoKeywords',
  'seoArticle',
  'lastIndexedAt',
  'indexStatus',
  'packageId',
  'createdById',
] as const;

function sanitizeSeoKeywords(val: unknown): string[] {
  if (!val) return [];
  const rawList = Array.isArray(val)
    ? val
    : typeof val === 'string'
    ? val.split(/[\n,]/)
    : [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function resolveSeoAltText(
  url: string,
  idx: number,
  mediaAltTexts: unknown,
  title: string,
  coupleNames: string,
  seoKeywords: string[]
): string {
  if (mediaAltTexts && typeof mediaAltTexts === 'object') {
    if (Array.isArray(mediaAltTexts) && typeof mediaAltTexts[idx] === 'string' && mediaAltTexts[idx].trim()) {
      return mediaAltTexts[idx].trim();
    }
    const mapAlt = (mediaAltTexts as Record<string, unknown>)[url];
    if (typeof mapAlt === 'string' && mapAlt.trim()) {
      return mapAlt.trim();
    }
  }
  const primaryKw = seoKeywords[0] || 'chụp ảnh cưới cao cấp';
  const couplePart = coupleNames && coupleNames !== 'Cô dâu & Chú rể' ? ` - ${coupleNames}` : '';
  return `${primaryKw} ${title}${couplePart} - Ảnh ${idx + 1} | PlusMoments Studio`.slice(0, 140);
}

function extractMediaUrls(body: Record<string, any>): string[] {
  const rawUrls = body.mediaUrls ?? body.batchMediaUrls;
  if (!rawUrls) return [];

  let list: string[] = [];
  if (Array.isArray(rawUrls)) {
    list = rawUrls
      .map((item) => (typeof item === 'string' ? item.trim() : item?.url?.trim() || ''))
      .filter((u) => u.length > 5);
  } else if (typeof rawUrls === 'string') {
    list = rawUrls
      .split(/[\n,]/)
      .map((u) => u.trim())
      .filter((u) => u.length > 5);
  }

  return Array.from(new Set(list));
}

function parseSafeDate(val: any): Date | null {
  if (!val) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  }
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  return null;
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;

    const id = params.id;
    const album = await prisma.album.findUnique({
      where: { id },
      include: {
        package: true,
        createdBy: { select: { id: true, fullName: true, username: true } },
        media: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!album) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy album.' },
        { status: 404 }
      );
    }

    const safeAlbum = {
      ...album,
      authorName: album.createdBy?.fullName || album.createdBy?.username || 'Hệ Thống',
    };

    return NextResponse.json({ success: true, album: safeAlbum });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  return handleUpdate(request, params.id);
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  return handleUpdate(request, params.id);
}

async function handleUpdate(request: Request, id: string) {
  try {
    const csrf = verifySameOrigin(request);
    if (!csrf.ok) return csrf.response;

    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;
    const session = auth.session;

    const body = await request.json();

    // 1. Explicitly separate batchMediaUrls and media to prevent Prisma Unknown Argument error
    const { batchMediaUrls, mediaUrls, mediaAltTexts, media, id: bodyId, ...rawFields } = body;
    const targetId = id || bodyId;

    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'Thiếu ID album cần cập nhật.' },
        { status: 400 }
      );
    }

    // Ownership check: USER can only edit their own albums
    const existingAlbum = await prisma.album.findUnique({
      where: { id: targetId },
      select: { id: true, createdById: true, title: true, coupleNames: true, seoKeywords: true },
    });

    if (!existingAlbum) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy album.' },
        { status: 404 }
      );
    }

    if (session.role === AdminRole.USER && existingAlbum.createdById && existingAlbum.createdById !== session.userId) {
      return NextResponse.json(
        { success: false, error: 'Bạn không có quyền chỉnh sửa nội dung của người khác.' },
        { status: 403 }
      );
    }

    const urls = extractMediaUrls(body);

    // 2. Strict Whitelisting: ONLY pass valid Album columns to Prisma
    const albumUpdateData: Record<string, any> = {};
    for (const key of ALLOWED_ALBUM_FIELDS) {
      if (rawFields[key] !== undefined) {
        albumUpdateData[key] = rawFields[key];
      }
    }

    if (albumUpdateData.slug) {
      albumUpdateData.slug = String(albumUpdateData.slug).trim().toLowerCase().replace(/\s+/g, '-');
    }
    if (albumUpdateData.location) {
      albumUpdateData.location = normalizeLocationLabel(albumUpdateData.location);
    }
    if (albumUpdateData.orderIndex !== undefined || 'orderIndex' in rawFields) {
      albumUpdateData.orderIndex = parseInt(String(albumUpdateData.orderIndex ?? rawFields.orderIndex), 10) || 0;
    }
    if ('shootingDate' in rawFields || albumUpdateData.shootingDate !== undefined) {
      albumUpdateData.shootingDate = parseSafeDate(rawFields.shootingDate ?? albumUpdateData.shootingDate);
    }
    if (albumUpdateData.featured !== undefined) {
      albumUpdateData.featured = Boolean(albumUpdateData.featured);
    }
    if (albumUpdateData.published !== undefined) {
      albumUpdateData.published = Boolean(albumUpdateData.published);
    }
    if ('seoKeywords' in rawFields) {
      albumUpdateData.seoKeywords = sanitizeSeoKeywords(rawFields.seoKeywords);
    }
    if ('seoArticle' in rawFields) {
      albumUpdateData.seoArticle =
        typeof rawFields.seoArticle === 'string' && rawFields.seoArticle.trim()
          ? rawFields.seoArticle.trim()
          : null;
    }
    delete albumUpdateData.packageId;

    let packageRelation = {};
    const pkgId = rawFields.packageId && String(rawFields.packageId).trim() ? String(rawFields.packageId).trim() : null;
    if (pkgId) {
      packageRelation = {
        package: {
          connect: { id: pkgId },
        },
      };
    } else if (rawFields.packageId === '' || rawFields.packageId === null || 'packageId' in rawFields) {
      packageRelation = {
        package: {
          disconnect: true,
        },
      };
    }

    const effectiveTitle = albumUpdateData.title || existingAlbum.title || 'Album';
    const effectiveCouple = albumUpdateData.coupleNames || existingAlbum.coupleNames || '';
    const effectiveKeywords = albumUpdateData.seoKeywords || existingAlbum.seoKeywords || [];

    const precomputedMediaRecords =
      urls.length > 0
        ? await Promise.all(
            urls.map(async (url, idx) => ({
              albumId: targetId,
              url,
              altText: resolveSeoAltText(url, idx, mediaAltTexts, effectiveTitle, effectiveCouple, effectiveKeywords),
              blurDataUrl: await resolvePublicUrlBlurDataUrl(url),
              orderIndex: idx,
              isCover: idx === 0,
            }))
          )
        : [];

    // 3. Perform update in a transaction
    const updated = await prisma.$transaction(async (tx) => {
      // If media URLs are provided, sync child AlbumMedia records
      if (precomputedMediaRecords.length > 0) {
        await tx.albumMedia.deleteMany({ where: { albumId: targetId } });
        await tx.albumMedia.createMany({ data: precomputedMediaRecords });
      }

      // Update Album row strictly
      return await tx.album.update({
        where: { id: targetId },
        data: {
          ...albumUpdateData,
          ...packageRelation,
        } as any,
        include: {
          package: true,
          media: { orderBy: { orderIndex: 'asc' } },
        },
      });
    });

    revalidateSeoPaths(updated.slug);

    if (updated.published && updated.slug && isGoogleIndexingConfigured()) {
      const albumUrl = `${getCanonicalBaseUrl()}/bo-suu-tap/${updated.slug}`;
      const idxRes = await requestGoogleUrlIndex(albumUrl).catch(() => null);
      if (idxRes) {
        await prisma.album
          .update({
            where: { id: updated.id },
            data: {
              lastIndexedAt: new Date(),
              indexStatus: idxRes.ok ? 'INDEX_REQUESTED' : 'PENDING',
            },
          })
          .catch(() => {});
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Cập nhật album thành công!',
      album: updated,
    });
  } catch (error: any) {
    console.error('Update album error in [id]:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const csrf = verifySameOrigin(request);
    if (!csrf.ok) return csrf.response;

    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;
    const session = auth.session;

    const id = params.id;
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Thiếu ID album cần xóa.' },
        { status: 400 }
      );
    }

    // Ownership check: USER can only delete their own albums
    const existing = await prisma.album.findUnique({
      where: { id },
      select: { id: true, title: true, createdById: true, slug: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy album.' },
        { status: 404 }
      );
    }

    if (session.role === AdminRole.USER && existing.createdById && existing.createdById !== session.userId) {
      return NextResponse.json(
        { success: false, error: 'Bạn không có quyền xóa nội dung của người khác.' },
        { status: 403 }
      );
    }

    const deleted = await prisma.album.delete({
      where: { id },
    });

    revalidateTag('albums');
    revalidatePath('/', 'page');
    revalidatePath('/bo-suu-tap', 'page');
    revalidatePath('/albums', 'page');
    if (deleted.slug) {
      revalidatePath(`/bo-suu-tap/${deleted.slug}`, 'page');
      revalidatePath(`/albums/${deleted.slug}`, 'page');
    }

    return NextResponse.json({
      success: true,
      message: `Đã xóa album "${deleted.title}" thành công!`,
    });
  } catch (error: any) {
    console.error('Delete album error in [id]:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
