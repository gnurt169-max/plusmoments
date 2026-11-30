'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Check,
  X,
  Image as ImageIcon,
  Bot,
  BookOpen,
  Images,
  Share2,
  Film,
  Upload,
  FolderOpen,
  MoveUp,
  MoveDown,
  LayoutGrid,
  Eye,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Star,
  GripVertical,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { DriveMediaPicker } from '@/components/admin/DriveMediaPicker';
import { MediaLibraryPickerModal } from '@/components/admin/MediaLibraryPickerModal';
import { MultiImagePicker } from '@/components/admin/ImageFieldPicker';
import { PricingFaqManager } from '@/components/admin/PricingFaqManager';
import { PackageAddonManager } from '@/components/admin/PackageAddonManager';
import { FacebookPostGeneratorModal, FacebookPostData } from '@/components/admin/FacebookPostGeneratorModal';
import { GoogleDriveVideoManager } from '@/components/admin/GoogleDriveVideoManager';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';

export interface LinkedAlbumItem {
  id: string;
  title: string;
  slug: string;
  coverImage?: string;
  concept?: string;
  location?: string;
  packageId?: string | null;
  published?: boolean;
}

export interface LinkedBlogItem {
  id: string;
  title: string;
  slug: string;
  coverImage?: string;
  category?: string;
  packageId?: string | null;
}

export interface CuratedPhotoItem {
  url: string;
  role: string;
  order: number;
}

interface PackageItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  subtitle?: string | null;
  price: number | string;
  originalPrice?: number | string | null;
  unit: string;
  coverImage?: string;
  demoImages?: string | null;
  galleryLayout?: string | null;
  highlightPoints?: string | null;
  isPopular: boolean;
  isFeatured: boolean;
  orderIndex: number;
  published: boolean;
  inclusions: string;
  deliverables?: string | null;
  videoLinks?: GoogleDriveVideoItem[] | null;
  albums?: LinkedAlbumItem[];
  blogPosts?: LinkedBlogItem[];
}

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);
  const [generatingHighlightsAI, setGeneratingHighlightsAI] = useState(false);
  const [curatingAI, setCuratingAI] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(true);

  // Available Albums for Package linking
  const [availableAlbums, setAvailableAlbums] = useState<LinkedAlbumItem[]>([]);
  const [albumSearchTerm, setAlbumSearchTerm] = useState('');

  // Available Blog Posts for Package linking
  const [availableBlogPosts, setAvailableBlogPosts] = useState<LinkedBlogItem[]>([]);
  const [blogSearchTerm, setBlogSearchTerm] = useState('');

  // Media Pickers
  const [isCoverMediaModalOpen, setIsCoverMediaModalOpen] = useState(false);
  const coverFileInputRef = useRef<HTMLInputElement>(null);

  // Google Drive Media Picker Modal State
  const [isDrivePickerOpen, setIsDrivePickerOpen] = useState(false);
  const [drivePickerMode, setDrivePickerMode] = useState<'single' | 'multiple'>('single');

  // Facebook Fanpage Post Generator State
  const [isFacebookModalOpen, setIsFacebookModalOpen] = useState(false);
  const [facebookModalData, setFacebookModalData] = useState<FacebookPostData | null>(null);

  // Drag & Drop state for demo photos
  const [draggedPhotoIndex, setDraggedPhotoIndex] = useState<number | null>(null);
  const [dragOverPhotoIndex, setDragOverPhotoIndex] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    slug: '',
    category: '',
    subtitle: '',
    price: 0 as string | number,
    originalPrice: '' as string | number,
    unit: 'trọn gói',
    coverImage: '',
    galleryLayout: 'editorial-masonry', // 'editorial-masonry' | 'magazine-grid' | 'cinematic-showcase'
    highlightPointsList: [] as string[],
    demoImagesText: '',
    isPopular: false,
    isFeatured: false,
    orderIndex: 0,
    published: true,
    inclusionsList: [] as string[],
    deliverables: '',
    videoLinks: [] as GoogleDriveVideoItem[],
    albumIds: [] as string[],
    blogPostIds: [] as string[],
  });

  const existingCategories = React.useMemo(() => {
    return Array.from(
      new Set(
        packages
          .map((p) => p.category?.trim())
          .filter((c): c is string => Boolean(c))
      )
    );
  }, [packages]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchPackages = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/packages');
      const data = await res.json();
      if (data.success) {
        setPackages(data.packages || []);
      }
    } catch {
      setErrorMessage('Không thể tải danh sách gói dịch vụ.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAlbums = async () => {
    try {
      const res = await fetch('/api/admin/albums');
      const data = await res.json();
      if (data?.success && Array.isArray(data.albums)) {
        setAvailableAlbums(
          data.albums.map((a: any) => ({
            id: a.id,
            title: a.title,
            slug: a.slug,
            coverImage: a.coverImage,
            concept: a.concept,
            location: a.location,
            packageId: a.packageId,
            published: a.published,
          }))
        );
      }
    } catch (err) {
      console.warn('Failed to load albums for package linking:', err);
    }
  };

  const fetchBlogPosts = async () => {
    try {
      const res = await fetch('/api/admin/blog');
      const data = await res.json();
      if (data?.success && Array.isArray(data.posts)) {
        setAvailableBlogPosts(
          data.posts.map((p: any) => ({
            id: p.id,
            title: p.title,
            slug: p.slug,
            coverImage: p.coverImage,
            category: p.category,
            packageId: p.packageId,
          }))
        );
      }
    } catch (err) {
      console.warn('Failed to load blog posts for package linking:', err);
    }
  };

  useEffect(() => {
    fetchPackages();
    fetchAlbums();
    fetchBlogPosts();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setAlbumSearchTerm('');
    setBlogSearchTerm('');
    setFormData({
      name: '',
      slug: '',
      category: existingCategories[0] || 'Dịch Vụ Cưới',
      subtitle: '',
      price: 0,
      originalPrice: '',
      unit: 'trọn gói',
      coverImage: '',
      galleryLayout: 'editorial-masonry',
      highlightPointsList: [],
      demoImagesText: '',
      isPopular: false,
      isFeatured: false,
      orderIndex: packages.length + 1,
      published: true,
      inclusionsList: [],
      deliverables: '',
      videoLinks: [],
      albumIds: [],
      blogPostIds: [],
    });
    setShowLivePreview(true);
    setIsModalOpen(true);
  };

  const openEditModal = (pkg: PackageItem) => {
    setEditingId(pkg.id);
    setAlbumSearchTerm('');
    setBlogSearchTerm('');

    let parsedInclusions: string[] = [];
    try {
      parsedInclusions = JSON.parse(pkg.inclusions || '[]');
      if (!Array.isArray(parsedInclusions)) parsedInclusions = [];
    } catch {
      parsedInclusions = pkg.inclusions ? [pkg.inclusions] : [];
    }

    let parsedHighlights: string[] = [];
    try {
      parsedHighlights = JSON.parse(pkg.highlightPoints || '[]');
      if (!Array.isArray(parsedHighlights)) parsedHighlights = [];
    } catch {
      parsedHighlights = pkg.highlightPoints ? [pkg.highlightPoints] : [];
    }

    let parsedDemoImages: string[] = [];
    try {
      parsedDemoImages = JSON.parse(pkg.demoImages || '[]');
      if (!Array.isArray(parsedDemoImages)) parsedDemoImages = [];
    } catch {
      parsedDemoImages = pkg.demoImages ? [pkg.demoImages] : [];
    }

    const linkedAlbumIds = Array.isArray(pkg.albums) && pkg.albums.length > 0
      ? pkg.albums.map((a) => a.id)
      : availableAlbums.filter((a) => a.packageId === pkg.id).map((a) => a.id);

    const linkedPostIds = Array.isArray(pkg.blogPosts) && pkg.blogPosts.length > 0
      ? pkg.blogPosts.map((b) => b.id)
      : availableBlogPosts.filter((b) => b.packageId === pkg.id).map((b) => b.id);

    setFormData({
      name: pkg.name,
      slug: pkg.slug,
      category: pkg.category,
      subtitle: pkg.subtitle || '',
      price: 0,
      originalPrice: '',
      unit: pkg.unit || 'trọn gói',
      coverImage: pkg.coverImage || '',
      galleryLayout: pkg.galleryLayout || 'editorial-masonry',
      highlightPointsList: parsedHighlights,
      demoImagesText: parsedDemoImages.join('\n'),
      isPopular: pkg.isPopular,
      isFeatured: pkg.isFeatured,
      orderIndex: pkg.orderIndex,
      published: pkg.published,
      inclusionsList: parsedInclusions,
      deliverables: pkg.deliverables || '',
      videoLinks: Array.isArray(pkg.videoLinks) ? pkg.videoLinks : [],
      albumIds: linkedAlbumIds,
      blogPostIds: linkedPostIds,
    });
    setShowLivePreview(true);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa gói dịch vụ "${name}" không?`)) return;

    try {
      const res = await fetch(`/api/admin/packages?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Đã xóa gói dịch vụ!');
        fetchPackages();
      } else {
        alert(data.error || 'Lỗi khi xóa.');
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi kết nối.');
    }
  };

  const handleNameChange = (val: string) => {
    setFormData((prev) => ({
      ...prev,
      name: val,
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

  const handleAddInclusion = () => {
    setFormData({
      ...formData,
      inclusionsList: [...formData.inclusionsList, ''],
    });
  };

  const handleRemoveInclusion = (idx: number) => {
    setFormData({
      ...formData,
      inclusionsList: formData.inclusionsList.filter((_, i) => i !== idx),
    });
  };

  const handleInclusionChange = (idx: number, val: string) => {
    const updated = [...formData.inclusionsList];
    updated[idx] = val;
    setFormData({ ...formData, inclusionsList: updated });
  };

  const handleAddHighlight = () => {
    if (formData.highlightPointsList.length >= 3) return;
    setFormData({
      ...formData,
      highlightPointsList: [...formData.highlightPointsList, ''],
    });
  };

  const handleRemoveHighlight = (idx: number) => {
    setFormData({
      ...formData,
      highlightPointsList: formData.highlightPointsList.filter((_, i) => i !== idx),
    });
  };

  const handleHighlightChange = (idx: number, val: string) => {
    const updated = [...formData.highlightPointsList];
    updated[idx] = val;
    setFormData({ ...formData, highlightPointsList: updated });
  };

  // Direct Upload Cover Photo
  const handleCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      setUploadingCover(true);
      const fd = new FormData();
      fd.append('file', file);

      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Tải ảnh bìa lên thất bại.');
      }
      setFormData((prev) => ({ ...prev, coverImage: data.file?.url || data.url }));
      showToast('Đã tải ảnh bìa mới thành công!');
    } catch (err: any) {
      alert(err.message || 'Lỗi khi tải ảnh bìa.');
    } finally {
      setUploadingCover(false);
    }
  };

  // Google Drive Modal Success
  const handleDriveImportSuccess = (urls: string[]) => {
    if (urls.length === 0) return;

    if (drivePickerMode === 'single') {
      setFormData((prev) => ({
        ...prev,
        coverImage: urls[0],
      }));
      setErrorMessage('');
      showToast('Đã chọn ảnh bìa từ Google Drive thành công!');
    } else {
      setFormData((prev) => {
        const existing = prev.demoImagesText.trim();
        const combined = existing ? `${existing}\n${urls.join('\n')}` : urls.join('\n');
        return {
          ...prev,
          demoImagesText: combined,
        };
      });
      setErrorMessage('');
      showToast(`Đã đồng bộ ${urls.length} ảnh demo từ Google Drive thành công!`);
    }
  };

  // AI Content Assistant
  const handleGeneratePackageAI = async () => {
    if (!formData.name) {
      alert('Vui lòng nhập Tên Gói Dịch Vụ trước khi dùng AI!');
      return;
    }
    setGeneratingAI(true);
    try {
      const res = await fetch('/api/admin/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskType: 'PACKAGE_HIGHLIGHTS',
          packageName: formData.name,
          category: formData.category,
          inclusions: formData.inclusionsList.join(', '),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi tạo nội dung với Gemini.');
      }
      const r = data.result;
      setFormData((prev) => ({
        ...prev,
        subtitle: r.subtitle || prev.subtitle,
        highlightPointsList:
          r.highlightPoints && Array.isArray(r.highlightPoints) && r.highlightPoints.length > 0
            ? r.highlightPoints
            : prev.highlightPointsList,
        deliverables: r.deliverables || prev.deliverables,
      }));
      showToast('✨ Gemini AI đã gợi ý điểm nhấn và mô tả cho gói dịch vụ!');
    } catch (err: any) {
      alert(err.message || 'Không thể kết nối Gemini AI.');
    } finally {
      setGeneratingAI(false);
    }
  };

  // Quick AI: Rewrite 3 Highlights into Luxury Experience Language
  const handleRewriteHighlightsAI = async () => {
    if (!formData.name && formData.inclusionsList.length === 0) {
      alert('Vui lòng nhập Tên Gói Dịch Vụ hoặc Danh sách Quyền lợi trước khi dùng AI!');
      return;
    }
    setGeneratingHighlightsAI(true);
    try {
      const res = await fetch('/api/admin/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskType: 'PACKAGE_LUXURY_HIGHLIGHTS',
          name: formData.name,
          category: formData.category,
          inclusions: formData.inclusionsList.join(', '),
          currentHighlights: formData.highlightPointsList.join(', '),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi tạo điểm nhấn với AI.');
      }
      const points = data.result?.highlightPoints;
      if (Array.isArray(points) && points.length > 0) {
        setFormData((prev) => ({
          ...prev,
          highlightPointsList: points.slice(0, 3).map((p: any) => String(p).trim()),
        }));
        showToast('✨ AI đã viết lại 3 điểm nhấn trải nghiệm chuẩn Luxury!');
      }
    } catch (err: any) {
      alert(err.message || 'Không thể kết nối AI gợi ý điểm nhấn.');
    } finally {
      setGeneratingHighlightsAI(false);
    }
  };

  // AI Photo Ordering & Gallery Layout Curation
  const handleCuratePhotosAI = async () => {
    const rawDemoUrls = formData.demoImagesText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/') || s.startsWith('data:image/'));

    setCuratingAI(true);
    try {
      const res = await fetch('/api/admin/packages/ai-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          category: formData.category,
          subtitle: formData.subtitle,
          inclusions: formData.inclusionsList.join(', '),
          currentCoverImage: formData.coverImage,
          demoImages: rawDemoUrls,
          albumIds: formData.albumIds,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi gọi AI tối ưu bộ ảnh.');
      }

      const orderedList = Array.isArray(data.orderedDemoImages) && data.orderedDemoImages.length > 0
        ? data.orderedDemoImages
        : rawDemoUrls;

      const finalCover = data.recommendedCoverUrl || orderedList[0] || formData.coverImage;

      setFormData((prev) => ({
        ...prev,
        coverImage: finalCover,
        demoImagesText: orderedList.join('\n'),
        galleryLayout: data.galleryLayout || prev.galleryLayout,
      }));

      // Luôn mở rộng khối xem trước layout
      setShowLivePreview(true);

      const autoMsg = data.autoFetchedFromDb
        ? `✨ AI đã tự động tuyển chọn ${orderedList.length} ảnh xuất sắc từ Kho Media & Album, đặt ảnh bìa tại #1 và chọn layout!`
        : `✨ AI đã sắp xếp tối ưu toàn bộ ${orderedList.length} ảnh của bạn (đặt ảnh bìa tại #1, xen kẽ đa dạng khung hình) & đề xuất layout ${
            data.galleryLayout === 'magazine-grid'
              ? 'Lưới Tạp Chí'
              : data.galleryLayout === 'cinematic-showcase'
              ? 'Điện Ảnh'
              : 'Editorial Masonry'
          }!`;

      showToast(autoMsg);
    } catch (err: any) {
      alert(err.message || 'Không thể kết nối AI tối ưu bộ ảnh.');
    } finally {
      setCuratingAI(false);
    }
  };

  // Reorder Demo Photo via Drag and Drop
  const handleDropPhoto = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    const urls = formData.demoImagesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (fromIndex < 0 || fromIndex >= urls.length || toIndex < 0 || toIndex >= urls.length) return;

    const reordered = [...urls];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    // Đồng bộ ảnh bìa nếu vị trí #1 thay đổi
    const newCover = (toIndex === 0 || fromIndex === 0) ? reordered[0] : (formData.coverImage || reordered[0]);

    setFormData((prev) => ({
      ...prev,
      coverImage: newCover,
      demoImagesText: reordered.join('\n'),
    }));
  };

  // Move Demo Photo Left / Right Manually
  const handleMoveDemoPhoto = (idx: number, direction: 'prev' | 'next') => {
    const urls = formData.demoImagesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= urls.length) return;

    const reordered = [...urls];
    const temp = reordered[idx];
    reordered[idx] = reordered[targetIdx];
    reordered[targetIdx] = temp;

    // Đồng bộ ảnh bìa nếu vị trí #1 thay đổi
    const newCover = (targetIdx === 0 || idx === 0) ? reordered[0] : (formData.coverImage || reordered[0]);

    setFormData((prev) => ({
      ...prev,
      coverImage: newCover,
      demoImagesText: reordered.join('\n'),
    }));
  };

  // Quick Action: Put as Cover Photo (#1)
  const handleSetAsCover = (url: string) => {
    const urls = formData.demoImagesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const filtered = urls.filter((u) => u !== url);
    const reordered = [url, ...filtered];
    setFormData((prev) => ({
      ...prev,
      coverImage: url,
      demoImagesText: reordered.join('\n'),
    }));
    showToast('Đã đưa ảnh lên vị trí #1 và đặt làm Ảnh Bìa Chính (4:5)!');
  };

  // Quick Action: Delete Photo from Demo
  const handleDeleteDemoPhoto = (idx: number) => {
    const urls = formData.demoImagesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const deletedUrl = urls[idx];
    const remaining = urls.filter((_, i) => i !== idx);
    const newCover = formData.coverImage === deletedUrl ? (remaining[0] || '') : formData.coverImage;
    setFormData((prev) => ({
      ...prev,
      coverImage: newCover,
      demoImagesText: remaining.join('\n'),
    }));
    showToast('Đã xóa ảnh khỏi danh sách demo.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage('');

    try {
      const parsedDemoUrls = formData.demoImagesText
        .split('\n')
        .map((s) => s.trim())
        .filter((s) => s.length > 0);

      const payload = {
        name: formData.name,
        slug: formData.slug,
        category: formData.category,
        subtitle: formData.subtitle,
        price: 0,
        originalPrice: null,
        unit: formData.unit,
        coverImage: formData.coverImage,
        galleryLayout: formData.galleryLayout || 'editorial-masonry',
        highlightPoints: formData.highlightPointsList.slice(0, 3).filter((x) => x.trim().length > 0),
        demoImages: parsedDemoUrls,
        isPopular: formData.isPopular,
        isFeatured: formData.isFeatured,
        orderIndex: Number(formData.orderIndex),
        published: formData.published,
        inclusions: formData.inclusionsList.filter((x) => x.trim().length > 0),
        deliverables: formData.deliverables,
        videoLinks: formData.videoLinks,
        albumIds: formData.albumIds,
        blogPostIds: formData.blogPostIds,
      };

      const url = '/api/admin/packages';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi lưu gói dịch vụ.');
      }

      showToast(data.message || 'Lưu gói dịch vụ thành công!');
      setIsModalOpen(false);
      fetchPackages();
      fetchBlogPosts();
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi kết nối.');
    } finally {
      setSubmitting(false);
    }
  };

  // Preview parsed demo images in modal
  const parsedDemoImageUrls = formData.demoImagesText
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/uploads/'));

  // Open Facebook Post Generator for a Package (from table row)
  const handleOpenFacebookModalForPackage = (pkg: PackageItem) => {
    let parsedDemoImages: string[] = [];
    try {
      parsedDemoImages = JSON.parse(pkg.demoImages || '[]');
      if (!Array.isArray(parsedDemoImages)) parsedDemoImages = [];
    } catch {
      parsedDemoImages = pkg.demoImages
        ? pkg.demoImages.split('\n').map((s) => s.trim()).filter(Boolean)
        : [];
    }

    let parsedHighlights: string[] = [];
    try {
      parsedHighlights = JSON.parse(pkg.highlightPoints || '[]');
      if (!Array.isArray(parsedHighlights)) parsedHighlights = [];
    } catch {
      parsedHighlights = pkg.highlightPoints ? [pkg.highlightPoints] : [];
    }

    let parsedInclusions: string[] = [];
    try {
      parsedInclusions = JSON.parse(pkg.inclusions || '[]');
      if (!Array.isArray(parsedInclusions)) parsedInclusions = [];
    } catch {
      parsedInclusions = pkg.inclusions ? [pkg.inclusions] : [];
    }

    const linkedFromPkg = Array.isArray(pkg.albums) && pkg.albums.length > 0 ? pkg.albums : [];
    const linkedFromAvailable = availableAlbums.filter((a) => a.packageId === pkg.id);
    const allLinked = linkedFromPkg.length > 0 ? linkedFromPkg : linkedFromAvailable;
    const publishedLinked = allLinked
      .filter((a: any) => a.published !== false && a.title && a.slug)
      .map((a: any) => ({
        title: a.title,
        slug: a.slug,
      }));

    const combinedImages = [
      pkg.coverImage?.trim(),
      ...parsedDemoImages.map((u) => u.trim()),
    ].filter((u): u is string => Boolean(u));

    const uniqueImages = Array.from(new Set(combinedImages));

    setFacebookModalData({
      title: pkg.name,
      slug: pkg.slug,
      type: 'PACKAGE',
      category: pkg.category,
      subtitle: pkg.subtitle || '',
      summary: pkg.subtitle || '',
      price: pkg.price,
      originalPrice: pkg.originalPrice,
      unit: pkg.unit || 'trọn gói',
      highlights: parsedHighlights,
      features: parsedInclusions,
      deliverables: pkg.deliverables || '',
      deliveryTime: pkg.deliverables || '07 - 10 ngày làm việc (trả file gốc trong 24h)',
      coverImage: pkg.coverImage || '',
      images: uniqueImages,
      linkedAlbums: publishedLinked,
    });
    setIsFacebookModalOpen(true);
  };

  // Open Facebook Post Generator from Form (when editing package)
  const handleOpenFacebookModalFromForm = () => {
    if (!editingId) return;
    const currentPkg = packages.find((p) => p.id === editingId);
    if (!currentPkg) return;

    const demoImages = formData.demoImagesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const linkedAlbums = availableAlbums
      .filter((a) => formData.albumIds.includes(a.id) && a.published !== false && a.title && a.slug)
      .map((a) => ({
        title: a.title,
        slug: a.slug,
      }));

    const combinedImages = Array.from(
      new Set([formData.coverImage?.trim(), ...demoImages].filter((u): u is string => Boolean(u)))
    );

    setFacebookModalData({
      title: formData.name || currentPkg.name,
      slug: formData.slug || currentPkg.slug,
      type: 'PACKAGE',
      category: formData.category || currentPkg.category,
      subtitle: formData.subtitle || currentPkg.subtitle || '',
      summary: formData.subtitle || currentPkg.subtitle || '',
      price: 0,
      originalPrice: null,
      unit: formData.unit || currentPkg.unit || 'trọn gói',
      highlights: formData.highlightPointsList.length > 0 ? formData.highlightPointsList : [],
      features: formData.inclusionsList.length > 0 ? formData.inclusionsList : [],
      deliverables: formData.deliverables || currentPkg.deliverables || '',
      deliveryTime: formData.deliverables || currentPkg.deliverables || '07 - 10 ngày làm việc (trả file gốc trong 24h)',
      coverImage: formData.coverImage || currentPkg.coverImage || '',
      images: combinedImages,
      linkedAlbums,
    });
    setIsFacebookModalOpen(true);
  };

  return (
    <div className="space-y-8 relative">
      {toastMessage && (
        <div className="fixed top-24 right-8 z-50 flex items-center gap-2 px-5 py-3 rounded-2xl bg-charcoal-900 text-white text-xs shadow-2xl border border-luxury-500/40 animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium">{toastMessage}</span>
        </div>
      )}

      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-light text-charcoal-900">
            Quản Lý Gói Dịch Vụ Cưới
          </h1>
          <p className="text-xs text-charcoal-500 mt-1">
            Thiết lập ảnh bìa 4:5 sang trọng, bộ ảnh demo thực tế, điều hướng tư vấn chi tiết và cam kết 100% quyền lợi.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-5 py-2.5 bg-luxury-600 hover:bg-luxury-700 active:scale-95 text-white rounded-xl text-xs uppercase tracking-wider font-medium flex items-center gap-2 transition-all shadow-md cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Gói Dịch Vụ Mới</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh] text-charcoal-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-luxury-600" />
          <span className="text-xs">Đang tải danh sách gói dịch vụ...</span>
        </div>
      ) : packages.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-stone-200 text-xs text-charcoal-400">
          Chưa có gói dịch vụ nào. Hãy bấm "Thêm Gói Dịch Vụ Mới" ở trên!
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-charcoal-500 uppercase tracking-wider font-semibold border-b border-stone-200">
                <tr>
                  <th className="py-3.5 px-6">Ảnh Bìa & Tên Gói Dịch Vụ</th>
                  <th className="py-3.5 px-6">Phân Loại</th>
                  <th className="py-3.5 px-6">Chế Độ Báo Giá</th>
                  <th className="py-3.5 px-6">Bố Cục Demo</th>
                  <th className="py-3.5 px-6">Huy Hiệu</th>
                  <th className="py-3.5 px-6">Trạng Thái</th>
                  <th className="py-3.5 px-6 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-charcoal-700">
                {packages.map((pkg) => {
                  let demoCount = 0;
                  try {
                    const parsed = JSON.parse(pkg.demoImages || '[]');
                    demoCount = Array.isArray(parsed) ? parsed.length : 0;
                  } catch {
                    demoCount = 0;
                  }

                  return (
                    <tr key={pkg.id} className="hover:bg-stone-50/70 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="relative w-12 h-15 rounded-lg overflow-hidden bg-stone-100 shrink-0 border border-stone-200 aspect-[4/5]">
                            {pkg.coverImage ? (
                              <img
                                src={pkg.coverImage}
                                alt={pkg.name}
                                className="w-full h-full object-cover object-[50%_20%]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-stone-400">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-serif text-sm font-medium text-charcoal-900">
                              {pkg.name}
                            </p>
                            <p className="text-[11px] text-charcoal-400 line-clamp-1 font-light max-w-xs">
                              {pkg.subtitle || 'Chưa có mô tả ngắn'}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-stone-400 font-mono">
                                {demoCount > 0 ? `${demoCount} ảnh demo thực tế` : 'Chưa có ảnh demo'}
                              </span>
                              {Array.isArray(pkg.albums) && pkg.albums.length > 0 && (
                                <>
                                  <span className="text-stone-300">•</span>
                                  <span className="text-[10px] text-indigo-800 bg-indigo-100/70 px-1.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
                                    <Images className="w-2.5 h-2.5" />
                                    {pkg.albums.length} album
                                  </span>
                                </>
                              )}
                              {Array.isArray(pkg.blogPosts) && pkg.blogPosts.length > 0 && (
                                <>
                                  <span className="text-stone-300">•</span>
                                  <span className="text-[10px] text-amber-800 bg-amber-100/70 px-1.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
                                    <BookOpen className="w-2.5 h-2.5" />
                                    {pkg.blogPosts.length} bài viết
                                  </span>
                                </>
                              )}
                              {Array.isArray(pkg.videoLinks) && pkg.videoLinks.length > 0 && (
                                <>
                                  <span className="text-stone-300">•</span>
                                  <span className="text-[10px] text-rose-800 bg-rose-100/70 px-1.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1">
                                    <Film className="w-2.5 h-2.5" />
                                    {pkg.videoLinks.length} video
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-6">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-champagne text-luxury-800">
                          {pkg.category || 'Chưa phân loại'}
                        </span>
                      </td>

                      <td className="py-4 px-6">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200/80">
                          <Sparkles className="w-3 h-3 text-amber-600" />
                          <span>Liên hệ tư vấn chi tiết</span>
                        </span>
                      </td>

                      <td className="py-4 px-6">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
                          {pkg.galleryLayout === 'magazine-grid'
                            ? 'Lưới Tạp Chí'
                            : pkg.galleryLayout === 'cinematic-showcase'
                            ? 'Điện Ảnh'
                            : 'Editorial Masonry'}
                        </span>
                      </td>

                      <td className="py-4 px-6">
                        {pkg.isPopular ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-luxury-100 text-luxury-800">
                            <Sparkles className="w-2.5 h-2.5" />
                            Phổ Biến Nhất
                          </span>
                        ) : (
                          <span className="text-[10px] text-charcoal-400">Tiêu chuẩn</span>
                        )}
                      </td>

                      <td className="py-4 px-6">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            pkg.published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-100 text-stone-500'
                          }`}
                        >
                          {pkg.published ? 'Hiển Thị' : 'Đang Ẩn'}
                        </span>
                      </td>

                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenFacebookModalForPackage(pkg)}
                            className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Tạo bài đăng Fanpage Facebook cho gói này"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(pkg)}
                            className="p-1.5 text-stone-400 hover:text-luxury-600 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                            title="Chỉnh sửa gói"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(pkg.id, pkg.name)}
                            className="p-1.5 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Xóa gói"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION QUẢN LÝ DỊCH VỤ CỘNG THÊM (ADD-ONS DỰ TOÁN) */}
      <div className="pt-4">
        <PackageAddonManager onSuccessNotification={(msg) => showToast(msg)} />
      </div>

      {/* SECTION QUẢN LÝ CÂU HỎI THƯỜNG GẶP (FAQ) */}
      <div className="pt-2">
        <PricingFaqManager onSuccessNotification={(msg) => showToast(msg)} />
      </div>

      {/* CREATE / EDIT PACKAGE MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maxWidth="max-w-4xl"
        title={editingId ? 'Chỉnh Sửa Gói Dịch Vụ Cưới' : 'Thêm Mới Gói Dịch Vụ Cưới'}
        subtitle="Cấu hình card ảnh 4:5 sang trọng, bộ ảnh demo thực tế, bố cục hiển thị và chi tiết quyền lợi cam kết."
      >
        <form onSubmit={handleSubmit} className="space-y-6 max-h-[82vh] overflow-y-auto pr-1">
          {errorMessage && (
            <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* AI ASSISTANT BANNER */}
          <div className="bg-stone-900 border border-luxury-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-luxury-500/20 border border-luxury-500/40 flex items-center justify-center text-luxury-400">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-serif tracking-wider uppercase text-white font-medium">Trợ Lý Sáng Tạo Gói Cưới</h4>
                <p className="text-[11px] text-stone-400">Tự động gợi ý subtitle sang trọng, 3 điểm nhấn đắt giá và tối ưu mạch bộ ảnh.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={generatingAI}
                onClick={handleGeneratePackageAI}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-luxury-500 to-luxury-600 hover:from-luxury-400 hover:to-luxury-500 text-stone-950 text-xs font-semibold rounded-xl shadow transition-all duration-300 disabled:opacity-50 cursor-pointer shrink-0"
              >
                {generatingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{generatingAI ? 'Đang Sáng Tạo...' : '✨ AI Gợi Ý Điểm Nhấn & Mô Tả'}</span>
              </button>
            </div>
          </div>

          {/* 2-COLUMN BALANCED TOP LAYOUT: 4:5 COVER PREVIEW (4 COLS) + FIELDS (8 COLS) */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200">
            {/* CỘT TRÁI (md:col-span-4): KHUNG XEM TRƯỚC ẢNH BÌA CHUẨN TỈ LỆ 4:5 */}
            <div className="md:col-span-4 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs uppercase tracking-wider text-charcoal-700 font-semibold block">
                  Ảnh Bìa Đại Diện Gói <span className="text-luxury-600">*</span>
                </label>
                <span className="text-[10px] text-luxury-700 bg-luxury-100 px-2 py-0.5 rounded-full font-medium">
                  TỈ LỆ 4:5
                </span>
              </div>

              {/* Khung xem trước chuẩn 4:5 (aspect-[4/5]) */}
              <div className="relative group w-full aspect-[4/5] rounded-2xl overflow-hidden border-2 border-dashed border-stone-300 hover:border-luxury-500 bg-stone-100 transition-all flex items-center justify-center shadow-xs">
                {formData.coverImage ? (
                  <>
                    <img
                      src={formData.coverImage}
                      alt="Ảnh Bìa Gói"
                      className="w-full h-full object-cover object-[50%_20%] select-none transition-transform duration-500 group-hover:scale-102"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 backdrop-blur-2xs transition-opacity flex flex-col items-center justify-center gap-2 p-3">
                      <button
                        type="button"
                        onClick={() => setIsCoverMediaModalOpen(true)}
                        className="px-3 py-1.5 rounded-xl bg-white text-stone-900 text-xs font-semibold shadow hover:bg-stone-100 flex items-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-luxury-600" />
                        <span>Kho Media</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => coverFileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-xl bg-white text-stone-900 text-xs font-semibold shadow hover:bg-stone-100 flex items-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <Upload className="w-3.5 h-3.5 text-luxury-600" />
                        <span>Tải Ảnh Mới</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, coverImage: '' })}
                        className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold shadow hover:bg-red-700 flex items-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Gỡ Ảnh</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-4 text-center space-y-2.5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-stone-200/80 text-stone-400 flex items-center justify-center mx-auto shadow-2xs">
                      {uploadingCover ? <Loader2 className="w-5 h-5 animate-spin text-luxury-600" /> : <ImageIcon className="w-5 h-5" />}
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-stone-800 block">Chưa có ảnh bìa</span>
                      <span className="text-[11px] text-stone-400 block font-light">Tỉ lệ 4:5 sang trọng, không bị cắt phần đầu</span>
                    </div>
                    <div className="flex flex-col gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsCoverMediaModalOpen(true)}
                        className="w-full px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-luxury-600" />
                        <span>Chọn từ Kho Media</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => coverFileInputRef.current?.click()}
                        className="w-full px-3 py-1.5 rounded-xl bg-luxury-50 hover:bg-luxury-100 border border-luxury-300 text-luxury-900 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                      >
                        <Upload className="w-3.5 h-3.5 text-luxury-700" />
                        <span>Tải Ảnh Mới</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Hidden file input */}
              <input
                ref={coverFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleCoverFileUpload}
                className="hidden"
              />

              {/* Dòng mô tả tự nhiên sạch sẽ, không lộ code kỹ thuật */}
              <p className="text-[11px] text-stone-500 font-light leading-relaxed">
                Ảnh bìa hiển thị ngoài danh mục dịch vụ và thẻ xem trước.
              </p>
            </div>

            {/* CỘT PHẢI (md:col-span-8): CÁC TRƯỜNG THÔNG TIN CỐT LÕI */}
            <div className="md:col-span-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pkg-name-input" className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                    Tên Gói Dịch Vụ <span className="text-luxury-600">*</span>
                  </label>
                  <input
                    id="pkg-name-input"
                    aria-label="Tên Gói Dịch Vụ"
                    type="text"
                    required
                    placeholder="VD: Gói Pre-Wedding Luxury..."
                    value={formData.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
                  />
                </div>

                <div>
                  <label htmlFor="pkg-slug-input" className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                    Đường Dẫn URL (Slug) <span className="text-luxury-600">*</span>
                  </label>
                  <input
                    id="pkg-slug-input"
                    aria-label="Đường Dẫn URL (Slug)"
                    type="text"
                    required
                    placeholder="pre-wedding-luxury"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-luxury-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pkg-category-input" className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                    Danh Mục Gói Dịch Vụ <span className="text-luxury-600">*</span>
                  </label>
                  <input
                    id="pkg-category-input"
                    list="existing-categories"
                    type="text"
                    required
                    placeholder="Nhập hoặc chọn danh mục (vd: PRE-WEDDING, PHÓNG SỰ...)"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
                  />
                  <datalist id="existing-categories">
                    {existingCategories.map((cat, idx) => (
                      <option key={idx} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label htmlFor="pkg-layout-select" className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                    Bố Cục Hiển Thị Bộ Ảnh
                  </label>
                  <select
                    id="pkg-layout-select"
                    value={formData.galleryLayout}
                    onChange={(e) => setFormData({ ...formData, galleryLayout: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium cursor-pointer"
                  >
                    <option value="editorial-masonry">Editorial Bất Đối Xứng (Tạp chí hiện đại)</option>
                    <option value="magazine-grid">Lưới Tạp Chí 3 Cột (Studio, Chân dung thời trang)</option>
                    <option value="cinematic-showcase">Trình Diễn Điện Ảnh (Ngoại cảnh, Phóng sự)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="pkg-subtitle-input" className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Mô Tả Ngắn (Subtitle)
                </label>
                <input
                  id="pkg-subtitle-input"
                  aria-label="Mô Tả Ngắn"
                  type="text"
                  placeholder="VD: Lưu giữ xúc cảm nguyên bản với ngôn ngữ ánh sáng điện ảnh..."
                  value={formData.subtitle}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
                />
              </div>

              {/* CHẾ ĐỘ HIỂN THỊ GIÁ BẢNG GIÁ ĐÃ BỎ TRƯỜNG GIÁ SỐ */}
              <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl flex items-center justify-between text-xs text-amber-900">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Chế độ báo giá: <strong>Liên hệ tư vấn chi tiết</strong> (Ẩn giá số trên toàn bộ giao diện công khai).
                  </span>
                </div>
                <span className="text-[10px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-medium">
                  Bảo mật giá
                </span>
              </div>
            </div>
          </div>

          {/* ĐIỂM NHẤN TRẢI NGHIỆM NỔI BẬT (TỐI ĐA 3 DÒNG NGOÀI THẺ) */}
          <div className="bg-stone-50/70 p-4 rounded-2xl border border-stone-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <label className="text-xs uppercase tracking-wider text-charcoal-700 font-semibold block">
                  ĐIỂM NHẤN TRẢI NGHIỆM NỔI BẬT (TỐI ĐA 3 DÒNG NGOÀI THẺ)
                </label>
                <p className="text-[11px] text-charcoal-400 font-light">
                  Hiển thị 3 điểm nhấn đắt giá dạng trải nghiệm nghệ thuật ngoài thẻ dịch vụ.
                </p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  disabled={generatingHighlightsAI}
                  onClick={handleRewriteHighlightsAI}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 text-[11px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-2xs"
                  title="Tự động chuyển mô tả kỹ thuật khô khan thành ngôn ngữ trải nghiệm cao cấp"
                >
                  {generatingHighlightsAI ? (
                    <Loader2 className="w-3 h-3 animate-spin text-amber-700" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-amber-700" />
                  )}
                  <span>✨ AI Viết Lại 3 Điểm Nhấn Chuẩn Luxury</span>
                </button>
                {formData.highlightPointsList.length < 3 && (
                  <button
                    type="button"
                    onClick={handleAddHighlight}
                    className="text-[11px] text-stone-700 hover:text-stone-900 font-medium flex items-center gap-1 cursor-pointer px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg shadow-2xs hover:bg-stone-50 transition"
                  >
                    <Plus className="w-3 h-3 text-amber-600" />
                    <span>Thêm</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {formData.highlightPointsList.length === 0 ? (
                <div className="text-center py-4 bg-white/70 rounded-xl border border-dashed border-stone-300 text-stone-400 text-xs font-light space-y-1">
                  <p>Chưa có điểm nhấn trải nghiệm (0/3 dòng).</p>
                  <p className="text-[11px] text-stone-400">
                    Bấm <strong>&quot;✨ AI Viết Lại 3 Điểm Nhấn Chuẩn Luxury&quot;</strong> hoặc bấm <strong>&quot;Thêm&quot;</strong> để tạo tối đa 3 dòng.
                  </p>
                </div>
              ) : (
                formData.highlightPointsList.slice(0, 3).map((pt, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-amber-700 w-5 text-center font-bold">
                      0{i + 1}
                    </span>
                    <input
                      type="text"
                      aria-label={`Điểm nhấn nổi bật ${i + 1}`}
                      placeholder={`VD: ${
                        i === 0
                          ? 'Nhiếp ảnh gia chính ghi trọn nghi lễ truyền thống & gia đình'
                          : i === 1
                          ? 'Quay phim phóng sự bắt trọn cảm xúc tự nhiên suốt buổi lễ'
                          : 'Tặng kèm Photobook nghệ thuật cao cấp thiết kế độc bản'
                      }`}
                      value={pt}
                      onChange={(e) => handleHighlightChange(i, e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveHighlight(i)}
                      className="p-1 text-stone-400 hover:text-red-500 rounded cursor-pointer"
                      title="Xóa dòng này"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* DEMO IMAGES GALLERY LIST WITH AI NARRATIVE CURATION & LIVE PREVIEW */}
          <div className="bg-stone-50/70 p-4 sm:p-5 rounded-2xl border border-stone-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <label className="text-xs uppercase tracking-wider text-charcoal-700 font-semibold block">
                  Bộ Ảnh Demo Thực Tế Của Gói Dịch Vụ ({parsedDemoImageUrls.length} ảnh)
                </label>
                <p className="text-[11px] text-charcoal-400 font-light">
                  Khách hàng xem chi tiết trong Popup Modal gói cưới. Khi gói có 0 ảnh, bấm nút AI để tự động tuyển chọn ảnh từ Kho Media/Album.
                </p>
              </div>

              {/* NÚT AI TỐI ƯU THỨ TỰ & BỐ CỤC ẢNH (LUÔN BẤM ĐƯỢC KỂ CẢ KHI CÓ 0 ẢNH) */}
              <button
                type="button"
                disabled={curatingAI}
                onClick={handleCuratePhotosAI}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white text-xs font-semibold rounded-xl shadow-xs transition-all disabled:opacity-50 cursor-pointer shrink-0"
              >
                {curatingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>
                  {curatingAI
                    ? 'AI Đang Tuyển Chọn & Sắp Xếp...'
                    : parsedDemoImageUrls.length === 0
                    ? '✨ AI Tự Động Tuyển Chọn Bộ Ảnh'
                    : '✨ AI Tối Ưu Thứ Tự & Bố Cục Ảnh'}
                </span>
              </button>
            </div>

            {/* DANH SÁCH THUMBNAIL CÓ KÉO THẢ, THỨ TỰ & THAO TÁC NHANH */}
            {parsedDemoImageUrls.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-1">
                {parsedDemoImageUrls.map((url, idx) => {
                  const isFirst = idx === 0;

                  return (
                    <div
                      key={`${url}-${idx}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', String(idx));
                        setDraggedPhotoIndex(idx);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverPhotoIndex !== idx) setDragOverPhotoIndex(idx);
                      }}
                      onDragLeave={() => {
                        if (dragOverPhotoIndex === idx) setDragOverPhotoIndex(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const sourceIdx = draggedPhotoIndex ?? Number(e.dataTransfer.getData('text/plain'));
                        if (sourceIdx !== null && !isNaN(sourceIdx)) {
                          handleDropPhoto(sourceIdx, idx);
                        }
                        setDraggedPhotoIndex(null);
                        setDragOverPhotoIndex(null);
                      }}
                      onDragEnd={() => {
                        setDraggedPhotoIndex(null);
                        setDragOverPhotoIndex(null);
                      }}
                      className={`relative group rounded-xl overflow-hidden aspect-[3/4] shadow-2xs transition-all duration-200 cursor-grab active:cursor-grabbing select-none ${
                        isFirst
                          ? 'border-2 border-amber-500 ring-2 ring-amber-400/50 bg-stone-900'
                          : 'border border-stone-200 hover:border-amber-400 bg-stone-900'
                      } ${
                        dragOverPhotoIndex === idx ? 'scale-105 ring-2 ring-amber-500 border-dashed border-amber-400' : ''
                      } ${
                        draggedPhotoIndex === idx ? 'opacity-40' : ''
                      }`}
                    >
                      <img
                        src={url}
                        alt={`Demo ${idx + 1}`}
                        className="w-full h-full object-cover select-none pointer-events-none"
                      />

                      {/* Header Badge: Thứ tự & Bìa chính */}
                      <div className="absolute top-1.5 inset-x-1.5 z-10 flex items-center justify-between gap-1 pointer-events-none">
                        <span
                          className={`px-1.5 py-0.5 rounded-md font-mono text-[9px] font-bold shadow-xs ${
                            isFirst ? 'bg-amber-500 text-stone-950 font-black' : 'bg-black/75 text-white'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        {isFirst && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-stone-950 text-[9px] font-black uppercase tracking-wider shadow-xs flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 fill-stone-950 text-stone-950" />
                            <span>BÌA CHÍNH</span>
                          </span>
                        )}
                      </div>

                      {/* Action Overlay khi rê chuột */}
                      <div className="absolute inset-0 bg-stone-950/75 opacity-0 group-hover:opacity-100 backdrop-blur-2xs transition-opacity flex flex-col items-center justify-center gap-2 p-2 z-20">
                        {!isFirst && (
                          <button
                            type="button"
                            onClick={() => handleSetAsCover(url)}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-[10px] font-black uppercase tracking-wider transition cursor-pointer flex items-center gap-1 shadow-sm active:scale-95"
                            title="Đưa ảnh này lên vị trí #1 và đặt làm Ảnh Bìa Chính (4:5)"
                          >
                            <Star className="w-3 h-3 fill-stone-950" />
                            <span>Đặt làm bìa</span>
                          </button>
                        )}
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveDemoPhoto(idx, 'prev')}
                            className="p-1.5 rounded-lg bg-white/90 text-stone-900 disabled:opacity-30 hover:bg-white transition cursor-pointer shadow-xs active:scale-95"
                            title="Di chuyển sang trước"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === parsedDemoImageUrls.length - 1}
                            onClick={() => handleMoveDemoPhoto(idx, 'next')}
                            className="p-1.5 rounded-lg bg-white/90 text-stone-900 disabled:opacity-30 hover:bg-white transition cursor-pointer shadow-xs active:scale-95"
                            title="Di chuyển ra sau"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDemoPhoto(idx)}
                            className="p-1.5 rounded-lg bg-red-600/90 text-white hover:bg-red-600 transition cursor-pointer shadow-xs active:scale-95"
                            title="Xóa ảnh này khỏi danh sách"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-[9px] text-stone-300 font-light flex items-center gap-0.5 pointer-events-none">
                          <GripVertical className="w-3 h-3" />
                          <span>Kéo thả để đổi vị trí</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6 text-center bg-white/70 rounded-xl border border-dashed border-stone-300 space-y-2">
                <ImageIcon className="w-8 h-8 text-stone-300 mx-auto" />
                <p className="text-xs text-stone-600 font-medium">Bộ ảnh demo thực tế hiện đang trống (0 ảnh).</p>
                <p className="text-[11px] text-stone-400">
                  Bấm nút <strong>&quot;✨ AI Tự Động Tuyển Chọn Bộ Ảnh&quot;</strong> ở trên để AI tự động trích xuất 6–8 ảnh đẹp nhất từ Kho Media/Album, hoặc tải lên thủ công bên dưới.
                </p>
              </div>
            )}

            {/* LIVE LAYOUT PREVIEW (XEM TRƯỚC BỐ CỤC HIỂN THỊ THỰC TẾ) */}
            {parsedDemoImageUrls.length > 0 && (
              <div className="pt-2 border-t border-stone-200">
                <div className="flex items-center justify-between mb-2.5">
                  <button
                    type="button"
                    onClick={() => setShowLivePreview(!showLivePreview)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-stone-800 uppercase tracking-wider hover:text-amber-800 transition cursor-pointer"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-amber-600" />
                    <span>Xem Trước Bố Cục Dàn Trang ({formData.galleryLayout})</span>
                    {showLivePreview ? <ChevronUp className="w-3.5 h-3.5 ml-1 text-stone-400" /> : <ChevronDown className="w-3.5 h-3.5 ml-1 text-stone-400" />}
                  </button>

                  <span className="text-[10px] text-stone-500 font-light">
                    {formData.galleryLayout === 'magazine-grid'
                      ? 'Lưới Tạp Chí 3 Cột Đồng Đều'
                      : formData.galleryLayout === 'cinematic-showcase'
                      ? 'Trình Diễn Điện Ảnh 16:9 / 3:2'
                      : 'Editorial Masonry Tạp Chí'}
                  </span>
                </div>

                {showLivePreview && (
                  <div className="p-3 bg-white rounded-xl border border-stone-200/90 shadow-2xs">
                    {formData.galleryLayout === 'magazine-grid' ? (
                      /* 3-Column Magazine Grid Preview */
                      <div className="grid grid-cols-3 gap-2">
                        {parsedDemoImageUrls.slice(0, 6).map((url, i) => (
                          <div key={i} className="relative aspect-[3/4] rounded-lg overflow-hidden bg-stone-100">
                            <img src={url} alt="" className="w-full h-full object-cover select-none" />
                            <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/60 text-white font-mono text-[8px] flex items-center gap-1">
                              {i === 0 ? (
                                <>
                                  <Star className="w-2 h-2 fill-amber-300 text-amber-300" />
                                  <span>#1 Bìa Chính</span>
                                </>
                              ) : (
                                `#0${i + 1}`
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : formData.galleryLayout === 'cinematic-showcase' ? (
                      /* Cinematic Showcase Preview */
                      <div className="space-y-2">
                        {parsedDemoImageUrls[0] && (
                          <div className="relative aspect-[16/9] rounded-lg overflow-hidden bg-stone-100">
                            <img src={parsedDemoImageUrls[0]} alt="" className="w-full h-full object-cover select-none" />
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-stone-950 font-black text-[9px] flex items-center gap-1">
                              <Star className="w-2.5 h-2.5 fill-stone-950 text-stone-950" />
                              <span>Cinematic Hero #1 (Bìa Chính)</span>
                            </span>
                          </div>
                        )}
                        <div className="grid grid-cols-4 gap-2">
                          {parsedDemoImageUrls.slice(1, 5).map((url, i) => (
                            <div key={i} className="relative aspect-[3/2] rounded-lg overflow-hidden bg-stone-100">
                              <img src={url} alt="" className="w-full h-full object-cover select-none" />
                              <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/60 text-white font-mono text-[8px]">
                                #{i + 2}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      /* Editorial Asymmetric Masonry Preview */
                      <div className="grid grid-cols-12 gap-2">
                        {parsedDemoImageUrls[0] && (
                          <div className="col-span-7 relative aspect-[3/4] rounded-lg overflow-hidden bg-stone-100">
                            <img src={parsedDemoImageUrls[0]} alt="" className="w-full h-full object-cover select-none" />
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-amber-200 text-[9px] font-bold flex items-center gap-1">
                              <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                              <span>#1 Bìa Chính (Điểm nhấn)</span>
                            </span>
                          </div>
                        )}
                        <div className="col-span-5 grid grid-rows-2 gap-2">
                          {parsedDemoImageUrls[1] && (
                            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-stone-100">
                              <img src={parsedDemoImageUrls[1]} alt="" className="w-full h-full object-cover select-none" />
                              <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/60 text-white font-mono text-[8px]">
                                #2
                              </span>
                            </div>
                          )}
                          {parsedDemoImageUrls[2] && (
                            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-stone-100">
                              <img src={parsedDemoImageUrls[2]} alt="" className="w-full h-full object-cover select-none" />
                              <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/60 text-white font-mono text-[8px]">
                                #3
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <MultiImagePicker
              label="Thêm / Chọn Ảnh Demo Thực Tế Từ Kho Media Hoặc Google Drive"
              values={parsedDemoImageUrls}
              onChange={(urls) => setFormData({ ...formData, demoImagesText: urls.join('\n') })}
              modalTitle="Chọn Ảnh Thực Tế Cho Gói Dịch Vụ Cưới"
              helperText="Chọn từ Kho Media hoặc dán URL ảnh trực tiếp."
            />
          </div>

          {/* GOOGLE DRIVE VIDEO DEMOS */}
          <div className="bg-stone-50/70 p-4 rounded-2xl border border-stone-200">
            <GoogleDriveVideoManager
              videos={formData.videoLinks || []}
              onChange={(updated) => setFormData({ ...formData, videoLinks: updated })}
            />
          </div>

          {/* FULL INCLUSIONS BULLET POINTS EDITOR */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <label className="text-xs uppercase tracking-wider text-charcoal-700 font-semibold block">
                  Chi Tiết 100% Quyền Lợi & Sản Phẩm Bàn Giao
                </label>
                <p className="text-[11px] text-charcoal-400 font-light">
                  Hiển thị đầy đủ trong bảng chi tiết và Popup Modal.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddInclusion}
                className="text-[11px] text-luxury-600 hover:text-luxury-800 font-medium flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Thêm quyền lợi</span>
              </button>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {formData.inclusionsList.length === 0 ? (
                <div className="text-center py-4 bg-white/70 rounded-xl border border-dashed border-stone-300 text-stone-400 text-xs font-light">
                  Chưa có chi tiết quyền lợi nào. Bấm &quot;Thêm quyền lợi&quot; để nhập nội dung thực tế.
                </div>
              ) : (
                formData.inclusionsList.map((inc, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-luxury-500 shrink-0" />
                    <input
                      type="text"
                      aria-label={`Chi tiết quyền lợi ${i + 1}`}
                      value={inc}
                      onChange={(e) => handleInclusionChange(i, e.target.value)}
                      className="flex-1 px-3 py-1.5 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-luxury-400"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveInclusion(i)}
                      className="p-1 text-stone-400 hover:text-red-500 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div>
            <label htmlFor="pkg-deliverables-input" className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
              Thời Gian & Cam Kết Bàn Giao File
            </label>
            <input
              id="pkg-deliverables-input"
              aria-label="Thời Gian & Cam Kết Bàn Giao File"
              type="text"
              placeholder="VD: Trả 100% file gốc trong 24h, hoàn thiện chỉnh sửa sau 07 - 10 ngày..."
              value={formData.deliverables}
              onChange={(e) =>
                setFormData({ ...formData, deliverables: e.target.value })
              }
              className="w-full px-3.5 py-2 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
            />
          </div>

          {/* LINKED WEDDING ALBUMS */}
          <div className="bg-stone-50/70 p-4 rounded-2xl border border-stone-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <label className="text-xs uppercase tracking-wider text-charcoal-700 font-semibold flex items-center gap-1.5">
                  <Images className="w-3.5 h-3.5 text-luxury-600" />
                  <span>Album Ảnh Cưới Thực Tế Gắn Kèm ({formData.albumIds.length} album đã chọn)</span>
                </label>
                <p className="text-[11px] text-charcoal-400 font-light">
                  Hiển thị ở cột trái Popup Modal chi tiết gói để khách hàng xem trọn bộ ảnh thực tế được chụp từ gói này.
                </p>
              </div>

              {availableAlbums.length > 4 && (
                <input
                  type="text"
                  placeholder="Tìm theo tên album..."
                  value={albumSearchTerm}
                  onChange={(e) => setAlbumSearchTerm(e.target.value)}
                  className="px-3 py-1 text-xs bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-luxury-400 w-full sm:w-48"
                />
              )}
            </div>

            {availableAlbums.length === 0 ? (
              <div className="text-center py-3 bg-white/70 rounded-xl border border-dashed border-stone-300 text-stone-400 text-xs font-light">
                Chưa có album ảnh cưới nào trong hệ thống.
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                {availableAlbums
                  .filter((a) =>
                    albumSearchTerm
                      ? a.title.toLowerCase().includes(albumSearchTerm.toLowerCase()) ||
                        (a.concept && a.concept.toLowerCase().includes(albumSearchTerm.toLowerCase()))
                      : true
                  )
                  .map((album) => {
                    const isSelected = formData.albumIds.includes(album.id);
                    const isLinkedToAnotherPkg =
                      Boolean(album.packageId) && album.packageId !== editingId;
                    const otherPkgName = isLinkedToAnotherPkg
                      ? packages.find((p) => p.id === album.packageId)?.name
                      : null;

                    const thumbUrl = album.coverImage
                      ? album.coverImage.endsWith('.webp')
                        ? album.coverImage.replace(/\.webp$/, '-sm.webp')
                        : album.coverImage
                      : '';

                    return (
                      <label
                        key={album.id}
                        className={`flex items-center justify-between p-2 rounded-xl text-xs border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-50/80 border-amber-300 text-stone-900 font-medium shadow-2xs'
                            : 'bg-white border-stone-200/80 text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFormData((prev) => ({
                                  ...prev,
                                  albumIds: [...prev.albumIds, album.id],
                                }));
                              } else {
                                setFormData((prev) => ({
                                  ...prev,
                                  albumIds: prev.albumIds.filter((id) => id !== album.id),
                                }));
                              }
                            }}
                            className="w-4 h-4 text-luxury-600 rounded shrink-0 cursor-pointer"
                          />

                          <div className="w-8 h-8 rounded-lg overflow-hidden bg-stone-100 border border-stone-200 shrink-0 flex items-center justify-center">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={album.title}
                                className="w-full h-full object-cover select-none"
                                onError={(e) => {
                                  if (album.coverImage && e.currentTarget.src !== album.coverImage) {
                                    e.currentTarget.src = album.coverImage;
                                  }
                                }}
                              />
                            ) : (
                              <Images className="w-3.5 h-3.5 text-stone-400" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <span className="truncate block font-medium">{album.title}</span>
                            {album.concept && (
                              <span className="text-[10px] text-stone-400 block truncate font-light">
                                {album.concept}
                              </span>
                            )}
                          </div>
                        </div>

                        {isLinkedToAnotherPkg && !isSelected && (
                          <span className="text-[10px] text-stone-400 shrink-0 italic">
                            (Đang gắn: {otherPkgName || 'Gói khác'})
                          </span>
                        )}
                        {isSelected && (
                          <span className="text-[10px] text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-full shrink-0 font-medium">
                            Đã gắn
                          </span>
                        )}
                      </label>
                    );
                  })}
              </div>
            )}
          </div>

          {/* LINKED BLOG POSTS */}
          <div className="bg-stone-50/70 p-4 rounded-2xl border border-stone-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <label className="text-xs uppercase tracking-wider text-charcoal-700 font-semibold flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-luxury-600" />
                  <span>Bài Viết Cẩm Nang Gắn Kèm ({formData.blogPostIds.length} bài đã chọn)</span>
                </label>
                <p className="text-[11px] text-charcoal-400 font-light">
                  Hiển thị ở cột trái Popup Modal chi tiết gói để khách hàng tham khảo kinh nghiệm trước khi đặt gói.
                </p>
              </div>

              {availableBlogPosts.length > 4 && (
                <input
                  type="text"
                  placeholder="Tìm theo tên bài..."
                  value={blogSearchTerm}
                  onChange={(e) => setBlogSearchTerm(e.target.value)}
                  className="px-3 py-1 text-xs bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-luxury-400 w-full sm:w-48"
                />
              )}
            </div>

            {availableBlogPosts.length === 0 ? (
              <div className="text-center py-3 bg-white/70 rounded-xl border border-dashed border-stone-300 text-stone-400 text-xs font-light">
                Chưa có bài viết blog nào trong hệ thống.
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                {availableBlogPosts
                  .filter((b) =>
                    blogSearchTerm
                      ? b.title.toLowerCase().includes(blogSearchTerm.toLowerCase())
                      : true
                  )
                  .map((post) => {
                    const isSelected = formData.blogPostIds.includes(post.id);
                    const isLinkedToAnotherPkg =
                      Boolean(post.packageId) && post.packageId !== editingId;
                    const otherPkgName = isLinkedToAnotherPkg
                      ? packages.find((p) => p.id === post.packageId)?.name
                      : null;

                    return (
                      <label
                        key={post.id}
                        className={`flex items-center justify-between p-2 rounded-xl text-xs border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-50/80 border-amber-300 text-stone-900 font-medium shadow-2xs'
                            : 'bg-white border-stone-200/80 text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 pr-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFormData((prev) => ({
                                  ...prev,
                                  blogPostIds: [...prev.blogPostIds, post.id],
                                }));
                              } else {
                                setFormData((prev) => ({
                                  ...prev,
                                  blogPostIds: prev.blogPostIds.filter((id) => id !== post.id),
                                }));
                              }
                            }}
                            className="w-4 h-4 text-luxury-600 rounded shrink-0 cursor-pointer"
                          />
                          <span className="truncate">{post.title}</span>
                        </div>

                        {isLinkedToAnotherPkg && !isSelected && (
                          <span className="text-[10px] text-stone-400 shrink-0 italic">
                            (Đang gắn: {otherPkgName || 'Gói khác'})
                          </span>
                        )}
                        {isSelected && (
                          <span className="text-[10px] text-amber-800 bg-amber-100/70 px-2 py-0.5 rounded-full shrink-0 font-medium">
                            Đã gắn
                          </span>
                        )}
                      </label>
                    );
                  })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isPopular}
                onChange={(e) =>
                  setFormData({ ...formData, isPopular: e.target.checked })
                }
                className="w-4 h-4 text-luxury-600 rounded"
              />
              <span className="text-xs text-charcoal-700 font-medium">
                Gắn nhãn "Gói Bán Chạy / Phổ Biến Nhất"
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.published}
                onChange={(e) =>
                  setFormData({ ...formData, published: e.target.checked })
                }
                className="w-4 h-4 text-luxury-600 rounded"
              />
              <span className="text-xs text-charcoal-700">Xuất bản hiển thị</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-200">
            <div>
              {editingId && (
                <button
                  type="button"
                  onClick={handleOpenFacebookModalFromForm}
                  className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                  title="Soạn nội dung và bố cục hình ảnh để đăng Fanpage Facebook cho gói này"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-200" />
                  <span>📱 Tạo bài đăng Facebook</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 text-xs font-medium text-charcoal-600 hover:bg-stone-100 rounded-xl cursor-pointer"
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
                    <span>Đang Lưu...</span>
                  </>
                ) : (
                  <span>{editingId ? 'Cập Nhật Gói' : 'Tạo Gói Mới'}</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* MODAL CHỌN ẢNH BÌA TỪ KHO MEDIA */}
      <MediaLibraryPickerModal
        isOpen={isCoverMediaModalOpen}
        onClose={() => setIsCoverMediaModalOpen(false)}
        onSelect={(selected) => {
          const url = Array.isArray(selected) ? selected[0] : selected;
          if (url) {
            setFormData((prev) => ({ ...prev, coverImage: url }));
            showToast('Đã chọn ảnh bìa đại diện gói cưới thành công!');
          }
          setIsCoverMediaModalOpen(false);
        }}
        multiple={false}
        title="Chọn Ảnh Bìa Đại Diện Gói Cưới (4:5)"
        subtitle="Chọn ảnh chân dung hoặc toàn cảnh ấn tượng nhất làm ảnh bìa ngoài bảng giá."
        defaultOrientation="portrait"
      />

      {/* GOOGLE DRIVE MEDIA PICKER MODAL */}
      <DriveMediaPicker
        isOpen={isDrivePickerOpen}
        onClose={() => setIsDrivePickerOpen(false)}
        onSuccess={handleDriveImportSuccess}
        mode={drivePickerMode}
        title={
          drivePickerMode === 'single'
            ? 'Chọn 01 Ảnh Bìa Đại Diện Gói Từ Google Drive'
            : 'Chọn Bộ Ảnh Demo Sản Phẩm Từ Google Drive'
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
    </div>
  );
}
