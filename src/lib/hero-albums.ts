export interface HeroAlbumSource {
  id: string;
  slug: string;
  title: string;
  coupleNames?: string | null;
  concept?: string | null;
  location?: string | null;
  coverImage?: string | null;
  published?: boolean;
  media?: Array<{ url?: string | null }>;
}

export interface ResolvedHeroAlbum {
  id: string;
  slug: string;
  title: string;
  coupleNames: string | null;
  coverImage: string;
}

export interface StoredHeroAlbumPayload {
  mode: 'albums';
  heroAlbumIds: string[];
}

/**
 * Extract clean deduplicated heroAlbumIds array from HomePageConfig.heroFloatingImages JSON field.
 * Backwards-compatible with legacy string[] URL arrays (returns configured=false so homepage falls back to all published albums).
 */
export function parseHeroAlbumIds(raw: unknown): {
  configured: boolean;
  albumIds: string[];
} {
  let value: unknown = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return { configured: false, albumIds: [] };
    }
  }

  if (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Array.isArray((value as any).heroAlbumIds)
  ) {
    const clean = Array.from(
      new Set(
        ((value as any).heroAlbumIds as unknown[])
          .map((id) => (typeof id === 'string' ? id.trim() : ''))
          .filter(Boolean)
      )
    );
    return { configured: true, albumIds: clean };
  }

  return { configured: false, albumIds: [] };
}

/**
 * Wrap ordered heroAlbumIds into the structured JSON payload persisted in HomePageConfig.heroFloatingImages.
 * Zero cap: preserves all unique IDs in exact admin drag-and-drop order.
 */
export function serializeHeroAlbumIds(rawIds: unknown): StoredHeroAlbumPayload {
  const list = Array.isArray(rawIds) ? rawIds : [];
  const clean = Array.from(
    new Set(
      list
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter(Boolean)
    )
  );
  return {
    mode: 'albums',
    heroAlbumIds: clean,
  };
}

export function extractAlbumCover(album: HeroAlbumSource): string {
  const cover =
    (typeof album.coverImage === 'string' && album.coverImage.trim()) ||
    (typeof album.media?.[0]?.url === 'string' && album.media[0].url.trim()) ||
    '';
  return cover;
}

/**
 * Resolve the exact ordered list of Hero albums from PostgreSQL published albums + stored heroAlbumIds.
 * - Preserves exact admin drag-and-drop order with NO 8-item cap.
 * - Automatically skips deleted or unpublished albums.
 * - Falls back to ALL published albums when heroAlbumIds is not yet configured (or all referenced albums were deleted/hidden).
 */
export function resolveOrderedHeroAlbums(
  publishedAlbums: HeroAlbumSource[],
  rawHeroFloatingConfig: unknown
): ResolvedHeroAlbum[] {
  const validPublished = (publishedAlbums || [])
    .filter((a) => a && a.published !== false && a.slug && extractAlbumCover(a))
    .map((a) => ({
      id: a.id,
      slug: a.slug.trim(),
      title: a.title?.trim() || 'Bộ Sưu Tập Cưới',
      coupleNames: a.coupleNames?.trim() || null,
      coverImage: extractAlbumCover(a),
    }));

  const { configured, albumIds } = parseHeroAlbumIds(rawHeroFloatingConfig);

  if (configured && albumIds.length > 0) {
    const byId = new Map(validPublished.map((a) => [a.id, a]));
    const ordered: ResolvedHeroAlbum[] = [];
    for (const id of albumIds) {
      const matched = byId.get(id);
      if (matched) {
        ordered.push(matched);
      }
    }
    if (ordered.length > 0) {
      return ordered;
    }
  }

  // Fallback: return all published albums in DB order (no 8-item cap)
  return validPublished;
}
