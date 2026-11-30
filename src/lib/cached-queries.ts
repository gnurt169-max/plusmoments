import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { prisma } from './prisma';
import { getSystemSettings } from './settings';

/**
 * 1. SYSTEM SETTINGS & HOME PAGE CONFIG (tag: 'settings')
 */
export const getCachedSystemSettings = getSystemSettings;

const fetchHomePageConfigCached = unstable_cache(
  async () => {
    try {
      return await prisma.homePageConfig.findUnique({
        where: { id: 'default' },
      });
    } catch {
      return null;
    }
  },
  ['public-home-config'],
  {
    tags: ['settings'],
    revalidate: 60,
  }
);

export const getCachedHomePageConfig = cache(async () => {
  return fetchHomePageConfigCached();
});

const fetchTestimonialsCached = unstable_cache(
  async () => {
    try {
      return await prisma.testimonial.findMany({
        where: { published: true },
        orderBy: [
          { isFeatured: 'desc' },
          { featured: 'desc' },
          { orderIndex: 'asc' },
          { createdAt: 'desc' },
        ],
      });
    } catch {
      return [];
    }
  },
  ['public-testimonials'],
  {
    tags: ['testimonials', 'settings'],
    revalidate: 60,
  }
);

export const getCachedTestimonials = cache(async () => {
  return fetchTestimonialsCached();
});

/**
 * 2. ALBUMS (tag: 'albums')
 */
const fetchAlbumsCached = unstable_cache(
  async () => {
    try {
      const albums = await prisma.album.findMany({
        where: { published: true },
        orderBy: [
          { featured: 'desc' },
          { orderIndex: 'asc' },
          { createdAt: 'desc' },
        ],
        include: {
          media: { take: 1, orderBy: { orderIndex: 'asc' } },
          package: true,
          _count: { select: { media: true } },
        },
      });
      return albums.map((a) => ({
        ...a,
        package: a.package ? serializeServicePackage(a.package) : null,
      }));
    } catch {
      return [];
    }
  },
  ['public-albums'],
  {
    tags: ['albums'],
    revalidate: 60,
  }
);

export const getCachedAlbums = cache(async () => {
  return fetchAlbumsCached();
});

/**
 * Serializes Prisma Decimal & Date fields to plain JavaScript types (number & string)
 * to prevent Next.js Flight warning: "Only plain objects can be passed to Client Components from Server Components"
 */
export function serializeServicePackage<T extends Record<string, any>>(pkg: T | null | undefined): any {
  if (!pkg) return null;
  return {
    ...pkg,
    price: pkg.price !== null && pkg.price !== undefined ? Number(pkg.price) : 0,
    originalPrice: pkg.originalPrice != null ? Number(pkg.originalPrice) : null,
    createdAt: pkg.createdAt instanceof Date ? pkg.createdAt.toISOString() : pkg.createdAt,
    updatedAt: pkg.updatedAt instanceof Date ? pkg.updatedAt.toISOString() : pkg.updatedAt,
    albums: Array.isArray(pkg.albums)
      ? pkg.albums.map((a: any) => ({
          ...a,
          createdAt: a.createdAt instanceof Date ? a.createdAt.toISOString() : a.createdAt,
          updatedAt: a.updatedAt instanceof Date ? a.updatedAt.toISOString() : a.updatedAt,
          shootingDate: a.shootingDate instanceof Date ? a.shootingDate.toISOString() : a.shootingDate,
        }))
      : [],
    blogPosts: Array.isArray(pkg.blogPosts)
      ? pkg.blogPosts.map((b: any) => ({
          ...b,
          createdAt: b.createdAt instanceof Date ? b.createdAt.toISOString() : b.createdAt,
          updatedAt: b.updatedAt instanceof Date ? b.updatedAt.toISOString() : b.updatedAt,
          publishedAt: b.publishedAt instanceof Date ? b.publishedAt.toISOString() : b.publishedAt,
        }))
      : [],
  };
}

export const serializePackage = serializeServicePackage;

const fetchAlbumBySlugCached = unstable_cache(
  async (slug: string) => {
    try {
      const album = await prisma.album.findUnique({
        where: { slug },
        include: {
          package: true,
          media: { orderBy: { orderIndex: 'asc' } },
        },
      });
      if (!album) return null;
      return {
        ...album,
        package: album.package ? serializePackage(album.package) : null,
      };
    } catch {
      return null;
    }
  },
  ['public-album-by-slug'],
  {
    tags: ['albums'],
    revalidate: 60,
  }
);

export const getCachedAlbumBySlug = cache(async (slug: string) => {
  return fetchAlbumBySlugCached(slug);
});

/**
 * 3. PACKAGES & FAQS (tag: 'packages')
 */
const fetchPackagesCached = unstable_cache(
  async () => {
    try {
      const pkgs = await prisma.servicePackage.findMany({
        where: { published: true },
        include: {
          albums: {
            where: { published: true },
            select: {
              id: true,
              title: true,
              slug: true,
              coverImage: true,
              concept: true,
              location: true,
              coupleNames: true,
              createdAt: true,
            },
            orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }, { createdAt: 'desc' }],
          },
          blogPosts: {
            where: { published: true },
            select: {
              id: true,
              title: true,
              slug: true,
              coverImage: true,
              summary: true,
              category: true,
              readingMinutes: true,
              publishedAt: true,
              createdAt: true,
            },
            orderBy: { publishedAt: 'desc' },
          },
        },
        orderBy: { orderIndex: 'asc' },
      });
      return pkgs.map((p) => serializePackage(p));
    } catch {
      return [];
    }
  },
  ['public-packages'],
  {
    tags: ['packages'],
    revalidate: 60,
  }
);

export const getCachedPackages = cache(async () => {
  return fetchPackagesCached();
});

const fetchPricingFaqsCached = unstable_cache(
  async () => {
    try {
      return await prisma.pricingFaq.findMany({
        where: { isActive: true },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      });
    } catch {
      return [];
    }
  },
  ['public-pricing-faqs'],
  {
    tags: ['packages', 'settings'],
    revalidate: 60,
  }
);

export const getCachedPricingFaqs = cache(async () => {
  return fetchPricingFaqsCached();
});

/**
 * 4. BLOG POSTS (tag: 'blogs')
 */
const fetchBlogsCached = unstable_cache(
  async () => {
    try {
      return await prisma.blogPost.findMany({
        where: { published: true },
        orderBy: { publishedAt: 'desc' },
      });
    } catch {
      return [];
    }
  },
  ['public-blogs'],
  {
    tags: ['blogs'],
    revalidate: 60,
  }
);

export const getCachedBlogs = cache(async () => {
  return fetchBlogsCached();
});

const fetchBlogBySlugCached = unstable_cache(
  async (slug: string) => {
    try {
      const post = await prisma.blogPost.findUnique({
        where: { slug },
        include: {
          package: true,
          images: {
            orderBy: { orderIndex: 'asc' },
          },
        },
      });
      if (!post) return null;
      return {
        ...post,
        package: post.package ? serializeServicePackage(post.package) : null,
      };
    } catch {
      return null;
    }
  },
  ['public-blog-by-slug'],
  {
    tags: ['blogs'],
    revalidate: 60,
  }
);

export const getCachedBlogBySlug = cache(async (slug: string) => {
  return fetchBlogBySlugCached(slug);
});

