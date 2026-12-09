'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface SavedServiceItem {
  id: string;
  type: 'PACKAGE' | 'INVITATION' | 'ALBUM';
  slug: string;
  name: string;
  category?: string;
  price?: number;
  originalPrice?: number | null;
  coverImage?: string | null;
  href: string;
  savedAt?: number;
}

interface WishlistContextValue {
  wishlist: SavedServiceItem[];
  recentlyViewed: SavedServiceItem[];
  toggleWishlist: (item: Omit<SavedServiceItem, 'savedAt'>) => void;
  isWishlisted: (id: string) => boolean;
  removeWishlist: (id: string) => void;
  recordView: (item: Omit<SavedServiceItem, 'savedAt'>) => void;
}

const WISHLIST_KEY = 'pm_wishlist_v1';
const RECENT_KEY = 'pm_recently_viewed_v1';

const WishlistContext = createContext<WishlistContextValue>({
  wishlist: [],
  recentlyViewed: [],
  toggleWishlist: () => {},
  isWishlisted: () => false,
  removeWishlist: () => {},
  recordView: () => {},
});

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlist, setWishlist] = useState<SavedServiceItem[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<SavedServiceItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const rawWish = localStorage.getItem(WISHLIST_KEY);
      if (rawWish) {
        const parsed = JSON.parse(rawWish);
        if (Array.isArray(parsed)) setWishlist(parsed);
      }
      const rawRecent = localStorage.getItem(RECENT_KEY);
      if (rawRecent) {
        const parsed = JSON.parse(rawRecent);
        if (Array.isArray(parsed)) setRecentlyViewed(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentlyViewed));
    } catch {
      // ignore
    }
  }, [recentlyViewed, hydrated]);

  const toggleWishlist = useCallback((item: Omit<SavedServiceItem, 'savedAt'>) => {
    setWishlist((prev) => {
      const exists = prev.some((w) => w.id === item.id);
      if (exists) {
        return prev.filter((w) => w.id !== item.id);
      }
      return [{ ...item, savedAt: Date.now() }, ...prev].slice(0, 30);
    });
  }, []);

  const removeWishlist = useCallback((id: string) => {
    setWishlist((prev) => prev.filter((w) => w.id !== id));
  }, []);

  const isWishlisted = useCallback(
    (id: string) => wishlist.some((w) => w.id === id),
    [wishlist]
  );

  const recordView = useCallback((item: Omit<SavedServiceItem, 'savedAt'>) => {
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((r) => r.id !== item.id);
      return [{ ...item, savedAt: Date.now() }, ...filtered].slice(0, 12);
    });
  }, []);

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        recentlyViewed,
        toggleWishlist,
        isWishlisted,
        removeWishlist,
        recordView,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  return useContext(WishlistContext);
}
