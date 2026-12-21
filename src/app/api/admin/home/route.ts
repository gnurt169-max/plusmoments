import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import {
  extractAlbumCover,
  parseHeroAlbumIds,
  serializeHeroAlbumIds,
} from '@/lib/hero-albums';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requirePermission('HOMEPAGE');
    if (!auth.authorized) return auth.response;

    let [config, publishedAlbumsRaw] = await Promise.all([
      prisma.homePageConfig.findUnique({
        where: { id: 'default' },
      }),
      prisma.album.findMany({
        where: { published: true },
        orderBy: [
          { featured: 'desc' },
          { orderIndex: 'asc' },
          { createdAt: 'desc' },
        ],
        select: {
          id: true,
          slug: true,
          title: true,
          coupleNames: true,
          concept: true,
          location: true,
          coverImage: true,
          featured: true,
          media: {
            take: 1,
            orderBy: { orderIndex: 'asc' },
            select: { url: true },
          },
          _count: {
            select: { media: true },
          },
        },
      }),
    ]);

    if (!config) {
      config = await prisma.homePageConfig.create({
        data: { id: 'default' },
      });
    }

    const albums = publishedAlbumsRaw
      .map((album) => {
        const coverImage = extractAlbumCover(album);
        if (!album.slug || !coverImage) return null;
        return {
          id: album.id,
          slug: album.slug,
          title: album.title,
          coupleNames: album.coupleNames || null,
          concept: album.concept || '',
          location: album.location || '',
          coverImage,
          featured: album.featured,
          mediaCount: album._count?.media || 0,
        };
      })
      .filter(Boolean);

    const validAlbumIdSet = new Set(albums.map((a) => a!.id));
    const parsed = parseHeroAlbumIds(config.heroFloatingImages);
    const cleanedHeroAlbumIds = parsed.albumIds.filter((id) =>
      validAlbumIdSet.has(id)
    );

    return NextResponse.json({
      success: true,
      config: {
        ...config,
        heroAlbumIds: cleanedHeroAlbumIds,
        heroAlbumConfigured: parsed.configured,
      },
      albums,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requirePermission('HOMEPAGE');
    if (!auth.authorized) return auth.response;

    const body = await request.json();

    const updateData: Record<string, any> = {};
    const allowed = [
      'heroBadge',
      'heroTitle',
      'heroSubtitle',
      'heroBannerImage',
      'statsJson',
      'philosophyTitle',
      'philosophyText',
      'showTestimonials',
      'testimonialsTitle',
      'testimonialsSubtitle',
    ];

    for (const key of allowed) {
      if (body[key] !== undefined) {
        updateData[key] = body[key];
      }
    }

    // Unlimited ordered heroAlbumIds (stored cleanly in HomePageConfig.heroFloatingImages JSON)
    let savedHeroAlbumIds: string[] | undefined;
    if (Array.isArray(body.heroAlbumIds)) {
      const payload = serializeHeroAlbumIds(body.heroAlbumIds);
      updateData.heroFloatingImages = payload;
      savedHeroAlbumIds = payload.heroAlbumIds;
    } else if (body.heroFloatingImages !== undefined) {
      updateData.heroFloatingImages = body.heroFloatingImages;
    }

    const updated = await prisma.homePageConfig.upsert({
      where: { id: 'default' },
      update: updateData,
      create: {
        id: 'default',
        ...updateData,
      },
    });

    const resolvedIds =
      savedHeroAlbumIds ?? parseHeroAlbumIds(updated.heroFloatingImages).albumIds;

    revalidateTag('settings');
    revalidateTag('albums');
    revalidatePath('/', 'layout');

    return NextResponse.json({
      success: true,
      message: 'Cập nhật cấu hình trang chủ thành công!',
      config: {
        ...updated,
        heroAlbumIds: resolvedIds,
        heroAlbumConfigured: true,
      },
    });
  } catch (error: any) {
    console.error('Error updating home page config:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
