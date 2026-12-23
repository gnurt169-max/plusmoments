import { MetadataRoute } from 'next';
import { prisma } from '@/lib/prisma';
import { getSystemSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic'; // Always serve fresh live URLs directly from PostgreSQL

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const settings = await getSystemSettings().catch(() => null);
  const baseUrl = (settings?.canonicalBaseUrl || 'https://plusmoments.vn').replace(/\/$/, '');

  try {
    // 1. Truy vấn song song dữ liệu Album, Blog và mốc thời gian cập nhật gần nhất từ Database
    const [
      albums,
      blogPosts,
      indexableInvitations,
      latestAlbum,
      latestBlog,
      latestPackage,
    ] = await Promise.all([
      prisma.album.findMany({
        where: { published: true },
        select: {
          slug: true,
          updatedAt: true,
          lastIndexedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.blogPost.findMany({
        where: { published: true },
        select: {
          slug: true,
          updatedAt: true,
          lastIndexedAt: true,
        },
        orderBy: { publishedAt: 'desc' },
      }),
      prisma.weddingInvitation.findMany({
        where: {
          isPublished: true,
          OR: [{ isShowcase: true }, { allowIndex: true }],
        },
        select: {
          slug: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.album.findFirst({
        where: { published: true },
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true, lastIndexedAt: true },
      }),
      prisma.blogPost.findFirst({
        where: { published: true },
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true },
      }),
      prisma.servicePackage.findFirst({
        where: { published: true },
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true },
      }),
    ]);

    const latestAlbumDate = [
      latestAlbum?.updatedAt,
      latestAlbum?.lastIndexedAt,
      ...albums.map((a) => a.lastIndexedAt),
    ]
      .filter((d): d is Date => Boolean(d))
      .sort((a, b) => b.getTime() - a.getTime())[0];

    // Mốc thời gian cập nhật mới nhất tổng thể cho Trang Chủ
    const siteLastModified = [
      latestAlbumDate,
      latestBlog?.updatedAt,
      latestPackage?.updatedAt,
    ]
      .filter((d): d is Date => Boolean(d))
      .sort((a, b) => b.getTime() - a.getTime())[0] || new Date();

    // 2. Static Core Pages với lastModified chính xác theo ngày cập nhật thực tế từ DB
    const staticRoutes: MetadataRoute.Sitemap = [
      {
        url: `${baseUrl}`,
        lastModified: siteLastModified,
        changeFrequency: 'daily',
        priority: 1.0,
      },
      {
        url: `${baseUrl}/bo-suu-tap`,
        lastModified: latestAlbumDate || siteLastModified,
        changeFrequency: 'daily',
        priority: 0.95,
      },
      {
        url: `${baseUrl}/bang-gia`,
        lastModified: latestPackage?.updatedAt || siteLastModified,
        changeFrequency: 'weekly',
        priority: 0.95,
      },
      {
        url: `${baseUrl}/thiep-cuoi-online`,
        lastModified: siteLastModified,
        changeFrequency: 'weekly',
        priority: 0.9,
      },
      {
        url: `${baseUrl}/lich-cuoi`,
        lastModified: siteLastModified,
        changeFrequency: 'weekly',
        priority: 0.85,
      },
      ...(blogPosts.length > 0
        ? [
            {
              url: `${baseUrl}/blog`,
              lastModified: latestBlog?.updatedAt || siteLastModified,
              changeFrequency: 'daily' as const,
              priority: 0.85,
            },
          ]
        : []),
      {
        url: `${baseUrl}/lien-he`,
        lastModified: siteLastModified,
        changeFrequency: 'monthly',
        priority: 0.7,
      },
      {
        url: `${baseUrl}/chinh-sach-bao-mat`,
        lastModified: siteLastModified,
        changeFrequency: 'monthly',
        priority: 0.5,
      },
      {
        url: `${baseUrl}/dieu-khoan-dich-vu`,
        lastModified: siteLastModified,
        changeFrequency: 'monthly',
        priority: 0.5,
      },
      {
        url: `${baseUrl}/uu-dai`,
        lastModified: latestPackage?.updatedAt || siteLastModified,
        changeFrequency: 'daily',
        priority: 0.85,
      },
    ];

    // 3. Dynamic Album Pages from Database (dùng max(updatedAt, lastIndexedAt))
    const albumRoutes: MetadataRoute.Sitemap = albums.map((album) => {
      const freshestDate =
        album.lastIndexedAt && album.lastIndexedAt.getTime() > album.updatedAt.getTime()
          ? album.lastIndexedAt
          : album.updatedAt;
      return {
        url: `${baseUrl}/bo-suu-tap/${album.slug}`,
        lastModified: freshestDate,
        changeFrequency: 'weekly',
        priority: 0.9,
      };
    });

    // 4. Dynamic Blog Articles from Database (use freshest of updatedAt / lastIndexedAt)
    const blogRoutes: MetadataRoute.Sitemap = blogPosts.map((post) => {
      const freshestDate =
        post.lastIndexedAt && post.lastIndexedAt.getTime() > post.updatedAt.getTime()
          ? post.lastIndexedAt
          : post.updatedAt;
      return {
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: freshestDate,
        changeFrequency: 'weekly',
        priority: 0.85,
      };
    });

    // 5. Public SEO-Indexable Showcase Wedding Invitations (clean URLs without ?to=/?guest=)
    const invitationRoutes: MetadataRoute.Sitemap = indexableInvitations.map((inv) => ({
      url: `${baseUrl}/thiep-cuoi/${inv.slug}`,
      lastModified: inv.updatedAt,
      changeFrequency: 'weekly',
      priority: 0.85,
    }));

    return [...staticRoutes, ...albumRoutes, ...blogRoutes, ...invitationRoutes];
  } catch (err) {
    console.error('Failed to generate dynamic sitemap:', err);
    return [
      {
        url: `${baseUrl}`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 1.0,
      },
      {
        url: `${baseUrl}/bo-suu-tap`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.95,
      },
      {
        url: `${baseUrl}/bang-gia`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.95,
      },
      {
        url: `${baseUrl}/blog`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.85,
      },
      {
        url: `${baseUrl}/lien-he`,
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.7,
      },
      {
        url: `${baseUrl}/uu-dai`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.85,
      },
    ];
  }
}

