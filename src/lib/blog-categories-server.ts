import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';
import {
  BLOG_EDITORIAL_CATEGORIES,
  isValidBlogEditorialCategory,
  normalizeBlogCategory,
} from '@/lib/blog-categories';

let consolidationPromise: Promise<{ updatedPosts: number; syncedCategories: number }> | null = null;
let consolidationCompleted = false;

/**
 * Consolidates all existing BlogPost.category values into the 5 canonical SEO Editorial Pillars
 * and cleans up/syncs the BlogCategory taxonomy table.
 */
export async function consolidateBlogCategoriesInDb(): Promise<{
  updatedPosts: number;
  syncedCategories: number;
}> {
  const posts = await prisma.blogPost.findMany({
    select: { id: true, category: true, title: true },
  });

  let updatedPosts = 0;
  for (const post of posts) {
    if (isValidBlogEditorialCategory(post.category)) continue;
    const normalized = normalizeBlogCategory(post.category, post.title);
    await prisma.blogPost.update({
      where: { id: post.id },
      data: { category: normalized },
    });
    updatedPosts += 1;
  }

  // Sync BlogCategory table to contain ONLY the 5 canonical pillars
  const canonicalSlugSet = new Set<string>(BLOG_EDITORIAL_CATEGORIES.map((c) => c.slug));
  const existingCategories = await prisma.blogCategory.findMany({
    select: { id: true, slug: true, name: true, order: true },
  });

  const existingBySlug = new Map(existingCategories.map((c) => [c.slug, c]));
  let syncedCategories = 0;

  // Delete obsolete / fragmented categories first to avoid unique name conflicts
  const toDeleteIds = existingCategories
    .filter((c) => !canonicalSlugSet.has(c.slug))
    .map((c) => c.id);

  if (toDeleteIds.length > 0) {
    await prisma.blogCategory.deleteMany({
      where: { id: { in: toDeleteIds } },
    });
    syncedCategories += toDeleteIds.length;
  }

  for (const pillar of BLOG_EDITORIAL_CATEGORIES) {
    const existing = existingBySlug.get(pillar.slug);
    if (!existing || existing.name !== pillar.name || existing.order !== pillar.order) {
      await prisma.blogCategory.upsert({
        where: { slug: pillar.slug },
        create: {
          name: pillar.name,
          slug: pillar.slug,
          order: pillar.order,
        },
        update: {
          name: pillar.name,
          order: pillar.order,
        },
      });
      syncedCategories += 1;
    }
  }

  if (updatedPosts > 0 || syncedCategories > 0) {
    try {
      revalidateTag('blogs');
      revalidatePath('/blog');
      revalidatePath('/sitemap.xml');
    } catch {
      // Safe when invoked outside Next.js request lifecycle (e.g. CLI migration script)
    }
  }

  return { updatedPosts, syncedCategories };
}

/**
 * Idempotent once-per-server-instance guard so production DB is auto-normalized
 * the very first time /blog or /admin/blog loads.
 */
export async function ensureBlogCategoriesConsolidatedOnce() {
  if (consolidationCompleted) return;
  if (!consolidationPromise) {
    consolidationPromise = consolidateBlogCategoriesInDb()
      .then((res) => {
        consolidationCompleted = true;
        if (res.updatedPosts > 0 || res.syncedCategories > 0) {
          console.log(
            `[BLOG_CATEGORIES] Consolidated ${res.updatedPosts} BlogPost(s) & synced ${res.syncedCategories} BlogCategory record(s) into 5 Editorial Pillars.`
          );
        }
        return res;
      })
      .catch((err) => {
        consolidationPromise = null;
        console.warn('[BLOG_CATEGORIES] Auto-consolidation warning:', err?.message || err);
        return { updatedPosts: 0, syncedCategories: 0 };
      });
  }
  await consolidationPromise;
}
