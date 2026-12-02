'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Image from 'next/image';
import {
  Copy,
  Check,
  Sparkles,
  Download,
  Share2,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Bot,
  FileText,
  Calendar,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Plus,
  X,
  Grid2x2,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

export interface FacebookPostData {
  id?: string;
  albumId?: string;
  title: string;
  slug?: string;
  type: 'ALBUM' | 'BLOG' | 'PACKAGE';
  concept?: string;
  category?: string;
  coupleNames?: string;
  location?: string;
  summary?: string;
  description?: string;
  content?: string;
  coverImage?: string;
  author?: string;
  images?: Array<string | { url: string; alt?: string; caption?: string }>;
  // Package-specific fields
  subtitle?: string;
  price?: number | string | null;
  originalPrice?: number | string | null;
  unit?: string;
  highlights?: string[] | string | null;
  features?: string[] | string | null;
  deliverables?: string | null;
  deliveryTime?: string | null;
  linkedAlbums?: Array<{ title: string; slug: string }>;
}

interface SeriesPhotoItem {
  url: string;
  slotIndex: number;
  slotRole: 'TOP_HERO_1' | 'TOP_HERO_2' | 'GRID_3' | 'GRID_4' | 'GRID_5' | 'EXTRA';
  slotLabel: string;
  reason: string;
  chunkTitle?: string | null;
}

type AttireContextType = 'GOWN_SUIT' | 'AO_DAI_TRADITIONAL';

interface FacebookSeriesCluster {
  id: string;
  index: number;
  themeTitle: string;
  semanticAngle: string;
  attireContext?: AttireContextType;
  attireLabel?: string;
  suggestedDate: string;
  suggestedDateLabel: string;
  images: string[];
  photoRoles?: SeriesPhotoItem[];
  matchedChunks: string[];
  status: 'DRAFT' | 'PUBLISHED';
  postContent: string;
}

function inferClientAttireContext(params: {
  clusterAttire?: AttireContextType;
  clusterTheme?: string;
  clusterAngle?: string;
  detectedCostumes?: string[];
  albumTitle?: string;
  albumConcept?: string;
  albumDescription?: string;
}): AttireContextType {
  if (params.clusterAttire === 'GOWN_SUIT' || params.clusterAttire === 'AO_DAI_TRADITIONAL') {
    return params.clusterAttire;
  }
  const gownSignals = ['váy cưới', 'soiree', 'vest', 'khăn voan', 'voan', 'tiệc cưới', 'tuxedo', 'pre-wedding', 'studio', 'lễ đường'];
  const aoDaiSignals = ['áo dài', 'vu quy', 'gia tiên', 'lễ hỏi', 'mấn', 'bê tráp', 'mâm quả'];

  const clusterStr = `${(params.detectedCostumes || []).join(' ')} ${params.clusterTheme || ''} ${params.clusterAngle || ''}`.toLowerCase();
  const cGown = gownSignals.filter((k) => clusterStr.includes(k)).length;
  const cAoDai = aoDaiSignals.filter((k) => clusterStr.includes(k)).length;
  if (cGown > 0 && cGown >= cAoDai) return 'GOWN_SUIT';
  if (cAoDai > cGown) return 'AO_DAI_TRADITIONAL';

  const albumStr = `${params.albumTitle || ''} ${params.albumConcept || ''} ${params.albumDescription || ''}`.toLowerCase();
  const aGown = gownSignals.filter((k) => albumStr.includes(k)).length;
  const aAoDai = aoDaiSignals.filter((k) => albumStr.includes(k)).length;
  if (aAoDai > 0 && aGown === 0) return 'AO_DAI_TRADITIONAL';
  return 'GOWN_SUIT';
}

function formatAttireLabel(ctx: AttireContextType): string {
  return ctx === 'AO_DAI_TRADITIONAL' ? 'Áo dài truyền thống' : 'Váy cưới & Vest';
}

interface FacebookPostGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: FacebookPostData;
  hotline?: string;
  address?: string;
  brandName?: string;
}

type ToneType = 'LUXURY' | 'ROMANTIC' | 'MODERN' | 'CONCISE';
type ModalMode = 'SINGLE' | 'SERIES';

let cachedStudioContact: { hotline: string; address: string; brandName: string } | null = null;

function formatDateVi(isoDate: string): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getFacebook5SlotBadge(idx: number): { short: string; detail: string; isTopHero: boolean } {
  if (idx === 0) return { short: '#1 Lớn trái', detail: 'Khung lớn trên #1', isTopHero: true };
  if (idx === 1) return { short: '#2 Lớn phải', detail: 'Khung lớn trên #2', isTopHero: true };
  if (idx >= 2 && idx <= 4) return { short: `#${idx + 1} Ô vuông`, detail: `Ô vuông dưới #${idx + 1}`, isTopHero: false };
  return { short: `#${idx + 1} (+N)`, detail: `Ảnh mở rộng #${idx + 1}`, isTopHero: false };
}

export function FacebookPostGeneratorModal({
  isOpen,
  onClose,
  data,
  hotline,
  address,
  brandName,
}: FacebookPostGeneratorModalProps) {
  const [mode, setMode] = useState<ModalMode>('SINGLE');
  const [selectedTone, setSelectedTone] = useState<ToneType>('LUXURY');
  const [postContent, setPostContent] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [isCopiedLinks, setIsCopiedLinks] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [loadingStatusText, setLoadingStatusText] = useState('Đang đọc dữ liệu Chunks & tối ưu bài viết...');
  const [curationMap, setCurationMap] = useState<Record<string, { role: string; label: string; reason: string }>>({});
  const [chunksUsed, setChunksUsed] = useState<string[]>([]);
  const [detectedCostumes, setDetectedCostumes] = useState<string[]>([]);
  const [singleAttireContext, setSingleAttireContext] = useState<AttireContextType | undefined>(undefined);
  const [visionImagesCount, setVisionImagesCount] = useState<number>(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [reverseZipOrder, setReverseZipOrder] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'media'>('content');

  // Series Mode State
  const [seriesPosts, setSeriesPosts] = useState<FacebookSeriesCluster[]>([]);
  const [activeClusterIndex, setActiveClusterIndex] = useState<number>(0);
  const [isSplittingSeries, setIsSplittingSeries] = useState<boolean>(false);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [showAddPhotoDrawer, setShowAddPhotoDrawer] = useState<boolean>(false);
  const [targetPhotosPerPost, setTargetPhotosPerPost] = useState<number>(6);

  // Dynamic Studio Contact Info state
  const [studioContact, setStudioContact] = useState<{
    hotline: string;
    address: string;
    brandName: string;
  }>(() => ({
    hotline: hotline || cachedStudioContact?.hotline || '0901577993',
    address: address || cachedStudioContact?.address || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh',
    brandName: brandName || cachedStudioContact?.brandName || 'PLUSMOMENTS - LUXURY WEDDING STUDIO',
  }));

  // Normalize image list
  const allImages = useMemo(() => {
    const list: string[] = [];
    if (data.coverImage && data.coverImage.trim()) {
      list.push(data.coverImage.trim());
    }
    if (Array.isArray(data.images)) {
      for (const item of data.images) {
        const url = typeof item === 'string' ? item : item?.url;
        if (url && url.trim() && !list.includes(url.trim())) {
          list.push(url.trim());
        }
      }
    }
    return list;
  }, [data.coverImage, data.images]);

  const storageKey = useMemo(() => {
    const identifier = data.albumId || data.id || data.slug || data.title || 'default';
    return `pm_fb_series_v1_${identifier}`;
  }, [data.albumId, data.id, data.slug, data.title]);

  // Selected images state (Single mode)
  const [selectedImages, setSelectedImages] = useState<string[]>([]);

  // Active post in series mode
  const activeCluster = seriesPosts[activeClusterIndex] || null;
  const activePostImages = mode === 'SERIES' ? activeCluster?.images || [] : selectedImages;
  const activePostText = mode === 'SERIES' ? activeCluster?.postContent || '' : postContent;

  // Synchronized attireContext for both badge display and API request
  const activeAttireContext: AttireContextType = useMemo(() => {
    if (mode === 'SERIES' && activeCluster) {
      return inferClientAttireContext({
        clusterAttire: activeCluster.attireContext,
        clusterTheme: activeCluster.themeTitle,
        clusterAngle: activeCluster.semanticAngle,
        detectedCostumes,
        albumTitle: data.title,
        albumConcept: data.concept || data.category,
        albumDescription: `${data.summary || ''} ${data.description || ''}`,
      });
    }
    return inferClientAttireContext({
      clusterAttire: singleAttireContext,
      detectedCostumes,
      albumTitle: data.title,
      albumConcept: data.concept || data.category,
      albumDescription: `${data.summary || ''} ${data.description || ''}`,
    });
  }, [
    mode,
    activeCluster,
    singleAttireContext,
    detectedCostumes,
    data.title,
    data.concept,
    data.category,
    data.summary,
    data.description,
  ]);

  const activeAttireLabel = formatAttireLabel(activeAttireContext);

  const handleToggleAttireOverride = () => {
    const nextCtx: AttireContextType =
      activeAttireContext === 'GOWN_SUIT' ? 'AO_DAI_TRADITIONAL' : 'GOWN_SUIT';
    if (mode === 'SERIES' && activeCluster) {
      updateSeriesPosts((prev) =>
        prev.map((post, idx) =>
          idx === activeClusterIndex
            ? { ...post, attireContext: nextCtx, attireLabel: formatAttireLabel(nextCtx) }
            : post
        )
      );
    } else {
      setSingleAttireContext(nextCtx);
    }
  };

  // Persist seriesPosts to localStorage whenever modified
  const persistSeries = useCallback(
    (nextPosts: FacebookSeriesCluster[]) => {
      if (typeof window === 'undefined' || nextPosts.length === 0) return;
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            version: 1,
            updatedAt: new Date().toISOString(),
            posts: nextPosts,
          })
        );
      } catch (err) {
        console.warn('[FB_SERIES_SAVE_WARN]:', err);
      }
    },
    [storageKey]
  );

  const updateSeriesPosts = useCallback(
    (updater: (prev: FacebookSeriesCluster[]) => FacebookSeriesCluster[]) => {
      setSeriesPosts((prev) => {
        const next = updater(prev);
        persistSeries(next);
        return next;
      });
    },
    [persistSeries]
  );

  // Fetch dynamic studio contact info
  useEffect(() => {
    let isMounted = true;
    if (isOpen) {
      fetch('/api/settings/contact')
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!isMounted || !json?.contact) return;
          const c = json.contact;
          const liveHotline = hotline || c.hotlineDisplay || c.hotline || '0901577993';
          const liveAddress = address || c.address || c.studioAddress || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';
          const rawBrand =
            brandName ||
            (c.logoTextPrimary && c.logoTextSecondary
              ? `${c.logoTextPrimary} - ${c.logoTextSecondary}`
              : c.brandName || 'PLUSMOMENTS - LUXURY WEDDING STUDIO');
          const updated = {
            hotline: liveHotline,
            address: liveAddress,
            brandName: rawBrand.toUpperCase(),
          };
          cachedStudioContact = updated;
          setStudioContact(updated);
        })
        .catch(() => {});
    }
    return () => {
      isMounted = false;
    };
  }, [isOpen, hotline, address, brandName]);

  // Generate standard fallback template (no public numeric prices!)
  const generateTemplate = (
    tone: ToneType = selectedTone,
    contact = studioContact,
    clusterContext?: FacebookSeriesCluster | null
  ) => {
    const isAlbum = data.type === 'ALBUM';
    const postConcept = data.concept || data.category || 'Pre-Wedding Luxury';
    const postLocation = data.location || 'Studio & Ngoại cảnh';
    const coupleOrTitle = data.coupleNames || data.title || 'Hai bạn uyên ương';
    const postUrl = `https://plusmoments.vn/${
      data.type === 'PACKAGE' ? 'bang-gia' : isAlbum ? 'bo-suu-tap' : 'blog'
    }/${data.slug || ''}`;

    const isTraditionalOrAoDai = activeAttireContext === 'AO_DAI_TRADITIONAL';

    const icon = isTraditionalOrAoDai ? '🕊️' : '💍';
    const headlineText = clusterContext
      ? `${clusterContext.themeTitle.toUpperCase()} | ${coupleOrTitle.toUpperCase()}`
      : (data.title || 'Khoảnh Khắc Tình Yêu Đẹp Nhất').toUpperCase();

    const openingHook = clusterContext
      ? `${clusterContext.semanticAngle}\n\nTừng khung hình của ${coupleOrTitle} tại ${postLocation} được đội ngũ PlusMoments nâng niu bằng ngôn ngữ ánh sáng tinh tế và cảm xúc chân thật nhất.`
      : isTraditionalOrAoDai
      ? `“Hạnh phúc ngày Vu Quy đong đầy trong sắc màu duyên dáng của tà áo dài truyền thống, nơi từng ánh mắt trao nhau và nụ cười rạng rỡ của ${coupleOrTitle} trở thành hồi ức vô giá.”`
      : tone === 'ROMANTIC'
      ? `“Có những khoảnh khắc chỉ diễn ra trong một cái chớp mắt, nhưng đủ để khiến hai trái tim rung động suốt cả cuộc đời.”\n\nTình yêu của ${coupleOrTitle} tựa như một bản tình ca êm dịu được PlusMoments ghi lại trọn vẹn từng nhịp đập cảm xúc.`
      : `Một câu chuyện tình yêu mang đậm dấu ấn điện ảnh và vẻ đẹp vượt thời gian của ${coupleOrTitle}.`;

    const hashtags = isTraditionalOrAoDai
      ? '#PlusMoments #AnhCuoiLuxury #LeVuQuy #LeGiaTien #AoDaiCuoi #PhongSuNgayCuoi #StudioAnhCuoi'
      : '#PlusMoments #StudioAnhCuoi #AnhCuoiLuxury #PreWeddingEditorial #ChupAnhCuoiTPHCM #PhongSuNgayCuoi';

    return `${icon} ${headlineText}

${openingHook}

📸 Thông tin bộ ảnh:
• Dâu & Rể: ${coupleOrTitle}
• Concept: ${postConcept}
• Nhiếp ảnh & Hậu kỳ: PlusMoments Team
• Địa điểm: ${postLocation}

👉 Inbox ngay cho PlusMoments để nhận tư vấn riêng và thiết kế concept cưới độc bản dành riêng cho hai bạn trong mùa cưới này nhé! ✨

---
💍 ${contact.brandName}
Hotline / Zalo: ${contact.hotline}
Địa chỉ: ${contact.address}
Website: ${postUrl}

${hashtags}`;
  };

  // Pre-fetch single-mode curation in background without filling textarea
  const fetchCurationOnly = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/social/generate-facebook-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          albumId: data.albumId || data.id,
          slug: data.slug,
          title: data.title,
          type: data.type,
          concept: data.concept || data.category,
          category: data.category,
          images: allImages,
          coverImage: data.coverImage,
          onlyCuration: true,
        }),
      });
      const resData = await res.json();
      if (res.ok && resData?.success) {
        if (Array.isArray(resData.curatedPhotos) && resData.curatedPhotos.length > 0) {
          const map: Record<string, { role: string; label: string; reason: string }> = {};
          const curatedUrls: string[] = [];
          resData.curatedPhotos.forEach((p: any) => {
            map[p.url] = { role: p.role, label: p.label, reason: p.reason };
            curatedUrls.push(p.url);
          });
          setCurationMap(map);
          setSelectedImages(curatedUrls);
        }
        if (Array.isArray(resData.chunksUsed)) setChunksUsed(resData.chunksUsed);
        if (Array.isArray(resData.detectedCostumes)) setDetectedCostumes(resData.detectedCostumes);
        if (resData.attireContext === 'GOWN_SUIT' || resData.attireContext === 'AO_DAI_TRADITIONAL') {
          setSingleAttireContext(resData.attireContext);
        }
      }
    } catch {
      // Non-blocking
    }
  }, [data.albumId, data.id, data.slug, data.title, data.type, data.concept, data.category, data.coverImage, allImages]);

  // Split Album into Semantic Series via AI API
  const generateSemanticSeries = useCallback(
    async (customPhotosPerPost?: number) => {
      if (allImages.length === 0) {
        setSeriesError('Album chưa có ảnh nào để chia chuỗi bài đăng.');
        return;
      }
      try {
        setIsSplittingSeries(true);
        setSeriesError(null);
        const res = await fetch('/api/admin/social/generate-facebook-series', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            albumId: data.albumId || data.id,
            slug: data.slug,
            title: data.title,
            concept: data.concept || data.category,
            category: data.category,
            coupleNames: data.coupleNames,
            location: data.location,
            summary: data.summary || data.description,
            description: data.description,
            coverImage: data.coverImage,
            images: allImages,
            targetPhotosPerPost: customPhotosPerPost || targetPhotosPerPost,
          }),
        });
        const resData = await res.json();
        if (!res.ok || !resData.success || !Array.isArray(resData.series)) {
          throw new Error(resData.error || 'Không thể chia chuỗi bài đăng AI.');
        }
        setSeriesPosts(resData.series);
        setActiveClusterIndex(0);
        persistSeries(resData.series);
      } catch (err: any) {
        setSeriesError(err?.message || 'Lỗi khi chia chuỗi bài đăng.');
      } finally {
        setIsSplittingSeries(false);
      }
    },
    [
      allImages,
      data.albumId,
      data.id,
      data.slug,
      data.title,
      data.concept,
      data.category,
      data.coupleNames,
      data.location,
      data.summary,
      data.description,
      data.coverImage,
      targetPhotosPerPost,
      persistSeries,
    ]
  );

  // Initialize modal state on open
  useEffect(() => {
    if (!isOpen) return;
    setIsCopied(false);
    setIsCopiedLinks(false);
    setShowAddPhotoDrawer(false);
    setSeriesError(null);
    setPostContent(''); // Blank by default
    setSelectedImages(allImages.slice(0, Math.min(5, allImages.length)));
    fetchCurationOnly();

    // Load saved series from localStorage if exists
    let restoredSeries: FacebookSeriesCluster[] = [];
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed?.posts) && parsed.posts.length > 0) {
            restoredSeries = parsed.posts;
          }
        }
      } catch {}
    }

    if (restoredSeries.length > 0) {
      setSeriesPosts(restoredSeries);
      // Focus the first unpublished post automatically so Admin knows what to post next
      const nextUnpublishedIdx = restoredSeries.findIndex((p) => p.status !== 'PUBLISHED');
      setActiveClusterIndex(nextUnpublishedIdx >= 0 ? nextUnpublishedIdx : 0);
    } else {
      setSeriesPosts([]);
      setActiveClusterIndex(0);
    }

    // Default to SINGLE mode on open (or stay clean; user can click Series tab anytime)
    setMode('SINGLE');
  }, [isOpen, storageKey, allImages, fetchCurationOnly]);

  // Switch Mode Handler
  const handleSwitchMode = (nextMode: ModalMode) => {
    setMode(nextMode);
    setIsCopied(false);
    setIsCopiedLinks(false);
    setShowAddPhotoDrawer(false);
    if (nextMode === 'SERIES' && seriesPosts.length === 0 && !isSplittingSeries) {
      generateSemanticSeries();
    }
  };

  // Central RAG + Multimodal Vision Copywriting Call (works for BOTH Single Mode and Series Cluster Mode!)
  const generateWithRAG = async (toneToUse: ToneType = selectedTone) => {
    const isSeries = mode === 'SERIES' && activeCluster;
    try {
      setIsGeneratingAI(true);
      setLoadingStatusText(
        isSeries
          ? `AI Vision đang soi trực tiếp ${Math.min(activePostImages.length, 4)} ảnh cụm #${activeCluster.index} & lọc Knowledge Chunks (${activeAttireLabel})...`
          : `AI Vision đang soi ảnh thật & lọc Knowledge Chunks (${activeAttireLabel})...`
      );

      const previousThemes = isSeries
        ? seriesPosts
            .filter((_, idx) => idx !== activeClusterIndex)
            .map((p) => p.themeTitle)
        : [];

      const res = await fetch('/api/admin/social/generate-facebook-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          albumId: data.albumId || data.id,
          slug: data.slug,
          title: data.title,
          type: data.type,
          concept: data.concept || data.category,
          category: data.category,
          coupleNames: data.coupleNames,
          location: data.location,
          summary: data.summary || data.description,
          description: data.description,
          content: data.content,
          coverImage: data.coverImage,
          images: allImages,
          selectedImages: activePostImages,
          tone: toneToUse,
          attireContext: activeAttireContext,
          detectedAttire: activeAttireLabel,
          hotline: studioContact.hotline,
          address: studioContact.address,
          brandName: studioContact.brandName,
          // Cluster-specific context
          ...(isSeries
            ? {
                clusterIndex: activeCluster.index,
                totalClusters: seriesPosts.length,
                clusterTheme: activeCluster.themeTitle,
                clusterAngle: activeCluster.semanticAngle,
                previousThemes,
              }
            : {}),
        }),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.error || 'Lỗi xử lý bài viết với AI.');
      }

      const generated = (resData.postContent || '').trim();
      const verifiedAttire: AttireContextType | undefined =
        resData.attireContext === 'GOWN_SUIT' || resData.attireContext === 'AO_DAI_TRADITIONAL'
          ? resData.attireContext
          : undefined;

      if (typeof resData.visionImagesAnalyzed === 'number') {
        setVisionImagesCount(resData.visionImagesAnalyzed);
      }

      if (isSeries) {
        updateSeriesPosts((prev) =>
          prev.map((post, idx) =>
            idx === activeClusterIndex
              ? {
                  ...post,
                  postContent: generated || post.postContent,
                  themeTitle: resData.updatedThemeTitle || post.themeTitle,
                  semanticAngle: resData.updatedSemanticAngle || post.semanticAngle,
                  attireContext: verifiedAttire || post.attireContext || activeAttireContext,
                  attireLabel: verifiedAttire ? formatAttireLabel(verifiedAttire) : post.attireLabel || activeAttireLabel,
                  matchedChunks:
                    Array.isArray(resData.chunksUsed) && resData.chunksUsed.length > 0
                      ? resData.chunksUsed
                      : post.matchedChunks,
                }
              : post
          )
        );
      } else {
        if (generated) setPostContent(generated);
        if (verifiedAttire) setSingleAttireContext(verifiedAttire);
        if (Array.isArray(resData.curatedPhotos) && resData.curatedPhotos.length > 0) {
          const map: Record<string, { role: string; label: string; reason: string }> = {};
          const curatedUrls: string[] = [];
          resData.curatedPhotos.forEach((p: any) => {
            map[p.url] = { role: p.role, label: p.label, reason: p.reason };
            curatedUrls.push(p.url);
          });
          setCurationMap(map);
          setSelectedImages(curatedUrls);
        }
      }

      if (Array.isArray(resData.chunksUsed)) setChunksUsed(resData.chunksUsed);
      if (Array.isArray(resData.detectedCostumes)) setDetectedCostumes(resData.detectedCostumes);
    } catch (err: any) {
      console.warn('[FACEBOOK_RAG_GEN_WARN]:', err);
      const fallback = generateTemplate(toneToUse, studioContact, isSeries ? activeCluster : null);
      if (isSeries) {
        updateSeriesPosts((prev) =>
          prev.map((post, idx) => (idx === activeClusterIndex ? { ...post, postContent: fallback } : post))
        );
      } else {
        setPostContent(fallback);
      }
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // Textarea change handler
  const handleContentChange = (val: string) => {
    if (mode === 'SERIES' && activeCluster) {
      updateSeriesPosts((prev) =>
        prev.map((post, idx) => (idx === activeClusterIndex ? { ...post, postContent: val } : post))
      );
    } else {
      setPostContent(val);
    }
  };

  // Tone change handler
  const handleToneChange = (tone: ToneType) => {
    setSelectedTone(tone);
    if (activePostText.trim()) {
      generateWithRAG(tone);
    }
  };

  // Copy active post content
  const handleCopyContent = async () => {
    if (!activePostText.trim()) {
      alert('Ô nội dung đang trống. Hãy viết nội dung hoặc bấm nút AI Viết Bài trước khi sao chép!');
      return;
    }
    try {
      await navigator.clipboard.writeText(activePostText);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    } catch {
      alert('Không thể truy cập clipboard.');
    }
  };

  // Copy active post image URLs
  const handleCopyImageLinks = async () => {
    if (activePostImages.length === 0) {
      alert('Vui lòng chọn ít nhất 1 ảnh để copy link!');
      return;
    }
    try {
      await navigator.clipboard.writeText(activePostImages.join('\n'));
      setIsCopiedLinks(true);
      setTimeout(() => setIsCopiedLinks(false), 3000);
    } catch {
      alert('Không thể copy link.');
    }
  };

  // Download active post images as ZIP (preserving exact #1 -> #N order with 01_ prefixes & ascending timestamps)
  const handleDownloadSelected = async () => {
    if (activePostImages.length === 0) {
      alert('Vui lòng chọn ít nhất 1 hình ảnh để tải về!');
      return;
    }
    try {
      setIsDownloading(true);
      const orderedUrls = reverseZipOrder
        ? [...activePostImages].reverse()
        : [...activePostImages];
      const cleanSlug = data.slug || 'facebook-media-pack';
      const zipSlug =
        mode === 'SERIES' && activeCluster
          ? `${cleanSlug}-bai-${activeCluster.index}`
          : cleanSlug;

      const res = await fetch('/api/admin/media/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: orderedUrls,
          asZip: true,
          orderedFacebookMode: true,
          slug: zipSlug,
        }),
      });
      if (!res.ok) throw new Error('Lỗi khi chuẩn bị file tải về.');
      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download =
        mode === 'SERIES' && activeCluster
          ? `PlusMoments_${cleanSlug}_Bai${activeCluster.index}_${orderedUrls.length}anh${reverseZipOrder ? '_dao-nguoc' : ''}.zip`
          : `PlusMoments_${cleanSlug}_FB_Media${reverseZipOrder ? '_dao-nguoc' : ''}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err: any) {
      alert(err.message || 'Lỗi tải ảnh về máy.');
    } finally {
      setIsDownloading(false);
    }
  };

  // Single mode toggle image
  const toggleSingleImage = (url: string) => {
    setSelectedImages((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  // Series mode: toggle published status for active post
  const handleToggleClusterStatus = (clusterIdx: number) => {
    updateSeriesPosts((prev) =>
      prev.map((post, idx) =>
        idx === clusterIdx
          ? { ...post, status: post.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED' }
          : post
      )
    );
  };

  // Series mode: update suggested date
  const handleUpdateClusterDate = (isoDate: string) => {
    updateSeriesPosts((prev) =>
      prev.map((post, idx) =>
        idx === activeClusterIndex
          ? { ...post, suggestedDate: isoDate, suggestedDateLabel: formatDateVi(isoDate) }
          : post
      )
    );
  };

  // Series mode: reorder photo inside active cluster
  const handleMoveClusterPhoto = (photoIdx: number, direction: -1 | 1) => {
    if (!activeCluster) return;
    const targetIdx = photoIdx + direction;
    if (targetIdx < 0 || targetIdx >= activeCluster.images.length) return;
    updateSeriesPosts((prev) =>
      prev.map((post, idx) => {
        if (idx !== activeClusterIndex) return post;
        const nextImgs = [...post.images];
        const [moved] = nextImgs.splice(photoIdx, 1);
        nextImgs.splice(targetIdx, 0, moved);
        return { ...post, images: nextImgs };
      })
    );
  };

  // Series mode: remove photo from active cluster
  const handleRemoveClusterPhoto = (url: string) => {
    updateSeriesPosts((prev) =>
      prev.map((post, idx) =>
        idx === activeClusterIndex
          ? { ...post, images: post.images.filter((u) => u !== url) }
          : post
      )
    );
  };

  // Series mode: add photo from album pool into active cluster
  const handleAddPhotoToCluster = (url: string) => {
    updateSeriesPosts((prev) =>
      prev.map((post, idx) => {
        if (idx !== activeClusterIndex) return post;
        if (post.images.includes(url)) return post;
        return { ...post, images: [...post.images, url] };
      })
    );
  };

  const handleSmartCuration = () => {
    const curatedUrls = Object.keys(curationMap);
    if (curatedUrls.length >= 4) {
      setSelectedImages(curatedUrls.slice(0, 4));
      return;
    }
    fetchCurationOnly();
  };

  const publishedSeriesCount = seriesPosts.filter((p) => p.status === 'PUBLISHED').length;
  const activeChunksList =
    mode === 'SERIES' && activeCluster?.matchedChunks?.length
      ? activeCluster.matchedChunks
      : chunksUsed;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-6xl"
      title={
        data.type === 'PACKAGE'
          ? '📱 Trợ Lý Đăng Bài Fanpage - Gói Dịch Vụ Cưới'
          : data.type === 'BLOG'
          ? '📱 Trợ Lý Đăng Bài Fanpage - Bài Viết Cẩm Nang'
          : '📱 Trợ Lý Đăng Bài Fanpage Facebook PlusMoments'
      }
      subtitle="Phân tích Knowledge Chunks ngữ nghĩa, tối ưu lưới ảnh Facebook và chia chuỗi bài đăng bền vững 2–3 tuần."
    >
      <div className="space-y-5">
        {/* TOP MODE SWITCHER BAR */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2.5 bg-stone-100/90 border border-stone-200 rounded-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
            <button
              type="button"
              onClick={() => handleSwitchMode('SINGLE')}
              className={`flex items-center justify-center sm:justify-start gap-2.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                mode === 'SINGLE'
                  ? 'bg-white text-charcoal-900 shadow-sm ring-1 ring-amber-400/60'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
              }`}
            >
              <Sparkles className={`w-4 h-4 shrink-0 ${mode === 'SINGLE' ? 'text-amber-600' : 'text-stone-400'}`} />
              <div className="text-left">
                <div>Bài Đơn Tiêu Điểm (4–8 ảnh)</div>
                <div className="text-[10px] font-normal text-stone-500">
                  1 bài đăng tiêu điểm chọn lọc ảnh đẹp nhất
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('SERIES')}
              className={`flex items-center justify-center sm:justify-start gap-2.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                mode === 'SERIES'
                  ? 'bg-charcoal-900 text-white shadow-sm ring-1 ring-amber-500/60'
                  : 'text-stone-700 hover:text-stone-900 hover:bg-white/70'
              }`}
            >
              <Grid2x2 className={`w-4 h-4 shrink-0 ${mode === 'SERIES' ? 'text-amber-300' : 'text-amber-600'}`} />
              <div className="text-left flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span>Chuỗi Bài Bền Vững (5–8 ảnh/bài)</span>
                  {allImages.length >= 10 && (
                    <span
                      className={`text-[9px] uppercase tracking-wider px-1.5 py-0.2 rounded-full font-bold ${
                        mode === 'SERIES'
                          ? 'bg-amber-400 text-charcoal-900'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      Khuyên dùng
                    </span>
                  )}
                </div>
                <div className={`text-[10px] font-normal ${mode === 'SERIES' ? 'text-stone-300' : 'text-stone-500'}`}>
                  AI gom cụm ngữ nghĩa {allImages.length} ảnh thành chuỗi đăng 2–3 tuần
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* SERIES NAVIGATOR STRIP (ONLY IN SERIES MODE) */}
        {mode === 'SERIES' && (
          <div className="p-4 rounded-2xl bg-gradient-to-br from-stone-50 via-amber-50/40 to-stone-50 border border-amber-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-charcoal-900 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  <span>Lộ Trình Chuỗi Bài Fanpage:</span>
                </span>
                {seriesPosts.length > 0 && (
                  <>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-semibold">
                      Đã đăng {publishedSeriesCount}/{seriesPosts.length} bài
                    </span>
                    <span className="text-[11px] text-stone-500 font-mono">
                      ({allImages.length} ảnh • 5–8 ảnh/bài)
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Số ảnh mục tiêu mỗi bài"
                  value={targetPhotosPerPost}
                  onChange={(e) => setTargetPhotosPerPost(Number(e.target.value))}
                  className="px-2.5 py-1.5 text-[11px] font-medium bg-white border border-stone-300 rounded-lg text-charcoal-800"
                >
                  <option value={5}>~5 ảnh/bài</option>
                  <option value={6}>~6 ảnh/bài (Chuẩn)</option>
                  <option value={7}>~7 ảnh/bài</option>
                  <option value={8}>~8 ảnh/bài</option>
                </select>
                <button
                  type="button"
                  disabled={isSplittingSeries}
                  onClick={() => generateSemanticSeries(targetPhotosPerPost)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-charcoal-900 hover:bg-charcoal-800 text-amber-200 rounded-lg text-[11px] font-semibold shadow-2xs transition cursor-pointer disabled:opacity-50"
                >
                  {isSplittingSeries ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>{isSplittingSeries ? 'AI đang chia cụm...' : 'Chia Lại Chuỗi AI'}</span>
                </button>
              </div>
            </div>

            {seriesError && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {seriesError}
              </div>
            )}

            {isSplittingSeries ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-amber-900">
                <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
                <span className="font-medium">
                  AI đang đọc Knowledge Chunks & gom cụm ngữ nghĩa {allImages.length} ảnh theo quy tắc lưới 5 ảnh Facebook...
                </span>
              </div>
            ) : seriesPosts.length > 0 ? (
              <div className="flex items-stretch gap-2 overflow-x-auto pb-1.5">
                {seriesPosts.map((cluster, idx) => {
                  const isActive = idx === activeClusterIndex;
                  const isPublished = cluster.status === 'PUBLISHED';
                  return (
                    <button
                      key={cluster.id}
                      type="button"
                      onClick={() => {
                        setActiveClusterIndex(idx);
                        setIsCopied(false);
                        setIsCopiedLinks(false);
                        setShowAddPhotoDrawer(false);
                        setVisionImagesCount(0);
                      }}
                      className={`shrink-0 w-[210px] p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                        isActive
                          ? 'bg-white border-amber-500 ring-2 ring-amber-500/25 shadow-sm'
                          : isPublished
                          ? 'bg-emerald-50/60 border-emerald-200/90 hover:bg-emerald-50'
                          : 'bg-white/70 border-stone-200 hover:bg-white hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-charcoal-900">
                          Bài #{cluster.index}
                        </span>
                        <span
                          className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded-full ${
                            isPublished
                              ? 'bg-emerald-600 text-white'
                              : cluster.postContent.trim()
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {isPublished ? '✓ Đã đăng' : cluster.postContent.trim() ? 'Đã viết' : 'Chưa đăng'}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-charcoal-800 line-clamp-2 leading-snug">
                        {cluster.themeTitle}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-stone-500 font-mono pt-0.5 border-t border-stone-100">
                        <span>{cluster.images.length} ảnh</span>
                        <span>📅 {cluster.suggestedDateLabel.slice(0, 5)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}

        {/* MOBILE SUB-TABS SELECTOR */}
        <div className="flex lg:hidden items-center justify-between border-b border-stone-200 pb-2">
          <div className="inline-flex p-1 bg-stone-100 rounded-xl w-full">
            <button
              type="button"
              onClick={() => setActiveTab('content')}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'content' ? 'bg-white text-charcoal-900 shadow-xs font-semibold' : 'text-stone-600'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-amber-600" />
              <span>1. Nội dung</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('media')}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'media' ? 'bg-white text-charcoal-900 shadow-xs font-semibold' : 'text-stone-600'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>2. Ảnh ({activePostImages.length})</span>
            </button>
          </div>
        </div>

        {/* MAIN BODY: 2-COLUMN WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* =====================================================================
              LEFT COLUMN: COPYWRITING + KNOWLEDGE CHUNKS
          ===================================================================== */}
          <div className={`space-y-4 ${activeTab === 'content' ? 'block' : 'hidden lg:block'} lg:col-span-7`}>
            {/* ACTIVE CLUSTER BRIEF CARD (SERIES MODE ONLY) */}
            {mode === 'SERIES' && activeCluster && (
              <div className="p-3.5 rounded-2xl bg-white border border-amber-300/80 shadow-2xs space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md bg-charcoal-900 text-amber-300 text-[10px] font-bold uppercase">
                        Bài #{activeCluster.index}/{seriesPosts.length}
                      </span>
                      <h4 className="font-serif text-sm font-semibold text-charcoal-900">
                        {activeCluster.themeTitle}
                      </h4>
                    </div>
                    <p className="text-[11px] text-stone-600 leading-relaxed">
                      <strong className="text-stone-800">Góc khai thác ngữ nghĩa:</strong> {activeCluster.semanticAngle}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleClusterStatus(activeClusterIndex)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition cursor-pointer shrink-0 flex items-center gap-1.5 border ${
                      activeCluster.status === 'PUBLISHED'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-xs'
                        : 'bg-stone-50 hover:bg-emerald-50 text-stone-700 hover:text-emerald-800 border-stone-200'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {activeCluster.status === 'PUBLISHED' ? 'Đã Đăng Fanpage' : 'Đánh dấu Đã Đăng'}
                    </span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 text-[11px]">
                  <label className="flex items-center gap-1.5 text-stone-600">
                    <Calendar className="w-3.5 h-3.5 text-amber-700" />
                    <span>Ngày đăng dự kiến:</span>
                    <input
                      type="date"
                      value={activeCluster.suggestedDate}
                      onChange={(e) => handleUpdateClusterDate(e.target.value)}
                      className="px-2 py-0.5 rounded-lg border border-stone-200 bg-stone-50 font-mono text-[11px] text-charcoal-900"
                    />
                  </label>
                  <span className="text-stone-500">
                    Giãn cách 2 ngày/bài • Lưu tự động
                  </span>
                </div>
              </div>
            )}

            {/* Tone Selector & AI Action */}
            <div className="p-3.5 bg-gradient-to-r from-amber-50/70 via-stone-50 to-amber-50/70 border border-amber-200/60 rounded-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-charcoal-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Chọn phong cách giọng văn:</span>
                </span>

                <button
                  type="button"
                  disabled={isGeneratingAI || (mode === 'SERIES' && !activeCluster)}
                  onClick={() => generateWithRAG(selectedTone)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-charcoal-900 hover:bg-charcoal-800 text-luxury-300 hover:text-luxury-200 border border-luxury-500/30 text-xs font-semibold rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {isGeneratingAI ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-luxury-400" />
                  ) : (
                    <Bot className="w-3.5 h-3.5 text-luxury-400" />
                  )}
                  <span>
                    {isGeneratingAI
                      ? 'AI Đang Viết...'
                      : mode === 'SERIES'
                      ? activePostText.trim() === ''
                        ? '✨ AI Viết Bài Theo Chủ Đề Cụm Này'
                        : '✨ AI Viết Lại Cụm Này'
                      : activePostText.trim() === ''
                      ? '✨ AI Viết Bài'
                      : '✨ AI Viết Lại'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { key: 'LUXURY', label: '👑 Sang trọng', desc: 'Editorial & Điện ảnh' },
                  { key: 'ROMANTIC', label: '💖 Lãng mạn', desc: 'Ngọt ngào & Thơ mộng' },
                  { key: 'MODERN', label: '⚡ Trẻ trung', desc: 'Trendy & Năng động' },
                  { key: 'CONCISE', label: '🎯 Súc tích', desc: 'Ngắn gọn & Trực diện' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => handleToneChange(t.key as ToneType)}
                    className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                      selectedTone === t.key
                        ? 'bg-white border-amber-500 ring-2 ring-amber-500/20 shadow-xs'
                        : 'bg-white/60 border-stone-200 hover:bg-white hover:border-stone-300'
                    }`}
                  >
                    <div className="text-xs font-semibold text-charcoal-900">{t.label}</div>
                    <div className="text-[10px] text-stone-500">{t.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Studio Contact Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-stone-50 border border-stone-200/80 rounded-xl text-[11px] text-stone-600">
              <span className="flex items-center gap-1.5 font-medium text-charcoal-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                <span>Hotline: <strong className="text-stone-900">{studioContact.hotline}</strong></span>
              </span>
              <span className="truncate max-w-[320px] text-stone-500" title={studioContact.address}>
                Địa chỉ: <strong className="text-stone-800">{studioContact.address}</strong>
              </span>
            </div>

            {/* Content Textarea */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-charcoal-700">
                    {mode === 'SERIES' && activeCluster
                      ? `Nội dung Bài #${activeCluster.index}:`
                      : 'Nội dung bài viết:'}
                  </span>
                  {activeChunksList.length > 0 && (
                    <span
                      className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-medium border border-emerald-300/60 inline-flex items-center gap-1"
                      title={activeChunksList.join('\n')}
                    >
                      <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                      <span>Khớp {activeChunksList.length} Knowledge Chunks</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleToggleAttireOverride}
                    title="Bấm để chuyển đổi ngữ cảnh trang phục gửi xuống AI (Váy cưới & Vest ↔ Áo dài truyền thống)"
                    className="px-2.5 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 text-[10px] font-semibold border border-amber-300/80 transition-colors cursor-pointer"
                  >
                    Trang phục: {activeAttireLabel} ↻
                  </button>
                  {visionImagesCount > 0 && (
                    <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 text-[10px] font-medium border border-indigo-200">
                      👁️ Vision đã soi {visionImagesCount} ảnh thật
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px]">{activePostText.length} ký tự</span>
              </div>

              {isGeneratingAI && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center gap-2.5 text-xs text-amber-900 animate-pulse">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                  <span className="font-medium">{loadingStatusText}</span>
                </div>
              )}

              <textarea
                value={activePostText}
                onChange={(e) => handleContentChange(e.target.value)}
                rows={14}
                className="w-full p-4 text-xs font-sans text-charcoal-900 bg-white border border-stone-300 rounded-2xl shadow-inner focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 leading-relaxed font-normal"
                placeholder={
                  mode === 'SERIES' && activeCluster
                    ? `Ô nội dung đang trống cho Bài #${activeCluster.index} (${activeCluster.themeTitle}). Tự gõ tay hoặc bấm "✨ AI Viết Bài Theo Chủ Đề Cụm Này" để AI đọc đúng Knowledge Chunks khớp chủ đề...`
                    : `Nhập nội dung bài đăng Fanpage tại đây, hoặc chọn giọng văn và bấm "✨ AI Viết Bài"...`
                }
              />
            </div>

            {/* Copywriting Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() =>
                  handleContentChange(
                    generateTemplate(selectedTone, studioContact, mode === 'SERIES' ? activeCluster : null)
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Chèn khung mẫu nhanh</span>
              </button>

              <button
                type="button"
                onClick={handleCopyContent}
                className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs uppercase tracking-wider font-semibold shadow-md transition-all cursor-pointer ${
                  isCopied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white'
                }`}
              >
                {isCopied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Đã Copy Nội Dung!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>
                      {mode === 'SERIES' ? '📋 Copy Nội Dung Bài Này' : '📋 Sao Chép Nội Dung 1-Click'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* =====================================================================
              RIGHT COLUMN: FACEBOOK 5-PHOTO GRID & MEDIA CURATION
          ===================================================================== */}
          <div className={`space-y-4 ${activeTab === 'media' ? 'block' : 'hidden lg:block'} lg:col-span-5`}>
            {/* LIVE FACEBOOK 5-PHOTO GRID PREVIEW (FOR SERIES MODE OR >= 5 SELECTED PHOTOS) */}
            {activePostImages.length >= 2 && (
              <div className="p-3.5 bg-stone-900 text-stone-200 rounded-2xl space-y-2.5 shadow-sm border border-stone-800">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-amber-400" />
                    <span>Xem Trước Lưới Facebook ({activePostImages.length} ảnh)</span>
                  </h4>
                  <span className="text-[10px] text-stone-400 font-mono">
                    #1–#2 Lớn • #3–#5 Vuông
                  </span>
                </div>

                {/* Top 2 Large Frames */}
                <div className="grid grid-cols-2 gap-1.5">
                  {activePostImages.slice(0, 2).map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative aspect-[4/3] rounded-lg overflow-hidden bg-stone-800 border border-amber-500/40"
                    >
                      <Image src={url} alt={`Hero ${idx + 1}`} fill sizes="200px" className="object-cover" />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-amber-600/95 text-white text-[9px] font-bold">
                        #{idx + 1} Lớn
                      </span>
                    </div>
                  ))}
                </div>

                {/* Bottom 3 Square Frames (+N overlay on #5) */}
                {activePostImages.length > 2 && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {activePostImages.slice(2, 5).map((url, i) => {
                      const actualIdx = i + 2;
                      const extraCount = actualIdx === 4 && activePostImages.length > 5 ? activePostImages.length - 5 : 0;
                      return (
                        <div
                          key={`${url}-${actualIdx}`}
                          className="relative aspect-square rounded-lg overflow-hidden bg-stone-800 border border-stone-700"
                        >
                          <Image src={url} alt={`Grid ${actualIdx + 1}`} fill sizes="130px" className="object-cover" />
                          <span className="absolute top-1 left-1 px-1 py-0.2 rounded bg-black/70 text-amber-200 text-[8.5px] font-bold">
                            #{actualIdx + 1}
                          </span>
                          {extraCount > 0 && (
                            <div className="absolute inset-0 bg-black/55 flex items-center justify-center text-white font-bold text-base">
                              +{extraCount}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SERIES MODE: CLUSTER PHOTO ORDER & EDITOR */}
            {mode === 'SERIES' ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs uppercase tracking-wider text-charcoal-700 font-bold flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-stone-600" />
                    <span>Bộ ảnh Bài #{activeCluster?.index || 1} ({activePostImages.length} ảnh):</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddPhotoDrawer((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{showAddPhotoDrawer ? 'Đóng kho ảnh' : 'Thêm ảnh từ Album'}</span>
                  </button>
                </div>

                {/* Editable Ordered Thumbnails for Current Cluster */}
                <div className="max-h-[260px] overflow-y-auto p-2 bg-white rounded-2xl border border-stone-200 grid grid-cols-3 gap-2">
                  {activePostImages.map((url, idx) => {
                    const slot = getFacebook5SlotBadge(idx);
                    return (
                      <div
                        key={`${url}-${idx}`}
                        className={`relative aspect-square rounded-xl overflow-hidden border-2 bg-stone-100 group ${
                          slot.isTopHero ? 'border-amber-500' : 'border-stone-200'
                        }`}
                      >
                        <Image src={url} alt={`Cluster photo ${idx + 1}`} fill sizes="120px" className="object-cover" />
                        <span
                          className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[8.5px] font-bold ${
                            slot.isTopHero ? 'bg-amber-600 text-white' : 'bg-black/75 text-amber-200'
                          }`}
                        >
                          {slot.short}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveClusterPhoto(url)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer transition"
                          title="Bỏ ảnh khỏi bài này"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        {/* Reorder controls */}
                        <div className="absolute bottom-1 inset-x-1 flex items-center justify-between gap-1 opacity-95">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveClusterPhoto(idx, -1)}
                            className="p-1 rounded bg-black/75 hover:bg-amber-600 text-white disabled:opacity-30 cursor-pointer"
                            title="Đẩy lên trước"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activePostImages.length - 1}
                            onClick={() => handleMoveClusterPhoto(idx, 1)}
                            className="p-1 rounded bg-black/75 hover:bg-amber-600 text-white disabled:opacity-30 cursor-pointer"
                            title="Đẩy ra sau"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Optional Add-from-Album Drawer */}
                {showAddPhotoDrawer && (
                  <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-2xl space-y-2">
                    <div className="text-[11px] font-semibold text-stone-700">
                      Bấm vào ảnh bên dưới để thêm vào Bài #{activeCluster?.index}:
                    </div>
                    <div className="max-h-[160px] overflow-y-auto grid grid-cols-4 gap-1.5">
                      {allImages.map((url, i) => {
                        const alreadyIn = activePostImages.includes(url);
                        return (
                          <button
                            key={`${url}-${i}`}
                            type="button"
                            disabled={alreadyIn}
                            onClick={() => handleAddPhotoToCluster(url)}
                            className={`relative aspect-square rounded-lg overflow-hidden border transition cursor-pointer ${
                              alreadyIn
                                ? 'border-emerald-500 opacity-45 cursor-not-allowed'
                                : 'border-stone-200 hover:border-amber-500'
                            }`}
                          >
                            <Image src={url} alt={`Pool ${i + 1}`} fill sizes="80px" className="object-cover" />
                            {alreadyIn && (
                              <span className="absolute inset-0 bg-emerald-900/40 flex items-center justify-center text-white text-[10px] font-bold">
                                ✓
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* SINGLE MODE MEDIA SELECTOR */
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs uppercase tracking-wider text-charcoal-700 font-bold flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-stone-600" />
                    <span>Chọn ảnh đăng kèm ({selectedImages.length} ảnh):</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={handleSmartCuration}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-medium text-[11px] shadow-2xs transition-all cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-amber-200" />
                      <span>✨ AI Chọn Ảnh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedImages(allImages.slice(0, 5))}
                      className="text-amber-800 hover:text-amber-950 underline font-medium cursor-pointer"
                    >
                      5 ảnh
                    </button>
                    <span className="text-stone-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedImages([...allImages])}
                      className="text-stone-600 hover:text-stone-900 cursor-pointer"
                    >
                      Tất cả
                    </button>
                    <span className="text-stone-300">|</span>
                    <button
                      type="button"
                      onClick={() => setSelectedImages([])}
                      className="text-stone-600 hover:text-stone-900 cursor-pointer"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>

                {allImages.length === 0 ? (
                  <div className="p-8 text-center bg-stone-50 border border-dashed border-stone-300 rounded-2xl text-xs text-stone-400">
                    Chưa có hình ảnh nào trong album này.
                  </div>
                ) : (
                  <div className="max-h-[300px] overflow-y-auto p-2 bg-white rounded-2xl border border-stone-200 grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {allImages.map((url, idx) => {
                      const isSelected = selectedImages.includes(url);
                      const selectedIdx = selectedImages.indexOf(url);
                      const curationInfo = curationMap[url];

                      return (
                        <div
                          key={idx}
                          onClick={() => toggleSingleImage(url)}
                          title={curationInfo?.reason || `Ảnh ${idx + 1}`}
                          className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer group bg-stone-100 ${
                            isSelected
                              ? 'border-amber-600 shadow-sm ring-2 ring-amber-500/30'
                              : 'border-transparent hover:border-stone-300 opacity-60 hover:opacity-100'
                          }`}
                        >
                          <Image src={url} alt={`Media ${idx + 1}`} fill sizes="120px" className="object-cover" />
                          {isSelected && (
                            <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-amber-600 text-white text-[9px] font-bold">
                              #{selectedIdx + 1}
                            </div>
                          )}
                          <div className="absolute top-1 right-1">
                            <div
                              className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                isSelected ? 'bg-amber-600 text-white' : 'bg-black/40 text-white/70'
                              }`}
                            >
                              <Check className="w-2.5 h-2.5" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Media Action Buttons (ZIP + Copy links) */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-col sm:flex-row items-center gap-2">
                <button
                  type="button"
                  disabled={activePostImages.length === 0 || isDownloading}
                  onClick={handleDownloadSelected}
                  className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {isDownloading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang nén ZIP...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {mode === 'SERIES'
                          ? `Tải gói ${activePostImages.length} ảnh bài này (.ZIP)`
                          : `Tải ${activePostImages.length} ảnh đã chọn (.ZIP)`}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={activePostImages.length === 0}
                  onClick={handleCopyImageLinks}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 text-charcoal-700 text-xs font-medium rounded-xl transition disabled:opacity-50 cursor-pointer"
                >
                  {isCopiedLinks ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Đã copy link!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5 text-stone-500" />
                      <span>Copy link ảnh</span>
                    </>
                  )}
                </button>
              </div>

              {/* Reverse ZIP order option + Facebook drag-drop tip */}
              <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1.5 text-[11px] text-stone-600">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={reverseZipOrder}
                    onChange={(e) => setReverseZipOrder(e.target.checked)}
                    className="w-3.5 h-3.5 accent-amber-600 rounded cursor-pointer"
                  />
                  <span className="font-medium text-charcoal-800">
                    Đảo thứ tự tải ZIP (dành cho trình duyệt/Finder upload ngược)
                  </span>
                </label>
                <p className="text-[10.5px] text-stone-500 leading-relaxed">
                  💡 <strong>Mẹo đăng chuẩn lưới:</strong> Mở thư mục giải nén, bấm chọn từ file{' '}
                  <code className="px-1 py-0.2 rounded bg-white border border-stone-200 font-mono text-[10px] text-amber-900">
                    01_bia-chinh
                  </code>{' '}
                  kéo thả vào Facebook để giữ đúng vị trí ảnh #1, #2 phía trên.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="flex items-center justify-end pt-3 border-t border-stone-200">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-stone-200 hover:bg-stone-300 text-charcoal-800 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Đóng Cửa Sổ
          </button>
        </div>
      </div>
    </Modal>
  );
}
