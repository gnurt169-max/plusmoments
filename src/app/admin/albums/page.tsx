'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  Loader2,
  Aperture,
  ExternalLink,
  Folder,
  Bot,
  Share2,
  Film,
  LayoutGrid,
  Zap,
  RefreshCw,
  Tag,
  X,
  SearchCheck,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { FacebookPostGeneratorModal, FacebookPostData } from '@/components/admin/FacebookPostGeneratorModal';
import { AlbumCollageStudioModal } from '@/components/admin/AlbumCollageStudioModal';
import { DriveMediaPicker } from '@/components/admin/DriveMediaPicker';
import { SingleImagePicker, MultiImagePicker } from '@/components/admin/ImageFieldPicker';
import { TaxonomySelect } from '@/components/admin/TaxonomySelect';
import { GoogleDriveVideoManager } from '@/components/admin/GoogleDriveVideoManager';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import { formatVND } from '@/lib/utils';

interface PackageOption {
  id: string;
  name: string;
  price: number | string;
  category: string;
  slug: string;
}

interface AlbumItem {
  id: string;
  title: string;
  slug: string;
  subtitle?: string | null;
  concept: string;
  location: string;
  coupleNames: string;
  shootingDate?: string | null;
  description?: string | null;
  coverImage: string;
  videoUrl?: string | null;
  videoLinks?: GoogleDriveVideoItem[] | null;
  featured: boolean;
  orderIndex: number;
  published: boolean;
  views: number;
  metaTitle?: string | null;
  metaDescription?: string | null;
  seoKeywords?: string[] | null;
  seoArticle?: string | null;
  lastIndexedAt?: string | null;
  indexStatus?: string | null;
  packageId?: string | null;
  package?: PackageOption | null;
  media?: { id: string; url: string; altText?: string | null }[];
  createdById?: string | null;
  createdBy?: { id: string; fullName: string; username: string } | null;
  authorName?: string | null;
}

const PRESET_HOT_SEO_KEYWORDS = [
  'chụp ảnh cưới',
  'chụp ảnh cưới cao cấp',
  'chụp ảnh cưới TPHCM',
  'studio chụp ảnh cưới đẹp',
  'chụp ảnh cưới phong cách Hàn Quốc',
  'chụp ảnh cưới cinematic',
  'chụp phóng sự cưới',
  'chụp ảnh cưới áo dài truyền thống',
  'chụp ảnh cưới studio nghệ thuật',
];

export default function AdminAlbumsPage() {
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [packagesList, setPackagesList] = useState<PackageOption[]>([]);
  const [currentUser, setCurrentUser] = useState<{ id: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);
  const [generatingSEO, setGeneratingSEO] = useState(false);
  const [isAutoGeneratingFromImages, setIsAutoGeneratingFromImages] = useState(false);
  const [indexingAlbumId, setIndexingAlbumId] = useState<string | null>(null);
  const [isReindexingAll, setIsReindexingAll] = useState(false);
  const [indexBanner, setIndexBanner] = useState<{
    message: string;
    configured: boolean;
    urlToInspect?: string;
    gscInspectUrl?: string;
    sitemapUrl?: string;
  } | null>(null);
  const [customKeywordInput, setCustomKeywordInput] = useState('');
  const [mediaAltTexts, setMediaAltTexts] = useState<Record<string, string>>({});

  // Facebook Fanpage Post Generator State
  const [isFacebookModalOpen, setIsFacebookModalOpen] = useState(false);
  const [facebookModalData, setFacebookModalData] = useState<FacebookPostData | null>(null);

  // 16:9 Editorial Collage Studio State
  const [isCollageModalOpen, setIsCollageModalOpen] = useState(false);
  const [collageInitialAlbumId, setCollageInitialAlbumId] = useState<string | null>(null);

  const handleOpenCollageStudio = (albumId?: string) => {
    setCollageInitialAlbumId(albumId || null);
    setIsCollageModalOpen(true);
  };

  // Google Drive Media Picker State
  const [isDrivePickerOpen, setIsDrivePickerOpen] = useState(false);
  const [drivePickerMode, setDrivePickerMode] = useState<'single' | 'multiple'>('single');

  // Media Library Folder Picker State
  const [isFolderPickerOpen, setIsFolderPickerOpen] = useState(false);
  const [mediaFolders, setMediaFolders] = useState<
    Array<{
      slug: string;
      name: string;
      imageCount: number;
      formattedSize: string;
      coverImage?: string | null;
    }>
  >([]);
  const [loadingFolders, setLoadingFolders] = useState(false);

  // Full-Folder AI Curation State
  const [isCuratingFolder, setIsCuratingFolder] = useState(false);
  const [curatingStep, setCuratingStep] = useState('');
  const [aiCoverReason, setAiCoverReason] = useState<string | null>(null);
  const [originalMediaUrls, setOriginalMediaUrls] = useState<string[]>([]);
  const [isAiOrdered, setIsAiOrdered] = useState(false);

  const handleOpenFolderPicker = async () => {
    setIsFolderPickerOpen(true);
    setLoadingFolders(true);
    try {
      const res = await fetch('/api/admin/media/folders');
      const data = await res.json();
      if (data.success) {
        setMediaFolders(data.folders || []);
      }
    } catch {
      // Graceful fallback
    } finally {
      setLoadingFolders(false);
    }
  };

  const handleSelectMediaFolder = async (folder: {
    slug: string;
    name: string;
    imageCount: number;
    id?: string;
  }) => {
    try {
      setIsCuratingFolder(true);
      setCuratingStep(`Đang nạp toàn bộ ảnh từ thư mục "${folder.name}"...`);
      setIsFolderPickerOpen(false);

      const folderIdentifier = folder.slug || folder.id || folder.name;
      const res = await fetch(`/api/admin/media/folders/${encodeURIComponent(folderIdentifier)}`);
      const data = await res.json();
      if (!data.success || !data.images || data.images.length === 0) {
        throw new Error(`Thư mục "${folder.name}" chưa có ảnh nào.`);
      }

      const folderImages = data.images;
      const rawUrls: string[] = folderImages.map((img: any) => img.url);
      setOriginalMediaUrls(rawUrls);

      setCuratingStep(`AI đang thẩm định ${folderImages.length} ảnh để chọn ảnh bìa & sắp xếp bố cục...`);

      // Invoke Full-Folder AI Curation Pipeline
      const aiRes = await fetch('/api/admin/ai/auto-generate-from-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'ALBUM',
          folderName: folder.name,
          folderSlug: folder.slug,
          images: folderImages,
        }),
      });

      const aiJson = await aiRes.json();
      if (aiRes.ok && aiJson.success && aiJson.data) {
        const d = aiJson.data;
        const curatedUrls = Array.isArray(d.orderedImages) && d.orderedImages.length > 0
          ? d.orderedImages
          : rawUrls;

        const bestCover = d.bestCoverUrl || curatedUrls[0] || rawUrls[0];
        const reason = d.coverReason || 'Khung hình nổi bật nhất với bố cục cân đối và ánh sáng sang trọng.';

        setFormData((prev) => ({
          ...prev,
          title: prev.title || d.title || folder.name,
          slug: prev.slug || d.slug || folder.slug,
          subtitle: prev.subtitle || d.subtitle || '',
          concept: prev.concept || d.concept || '',
          location: prev.location || d.location || '',
          coupleNames: prev.coupleNames || d.coupleNames || '',
          description: prev.description || d.description || '',
          coverImage: bestCover,
          batchMediaUrls: curatedUrls.join('\n'),
          metaTitle: prev.metaTitle || d.seoTitle || '',
          metaDescription: prev.metaDescription || d.seoDescription || '',
        }));

        setAiCoverReason(reason);
        setIsAiOrdered(true);
        showToast(`AI đã thẩm định ${folderImages.length} ảnh: chọn ảnh bìa đẹp nhất & tối ưu dàn trang Album!`);
      } else {
        // Fallback: load raw folder images
        setFormData((prev) => ({
          ...prev,
          title: prev.title || folder.name,
          slug: prev.slug || folder.slug,
          coverImage: prev.coverImage || rawUrls[0],
          batchMediaUrls: rawUrls.join('\n'),
        }));
        setAiCoverReason(null);
        setIsAiOrdered(false);
        showToast(`Đã nạp toàn bộ ${rawUrls.length} ảnh từ thư mục "${folder.name}" vào Album!`);
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi khi tải ảnh từ thư mục.');
    } finally {
      setIsCuratingFolder(false);
      setCuratingStep('');
    }
  };

  const handleRestoreOriginalOrder = () => {
    if (originalMediaUrls.length === 0) return;
    setFormData((prev) => ({
      ...prev,
      batchMediaUrls: originalMediaUrls.join('\n'),
    }));
    setIsAiOrdered(false);
    showToast('Đã khôi phục thứ tự ảnh gốc từ thư mục!');
  };

  const handleDriveImportSuccess = (urls: string[]) => {
    if (urls.length === 0) return;

    if (drivePickerMode === 'single') {
      setFormData((prev) => ({
        ...prev,
        coverImage: urls[0],
      }));
      setErrorMessage('');
      showToast('Đã đồng bộ ảnh bìa WebP từ Google Drive thành công!');
    } else {
      setFormData((prev) => {
        const existing = prev.batchMediaUrls.trim();
        const combined = existing ? `${existing}\n${urls.join('\n')}` : urls.join('\n');
        return {
          ...prev,
          batchMediaUrls: combined,
        };
      });
      setErrorMessage('');
      showToast(`Đã đồng bộ ${urls.length} ảnh WebP từ Google Drive vào album thành công!`);
    }
  };

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    subtitle: '',
    concept: '',
    location: '',
    coupleNames: '',
    shootingDate: '',
    description: '',
    coverImage: '',
    videoUrl: '',
    videoLinks: [] as GoogleDriveVideoItem[],
    packageId: '',
    featured: false,
    orderIndex: 0,
    published: true,
    metaTitle: '',
    metaDescription: '',
    seoKeywords: [] as string[],
    seoArticle: '',
    batchMediaUrls: '', // One URL per line
  });

  const STANDARD_LOCATIONS = React.useMemo(
    () => [
      'Studio PlusMoments',
      'Lễ Gia Tiên',
      'Sảnh Tiệc Khách Sạn',
      'Tiệc Cưới Ngoài Trời',
      'Ngoại Cảnh TP.HCM',
    ],
    []
  );

  const existingAlbumCategories = React.useMemo(() => {
    return Array.from(
      new Set(
        albums
          .map((a) => (a as any).category?.trim() || a.concept?.trim())
          .filter((c): c is string => Boolean(c))
      )
    );
  }, [albums]);

  const existingAlbumLocations = React.useMemo(() => {
    const fromAlbums = albums
      .map((a) => a.location?.trim())
      .filter((l): l is string => Boolean(l));
    return Array.from(new Set([...STANDARD_LOCATIONS, ...fromAlbums]));
  }, [albums, STANDARD_LOCATIONS]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchAlbums = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/albums');
      const data = await res.json();
      if (data.success) {
        setAlbums(data.albums || []);
      }
    } catch {
      setErrorMessage('Không thể tải danh sách album.');
    } finally {
      setLoading(false);
    }
  };

  const fetchPackages = async () => {
    try {
      const res = await fetch('/api/admin/packages');
      const data = await res.json();
      if (data.success) {
        setPackagesList(data.packages || []);
      }
    } catch {
      // Non-blocking
    }
  };

  useEffect(() => {
    fetchAlbums();
    fetchPackages();
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setCurrentUser({ id: data.user.userId, role: data.user.role });
        }
      })
      .catch(() => {});

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('action') === 'create' || params.get('create') === 'true') {
        openCreateModal();
      }
    }
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setAiCoverReason(null);
    setOriginalMediaUrls([]);
    setIsAiOrdered(false);
    setIsCuratingFolder(false);
    setCuratingStep('');
    setCustomKeywordInput('');
    setMediaAltTexts({});
    setFormData({
      title: '',
      slug: '',
      subtitle: '',
      concept: existingAlbumCategories[0] || '',
      location: '',
      coupleNames: '',
      shootingDate: '',
      description: '',
      coverImage: '',
      videoUrl: '',
      videoLinks: [],
      packageId: '',
      featured: true,
      orderIndex: albums.length + 1,
      published: true,
      metaTitle: '',
      metaDescription: '',
      seoKeywords: ['chụp ảnh cưới cao cấp'],
      seoArticle: '',
      batchMediaUrls: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (album: AlbumItem) => {
    setEditingId(album.id);
    setAiCoverReason(null);
    setOriginalMediaUrls([]);
    setIsAiOrdered(false);
    setIsCuratingFolder(false);
    setCuratingStep('');
    setCustomKeywordInput('');
    const mediaUrlsString = (album.media || []).map((m) => m.url).join('\n');
    const existingAlts: Record<string, string> = {};
    (album.media || []).forEach((m) => {
      if (m.url && m.altText) existingAlts[m.url] = m.altText;
    });
    setMediaAltTexts(existingAlts);
    setFormData({
      title: album.title,
      slug: album.slug,
      subtitle: album.subtitle || '',
      concept: album.concept,
      location: album.location,
      coupleNames: album.coupleNames,
      shootingDate: album.shootingDate ? album.shootingDate.slice(0, 10) : '',
      description: album.description || '',
      coverImage: album.coverImage,
      videoUrl: album.videoUrl || '',
      videoLinks: Array.isArray(album.videoLinks) ? (album.videoLinks as GoogleDriveVideoItem[]) : [],
      packageId: album.packageId || '',
      featured: album.featured,
      orderIndex: album.orderIndex,
      published: album.published,
      metaTitle: album.metaTitle || '',
      metaDescription: album.metaDescription || '',
      seoKeywords: Array.isArray(album.seoKeywords) ? album.seoKeywords : [],
      seoArticle: album.seoArticle || '',
      batchMediaUrls: mediaUrlsString,
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa album "${title}" không?`)) return;

    try {
      const res = await fetch(`/api/admin/albums?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Đã xóa album!');
        fetchAlbums();
      } else {
        alert(data.error || 'Lỗi khi xóa album.');
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi kết nối.');
    }
  };

  const handleToggleFeatured = async (album: AlbumItem) => {
    try {
      const nextFeatured = !album.featured;
      const res = await fetch('/api/admin/albums', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: album.id, featured: nextFeatured }),
      });
      const data = await res.json();
      if (data.success) {
        setAlbums((prev) =>
          prev.map((a) => (a.id === album.id ? { ...a, featured: nextFeatured } : a))
        );
        showToast(
          nextFeatured
            ? `Đã đưa album "${album.title}" lên Nổi Bật Trang Chủ!`
            : `Đã bỏ cờ nổi bật của album "${album.title}".`
        );
      } else {
        alert(data.error || 'Lỗi khi cập nhật trạng thái nổi bật.');
      }
    } catch {
      alert('Lỗi kết nối khi cập nhật.');
    }
  };

  const handleTitleChange = (val: string) => {
    setFormData((prev) => ({
      ...prev,
      title: val,
      // Auto-generate slug if creating new
      slug: !editingId
        ? val
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[đĐ]/g, 'd')
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
        : prev.slug,
    }));
  };

  const handleGenerateAlbumAI = async () => {
    if (!formData.title && !formData.coupleNames) {
      alert('Vui lòng nhập Tên Album hoặc Tên Dâu Rể trước khi gọi Trợ lý AI!');
      return;
    }
    setGeneratingAI(true);
    try {
      const res = await fetch('/api/admin/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskType: 'ALBUM_STORY',
          title: formData.title,
          coupleNames: formData.coupleNames,
          location: formData.location,
          concept: formData.concept,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi tạo câu chuyện với AI.');
      }
      const story = data.result?.story || '';
      setFormData((prev) => ({
        ...prev,
        description: story || prev.description,
      }));
      showToast('Trợ lý AI đã tạo câu chuyện tình yêu cho album!');
    } catch (err: any) {
      alert(err.message || 'Không thể kết nối Hệ thống AI.');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleAutoGenerateFromImages = async () => {
    const urls = formData.batchMediaUrls
      .split('\n')
      .map((u) => u.trim())
      .filter(Boolean);

    if (urls.length === 0 && !formData.coverImage) {
      alert('Vui lòng chọn hoặc tải lên ít nhất 1 ảnh cho Album trước để AI có hình ảnh phân tích!');
      return;
    }

    const allImages = (formData.coverImage ? [formData.coverImage, ...urls] : urls).map((url) => ({ url }));

    try {
      setIsAutoGeneratingFromImages(true);
      setErrorMessage('');
      const res = await fetch('/api/admin/ai/auto-generate-from-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'ALBUM',
          images: allImages,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || data.error || 'Lỗi khi gọi AI phân tích album.');
      }
      const resData = data.data || data;

      const orderedList = Array.isArray(resData.orderedImages) && resData.orderedImages.length > 0
        ? resData.orderedImages
        : null;

      if (orderedList) {
        setOriginalMediaUrls(urls);
        setIsAiOrdered(true);
      }

      if (resData.coverReason) {
        setAiCoverReason(resData.coverReason);
      }

      setFormData((prev) => ({
        ...prev,
        title: resData.title || prev.title,
        slug: resData.slug || prev.slug,
        subtitle: resData.subtitle || prev.subtitle,
        concept: resData.concept || prev.concept,
        location: resData.location || prev.location,
        coupleNames: resData.coupleNames || prev.coupleNames,
        description: resData.description || prev.description,
        coverImage: prev.coverImage || resData.bestCoverUrl || urls[0] || '',
        batchMediaUrls: orderedList ? orderedList.join('\n') : prev.batchMediaUrls,
        metaTitle: resData.seoTitle || prev.metaTitle,
        metaDescription: resData.seoDescription || prev.metaDescription,
      }));

      showToast('⚡ AI đã thẩm định bộ ảnh, tối ưu thứ tự bố cục & hoàn tất thông tin album!');
    } catch (err: any) {
      alert(err.message || 'Lỗi kết nối AI.');
    } finally {
      setIsAutoGeneratingFromImages(false);
    }
  };

  const toggleHotKeyword = (kw: string) => {
    setFormData((prev) => {
      const exists = prev.seoKeywords.some((k) => k.toLowerCase() === kw.toLowerCase());
      return {
        ...prev,
        seoKeywords: exists
          ? prev.seoKeywords.filter((k) => k.toLowerCase() !== kw.toLowerCase())
          : [...prev.seoKeywords, kw],
      };
    });
  };

  const addCustomKeyword = () => {
    const cleaned = customKeywordInput.trim();
    if (!cleaned) return;
    setFormData((prev) => {
      if (prev.seoKeywords.some((k) => k.toLowerCase() === cleaned.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        seoKeywords: [...prev.seoKeywords, cleaned],
      };
    });
    setCustomKeywordInput('');
  };

  const removeSeoKeyword = (kw: string) => {
    setFormData((prev) => ({
      ...prev,
      seoKeywords: prev.seoKeywords.filter((k) => k.toLowerCase() !== kw.toLowerCase()),
    }));
  };

  const handleGenerateSeoAI = async () => {
    if (!formData.title.trim() && !formData.coupleNames.trim()) {
      alert('Vui lòng nhập Tên Album hoặc Tên Dâu Rể trước khi chạy AI viết bài SEO!');
      return;
    }
    const mediaUrls = formData.batchMediaUrls
      .split(/[\n,]/)
      .map((u) => u.trim())
      .filter((u) => u.length > 5);
    const allUrls = mediaUrls.length > 0 ? mediaUrls : formData.coverImage ? [formData.coverImage] : [];

    try {
      setGeneratingSEO(true);
      const res = await fetch('/api/admin/albums/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title,
          coupleNames: formData.coupleNames,
          concept: formData.concept,
          location: formData.location,
          description: formData.description,
          seoKeywords: formData.seoKeywords,
          imageUrls: allUrls,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi tạo nội dung SEO với AI.');
      }
      const resData = data.data;
      if (resData) {
        setFormData((prev) => ({
          ...prev,
          metaTitle: resData.metaTitle || prev.metaTitle,
          metaDescription: resData.metaDescription || prev.metaDescription,
          description: resData.description || prev.description,
          seoArticle: resData.seoArticle || prev.seoArticle,
          seoKeywords:
            Array.isArray(resData.seoKeywords) && resData.seoKeywords.length > 0
              ? resData.seoKeywords
              : prev.seoKeywords,
        }));

        if (Array.isArray(resData.imageAlts) && allUrls.length > 0) {
          const nextAlts: Record<string, string> = {};
          allUrls.forEach((url, idx) => {
            if (resData.imageAlts[idx]) {
              nextAlts[url] = resData.imageAlts[idx];
            }
          });
          setMediaAltTexts(nextAlts);
        }

        const verifiedCount = Array.isArray(resData.verifiedKeywords)
          ? resData.verifiedKeywords.filter((v: any) => v.present).length
          : formData.seoKeywords.length;
        showToast(
          `AI đã tạo trọn bộ SEO + Bài viết 450–600 từ & Alt ảnh (đạt ${verifiedCount}/${
            resData.seoKeywords?.length || 1
          } từ khóa mục tiêu)!`
        );
      }
    } catch (err: any) {
      alert(err.message || 'Không thể kết nối AI SEO.');
    } finally {
      setGeneratingSEO(false);
    }
  };

  const buildGscInspectLink = (urlToInspect?: string) => {
    const resourceId = encodeURIComponent('sc-domain:plusmoments.vn');
    const targetInspectUrl = encodeURIComponent(urlToInspect || 'https://plusmoments.vn');
    return `https://search.google.com/search-console/inspect?resource_id=${resourceId}&id=${targetInspectUrl}&hl=vi`;
  };

  const copyInspectUrlToClipboard = (urlToInspect: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(urlToInspect)
        .then(() => {
          showToast(`📋 Đã copy URL vào bộ nhớ tạm: ${urlToInspect}`);
        })
        .catch(() => {});
    }
  };

  const handleRequestAlbumIndex = async (album: AlbumItem) => {
    const albumPublicUrl = `https://plusmoments.vn/bo-suu-tap/${album.slug}`;
    try {
      setIndexingAlbumId(album.id);
      const res = await fetch('/api/admin/seo/request-index', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ albumId: album.id, slug: album.slug }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể gửi yêu cầu Google Index.');
      }
      setAlbums((prev) =>
        prev.map((a) =>
          a.id === album.id
            ? { ...a, lastIndexedAt: data.lastIndexedAt, indexStatus: data.status }
            : a
        )
      );
      const inspectUrlTarget = data.url || albumPublicUrl;
      setIndexBanner({
        message: data.message,
        configured: Boolean(data.configured),
        urlToInspect: inspectUrlTarget,
        gscInspectUrl: buildGscInspectLink(inspectUrlTarget),
        sitemapUrl: data.sitemapUrl || 'https://plusmoments.vn/sitemap.xml',
      });
      if (!data.configured) {
        copyInspectUrlToClipboard(inspectUrlTarget);
      } else {
        showToast(`⚡ Đã gửi Google Index cho "${album.title}"!`);
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi khi gửi yêu cầu Google Index.');
    } finally {
      setIndexingAlbumId(null);
    }
  };

  const handleReindexAllPages = async () => {
    const homeUrl = 'https://plusmoments.vn';
    try {
      setIsReindexingAll(true);
      const res = await fetch('/api/admin/seo/request-index', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'all' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể Re-Index toàn bộ trang chính.');
      }
      setAlbums((prev) =>
        prev.map((a) =>
          a.published
            ? { ...a, lastIndexedAt: data.lastIndexedAt, indexStatus: data.status }
            : a
        )
      );
      const inspectUrlTarget = data.url || homeUrl;
      setIndexBanner({
        message: data.message,
        configured: Boolean(data.configured),
        urlToInspect: inspectUrlTarget,
        gscInspectUrl: buildGscInspectLink(inspectUrlTarget),
        sitemapUrl: data.sitemapUrl || 'https://plusmoments.vn/sitemap.xml',
      });
      showToast(data.message);
    } catch (err: any) {
      alert(err.message || 'Lỗi khi gửi yêu cầu Re-Index.');
    } finally {
      setIsReindexingAll(false);
    }
  };

  const handleOpenFacebookModalForAlbum = (album: AlbumItem) => {
    setFacebookModalData({
      id: album.id,
      albumId: album.id,
      title: album.title,
      slug: album.slug,
      type: 'ALBUM',
      concept: album.concept,
      coupleNames: album.coupleNames,
      location: album.location,
      summary: album.subtitle || album.description || '',
      description: album.description || '',
      coverImage: album.coverImage,
      images: album.media?.map((m) => m.url) || [],
    });
    setIsFacebookModalOpen(true);
  };

  const handleOpenFacebookModalFromForm = () => {
    const urls = formData.batchMediaUrls
      .split('\n')
      .map((u) => u.trim())
      .filter(Boolean);

    setFacebookModalData({
      title: formData.title || 'Bộ Sưu Tập Cưới Mới',
      slug: formData.slug || '',
      type: 'ALBUM',
      concept: formData.concept,
      coupleNames: formData.coupleNames,
      location: formData.location,
      summary: formData.subtitle || formData.description || '',
      description: formData.description || '',
      coverImage: formData.coverImage,
      images: urls,
    });
    setIsFacebookModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage('');

    try {
      // Split batch URLs by newline or comma
      const mediaUrls = formData.batchMediaUrls
        .split(/[\n,]/)
        .map((u) => u.trim())
        .filter((u) => u.length > 5);

      // Explicitly remove non-schema field batchMediaUrls from payload
      const { batchMediaUrls, shootingDate, packageId, ...cleanFormData } = formData;

      const payload = {
        ...cleanFormData,
        videoUrl: cleanFormData.videoUrl?.trim() || null,
        videoLinks: formData.videoLinks && formData.videoLinks.length > 0 ? formData.videoLinks : null,
        shootingDate: shootingDate.trim() ? shootingDate : null,
        packageId: packageId.trim() ? packageId : null,
        seoKeywords: formData.seoKeywords,
        seoArticle: formData.seoArticle?.trim() || null,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : [formData.coverImage],
        mediaAltTexts: Object.keys(mediaAltTexts).length > 0 ? mediaAltTexts : undefined,
      };

      const url = '/api/admin/albums';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi lưu album.');
      }

      showToast(data.message || 'Lưu album thành công!');
      setIsModalOpen(false);
      fetchAlbums();
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi kết nối máy chủ.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6 relative">
      {toastMessage && (
        <div className="fixed top-24 right-8 z-50 flex items-center gap-2 px-5 py-3 rounded-2xl bg-charcoal-900 text-white text-xs shadow-2xl border border-luxury-500/40 animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium">{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-light text-charcoal-900">
            Quản Lý Bộ Sưu Tập Ảnh Cưới
          </h1>
          <p className="text-xs text-charcoal-500 mt-1">
            Thêm album mới, tải danh sách ảnh chất lượng cao và phân loại concept cho trang Bộ sưu tập.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/seo-index"
            className="px-4 py-2.5 bg-stone-900 hover:bg-[#8C6D46] text-white rounded-xl text-xs uppercase tracking-wider font-semibold flex items-center gap-2 transition-all shadow-xs"
            title="Mở bảng Kiểm Tra Trạng Thái Google Index Toàn Trang (URL Inspection API)"
          >
            <SearchCheck className="w-4 h-4 text-amber-300" />
            <span>Kiểm Tra Google Index</span>
          </Link>

          <button
            type="button"
            onClick={handleReindexAllPages}
            disabled={isReindexingAll}
            className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/90 rounded-xl text-xs uppercase tracking-wider font-semibold flex items-center gap-2 transition-all shadow-xs cursor-pointer disabled:opacity-50"
            title="Xóa cache cũ, làm mới Sitemap.xml và gửi yêu cầu Google Index lại toàn bộ Trang Chủ, Gói Dịch Vụ & Album"
          >
            {isReindexingAll ? (
              <Loader2 className="w-4 h-4 text-emerald-700 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 text-emerald-700" />
            )}
            <span>{isReindexingAll ? 'Đang Re-Index...' : '🔄 Re-Index Toàn Bộ Trang Chính'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCollageStudio()}
            className="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/90 rounded-xl text-xs uppercase tracking-wider font-semibold flex items-center gap-2 transition-all shadow-xs cursor-pointer"
            title="Mở Studio Ghép Ảnh Tạp Chí 16:9"
          >
            <LayoutGrid className="w-4 h-4 text-amber-600" />
            <span>Ghép Ảnh 16:9</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="px-5 py-2.5 bg-luxury-600 hover:bg-luxury-700 active:scale-95 text-white rounded-xl text-xs uppercase tracking-wider font-medium flex items-center gap-2 transition-all shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Album Mới</span>
          </button>
        </div>
      </div>

      {indexBanner && (
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-xs ${
            indexBanner.configured
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
              : 'bg-amber-50/90 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <SearchCheck
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                indexBanner.configured ? 'text-emerald-600' : 'text-amber-600'
              }`}
            />
            <div className="space-y-1">
              <p className="font-medium leading-relaxed">{indexBanner.message}</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={indexBanner.gscInspectUrl || buildGscInspectLink(indexBanner.urlToInspect)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    copyInspectUrlToClipboard(indexBanner.urlToInspect || 'https://plusmoments.vn')
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 font-semibold transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Mở Google Search Console URL Inspection (1-Click)</span>
                </a>
                <a
                  href={indexBanner.sitemapUrl || 'https://plusmoments.vn/sitemap.xml'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 hover:bg-stone-100 font-medium transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Xem Sitemap.xml</span>
                </a>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIndexBanner(null)}
            className="self-end sm:self-center p-1 text-stone-500 hover:text-stone-800 rounded-lg cursor-pointer"
            title="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh] text-charcoal-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-luxury-600" />
          <span className="text-xs">Đang tải danh sách album...</span>
        </div>
      ) : albums.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-stone-200 text-xs text-charcoal-400">
          Chưa có album nào. Hãy bấm "Thêm Album Mới" ở trên để bắt đầu!
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-charcoal-500 uppercase tracking-wider font-semibold border-b border-stone-200">
                <tr>
                  <th className="py-3.5 px-6">Ảnh Bìa & Tên Album</th>
                  <th className="py-3.5 px-6">Concept / Địa Điểm</th>
                  <th className="py-3.5 px-6">Cặp Đôi</th>
                  <th className="py-3.5 px-6">Số Ảnh</th>
                  <th className="py-3.5 px-6">Trang Chủ</th>
                  <th className="py-3.5 px-6">Trạng Thái</th>
                  <th className="py-3.5 px-6 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-charcoal-700">
                {albums.map((album) => (
                  <tr key={album.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="py-4 px-6 flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-lg overflow-hidden bg-stone-100 shrink-0 border border-stone-200">
                        <Image
                          src={album.coverImage}
                          alt={album.title}
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-serif text-sm font-medium text-charcoal-900">
                            {album.title}
                          </p>
                          {(album.videoUrl || (Array.isArray(album.videoLinks) && album.videoLinks.length > 0)) && (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-amber-100 text-amber-800 font-medium px-1.5 py-0.5 rounded-full border border-amber-300">
                              <Film className="w-2.5 h-2.5" /> Video
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-charcoal-400">
                          /bo-suu-tap/{album.slug}
                        </p>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          {Array.isArray(album.seoKeywords) && album.seoKeywords.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-stone-100 text-stone-700 px-1.5 py-0.5 rounded-full border border-stone-200">
                              <Tag className="w-2.5 h-2.5 text-luxury-600" />
                              {album.seoKeywords.length} từ khóa SEO
                            </span>
                          )}
                          {album.indexStatus === 'INDEX_REQUESTED' ? (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded-full border border-emerald-200"
                              title={album.lastIndexedAt ? `Gửi lúc ${new Date(album.lastIndexedAt).toLocaleString('vi-VN')}` : ''}
                            >
                              ⚡ Đã gửi Google Index
                            </span>
                          ) : album.lastIndexedAt ? (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded-full border border-amber-200"
                              title={`Cập nhật Sitemap lúc ${new Date(album.lastIndexedAt).toLocaleString('vi-VN')}`}
                            >
                              ⏳ Đã làm mới Sitemap
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[10px] text-stone-400 mt-0.5">
                          Đăng bởi: <span className="text-stone-600 font-medium">{album.authorName || album.createdBy?.fullName || album.createdBy?.username || 'Hệ Thống'}</span>
                        </p>
                      </div>
                    </td>

                    <td className="py-4 px-6">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-champagne text-luxury-800 mb-0.5">
                        {album.concept}
                      </span>
                      <p className="text-[11px] text-charcoal-500 font-light">
                        {album.location}
                      </p>
                    </td>

                    <td className="py-4 px-6 font-medium text-luxury-700">
                      {album.coupleNames}
                    </td>

                    <td className="py-4 px-6 font-mono text-charcoal-500">
                      {album.media?.length || 1} ảnh
                    </td>

                    <td className="py-4 px-6">
                      <button
                        type="button"
                        onClick={() => handleToggleFeatured(album)}
                        title={album.featured ? 'Bấm để bỏ nổi bật' : 'Bấm để đưa lên Nổi Bật Trang Chủ'}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium transition-all shadow-sm ${
                          album.featured
                            ? 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200'
                            : 'bg-stone-100 text-stone-500 border border-stone-200 hover:bg-stone-200 hover:text-stone-700'
                        }`}
                      >
                        <Aperture
                          className={`w-3 h-3 ${album.featured ? 'text-amber-600 fill-amber-500' : 'text-stone-400'}`}
                        />
                        <span>{album.featured ? 'Nổi Bật' : 'Thường'}</span>
                      </button>
                    </td>

                    <td className="py-4 px-6">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          album.published
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        {album.published ? 'Hiển Thị' : 'Đang Ẩn'}
                      </span>
                    </td>

                    <td className="py-4 px-6 text-right">
                      {(() => {
                        const canEditOrDelete =
                          currentUser?.role === 'SUPER_ADMIN' ||
                          currentUser?.role === 'ADMIN' ||
                          !currentUser ||
                          (album.createdById ? album.createdById === currentUser?.id : true);

                        return (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRequestAlbumIndex(album)}
                              disabled={indexingAlbumId === album.id}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                              title="⚡ Ép Google Index Ngay: xóa cache, cập nhật Sitemap & gọi Google Indexing API cho album này"
                            >
                              {indexingAlbumId === album.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Zap className="w-3.5 h-3.5 fill-emerald-500 text-emerald-600" />
                              )}
                              <span className="hidden xl:inline">Index</span>
                            </button>
                            <a
                              href={buildGscInspectLink(`https://plusmoments.vn/bo-suu-tap/${album.slug}`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                copyInspectUrlToClipboard(`https://plusmoments.vn/bo-suu-tap/${album.slug}`)
                              }
                              className="p-1.5 text-amber-700 hover:text-amber-900 hover:bg-amber-50 rounded-lg transition-colors"
                              title="Mở Google Search Console URL Inspection (1-Click) & tự động copy URL album"
                            >
                              <SearchCheck className="w-4 h-4" />
                            </a>
                            <a
                              href={`/bo-suu-tap/${album.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors"
                              title="Xem trang album"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleOpenFacebookModalForAlbum(album)}
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              title="Tạo bài đăng Fanpage Facebook"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenCollageStudio(album.id)}
                              className="p-1.5 text-amber-600 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                              title="Ghép ảnh tạp chí 16:9 theo album này"
                            >
                              <LayoutGrid className="w-4 h-4" />
                            </button>
                            {canEditOrDelete && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(album)}
                                  className="p-1.5 text-stone-400 hover:text-luxury-600 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                                  title="Chỉnh sửa album"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(album.id, album.title)}
                                  className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                  title="Xóa album"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE / EDIT ALBUM MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maxWidth="max-w-2xl"
        title={editingId ? 'Chỉnh Sửa Album Cưới' : 'Thêm Mới Album Ảnh Cưới'}
        subtitle="Điền thông tin và dán danh sách URL ảnh cưới chất lượng cao (WebP/AVIF)."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl">
              {errorMessage}
            </div>
          )}

          {/* AI ZERO-INPUT ASSISTANT BANNER */}
          <div className="p-4 bg-gradient-to-r from-luxury-50 via-amber-50/70 to-luxury-50 border border-luxury-200/80 rounded-2xl shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-luxury-900 text-luxury-400 flex items-center justify-center shadow-xs shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-charcoal-900 flex items-center gap-1.5">
                    <span>Trợ Lý Khởi Tạo Album AI</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-200/80 text-amber-900 font-bold uppercase tracking-wider">
                      Full-Folder Curation
                    </span>
                  </h4>
                  <p className="text-[11px] text-charcoal-500 font-light">
                    Tự động chấm điểm chọn ảnh bìa đẹp nhất, dàn trang nhịp điệu Masonry và sáng tác câu chuyện tình yêu.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isCuratingFolder || isAutoGeneratingFromImages}
                  onClick={handleOpenFolderPicker}
                  className="px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white text-xs font-semibold rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                  title="Chọn 1 thư mục Media: AI sẽ tự động nạp toàn bộ ảnh, chấm điểm chọn ảnh bìa xuất sắc nhất và sắp xếp lại bố cục Masonry"
                >
                  <Folder className="w-4 h-4 fill-amber-200 text-amber-100" />
                  <span>📁 Chọn Thư Mục & AI Tự Động Dàn Trang</span>
                </button>

                <button
                  type="button"
                  disabled={(!formData.batchMediaUrls.trim() && !formData.coverImage) || isAutoGeneratingFromImages || isCuratingFolder}
                  onClick={handleAutoGenerateFromImages}
                  className="px-3.5 py-2 bg-charcoal-900 hover:bg-charcoal-800 text-white text-xs font-medium rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0 border border-luxury-500/30"
                  title="AI tự động phân tích ảnh hiện có để sinh Tên Album, Slug, Concept, Địa điểm, Câu chuyện tình yêu & SEO"
                >
                  {isAutoGeneratingFromImages ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                      <span>AI Đang Phân Tích...</span>
                    </>
                  ) : (
                    <>
                      <Aperture className="w-3.5 h-3.5 text-amber-300" />
                      <span>⚡ AI Phân Tích Ảnh Đã Chọn</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Curating Progress Indicator */}
            {isCuratingFolder && (
              <div className="flex items-center gap-2.5 px-3.5 py-2 bg-white/90 border border-amber-300/80 rounded-xl text-xs text-amber-950 animate-pulse shadow-2xs">
                <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                <span className="font-medium">{curatingStep || 'AI đang thẩm định toàn bộ ảnh thư mục...'}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                Tên Album <span className="text-luxury-600">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Nhập tên album..."
                className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                Đường Dẫn URL (Slug) <span className="text-luxury-600">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                placeholder="duong-dan-album"
                className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-luxury-400"
              />
            </div>
          </div>

          {/* STANDARDIZED CONCEPT, LOCATION & COUPLE NAMES */}
          <div className="space-y-4 bg-stone-50/70 p-4 rounded-2xl border border-stone-200/70">
            {/* ROW 1: ĐỊA ĐIỂM CHỤP (LOCATION) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs uppercase tracking-wider text-charcoal-700 font-semibold">
                  Địa Điểm Chụp <span className="text-luxury-600">*</span>
                </label>
                <span className="text-[11px] text-stone-500 font-light">
                  5 địa điểm chuẩn PlusMoments
                </span>
              </div>

              {/* Quick Select 1-click Pills */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {STANDARD_LOCATIONS.map((loc) => {
                  const isSelected = formData.location.trim().toLowerCase() === loc.toLowerCase();
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, location: loc }))}
                      className={`px-3 py-1 rounded-full text-xs transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? 'bg-amber-900 text-white font-medium shadow-xs ring-1 ring-amber-900'
                          : 'bg-white text-stone-700 hover:bg-amber-50/80 border border-stone-200'
                      }`}
                    >
                      {loc}
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                list="album-locations-datalist"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Chọn nhanh ở trên hoặc tự nhập địa điểm..."
                className="w-full mt-1.5 px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
              />
              <datalist id="album-locations-datalist">
                {existingAlbumLocations.map((loc, idx) => (
                  <option key={idx} value={loc} />
                ))}
              </datalist>
            </div>

            {/* ROW 2: PHONG CÁCH / CONCEPT */}
            <div className="space-y-1.5 pt-3 border-t border-stone-200/60">
              <div className="flex items-center justify-between">
                <label htmlFor="album-concept-input" className="block text-xs uppercase tracking-wider text-charcoal-700 font-semibold">
                  Phong Cách / Concept <span className="text-luxury-600">*</span>
                </label>
                <span className="text-[11px] text-stone-500 font-light">
                  {existingAlbumCategories.length} concept hiện có
                </span>
              </div>

              {/* Quick Select 1-click Pills */}
              {existingAlbumCategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {existingAlbumCategories.map((cat) => {
                    const isSelected = formData.concept.trim().toLowerCase() === cat.toLowerCase();
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setFormData((prev) => ({ ...prev, concept: cat }))}
                        className={`px-3 py-1 rounded-full text-xs transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'bg-charcoal-900 text-white font-medium shadow-xs ring-1 ring-charcoal-900'
                            : 'bg-white text-stone-700 hover:bg-stone-100 border border-stone-200'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              )}

              <input
                id="album-concept-input"
                list="album-categories"
                type="text"
                required
                placeholder="Chọn nhanh ở trên hoặc nhập concept mới..."
                value={formData.concept}
                onChange={(e) => setFormData({ ...formData, concept: e.target.value })}
                className="w-full mt-1.5 px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
              />
              <datalist id="album-categories">
                {existingAlbumCategories.map((cat, idx) => (
                  <option key={idx} value={cat} />
                ))}
              </datalist>
            </div>

            {/* ROW 3: TÊN DÂU RỂ */}
            <div className="pt-3 border-t border-stone-200/60">
              <label className="block text-xs uppercase tracking-wider text-charcoal-700 mb-1 font-semibold">
                Tên Dâu Rể
              </label>
              <input
                type="text"
                value={formData.coupleNames}
                onChange={(e) => setFormData({ ...formData, coupleNames: e.target.value })}
                placeholder="Ví dụ: Minh & Phương, Ngọc & Phong..."
                className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
              />
            </div>
          </div>

          {/* LINKED PRICING PACKAGE (CROSS-SELL) */}
          <div className="bg-amber-50/50 p-4 rounded-2xl border border-amber-200/70 space-y-2">
            <label htmlFor="album-linked-package-select" className="block text-xs uppercase tracking-wider text-charcoal-700 font-semibold">
              Gói Dịch Vụ Thực Hiện Album Này (Cross-sell)
            </label>
            <select
              id="album-linked-package-select"
              aria-label="Gói dịch vụ thực hiện album cưới này"
              value={formData.packageId}
              onChange={(e) => setFormData({ ...formData, packageId: e.target.value })}
              className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
            >
              <option value="">[ Không gắn gói dịch vụ ]</option>
              {packagesList.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name} ({formatVND(pkg.price)})
                </option>
              ))}
            </select>
            {formData.packageId && (
              <div className="flex items-center gap-2 pt-1 text-xs text-amber-900 bg-white/90 p-2.5 rounded-xl border border-amber-200/60 shadow-2xs">
                <Aperture className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Đã liên kết:{' '}
                  <strong>
                    {packagesList.find((p) => p.id === formData.packageId)?.name}
                  </strong>{' '}
                  - {formatVND(packagesList.find((p) => p.id === formData.packageId)?.price || 0)}
                </span>
              </div>
            )}
            <p className="text-[11px] text-charcoal-500 font-light">
              Album sẽ hiển thị thẻ giới thiệu gói chụp này ở cuối bộ ảnh ngoài trang công khai.
            </p>
          </div>

          {/* COVER IMAGE PICKER */}
          <div className="space-y-2">
            {aiCoverReason && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50/90 border border-amber-300/80 text-xs text-amber-950 shadow-2xs">
                <Aperture className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-semibold text-amber-900 flex items-center gap-1.5">
                    <span>AI Đề Xuất Bìa Đẹp Nhất:</span>
                  </div>
                  <p className="text-[11px] text-stone-600 font-light leading-relaxed">
                    {aiCoverReason}
                  </p>
                </div>
              </div>
            )}

            <SingleImagePicker
              label="Ảnh Bìa Đại Diện (Cover Image)"
              value={formData.coverImage}
              onChange={(url) => {
                setFormData({ ...formData, coverImage: url });
                if (errorMessage) setErrorMessage('');
              }}
              aspectRatio="portrait"
              required
              modalTitle="Chọn Ảnh Bìa Đại Diện Album"
              helperText="Ảnh bìa hiển thị ngoài trang danh sách và phần đầu album cưới. Bạn có thể chọn lại tấm khác từ Kho Media bất kỳ lúc nào."
            />

            {/* VIDEO HIGHLIGHT URL (CINEMATIC TEASER) */}
            <div className="space-y-1.5 pt-2 border-t border-stone-200/60">
              <label className="text-xs uppercase tracking-wider text-charcoal-600 font-medium flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Film className="w-3.5 h-3.5 text-amber-700" />
                  <span>Video Highlight / Teaser Cưới (YouTube / Vimeo)</span>
                </span>
                <span className="text-[11px] text-stone-600 font-normal">Tùy chọn</span>
              </label>
              <input
                type="url"
                placeholder="https://www.youtube.com/watch?v=... hoặc https://vimeo.com/..."
                value={formData.videoUrl}
                onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono text-stone-800"
              />
              <p className="text-[11px] text-stone-600 font-light">
                Dán link YouTube hoặc Vimeo để hiển thị trình phát Facade 4K điện ảnh trong trang chi tiết album mà không làm chậm tốc độ tải trang.
              </p>
            </div>

            {/* GOOGLE DRIVE VIDEOS */}
            <div className="pt-4 border-t border-stone-200">
              <GoogleDriveVideoManager
                videos={formData.videoLinks || []}
                onChange={(updated) => setFormData({ ...formData, videoLinks: updated })}
              />
            </div>
          </div>

          {/* GALLERY MEDIA PICKER */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs uppercase tracking-wider text-charcoal-600 font-medium">
                Bộ Ảnh Chi Tiết Trong Album
              </label>
              <button
                type="button"
                onClick={handleOpenFolderPicker}
                className="text-[11px] text-amber-800 hover:text-amber-900 font-semibold flex items-center gap-1.5 cursor-pointer bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-300 hover:bg-amber-100 transition-all shadow-2xs"
                title="Gán nhanh toàn bộ ảnh từ 1 thư mục Media có sẵn vào album"
              >
                <Folder className="w-3.5 h-3.5 fill-amber-400 text-amber-600" />
                <span>📁 Nhập Nhanh Toàn Bộ Thư Mục</span>
              </button>
            </div>

            {isAiOrdered && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs">
                <div className="flex items-center gap-2 text-stone-700 font-medium">
                  <Aperture className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Đã tối ưu bố cục Masonry & mạch kể chuyện ({formData.batchMediaUrls.split('\n').filter(Boolean).length} ảnh)</span>
                </div>
                {originalMediaUrls.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreOriginalOrder}
                    className="text-[11px] text-stone-600 hover:text-stone-900 font-medium underline cursor-pointer"
                  >
                    Khôi phục thứ tự gốc
                  </button>
                )}
              </div>
            )}

            <MultiImagePicker
              values={formData.batchMediaUrls.split('\n').map((u) => u.trim()).filter(Boolean)}
              onChange={(urls) => setFormData({ ...formData, batchMediaUrls: urls.join('\n') })}
              modalTitle="Chọn Ảnh Cho Bộ Sưu Tập Album"
              helperText="Tích chọn nhiều ảnh cùng lúc từ Kho Media. Các ảnh sẽ xuất hiện trong album chi tiết theo đúng thứ tự."
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs uppercase tracking-wider text-charcoal-600 font-medium">
                Câu Chuyện Tình Yêu / Lời Đề Từ
              </label>
              <button
                type="button"
                disabled={generatingAI}
                onClick={handleGenerateAlbumAI}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-stone-900 hover:bg-stone-800 text-luxury-300 hover:text-luxury-200 border border-luxury-500/40 text-[11px] font-medium rounded-lg shadow-sm transition-all disabled:opacity-50 cursor-pointer"
              >
                {generatingAI ? <Loader2 className="w-3 h-3 animate-spin" /> : <Bot className="w-3 h-3 text-luxury-400" />}
                <span>{generatingAI ? 'Đang viết...' : 'AI Tạo Câu Chuyện Tình Yêu'}</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder="Nhập lời đề từ hoặc bấm nút AI bên trên để Trợ lý AI sáng tác tự động theo phong cách điện ảnh..."
              className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 leading-relaxed"
            />
          </div>

          {/* HOT SEO KEYWORDS PICKER & RICH SEO EDITORIAL SECTION */}
          <div className="pt-4 border-t border-stone-200 space-y-4">
            {/* 1. HOT KEYWORDS PICKER */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50/60 via-stone-50 to-white border border-amber-200/80 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <label className="text-xs uppercase tracking-wider text-charcoal-800 font-bold flex items-center gap-1.5">
                    <span>🎯 Từ Khóa SEO Mục Tiêu (Hot Keywords)</span>
                  </label>
                  <p className="text-[11px] text-stone-500 font-light mt-0.5">
                    Bấm chọn nhiều từ khóa hot hoặc nhập từ khóa riêng — AI bắt buộc chèn 100% từ khóa đã chọn vào tiêu đề, mô tả, bài viết & alt ảnh.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={generatingSEO}
                  onClick={handleGenerateSeoAI}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-luxury-300 hover:text-luxury-200 border border-luxury-500/40 text-[11px] font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50 cursor-pointer shrink-0"
                  title="Tự động viết Meta Title, Meta Description, Sapo, Bài viết SEO 450-600 từ & Alt ảnh chứa 100% từ khóa đã chọn"
                >
                  {generatingSEO ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-luxury-400" />
                  ) : (
                    <Bot className="w-3.5 h-3.5 text-luxury-400" />
                  )}
                  <span>
                    {generatingSEO ? 'AI Đang Viết Bài SEO...' : 'AI Viết Bài & SEO Theo Key Hot'}
                  </span>
                </button>
              </div>

              {/* Preset Hot Keyword Chips */}
              <div className="flex flex-wrap gap-1.5">
                {PRESET_HOT_SEO_KEYWORDS.map((kw) => {
                  const isSelected = formData.seoKeywords.some(
                    (k) => k.toLowerCase() === kw.toLowerCase()
                  );
                  return (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => toggleHotKeyword(kw)}
                      className={`px-2.5 py-1 rounded-full text-[11px] transition-all cursor-pointer border ${
                        isSelected
                          ? 'bg-charcoal-900 text-amber-200 border-charcoal-900 font-semibold shadow-2xs'
                          : 'bg-white text-stone-700 border-stone-200 hover:border-amber-400 hover:bg-amber-50/70'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '}
                      {kw}
                    </button>
                  );
                })}
              </div>

              {/* Custom Keyword Freeform Input */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customKeywordInput}
                  onChange={(e) => setCustomKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomKeyword();
                    }
                  }}
                  placeholder="Nhập thêm từ khóa riêng theo bộ ảnh (VD: chụp ảnh cưới Đà Lạt, váy cưới tối giản...) rồi nhấn Enter"
                  className="flex-1 px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
                />
                <button
                  type="button"
                  onClick={addCustomKeyword}
                  className="px-3.5 py-2 bg-white hover:bg-stone-100 text-charcoal-800 border border-stone-300 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
                >
                  + Thêm
                </button>
              </div>

              {/* Selected Keywords List + Coverage Indicator */}
              {formData.seoKeywords.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-stone-500">
                    Từ khóa đang áp dụng ({formData.seoKeywords.length}):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {formData.seoKeywords.map((kw, idx) => {
                      const combinedContent = `${formData.metaTitle} ${formData.metaDescription} ${formData.description} ${formData.seoArticle}`.toLowerCase();
                      const isCovered = combinedContent.includes(kw.toLowerCase());
                      return (
                        <span
                          key={`${kw}-${idx}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                            isCovered
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                              : 'bg-amber-50 text-amber-950 border-amber-200'
                          }`}
                          title={
                            isCovered
                              ? 'Từ khóa đã xuất hiện trong nội dung SEO của album'
                              : 'Chưa có trong bài viết — bấm "AI Viết Bài & SEO Theo Key Hot" để AI tự lồng ghép'
                          }
                        >
                          <span>{isCovered ? '✓' : '•'} {kw}</span>
                          {idx === 0 && (
                            <span className="text-[9px] uppercase font-bold px-1 rounded bg-charcoal-900 text-amber-200">
                              Chính
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeSeoKeyword(kw)}
                            className="hover:text-red-600 cursor-pointer"
                            aria-label={`Xóa từ khóa ${kw}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 2. META TITLE & META DESCRIPTION */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] uppercase tracking-wider text-charcoal-500 font-medium">
                    SEO Meta Title
                  </label>
                  <span className={`text-[10px] font-mono ${formData.metaTitle.length > 60 ? 'text-red-500 font-bold' : 'text-stone-400'}`}>
                    {formData.metaTitle.length}/60 ký tự
                  </span>
                </div>
                <input
                  type="text"
                  value={formData.metaTitle}
                  onChange={(e) => setFormData({ ...formData, metaTitle: e.target.value })}
                  placeholder="Tiêu đề hiển thị trên Google Search (< 60 ký tự)..."
                  className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-luxury-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] uppercase tracking-wider text-charcoal-500 font-medium">
                    SEO Meta Description
                  </label>
                  <span className={`text-[10px] font-mono ${formData.metaDescription.length > 160 ? 'text-red-500 font-bold' : 'text-stone-400'}`}>
                    {formData.metaDescription.length}/160 ký tự
                  </span>
                </div>
                <input
                  type="text"
                  value={formData.metaDescription}
                  onChange={(e) =>
                    setFormData({ ...formData, metaDescription: e.target.value })
                  }
                  placeholder="Mô tả tóm tắt 145–160 ký tự hiển thị dưới link Google..."
                  className="w-full px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-luxury-400"
                />
              </div>
            </div>

            {/* 3. RICH SEO EDITORIAL ARTICLE (400-600 WORDS WITH ## H2) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs uppercase tracking-wider text-charcoal-700 font-semibold">
                  Bài Viết Editorial Chuẩn SEO Trên Trang Chi Tiết Album (400–600 từ, hỗ trợ ## H2)
                </label>
                <span className="text-[10px] font-mono text-stone-500">
                  {formData.seoArticle.trim()
                    ? `${formData.seoArticle.trim().split(/\s+/).length} từ`
                    : '0 từ'}
                </span>
              </div>
              <textarea
                rows={7}
                value={formData.seoArticle}
                onChange={(e) => setFormData({ ...formData, seoArticle: e.target.value })}
                placeholder={`## Cảm Hứng Concept & Câu Chuyện Tình Yêu\nNội dung tạp chí phân tích concept, ánh sáng, trang phục cưới và trải nghiệm thực hiện bộ ảnh tại PlusMoments Studio...`}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 leading-relaxed font-sans"
              />
              {Object.keys(mediaAltTexts).length > 0 && (
                <p className="text-[11px] text-emerald-700 font-medium">
                  ✓ Đã tự động chuẩn bị thẻ Alt SEO chứa từ khóa & tên cặp đôi cho {Object.keys(mediaAltTexts).length} ảnh trong bộ sưu tập.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3">
            <label className={`flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
              formData.featured 
                ? 'bg-amber-50/90 border-amber-300 text-amber-950 ring-1 ring-amber-300/60' 
                : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
            }`}>
              <input
                type="checkbox"
                checked={formData.featured}
                onChange={(e) =>
                  setFormData({ ...formData, featured: e.target.checked })
                }
                className="w-4 h-4 text-luxury-600 accent-luxury-600 rounded cursor-pointer"
              />
              <span className="text-xs font-medium flex items-center gap-1.5">
                <Aperture className={`w-3.5 h-3.5 ${formData.featured ? 'text-amber-600 fill-amber-500' : 'text-stone-400'}`} />
                Đưa lên Bộ Sưu Tập Nổi Bật Trang Chủ (Featured on Homepage)
              </span>
            </label>

            <label className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border transition-all cursor-pointer ${
              formData.published 
                ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950' 
                : 'bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100'
            }`}>
              <input
                type="checkbox"
                checked={formData.published}
                onChange={(e) =>
                  setFormData({ ...formData, published: e.target.checked })
                }
                className="w-4 h-4 text-emerald-600 accent-emerald-600 rounded cursor-pointer"
              />
              <span className="text-xs font-medium">Xuất bản công khai</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-200">
            <button
              type="button"
              onClick={handleOpenFacebookModalFromForm}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
              title="Soạn nội dung và bố cục hình ảnh để đăng Fanpage Facebook"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-200" />
              <span>📱 Tạo bài đăng Facebook</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 text-xs font-medium text-charcoal-600 hover:bg-stone-100 rounded-xl"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-charcoal-900 hover:bg-charcoal-800 text-white rounded-xl text-xs uppercase tracking-wider font-medium flex items-center gap-2 shadow disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang Lưu Album...</span>
                  </>
                ) : (
                  <span>{editingId ? 'Cập Nhật Album' : 'Tạo Album Mới'}</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* MEDIA LIBRARY FOLDER PICKER MODAL */}
      <Modal
        isOpen={isFolderPickerOpen}
        onClose={() => setIsFolderPickerOpen(false)}
        maxWidth="max-w-2xl"
        title="Chọn Thư Mục Trong Kho Media Để Gán Vào Album"
        subtitle="Toàn bộ hình ảnh trong thư mục được chọn sẽ tự động được gán vào danh sách ảnh album"
      >
        <div className="space-y-4 pt-2">
          {loadingFolders ? (
            <div className="py-12 text-center text-charcoal-400 space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-luxury-600 mx-auto" />
              <p className="text-xs">Đang tải danh sách thư mục media...</p>
            </div>
          ) : mediaFolders.length === 0 ? (
            <div className="py-10 text-center border-2 border-dashed border-stone-200 rounded-2xl p-6 space-y-3">
              <Folder className="w-10 h-10 fill-amber-100 text-amber-400 mx-auto" />
              <div className="space-y-1">
                <h4 className="font-serif text-sm font-semibold text-charcoal-900">
                  Chưa có thư mục album nào trong Kho Media
                </h4>
                <p className="text-xs text-stone-500">
                  Bạn có thể vào trang "Kho Lưu Trữ Media" để tạo thư mục hoặc dùng nút "Import Từ Google Drive" để tải cả thư mục về máy chủ.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[50vh] overflow-y-auto pr-1">
              {mediaFolders.map((folder) => (
                <div
                  key={folder.slug}
                  onClick={() => handleSelectMediaFolder(folder)}
                  className="p-3.5 rounded-2xl border border-stone-200 hover:border-luxury-500 hover:bg-luxury-50/50 hover:shadow-md transition-all cursor-pointer flex items-center gap-3.5 group"
                >
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                    {folder.coverImage ? (
                      <img
                        src={folder.coverImage}
                        alt={folder.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <Folder className="w-6 h-6 fill-amber-200 text-amber-500" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="font-serif text-xs font-semibold text-charcoal-900 group-hover:text-luxury-800 truncate">
                      {folder.name}
                    </h4>
                    <p className="text-[11px] text-stone-500 font-mono mt-0.5">
                      {folder.imageCount} ảnh WebP • {folder.formattedSize}
                    </p>
                    <span className="text-[10px] text-luxury-700 font-medium group-hover:underline mt-1 inline-block">
                      Chọn thư mục này →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsFolderPickerOpen(false)}
              className="px-4 py-2 rounded-xl border border-stone-200 text-charcoal-600 text-xs font-medium hover:bg-stone-100 transition-colors cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </Modal>

      {/* GOOGLE DRIVE MEDIA PICKER MODAL */}
      <DriveMediaPicker
        isOpen={isDrivePickerOpen}
        onClose={() => setIsDrivePickerOpen(false)}
        onSuccess={handleDriveImportSuccess}
        mode={drivePickerMode}
        title={
          drivePickerMode === 'single'
            ? 'Chọn 01 Ảnh Bìa Đại Diện Album Từ Google Drive'
            : 'Chọn Bộ Ảnh Chi Tiết Album Từ Google Drive'
        }
      />

      {/* FACEBOOK POST GENERATOR MODAL */}
      {facebookModalData && (
        <FacebookPostGeneratorModal
          isOpen={isFacebookModalOpen}
          onClose={() => setIsFacebookModalOpen(false)}
          data={facebookModalData}
        />
      )}

      {/* 16:9 EDITORIAL COLLAGE STUDIO MODAL */}
      <AlbumCollageStudioModal
        isOpen={isCollageModalOpen}
        onClose={() => setIsCollageModalOpen(false)}
        initialAlbumId={collageInitialAlbumId}
      />
    </div>
  );
}

