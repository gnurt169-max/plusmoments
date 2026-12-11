export interface BlogEditorialCategory {
  name: BlogEditorialCategoryName;
  slug: string;
  order: number;
}

export const BLOG_EDITORIAL_CATEGORIES = [
  { name: 'Phóng Sự Cưới', slug: 'phong-su-cuoi', order: 1 },
  { name: 'Concept & Trang Phục', slug: 'concept-trang-phuc', order: 2 },
  { name: 'Địa Điểm & Ánh Sáng', slug: 'dia-diem-anh-sang', order: 3 },
  { name: 'Lễ Gia Tiên', slug: 'le-gia-tien', order: 4 },
  { name: 'Kinh Nghiệm Cưới', slug: 'kinh-nghiem-cuoi', order: 5 },
] as const;

export type BlogEditorialCategoryName =
  (typeof BLOG_EDITORIAL_CATEGORIES)[number]['name'];

export const BLOG_EDITORIAL_CATEGORY_NAMES: readonly BlogEditorialCategoryName[] =
  BLOG_EDITORIAL_CATEGORIES.map((c) => c.name);

export const DEFAULT_BLOG_CATEGORY: BlogEditorialCategoryName = 'Kinh Nghiệm Cưới';

function stripAccents(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function isValidBlogEditorialCategory(
  value?: string | null
): value is BlogEditorialCategoryName {
  if (!value) return false;
  return BLOG_EDITORIAL_CATEGORY_NAMES.includes(value.trim() as BlogEditorialCategoryName);
}

/**
 * Single Source of Truth normalizer: maps any free-form or legacy category string
 * strictly into one of the 5 canonical SEO Editorial Pillars.
 */
export function normalizeBlogCategory(
  rawCategory?: string | null,
  fallbackTitle?: string | null
): BlogEditorialCategoryName {
  const trimmed = (rawCategory || '').trim();
  if (isValidBlogEditorialCategory(trimmed)) {
    return trimmed;
  }

  const normalizedRaw = stripAccents(trimmed);
  if (normalizedRaw) {
    // Direct match by slug or accent-insensitive name
    for (const pillar of BLOG_EDITORIAL_CATEGORIES) {
      if (
        normalizedRaw === pillar.slug ||
        normalizedRaw === stripAccents(pillar.name)
      ) {
        return pillar.name;
      }
    }
  }

  const matchByText = (text: string): BlogEditorialCategoryName | null => {
    const s = stripAccents(text);
    if (!s) return null;

    if (
      s.includes('phong su') ||
      s.includes('hau truong') ||
      s.includes('luu giu')
    ) {
      return 'Phóng Sự Cưới';
    }
    if (
      s.includes('concept') ||
      s.includes('trang phuc') ||
      s.includes('y tuong') ||
      s.includes('vay')
    ) {
      return 'Concept & Trang Phục';
    }
    if (
      s.includes('dia diem') ||
      s.includes('anh sang') ||
      s.includes('phim truong') ||
      s.includes('tphcm')
    ) {
      return 'Địa Điểm & Ánh Sáng';
    }
    if (
      s.includes('gia tien') ||
      s.includes('ao dai') ||
      s.includes('truyen thong')
    ) {
      return 'Lễ Gia Tiên';
    }
    return null;
  };

  const fromCategory = matchByText(trimmed);
  if (fromCategory) return fromCategory;

  const fromTitle = fallbackTitle ? matchByText(fallbackTitle) : null;
  if (fromTitle) return fromTitle;

  return DEFAULT_BLOG_CATEGORY;
}

export function resolveBlogCategoryFilter(input?: string | null): BlogEditorialCategoryName | null {
  if (!input) return null;
  const normalized = stripAccents(input);
  for (const pillar of BLOG_EDITORIAL_CATEGORIES) {
    if (
      normalized === pillar.slug ||
      normalized === stripAccents(pillar.name)
    ) {
      return pillar.name;
    }
  }
  return null;
}
