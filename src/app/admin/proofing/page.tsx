'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Plus,
  Copy,
  Check,
  ExternalLink,
  Folder,
  Eye,
  Trash2,
  Lock,
  Calendar,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Download,
  RotateCcw,
  CheckCircle2,
  Clock,
  Aperture,
  Loader2,
  X,
  Send,
  AlertCircle,
  FileText,
  Cloud,
  RefreshCw,
  Unlock,
  BookOpen,
  Pencil,
  Upload,
  Database,
  Layers,
  FolderOpen,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

interface ClientGalleryItem {
  id: string;
  code: string;
  pinCode: string;
  coupleName: string;
  shootDate?: string | null;
  deliveryType?: 'PRE_EDIT' | 'POST_EDIT';
  autoIngestToMedia?: boolean;
  mediaSyncStatus?: 'NONE' | 'SYNCING' | 'SYNCED' | 'PARTIAL' | 'FAILED';
  mediaSyncedFolderId?: string | null;
  mediaSyncedFolderSlug?: string | null;
  mediaSyncedCount?: number;
  mediaSyncError?: string | null;
  mediaSyncedAt?: string | null;
  mediaTotalCount?: number;
  mediaChunkedCount?: number;
  mediaPendingChunkCount?: number;
  folderSlug: string;
  sourceType?: 'MEDIA_FOLDER' | 'GOOGLE_DRIVE';
  driveFolderUrl?: string | null;
  selectionsJson?: string;
  studioMessage?: string | null;
  coverImage?: string | null;
  maxRetouch: number;
  maxPhotobook: number;
  maxPortrait?: number;
  allowDownload: boolean;
  status: 'OPEN' | 'SUBMITTED' | 'COMPLETED';
  clientNote?: string | null;
  submittedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  totalPhotos: number;
  retouchCount: number;
  photobookCount: number;
  portraitCount?: number;
  notesCount: number;
  selectionsCount: number;
}

interface MediaFolderOption {
  slug: string;
  name: string;
  imageCount?: number;
  fileCount?: number;
  formattedSize: string;
  coverImage?: string | null;
}

interface ProofingPhoto {
  id?: string;
  fileName: string;
  url: string;
  thumbUrl: string;
  smallUrl: string;
  sizeBytes: number;
  mediaSynced?: boolean;
  isChunked?: boolean;
  chunkStatus?: string;
  chunkTitle?: string | null;
  aestheticScore?: number;
  isAdWorthy?: boolean;
}

interface DetailMediaChunkStats {
  totalFiles: number;
  chunkedFiles: number;
  pendingFiles: number;
  folderSlug: string | null;
}

export default function AdminProofingPage() {
  const [galleries, setGalleries] = useState<ClientGalleryItem[]>([]);
  const [folders, setFolders] = useState<MediaFolderOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTrackFilter, setActiveTrackFilter] = useState<'ALL' | 'PRE_EDIT' | 'POST_EDIT'>('ALL');
  const [syncingMediaId, setSyncingMediaId] = useState<string | null>(null);

  // Create Project Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scanningDrive, setScanningDrive] = useState(false);
  const [driveScanError, setDriveScanError] = useState('');
  const [scannedDriveFolderId, setScannedDriveFolderId] = useState('');
  const [scannedDrivePhotos, setScannedDrivePhotos] = useState<
    Array<{ id: string; fileName: string; url: string; thumbUrl: string; smallUrl: string; sizeBytes: number }>
  >([]);
  const directUploadInputRef = useRef<HTMLInputElement | null>(null);
  const [directUploadFiles, setDirectUploadFiles] = useState<File[]>([]);
  const [directUploadProgress, setDirectUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [createForm, setCreateForm] = useState({
    coupleName: '',
    deliveryType: 'PRE_EDIT' as 'PRE_EDIT' | 'POST_EDIT',
    autoIngestToMedia: true,
    sourceType: 'MEDIA_FOLDER' as 'MEDIA_FOLDER' | 'GOOGLE_DRIVE' | 'DIRECT_UPLOAD',
    folderSlug: '',
    driveFolderUrl: '',
    studioMessage: '',
    code: '',
    pinCode: '',
    maxRetouch: '60',
    maxPhotobook: '40',
    allowDownload: true,
  });

  // Details Modal State
  const [selectedGalleryId, setSelectedGalleryId] = useState<string | null>(null);
  const [detailGallery, setDetailGallery] = useState<ClientGalleryItem | null>(null);
  const [detailPhotos, setDetailPhotos] = useState<ProofingPhoto[]>([]);
  const [detailMediaStats, setDetailMediaStats] = useState<DetailMediaChunkStats | null>(null);
  const [detailSelections, setDetailSelections] = useState<
    Record<string, { retouch?: boolean; photobook?: boolean; portrait?: boolean; note?: string }>
  >({});
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeDetailTab, setActiveDetailTab] = useState<'retouch' | 'photobook' | 'notes' | 'all'>('retouch');
  const [isCopiedFileList, setIsCopiedFileList] = useState(false);

  // Edit Project Modal State
  const [editingGallery, setEditingGallery] = useState<ClientGalleryItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editScanningDrive, setEditScanningDrive] = useState(false);
  const [editDriveScanError, setEditDriveScanError] = useState('');
  const [editScannedDriveFolderId, setEditScannedDriveFolderId] = useState('');
  const [editScannedDrivePhotos, setEditScannedDrivePhotos] = useState<
    Array<{ id: string; fileName: string; url: string; thumbUrl: string; smallUrl: string; sizeBytes: number }>
  >([]);
  const [editGalleryPhotos, setEditGalleryPhotos] = useState<ProofingPhoto[]>([]);
  const [editForm, setEditForm] = useState({
    coupleName: '',
    deliveryType: 'PRE_EDIT' as 'PRE_EDIT' | 'POST_EDIT',
    autoIngestToMedia: true,
    pinCode: '',
    coverImage: '',
    maxRetouch: '60',
    maxPhotobook: '40',
    status: 'OPEN' as 'OPEN' | 'SUBMITTED' | 'COMPLETED',
    sourceType: 'MEDIA_FOLDER' as 'MEDIA_FOLDER' | 'GOOGLE_DRIVE',
    folderSlug: '',
    driveFolderUrl: '',
    studioMessage: '',
    allowDownload: true,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchGalleries = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch('/api/admin/proofing', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        setGalleries(data.galleries || []);
      }
    } catch {
      if (!silent) showToast('Không thể tải danh sách dự án trả ảnh.');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchFolders = async () => {
    try {
      const res = await fetch('/api/admin/media/folders', { cache: 'no-store' });
      const data = await res.json();
      if (data.success && Array.isArray(data.folders)) {
        setFolders(data.folders);
      }
    } catch {
      // Non-blocking
    }
  };

  useEffect(() => {
    fetchGalleries();
    fetchFolders();
  }, []);

  // Auto-poll live Media Library Sync & AI Vision Chunking progress for Track 2 (POST_EDIT) projects
  const hasActiveMediaSyncOrChunk = galleries.some(
    (g) =>
      g.deliveryType === 'POST_EDIT' &&
      (g.mediaSyncStatus === 'SYNCING' || (g.mediaPendingChunkCount ?? 0) > 0)
  );

  useEffect(() => {
    if (!hasActiveMediaSyncOrChunk) return;
    const timer = setInterval(() => {
      fetchGalleries(true);
    }, 4500);
    return () => clearInterval(timer);
  }, [hasActiveMediaSyncOrChunk]);

  // Open Create Modal with chosen Track (PRE_EDIT or POST_EDIT) & auto-generated PIN
  const handleOpenCreateModal = (initialTrack?: 'PRE_EDIT' | 'POST_EDIT') => {
    const resolvedTrack: 'PRE_EDIT' | 'POST_EDIT' =
      initialTrack || (activeTrackFilter === 'POST_EDIT' ? 'POST_EDIT' : 'PRE_EDIT');
    const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
    setScannedDriveFolderId('');
    setScannedDrivePhotos([]);
    setDriveScanError('');
    setDirectUploadFiles([]);
    setDirectUploadProgress(null);
    setCreateForm({
      coupleName: '',
      deliveryType: resolvedTrack,
      autoIngestToMedia: resolvedTrack === 'POST_EDIT',
      sourceType: resolvedTrack === 'POST_EDIT' ? 'DIRECT_UPLOAD' : 'MEDIA_FOLDER',
      folderSlug: folders[0]?.slug || '',
      driveFolderUrl: '',
      studioMessage: '',
      code: '',
      pinCode: randomPin,
      maxRetouch: '60',
      maxPhotobook: '40',
      allowDownload: true,
    });
    setIsCreateOpen(true);
  };

  const handleScanDriveFolder = async () => {
    if (!createForm.driveFolderUrl.trim()) {
      setDriveScanError('Vui lòng dán đường dẫn thư mục Google Drive.');
      return;
    }
    try {
      setScanningDrive(true);
      setDriveScanError('');
      setScannedDrivePhotos([]);
      setScannedDriveFolderId('');

      const res = await fetch('/api/admin/proofing/scan-drive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driveFolderUrl: createForm.driveFolderUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể quét thư mục Google Drive.');
      }

      setScannedDriveFolderId(data.folderId || '');
      setScannedDrivePhotos(data.photos || []);
      showToast(`✓ Tìm thấy ${data.totalPhotos} ảnh gốc từ Google Drive!`);
    } catch (err: any) {
      setDriveScanError(err.message || 'Lỗi quét thư mục Google Drive.');
    } finally {
      setScanningDrive(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.coupleName.trim()) {
      alert('Vui lòng nhập tên dâu rể.');
      return;
    }
    if (createForm.sourceType === 'MEDIA_FOLDER' && !createForm.folderSlug) {
      alert('Vui lòng chọn thư mục ảnh từ Kho Media.');
      return;
    }
    if (createForm.sourceType === 'GOOGLE_DRIVE' && !createForm.driveFolderUrl.trim()) {
      alert('Vui lòng nhập link thư mục Google Drive.');
      return;
    }
    if (createForm.sourceType === 'DIRECT_UPLOAD' && directUploadFiles.length === 0) {
      alert('Vui lòng chọn ít nhất 1 ảnh hoàn thiện từ máy tính để tải lên Kho Media.');
      return;
    }

    try {
      setSubmitting(true);
      let resolvedSourceType: 'MEDIA_FOLDER' | 'GOOGLE_DRIVE' =
        createForm.sourceType === 'GOOGLE_DRIVE' ? 'GOOGLE_DRIVE' : 'MEDIA_FOLDER';
      let resolvedFolderSlug = createForm.folderSlug;

      // Track 2 Direct Multi-File Upload -> automatically create dedicated MediaFolder & upload into Media Library + Auto Chunks
      if (createForm.sourceType === 'DIRECT_UPLOAD') {
        const folderName = `${createForm.coupleName.trim()} (Hoàn Thiện)`;
        const folderRes = await fetch('/api/admin/media/folders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: folderName }),
        });
        const folderData = await folderRes.json();
        if (!folderRes.ok || !folderData.success || !folderData.folder?.slug) {
          throw new Error(folderData.error || 'Không thể khởi tạo thư mục mới trong Kho Media.');
        }

        resolvedFolderSlug = folderData.folder.slug;
        resolvedSourceType = 'MEDIA_FOLDER';

        setDirectUploadProgress({ done: 0, total: directUploadFiles.length });
        let uploadedOk = 0;
        for (let i = 0; i < directUploadFiles.length; i++) {
          const fd = new FormData();
          fd.append('file', directUploadFiles[i]);
          fd.append('folderSlug', resolvedFolderSlug);
          const upRes = await fetch('/api/admin/media/upload', {
            method: 'POST',
            body: fd,
          });
          if (upRes.ok) {
            uploadedOk += 1;
          }
          setDirectUploadProgress({ done: i + 1, total: directUploadFiles.length });
        }

        if (uploadedOk === 0) {
          throw new Error('Không thể tải ảnh nào lên Kho Media. Vui lòng thử lại.');
        }
      }

      const res = await fetch('/api/admin/proofing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...createForm,
          sourceType: resolvedSourceType,
          folderSlug: resolvedSourceType === 'MEDIA_FOLDER' ? resolvedFolderSlug : '',
          autoIngestToMedia:
            createForm.deliveryType === 'POST_EDIT' ? createForm.autoIngestToMedia : false,
          driveFolderId: scannedDriveFolderId || undefined,
          drivePhotos: scannedDrivePhotos.length > 0 ? scannedDrivePhotos : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi tạo dự án.');
      }

      showToast(
        data.message || `Đã tạo dự án trả ảnh cho ${createForm.coupleName} thành công!`
      );
      setIsCreateOpen(false);
      setDirectUploadFiles([]);
      setDirectUploadProgress(null);
      await Promise.all([fetchGalleries(), fetchFolders()]);
    } catch (err: any) {
      alert(err.message || 'Lỗi tạo dự án.');
    } finally {
      setSubmitting(false);
      setDirectUploadProgress(null);
    }
  };

  // Manual Re-sync / Re-chunk Media Library for Track 2 (POST_EDIT)
  const handleSyncMediaForPostEdit = async (item: ClientGalleryItem) => {
    if (syncingMediaId) return;
    try {
      setSyncingMediaId(item.id);
      const res = await fetch(`/api/admin/proofing/${item.id}/sync-media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRescanDrive: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể đồng bộ Kho Media.');
      }
      showToast(data.message || 'Đã kích hoạt đồng bộ Kho Media & chạy AI Vision Chunks!');
      await fetchGalleries(true);
    } catch (err: any) {
      alert(err.message || 'Lỗi khi đồng bộ Kho Media.');
    } finally {
      setSyncingMediaId(null);
    }
  };

  // Open Edit Modal pre-filled with existing project data
  const handleOpenEditModal = async (item: ClientGalleryItem) => {
    setEditingGallery(item);
    setEditDriveScanError('');
    setEditScannedDriveFolderId('');
    setEditScannedDrivePhotos([]);
    setEditGalleryPhotos([]);
    const itemTrack: 'PRE_EDIT' | 'POST_EDIT' =
      item.deliveryType === 'POST_EDIT' ? 'POST_EDIT' : 'PRE_EDIT';
    setEditForm({
      coupleName: item.coupleName || '',
      deliveryType: itemTrack,
      autoIngestToMedia:
        itemTrack === 'POST_EDIT' ? item.autoIngestToMedia !== false : false,
      pinCode: item.pinCode || '',
      coverImage: item.coverImage || '',
      maxRetouch: item.maxRetouch !== undefined && item.maxRetouch !== null ? String(item.maxRetouch) : '',
      maxPhotobook: item.maxPhotobook !== undefined && item.maxPhotobook !== null ? String(item.maxPhotobook) : '',
      status: item.status || 'OPEN',
      sourceType: item.sourceType === 'GOOGLE_DRIVE' ? 'GOOGLE_DRIVE' : 'MEDIA_FOLDER',
      folderSlug: item.folderSlug || folders[0]?.slug || '',
      driveFolderUrl: item.driveFolderUrl || '',
      studioMessage: item.studioMessage || '',
      allowDownload: item.allowDownload !== false,
    });

    // Load project photos in background for 1-click Cover Image picking
    try {
      const res = await fetch(`/api/admin/proofing/${item.id}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.photos)) {
        setEditGalleryPhotos(data.photos.slice(0, 24));
      }
    } catch {
      // Non-blocking
    }
  };

  const handleEditScanDriveFolder = async () => {
    if (!editForm.driveFolderUrl.trim()) {
      setEditDriveScanError('Vui lòng dán đường dẫn thư mục Google Drive.');
      return;
    }
    try {
      setEditScanningDrive(true);
      setEditDriveScanError('');
      setEditScannedDrivePhotos([]);
      setEditScannedDriveFolderId('');

      const res = await fetch('/api/admin/proofing/scan-drive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driveFolderUrl: editForm.driveFolderUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể quét thư mục Google Drive.');
      }

      setEditScannedDriveFolderId(data.folderId || '');
      setEditScannedDrivePhotos(data.photos || []);
      showToast(`Đã đồng bộ ${data.totalPhotos} ảnh từ Google Drive!`);
    } catch (err: any) {
      setEditDriveScanError(err.message || 'Lỗi quét thư mục Google Drive.');
    } finally {
      setEditScanningDrive(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGallery) return;

    if (!editForm.coupleName.trim()) {
      alert('Vui lòng nhập tên dự án / tên dâu rể.');
      return;
    }
    if (editForm.sourceType === 'MEDIA_FOLDER' && !editForm.folderSlug) {
      alert('Vui lòng chọn thư mục ảnh từ Kho Lưu Trữ Media.');
      return;
    }
    if (editForm.sourceType === 'GOOGLE_DRIVE' && !editForm.driveFolderUrl.trim()) {
      alert('Vui lòng nhập đường dẫn thư mục Google Drive.');
      return;
    }

    try {
      setSavingEdit(true);
      const res = await fetch(`/api/admin/proofing/${editingGallery.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coupleName: editForm.coupleName.trim(),
          deliveryType: editForm.deliveryType,
          autoIngestToMedia:
            editForm.deliveryType === 'POST_EDIT' ? editForm.autoIngestToMedia : false,
          pinCode: editForm.pinCode.trim(),
          coverImage: editForm.coverImage.trim() || null,
          maxRetouch: editForm.deliveryType === 'POST_EDIT' ? 0 : editForm.maxRetouch,
          maxPhotobook: editForm.deliveryType === 'POST_EDIT' ? 0 : editForm.maxPhotobook,
          status: editForm.status,
          sourceType: editForm.sourceType,
          folderSlug: editForm.sourceType === 'MEDIA_FOLDER' ? editForm.folderSlug : undefined,
          driveFolderUrl:
            editForm.sourceType === 'GOOGLE_DRIVE' ? editForm.driveFolderUrl.trim() : undefined,
          driveFolderId: editScannedDriveFolderId || undefined,
          drivePhotos: editScannedDrivePhotos.length > 0 ? editScannedDrivePhotos : undefined,
          studioMessage: editForm.studioMessage.trim() || null,
          allowDownload: editForm.allowDownload,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi lưu thay đổi dự án.');
      }

      showToast(data.message || `Đã lưu thay đổi cho dự án "${editForm.coupleName.trim()}"!`);
      setEditingGallery(null);
      await fetchGalleries();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi cập nhật dự án.');
    } finally {
      setSavingEdit(false);
    }
  };

  // Open Details Modal
  const handleOpenDetails = async (id: string) => {
    setSelectedGalleryId(id);
    setDetailLoading(true);
    setDetailMediaStats(null);
    setActiveDetailTab('retouch');
    setIsCopiedFileList(false);

    try {
      const res = await fetch(`/api/admin/proofing/${id}`);
      const data = await res.json();
      if (data.success) {
        setDetailGallery(data.gallery);
        setDetailPhotos(data.photos || []);
        setDetailSelections(data.selections || {});
        setDetailMediaStats(data.mediaChunkStats || null);
        if (data.gallery?.deliveryType === 'POST_EDIT') {
          setActiveDetailTab('all');
        }
      } else {
        alert(data.error || 'Không thể tải chi tiết dự án.');
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi khi tải chi tiết dự án.');
    } finally {
      setDetailLoading(false);
    }
  };

  // Delete Gallery
  const handleDeleteGallery = async (id: string, name: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa dự án trả ảnh của "${name}"?\n(Lưu ý: Thư mục ảnh gốc trên máy chủ KHÔNG bị xóa).`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/proofing/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || 'Đã xóa dự án.');
        fetchGalleries();
        if (selectedGalleryId === id) {
          setSelectedGalleryId(null);
        }
      } else {
        alert(data.error || 'Lỗi khi xóa.');
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi kết nối.');
    }
  };

  // Update Status
  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/admin/proofing/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Đã chuyển trạng thái dự án sang "${newStatus}".`);
        fetchGalleries();
        if (detailGallery) {
          setDetailGallery({ ...detailGallery, status: newStatus as any });
        }
      } else {
        alert(data.error || 'Lỗi khi cập nhật trạng thái.');
      }
    } catch (err: any) {
      alert(err.message || 'Lỗi kết nối.');
    }
  };

  const handleReopenForClient = async (item: ClientGalleryItem) => {
    try {
      const res = await fetch(`/api/admin/proofing/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'OPEN' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể mở khóa dự án.');
      }
      showToast(`🔓 Đã mở khóa cho ${item.coupleName} chọn ảnh lại (giữ nguyên các ảnh đã chọn)!`);
      fetchGalleries();
    } catch (err: any) {
      alert(err.message || 'Lỗi khi mở khóa dự án.');
    }
  };

  // 1-Click Copy Zalo Message (supports /tra-anh/[slug]?pin=... auto-unlock)
  const handleCopyZaloMessage = (item: ClientGalleryItem) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://plusmoments.vn';
    const proofingUrl = `${origin}/tra-anh/${item.code}?pin=${item.pinCode}`;

    const text =
      item.deliveryType === 'POST_EDIT'
        ? `PlusMoments Studio trân trọng gửi tới hai bạn ${item.coupleName} trọn bộ ảnh cưới hoàn thiện sau chỉnh sửa:
🔗 Đường dẫn xem & lưu ảnh chất lượng cao: ${proofingUrl}
🔑 Mã PIN: ${item.pinCode}
Trọn bộ gồm ${item.totalPhotos} ảnh đã hoàn thiện màu sắc & hậu kỳ. Hai bạn có thể xem trực tiếp và lưu thẳng về Thư viện Ảnh trên điện thoại nhé!`
        : `PlusMoments Studio xin gửi tới hai bạn ${item.coupleName} cổng xem & chọn ảnh cưới riêng tư:
🔗 Đường dẫn mở nhanh: ${proofingUrl}
🔑 Mã PIN: ${item.pinCode}
Hạn mức gói: ${item.maxRetouch || 60} ảnh Chỉnh Ảnh (Retouch) và ${item.maxPhotobook} ảnh In Photobook. Chúc hai bạn xem ảnh thật nhiều cảm xúc!`;

    navigator.clipboard.writeText(text);
    setCopiedId(item.id);
    showToast('Đã sao chép lời nhắn kèm Link & Mã PIN để gửi Zalo!');
    setTimeout(() => setCopiedId(null), 3000);
  };

  // 1-Click Export Selected Filenames (Retouch / Photobook / Retouch Notes)
  const handleQuickExportFilenames = (item: ClientGalleryItem) => {
    let parsed: Record<string, { retouch?: boolean; photobook?: boolean; portrait?: boolean; note?: string }> = {};
    try {
      parsed = JSON.parse(item.selectionsJson || '{}');
    } catch {
      parsed = {};
    }

    const retouchFiles: string[] = [];
    const photobookFiles: string[] = [];
    const retouchLines: string[] = [];

    for (const [fileName, sel] of Object.entries(parsed)) {
      if (sel?.retouch || sel?.portrait) retouchFiles.push(fileName);
      if (sel?.photobook) photobookFiles.push(fileName);
      if (sel?.note && sel.note.trim()) {
        retouchLines.push(`- ${fileName}: ${sel.note.trim()}`);
      }
    }

    if (retouchFiles.length === 0 && photobookFiles.length === 0 && retouchLines.length === 0) {
      showToast('Khách hàng chưa chọn ảnh nào trong dự án này.');
      return;
    }

    const sections = [
      `=== DANH SÁCH CHỌN ẢNH: ${item.coupleName} ===`,
      `\nFILE CHỈNH ẢNH / RETOUCH (${retouchFiles.length}):\n${retouchFiles.join(', ') || '(Chưa chọn)'}`,
      `\n📖 FILE IN PHOTOBOOK (${photobookFiles.length}):\n${photobookFiles.join(', ') || '(Chưa chọn)'}`,
      `\n✎ GHI CHÚ RETOUCH CHI TIẾT (${retouchLines.length}):\n${retouchLines.join('\n') || '(Không có ghi chú)'}`,
    ];

    navigator.clipboard.writeText(sections.join('\n'));
    showToast(
      `📋 Đã chép danh sách file gốc (${retouchFiles.length} Chỉnh Ảnh, ${photobookFiles.length} Photobook, ${retouchLines.length} Ghi chú)!`
    );
  };

  // Copy Lightroom / Photoshop Filename Search Query
  const handleCopyLightroomFileNames = (filter: 'retouch' | 'photobook' | 'notes') => {
    if (filter === 'notes') {
      const noteLines = detailPhotos
        .filter((p) => Boolean(detailSelections[p.fileName]?.note?.trim()))
        .map((p) => `${p.fileName}: ${detailSelections[p.fileName]?.note?.trim()}`);

      if (noteLines.length === 0) {
        alert('Chưa có ảnh nào kèm ghi chú Retouch.');
        return;
      }

      navigator.clipboard.writeText(noteLines.join('\n'));
      setIsCopiedFileList(true);
      showToast(`Đã chép danh sách ${noteLines.length} ghi chú Retouch cho Photoshop!`);
      setTimeout(() => setIsCopiedFileList(false), 3000);
      return;
    }

    const selectedFileNames = detailPhotos
      .filter((p) => {
        const s = detailSelections[p.fileName];
        if (filter === 'retouch') return Boolean(s?.retouch || s?.portrait);
        return Boolean(s?.photobook);
      })
      .map((p) => p.fileName);

    if (selectedFileNames.length === 0) {
      alert('Chưa có ảnh nào trong mục này.');
      return;
    }

    const query = selectedFileNames.join(' ');
    navigator.clipboard.writeText(query);
    setIsCopiedFileList(true);
    showToast(
      `Đã chép ${selectedFileNames.length} tên tệp ${
        filter === 'retouch' ? 'Chỉnh Ảnh' : 'In Photobook'
      } để dán vào Lightroom!`
    );
    setTimeout(() => setIsCopiedFileList(false), 3000);
  };

  // Stats Counters (2-Track Dual Delivery)
  const totalCount = galleries.length;
  const preEditGalleries = galleries.filter((g) => g.deliveryType !== 'POST_EDIT');
  const postEditGalleries = galleries.filter((g) => g.deliveryType === 'POST_EDIT');
  const preOpenCount = preEditGalleries.filter((g) => g.status === 'OPEN').length;
  const preSubmittedCount = preEditGalleries.filter((g) => g.status === 'SUBMITTED').length;
  const totalPostEditSyncedPhotos = postEditGalleries.reduce(
    (sum, g) => sum + (g.mediaTotalCount || g.mediaSyncedCount || 0),
    0
  );
  const totalPostEditChunkedPhotos = postEditGalleries.reduce(
    (sum, g) => sum + (g.mediaChunkedCount || 0),
    0
  );

  const visibleGalleries =
    activeTrackFilter === 'PRE_EDIT'
      ? preEditGalleries
      : activeTrackFilter === 'POST_EDIT'
        ? postEditGalleries
        : galleries;

  return (
    <div className="space-y-6">
      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[100] px-4 py-3 bg-stone-900 text-amber-300 text-xs rounded-xl shadow-2xl border border-amber-500/30 flex items-center gap-2">
          <Aperture className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <h1 className="font-serif text-2xl font-light text-charcoal-900 tracking-wide flex flex-wrap items-center gap-2.5">
            <span>Cổng Trả Ảnh Khách Hàng (Proofing)</span>
            <span className="text-xs bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full font-mono font-medium border border-amber-300">
              2 Phân Luồng · PIN Bảo Mật
            </span>
          </h1>
          <p className="text-xs text-charcoal-500 font-light mt-1">
            Luồng 1 trả ảnh gốc cho khách chọn Retouch/Photobook; Luồng 2 trả ảnh hoàn thiện tự động lưu vào Kho Media &amp; chạy AI Chunks làm nguồn cho Album, Blog SEO &amp; Fanpage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleOpenCreateModal('PRE_EDIT')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-stone-50 text-charcoal-900 border border-stone-300 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-700" />
            <span>Trả Ảnh Trước Chỉnh Sửa</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenCreateModal('POST_EDIT')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-charcoal-900 hover:bg-[#8E6D45] text-white rounded-xl text-xs font-semibold tracking-wide transition-all shadow-md hover:shadow-lg cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 text-[#D4B996]" />
            <span>Trả Ảnh Sau Chỉnh Sửa</span>
          </button>
        </div>
      </div>

      {/* STATS OVERVIEW CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white border border-stone-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-stone-500 block">Tổng Dự Án</span>
          <span className="font-serif text-2xl text-charcoal-900 font-light">{totalCount}</span>
        </div>
        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-amber-800 block">
            Luồng 1 · Trước Chỉnh Sửa
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl text-amber-900 font-light">
              {preEditGalleries.length}
            </span>
            <span className="text-[11px] text-amber-800/80 font-mono">
              ({preOpenCount} đang chọn · {preSubmittedCount} đã chốt)
            </span>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-emerald-800 block">
            Luồng 2 · Sau Chỉnh Sửa
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl text-emerald-900 font-light">
              {postEditGalleries.length}
            </span>
            <span className="text-[11px] text-emerald-800/80 font-mono">bộ hoàn thiện</span>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-[#8E6D45] block">
            Tài Nguyên Kho Media &amp; AI Chunks
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-serif text-2xl text-[#1C1917] font-light">
              {totalPostEditSyncedPhotos}
            </span>
            <span className="text-[11px] text-[#78716C] font-mono">
              ảnh ({totalPostEditChunkedPhotos} đã Chunk)
            </span>
          </div>
        </div>
      </div>

      {/* 2-TRACK SEGMENTED FILTER TABS */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-stone-100/90 border border-stone-200/80">
        <button
          type="button"
          onClick={() => setActiveTrackFilter('ALL')}
          className={`flex-1 min-w-[140px] px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTrackFilter === 'ALL'
              ? 'bg-white text-charcoal-900 shadow-xs border border-stone-200'
              : 'text-stone-600 hover:text-charcoal-900'
          }`}
        >
          <span>Tất Cả Dự Án</span>
          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-[10px] font-mono text-stone-700">
            {totalCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTrackFilter('PRE_EDIT')}
          className={`flex-1 min-w-[200px] px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTrackFilter === 'PRE_EDIT'
              ? 'bg-white text-amber-950 shadow-xs border border-amber-300'
              : 'text-stone-600 hover:text-charcoal-900'
          }`}
        >
          <Heart className="w-3.5 h-3.5 text-amber-700" />
          <span>Luồng 1 · Trước Chỉnh Sửa</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-[10px] font-mono text-amber-900">
            {preEditGalleries.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTrackFilter('POST_EDIT')}
          className={`flex-1 min-w-[220px] px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            activeTrackFilter === 'POST_EDIT'
              ? 'bg-[#1C1917] text-[#FAF7F2] shadow-xs border border-[#1C1917]'
              : 'text-stone-600 hover:text-charcoal-900'
          }`}
        >
          <Database
            className={`w-3.5 h-3.5 ${
              activeTrackFilter === 'POST_EDIT' ? 'text-[#D4B996]' : 'text-[#8E6D45]'
            }`}
          />
          <span>Luồng 2 · Sau Chỉnh Sửa (Auto Kho Media)</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
              activeTrackFilter === 'POST_EDIT'
                ? 'bg-[#A68256] text-white'
                : 'bg-emerald-100 text-emerald-900'
            }`}
          >
            {postEditGalleries.length}
          </span>
        </button>
      </div>

      {/* GALLERIES LIST */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-stone-400 space-y-3 bg-white rounded-2xl border border-stone-200">
          <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
          <p className="text-xs">Đang tải danh sách dự án trả ảnh...</p>
        </div>
      ) : visibleGalleries.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-stone-200 p-8 space-y-4">
          <Folder className="w-12 h-12 text-stone-300 mx-auto" />
          <div className="space-y-1">
            <h3 className="font-serif text-lg text-charcoal-800">
              {activeTrackFilter === 'POST_EDIT'
                ? 'Chưa có bộ ảnh hoàn thiện nào ở Luồng 2'
                : activeTrackFilter === 'PRE_EDIT'
                  ? 'Chưa có dự án chọn ảnh nào ở Luồng 1'
                  : 'Chưa có dự án trả ảnh nào'}
            </h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              {activeTrackFilter === 'POST_EDIT'
                ? 'Tạo dự án Trả Ảnh Sau Chỉnh Sửa để bàn giao ảnh hoàn thiện cho dâu rể, đồng thời tự động lưu vào Kho Media & chạy AI Chunks cho Album, Blog.'
                : 'Chọn một trong hai phân luồng phía trên để tạo cổng trả ảnh riêng tư có mã PIN cho dâu rể.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleOpenCreateModal(activeTrackFilter === 'POST_EDIT' ? 'POST_EDIT' : 'PRE_EDIT')
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-charcoal-900 text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {activeTrackFilter === 'POST_EDIT'
                  ? 'Tạo Dự Án Trả Ảnh Sau Chỉnh Sửa'
                  : 'Tạo Dự Án Trả Ảnh Đầu Tiên'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleGalleries.map((item) => {
            const isPostEdit = item.deliveryType === 'POST_EDIT';
            const isSubmitted = item.status === 'SUBMITTED';
            const isCompleted = item.status === 'COMPLETED';
            const syncedFolderSlug = item.mediaSyncedFolderSlug || item.folderSlug || '';
            const mediaTotal = item.mediaTotalCount || item.mediaSyncedCount || item.totalPhotos || 0;
            const mediaChunked = item.mediaChunkedCount || 0;
            const chunkPct = mediaTotal > 0 ? Math.min(100, Math.round((mediaChunked / mediaTotal) * 100)) : 0;

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group ${
                  isPostEdit ? 'border-[#A68256]/45' : 'border-stone-200/90'
                }`}
              >
                {/* CARD HEADER & COVER */}
                <div>
                  <div className="relative h-40 bg-stone-100 overflow-hidden border-b border-stone-200/80">
                    {item.coverImage ? (
                      <img
                        src={item.coverImage}
                        alt={item.coupleName}
                        className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
                        <ImageIcon className="w-8 h-8 text-stone-300" />
                      </div>
                    )}

                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                    {/* Track + Status Badge */}
                    <div className="absolute top-3 left-3 flex flex-col items-start gap-1">
                      {isPostEdit ? (
                        <span className="px-2.5 py-1 rounded-full bg-[#1C1917]/90 text-[#E5C99B] border border-[#A68256]/60 text-[10px] font-semibold tracking-wider uppercase backdrop-blur-sm flex items-center gap-1 shadow-sm">
                          <Database className="w-3 h-3" />
                          <span>Sau Chỉnh Sửa · Hoàn Thiện</span>
                        </span>
                      ) : isSubmitted ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[10px] font-semibold tracking-wider uppercase backdrop-blur-sm flex items-center gap-1 shadow-sm">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Trước Sửa · Đã Chốt</span>
                        </span>
                      ) : isCompleted ? (
                        <span className="px-2.5 py-1 rounded-full bg-stone-700/90 text-white text-[10px] font-semibold tracking-wider uppercase backdrop-blur-sm">
                          Trước Sửa · Hoàn Tất
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/90 text-white text-[10px] font-semibold tracking-wider uppercase backdrop-blur-sm flex items-center gap-1 shadow-sm">
                          <Clock className="w-3 h-3" />
                          <span>Trước Sửa · Đang Chọn</span>
                        </span>
                      )}
                    </div>

                    {/* PIN Badge */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-white font-mono text-[11px] font-bold border border-white/20 flex items-center gap-1">
                        <Lock className="w-3 h-3 text-amber-300" />
                        <span>PIN: {item.pinCode}</span>
                      </span>
                    </div>

                    {/* Couple Name on Cover */}
                    <div className="absolute bottom-3 left-3 right-3">
                      <h3 className="font-serif text-lg text-white font-medium drop-shadow-md truncate">
                        {item.coupleName}
                      </h3>
                      <div className="flex items-center gap-2 text-[11px] text-stone-300 font-light">
                        {item.shootDate && <span>{item.shootDate} •</span>}
                        <span>📁 {item.totalPhotos} ảnh</span>
                        {item.sourceType === 'GOOGLE_DRIVE' && <span>• Google Drive</span>}
                      </div>
                    </div>
                  </div>

                  {/* BODY: TRACK 2 (AUTO MEDIA + AI CHUNKS) VS TRACK 1 (SELECTION PROGRESS) */}
                  <div className="p-4 space-y-3">
                    {isPostEdit ? (
                      <div className="space-y-2.5">
                        {/* Media Library Sync Status */}
                        <div className="p-3 rounded-xl bg-[#FDFBF7] border border-[#A68256]/30 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                              {item.mediaSyncStatus === 'SYNCING' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A68256]" />
                              ) : item.mediaSyncStatus === 'SYNCED' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              ) : item.mediaSyncStatus === 'FAILED' ? (
                                <AlertCircle className="w-3.5 h-3.5 text-red-600" />
                              ) : (
                                <Database className="w-3.5 h-3.5 text-[#A68256]" />
                              )}
                              <span>
                                {item.mediaSyncStatus === 'SYNCING'
                                  ? `Đang lưu Kho Media (${item.mediaSyncedCount || 0}/${item.totalPhotos})...`
                                  : item.mediaSyncStatus === 'SYNCED'
                                    ? `Đã lưu Kho Media (${mediaTotal} ảnh)`
                                    : item.mediaSyncStatus === 'PARTIAL'
                                      ? `Đã lưu một phần (${item.mediaSyncedCount || 0}/${item.totalPhotos})`
                                      : item.mediaSyncStatus === 'FAILED'
                                        ? 'Đồng bộ Kho Media thất bại'
                                        : 'Chưa đồng bộ Kho Media'}
                              </span>
                            </span>
                            {syncedFolderSlug && (
                              <span className="font-mono text-[10px] text-[#8E6D45] truncate max-w-[110px]" title={syncedFolderSlug}>
                                /{syncedFolderSlug}
                              </span>
                            )}
                          </div>

                          {/* AI Vision Chunks Progress Bar */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-[#57534E] flex items-center gap-1">
                                <Layers className="w-3 h-3 text-[#A68256]" />
                                <span>AI Chunks (Album · Blog · Ads):</span>
                              </span>
                              <span className="font-mono font-bold text-[#1C1917]">
                                {mediaChunked}/{mediaTotal} ({chunkPct}%)
                              </span>
                            </div>
                            <div className="w-full bg-stone-200 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  chunkPct >= 100 && mediaTotal > 0
                                    ? 'bg-emerald-500'
                                    : 'bg-[#A68256]'
                                }`}
                                style={{ width: `${chunkPct}%` }}
                              />
                            </div>
                          </div>

                          {item.mediaSyncError && (
                            <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                              {item.mediaSyncError}
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {/* Retouch Progress (First) */}
                          <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-stone-600">
                              <span className="flex items-center gap-1 font-medium text-stone-800">
                                <Aperture className="w-3 h-3 text-[#A68256]" />
                                <span>Chỉnh Ảnh:</span>
                              </span>
                              <span className="font-mono font-bold text-stone-900">
                                {item.retouchCount ?? item.portraitCount ?? 0}/{item.maxRetouch || 60}
                              </span>
                            </div>
                            <div className="w-full bg-stone-200 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  (item.retouchCount ?? 0) >= (item.maxRetouch || 60)
                                    ? 'bg-emerald-500'
                                    : 'bg-[#A68256]'
                                }`}
                                style={{
                                  width: `${Math.min(
                                    100,
                                    ((item.retouchCount ?? 0) / (item.maxRetouch || 60)) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>

                          {/* Photobook Progress (Second) */}
                          <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-stone-600">
                              <span className="flex items-center gap-1 font-medium text-stone-800">
                                <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                                <span>Photobook:</span>
                              </span>
                              <span className="font-mono font-bold text-stone-900">
                                {item.photobookCount}/{item.maxPhotobook}
                              </span>
                            </div>
                            <div className="w-full bg-stone-200 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  item.photobookCount >= item.maxPhotobook ? 'bg-emerald-500' : 'bg-rose-500'
                                }`}
                                style={{
                                  width: `${Math.min(100, (item.photobookCount / (item.maxPhotobook || 1)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {item.notesCount > 0 && (
                          <div className="text-[11px] text-stone-600 bg-amber-50/80 border border-amber-200/80 p-2 rounded-lg flex items-center gap-1.5">
                            <MessageSquare className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Có <strong>{item.notesCount}</strong> ảnh kèm ghi chú chỉnh sửa của dâu rể</span>
                          </div>
                        )}

                        {item.clientNote && (
                          <p className="text-[11px] text-stone-500 italic bg-stone-50 p-2 rounded-lg line-clamp-2 border border-stone-200/60">
                            &ldquo;{item.clientNote}&rdquo;
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* CARD FOOTER ACTIONS */}
                <div className="p-4 pt-0 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {/* Copy Link + PIN Button */}
                    <button
                      type="button"
                      onClick={() => handleCopyZaloMessage(item)}
                      className="py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-amber-300 cursor-pointer"
                      title="Sao chép tin nhắn Zalo kèm Link & PIN"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-800 font-bold">Đã Chép!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-amber-700" />
                          <span>Gửi Zalo</span>
                        </>
                      )}
                    </button>

                    {/* View Details Modal Button */}
                    <button
                      type="button"
                      onClick={() => handleOpenDetails(item.id)}
                      className="py-2 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isPostEdit ? 'Xem Bộ Ảnh' : 'Xem Lựa Chọn'}</span>
                    </button>
                  </div>

                  {isPostEdit ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <Link
                          href={
                            syncedFolderSlug
                              ? `/admin/media?folder=${encodeURIComponent(syncedFolderSlug)}`
                              : '/admin/media'
                          }
                          className="py-2 px-2.5 rounded-xl bg-[#FDFBF7] hover:bg-[#F3EDE4] text-[#8E6D45] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors border border-[#A68256]/35"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Mở Kho Media</span>
                        </Link>
                        <Link
                          href="/admin/albums?action=create"
                          className="py-2 px-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors border border-emerald-200"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Tạo Album</span>
                        </Link>
                      </div>

                      <button
                        type="button"
                        disabled={syncingMediaId === item.id || item.mediaSyncStatus === 'SYNCING'}
                        onClick={() => handleSyncMediaForPostEdit(item)}
                        className="w-full py-2 px-3 rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors border border-stone-200 cursor-pointer disabled:opacity-60"
                      >
                        {syncingMediaId === item.id || item.mediaSyncStatus === 'SYNCING' ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A68256]" />
                            <span>Đang đồng bộ Kho Media &amp; AI Chunks...</span>
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 text-[#A68256]" />
                            <span>Đồng Bộ Lại Kho Media &amp; AI Chunks</span>
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <>
                      {(isSubmitted || isCompleted) && (
                        <button
                          type="button"
                          onClick={() => handleReopenForClient(item)}
                          className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors border border-emerald-300 cursor-pointer"
                        >
                          <Unlock className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Mở Khóa Cho Khách Chọn Lại</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleQuickExportFilenames(item)}
                        className="w-full py-2 px-3 rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-800 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors border border-stone-200 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#A68256]" />
                        <span>Xuất Danh Sách Tên File Khách Đã Chọn</span>
                      </button>
                    </>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-[11px] text-stone-500">
                    <Link
                      href={`/tra-anh/${item.code}`}
                      target="_blank"
                      className="hover:text-charcoal-900 transition-colors inline-flex items-center gap-1"
                    >
                      <span>Mở link khách</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(item)}
                        className="text-stone-600 hover:text-[#8C6D46] hover:bg-amber-50/70 transition-colors px-2 py-1 rounded-lg inline-flex items-center gap-1 font-medium cursor-pointer"
                        title="Chỉnh sửa thông tin dự án trả ảnh"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Chỉnh sửa</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteGallery(item.id, item.coupleName)}
                        className="text-stone-400 hover:text-red-600 transition-colors p-1 cursor-pointer"
                        title="Xóa dự án trả ảnh"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE PROJECT MODAL (2-TRACK + ZERO-PLACEHOLDER + MULTI-SOURCE) */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => !submitting && setIsCreateOpen(false)}
        title={
          createForm.deliveryType === 'POST_EDIT'
            ? 'Trả Ảnh Sau Chỉnh Sửa (Ảnh Hoàn Thiện)'
            : 'Trả Ảnh Trước Chỉnh Sửa (Khách Chọn Ảnh)'
        }
        subtitle={
          createForm.deliveryType === 'POST_EDIT'
            ? 'Bàn giao ảnh đã hoàn thiện cho dâu rể — tự động lưu vào Kho Media & chạy AI Chunks cho Album, Blog & Fanpage'
            : 'Kết nối Kho Media nội bộ hoặc Thư mục Google Drive và cấp mã PIN riêng cho cặp đôi chọn ảnh Retouch/Photobook'
        }
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {/* 2-TRACK DELIVERY SELECTOR */}
          <div className="space-y-1.5">
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 font-medium">
              Phân Luồng Trả Ảnh <span className="text-luxury-600">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setCreateForm((prev) => ({
                    ...prev,
                    deliveryType: 'PRE_EDIT',
                    autoIngestToMedia: false,
                    sourceType: prev.sourceType === 'DIRECT_UPLOAD' ? 'MEDIA_FOLDER' : prev.sourceType,
                  }))
                }
                className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                  createForm.deliveryType === 'PRE_EDIT'
                    ? 'bg-amber-50 border-amber-400 text-amber-950 ring-1 ring-amber-400'
                    : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-amber-700" />
                  <span>Luồng 1 · Trước Chỉnh Sửa</span>
                </div>
                <p className="text-[10px] text-stone-500 mt-0.5 leading-snug">
                  Gửi ảnh gốc cho dâu rể chọn Retouch &amp; Photobook
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCreateForm((prev) => ({
                    ...prev,
                    deliveryType: 'POST_EDIT',
                    autoIngestToMedia: true,
                  }))
                }
                className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                  createForm.deliveryType === 'POST_EDIT'
                    ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF7F2] ring-1 ring-[#A68256]'
                    : 'bg-white border-stone-200 text-stone-600 hover:border-stone-400'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <Database
                    className={`w-3.5 h-3.5 ${
                      createForm.deliveryType === 'POST_EDIT' ? 'text-[#D4B996]' : 'text-[#8E6D45]'
                    }`}
                  />
                  <span>Luồng 2 · Sau Chỉnh Sửa</span>
                </div>
                <p
                  className={`text-[10px] mt-0.5 leading-snug ${
                    createForm.deliveryType === 'POST_EDIT' ? 'text-stone-300' : 'text-stone-500'
                  }`}
                >
                  Tự lưu Kho Media + AI Chunks cho Album &amp; Blog
                </p>
              </button>
            </div>
          </div>

          {createForm.deliveryType === 'POST_EDIT' && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FDFBF7] border border-[#A68256]/40 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={createForm.autoIngestToMedia}
                onChange={(e) =>
                  setCreateForm({ ...createForm, autoIngestToMedia: e.target.checked })
                }
                className="mt-0.5 w-4 h-4 rounded accent-[#A68256] cursor-pointer"
              />
              <div className="text-[11px] leading-relaxed text-[#44403C]">
                <span className="font-semibold text-[#1C1917] block">
                  Tự động lưu vào Kho Media &amp; chạy AI Vision Chunks nền
                </span>
                Toàn bộ ảnh hoàn thiện sẽ tự chuyển sang WebP chuẩn hóa, phân loại ngữ cảnh AI (Chunks) và sẵn sàng làm nguồn tài nguyên cho Bộ Sưu Tập Album, Blog SEO &amp; Auto-Post Fanpage.
              </div>
            </label>
          )}

          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
              Tên Dâu Rể <span className="text-luxury-600">*</span>
            </label>
            <input
              type="text"
              required
              value={createForm.coupleName}
              onChange={(e) => setCreateForm({ ...createForm, coupleName: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
            />
          </div>

          {/* Media Source Selector Tabs */}
          <div className="space-y-2.5">
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 font-medium">
              Nguồn Thư Mục Ảnh <span className="text-luxury-600">*</span>
            </label>
            <div
              className={`grid gap-2 ${
                createForm.deliveryType === 'POST_EDIT' ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {createForm.deliveryType === 'POST_EDIT' && (
                <button
                  type="button"
                  onClick={() => setCreateForm({ ...createForm, sourceType: 'DIRECT_UPLOAD' })}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    createForm.sourceType === 'DIRECT_UPLOAD'
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Tải Ảnh Từ Máy</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setCreateForm({ ...createForm, sourceType: 'MEDIA_FOLDER' })}
                className={`py-2.5 px-2.5 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  createForm.sourceType === 'MEDIA_FOLDER'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                <span>Kho Media</span>
              </button>
              <button
                type="button"
                onClick={() => setCreateForm({ ...createForm, sourceType: 'GOOGLE_DRIVE' })}
                className={`py-2.5 px-2.5 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  createForm.sourceType === 'GOOGLE_DRIVE'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Google Drive</span>
              </button>
            </div>

            {createForm.sourceType === 'DIRECT_UPLOAD' ? (
              <div className="space-y-2.5">
                <input
                  ref={directUploadInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const list = Array.from(e.target.files || []);
                    if (list.length > 0) {
                      setDirectUploadFiles(list);
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => directUploadInputRef.current?.click()}
                  className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-[#A68256]/50 bg-[#FDFBF7] hover:bg-[#F3EDE4]/70 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-5 h-5 text-[#8E6D45]" />
                  <span className="text-xs font-semibold text-[#1C1917]">
                    {directUploadFiles.length > 0
                      ? `Đã chọn ${directUploadFiles.length} ảnh hoàn thiện (Bấm để chọn lại)`
                      : 'Chọn nhiều ảnh hoàn thiện từ máy tính (.JPG, .PNG, .WEBP)'}
                  </span>
                  <span className="text-[11px] text-[#78716C] font-light">
                    Hệ thống tự tạo thư mục mới trong Kho Media, nén WebP 2K và tự chạy AI Chunks
                  </span>
                </button>

                {directUploadProgress && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-amber-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang tải ảnh lên Kho Media...</span>
                      </span>
                      <span className="font-mono">
                        {directUploadProgress.done}/{directUploadProgress.total}
                      </span>
                    </div>
                    <div className="w-full bg-amber-200/70 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="h-full bg-[#A68256] transition-all"
                        style={{
                          width: `${Math.round(
                            (directUploadProgress.done / Math.max(1, directUploadProgress.total)) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : createForm.sourceType === 'MEDIA_FOLDER' ? (
              <div>
                <select
                  required
                  value={createForm.folderSlug}
                  onChange={(e) => setCreateForm({ ...createForm, folderSlug: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
                >
                  <option value="">-- Chọn thư mục ảnh của khách --</option>
                  {folders.map((f) => {
                    const count = f.imageCount ?? f.fileCount ?? 0;
                    return (
                      <option key={f.slug} value={f.slug}>
                        📁 {f.name} ({count} ảnh • {f.formattedSize})
                      </option>
                    );
                  })}
                </select>
                <p className="text-[11px] text-stone-500 mt-1 font-light">
                  {createForm.deliveryType === 'POST_EDIT'
                    ? 'Tự động đồng bộ và kích hoạt AI Vision Chunking cho toàn bộ ảnh chưa chunk trong thư mục này.'
                    : 'Hệ thống tự động quét toàn bộ ảnh chất lượng cao trong thư mục Kho Media nội bộ.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={createForm.driveFolderUrl}
                    onChange={(e) => {
                      setCreateForm({ ...createForm, driveFolderUrl: e.target.value });
                      setDriveScanError('');
                    }}
                    className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
                  />
                  <button
                    type="button"
                    disabled={scanningDrive}
                    onClick={handleScanDriveFolder}
                    className="px-4 py-2.5 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {scanningDrive ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Cloud className="w-3.5 h-3.5" />
                    )}
                    <span>Quét Thư Mục</span>
                  </button>
                </div>
                <p className="text-[11px] text-stone-500 font-light">
                  {createForm.deliveryType === 'POST_EDIT'
                    ? 'Dán link Google Drive công khai chứa ảnh hoàn thiện — hệ thống tự tải nền vào Kho Media & tự chạy AI Chunks.'
                    : 'Dán đường dẫn thư mục Google Drive đã bật quyền công khai (Bất kỳ ai có đường liên kết đều có thể xem).'}
                </p>

                {driveScanError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{driveScanError}</span>
                  </div>
                )}

                {scannedDrivePhotos.length > 0 && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                    <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>✓ Tìm thấy {scannedDrivePhotos.length} ảnh gốc từ Google Drive</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {scannedDrivePhotos.slice(0, 5).map((p) => (
                        <div key={p.id} className="space-y-0.5">
                          <img
                            src={p.thumbUrl}
                            alt={p.fileName}
                            className="w-full aspect-square object-cover object-[50%_18%] rounded-lg border border-emerald-200"
                          />
                          <p className="text-[9px] font-mono text-emerald-900 truncate">
                            {p.fileName}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Security PIN */}
          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
              Mã PIN Bảo Mật
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={createForm.pinCode}
                onChange={(e) =>
                  setCreateForm({ ...createForm, pinCode: e.target.value })
                }
                className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono font-bold tracking-wider"
              />
              <button
                type="button"
                title="Tạo mã PIN 6 số ngẫu nhiên"
                onClick={() =>
                  setCreateForm({
                    ...createForm,
                    pinCode: Math.floor(100000 + Math.random() * 900000).toString(),
                  })
                }
                className="px-3.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 inline-flex items-center gap-1.5 text-xs cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tạo Ngẫu Nhiên</span>
              </button>
            </div>
          </div>

          {/* Retouch & Photobook Limits — Track 1 (PRE_EDIT) ONLY */}
          {createForm.deliveryType !== 'POST_EDIT' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Hạn Mức Chỉnh Ảnh (Retouch)
                </label>
                <input
                  type="number"
                  value={createForm.maxRetouch}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, maxRetouch: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Hạn Mức Ảnh In Photobook
                </label>
                <input
                  type="number"
                  value={createForm.maxPhotobook}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, maxPhotobook: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
              Ghi Chú / Lời Nhắn Cho Dâu Rể
            </label>
            <textarea
              rows={2}
              value={createForm.studioMessage}
              onChange={(e) => setCreateForm({ ...createForm, studioMessage: e.target.value })}
              className="w-full px-3.5 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="allowDownloadCheck"
              checked={createForm.allowDownload}
              onChange={(e) => setCreateForm({ ...createForm, allowDownload: e.target.checked })}
              className="rounded border-stone-300 text-amber-700 focus:ring-amber-500 cursor-pointer"
            />
            <label htmlFor="allowDownloadCheck" className="text-xs text-charcoal-700 select-none cursor-pointer">
              Cho phép cô dâu chú rể tải ảnh về máy tính / điện thoại
            </label>
          </div>

          <div className="pt-3 border-t border-stone-200 flex justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-charcoal-900 hover:bg-[#8E6D45] text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50 shadow-md cursor-pointer transition-colors"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> : <Plus className="w-4 h-4 text-amber-400" />}
              <span>
                {createForm.deliveryType === 'POST_EDIT'
                  ? 'Bàn Giao & Nhập Kho Media'
                  : 'Khởi Tạo Cổng Trả Ảnh'}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* DETAILS & SELECTION / MEDIA CHUNK STATUS MODAL */}
      <Modal
        isOpen={Boolean(selectedGalleryId)}
        onClose={() => setSelectedGalleryId(null)}
        title={
          detailGallery
            ? detailGallery.deliveryType === 'POST_EDIT'
              ? `Bộ Ảnh Hoàn Thiện: ${detailGallery.coupleName}`
              : `Kết Quả Chọn Ảnh: ${detailGallery.coupleName}`
            : 'Chi Tiết Dự Án'
        }
        subtitle={
          detailGallery
            ? `Đường dẫn: /tra-anh/${detailGallery.code} • Mã PIN: ${detailGallery.pinCode}`
            : undefined
        }
        maxWidth="max-w-4xl"
      >
        {detailLoading || !detailGallery ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3 text-stone-400">
            <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
            <p className="text-xs">Đang tải thông tin bộ ảnh...</p>
          </div>
        ) : detailGallery.deliveryType === 'POST_EDIT' ? (
          <div className="space-y-5">
            {/* POST_EDIT RESOURCE SUMMARY BAR */}
            <div className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#1C1917] text-[#E5C99B] text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    <span>Luồng 2 · Sau Chỉnh Sửa</span>
                  </span>
                  <span className="text-xs font-semibold text-[#1C1917]">
                    AI Chunks: {detailMediaStats?.chunkedFiles ?? 0}/{detailMediaStats?.totalFiles ?? detailPhotos.length} ảnh đã phân tích
                  </span>
                </div>
                <p className="text-[11px] text-[#57534E]">
                  Thư mục Kho Media:{' '}
                  <strong className="font-mono text-[#8E6D45]">
                    {detailMediaStats?.folderSlug || detailGallery.mediaSyncedFolderSlug || detailGallery.folderSlug || 'Đang khởi tạo'}
                  </strong>{' '}
                  • Tự động chia sẻ làm nguồn tài nguyên cho Album, Blog SEO &amp; Auto-Post Fanpage.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingMediaId === detailGallery.id}
                  onClick={() => handleSyncMediaForPostEdit(detailGallery)}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F3EDE4] border border-[#A68256]/40 text-[#8E6D45] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingMediaId === detailGallery.id ? 'animate-spin' : ''}`} />
                  <span>Đồng Bộ &amp; Chunk Lại</span>
                </button>
                <Link
                  href={
                    detailMediaStats?.folderSlug || detailGallery.mediaSyncedFolderSlug
                      ? `/admin/media?folder=${encodeURIComponent(
                          detailMediaStats?.folderSlug || detailGallery.mediaSyncedFolderSlug || ''
                        )}`
                      : '/admin/media'
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#1C1917] hover:bg-[#8E6D45] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#D4B996]" />
                  <span>Mở Trong Kho Media</span>
                </Link>
              </div>
            </div>

            {/* POST_EDIT PHOTO GRID WITH AI CHUNK BADGES */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-[500px] overflow-y-auto pr-1 custom-scrollbar">
              {detailPhotos.map((photo) => (
                <div
                  key={photo.fileName}
                  className="group relative rounded-xl overflow-hidden bg-stone-100 border border-stone-200 flex flex-col justify-between"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden">
                    <img
                      src={photo.thumbUrl}
                      alt={photo.fileName}
                      className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
                      {photo.isChunked ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-700/95 text-white text-[9px] font-semibold inline-flex items-center gap-0.5 shadow-sm">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          <span>Đã Chunk{photo.aestheticScore ? ` · ${photo.aestheticScore}đ` : ''}</span>
                        </span>
                      ) : photo.mediaSynced ? (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-600/95 text-white text-[9px] font-semibold inline-flex items-center gap-0.5 shadow-sm">
                          <Clock className="w-2.5 h-2.5" />
                          <span>Chờ Chunk</span>
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-full bg-stone-800/85 text-stone-200 text-[9px] font-semibold shadow-sm">
                          Chưa nhập kho
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-2 space-y-0.5 bg-white">
                    <p className="font-mono text-[10px] text-stone-700 truncate" title={photo.fileName}>
                      {photo.fileName}
                    </p>
                    {photo.chunkTitle && (
                      <p className="text-[10px] text-[#8E6D45] truncate" title={photo.chunkTitle}>
                        {photo.chunkTitle}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* STATUS & ACTIONS BAR */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-stone-600">Trạng thái:</span>
                {detailGallery.status === 'SUBMITTED' ? (
                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-xs border border-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Khách Đã Chốt Danh Sách</span>
                  </span>
                ) : detailGallery.status === 'COMPLETED' ? (
                  <span className="px-3 py-1 rounded-full bg-stone-200 text-stone-800 font-semibold text-xs">
                    Đã Hoàn Tất Bàn Giao
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold text-xs border border-amber-300 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Đang Trong Quá Trình Chọn Ảnh</span>
                  </span>
                )}
              </div>

              {/* Status Switchers */}
              <div className="flex items-center gap-2">
                {detailGallery.status === 'SUBMITTED' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(detailGallery.id, 'COMPLETED')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium cursor-pointer"
                  >
                    Đánh dấu Hoàn tất
                  </button>
                )}
                {detailGallery.status !== 'OPEN' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(detailGallery.id, 'OPEN')}
                    className="px-3 py-1.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-medium cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Mở lại cho khách chọn lại</span>
                  </button>
                )}
              </div>
            </div>

            {/* LIGHTROOM EXPORT & ZIP DOWNLOAD TOOLBAR */}
            {(() => {
              const retouchTotal = detailPhotos.filter((p) =>
                Boolean(detailSelections[p.fileName]?.retouch || detailSelections[p.fileName]?.portrait)
              ).length;
              const photobookTotal = detailPhotos.filter((p) =>
                Boolean(detailSelections[p.fileName]?.photobook)
              ).length;
              const noteTotal = detailPhotos.filter((p) =>
                Boolean(detailSelections[p.fileName]?.note?.trim())
              ).length;

              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
                    <div className="flex items-center gap-2 text-xs font-medium text-amber-900">
                      <FileText className="w-4 h-4 text-amber-700" />
                      <span>Công cụ Ekip Hậu Kỳ:</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyLightroomFileNames('retouch')}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-stone-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Copy className="w-3 h-3 text-amber-700" />
                        <span>Chép tên file Chỉnh Ảnh ({retouchTotal})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyLightroomFileNames('photobook')}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-stone-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <Copy className="w-3 h-3 text-amber-700" />
                        <span>Chép tên file In Photobook ({photobookTotal})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyLightroomFileNames('notes')}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-stone-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <MessageSquare className="w-3 h-3 text-amber-700" />
                        <span>Chép Ghi Chú Retouch ({noteTotal})</span>
                      </button>

                      <a
                        href={`/api/admin/proofing/${detailGallery.id}/zip?type=selected`}
                        className="px-3 py-1.5 rounded-lg bg-charcoal-900 hover:bg-charcoal-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
                        download
                      >
                        <Download className="w-3.5 h-3.5 text-amber-400" />
                        <span>Tải ZIP Ảnh Đã Chọn (.JPG)</span>
                      </a>
                    </div>
                  </div>

                  {/* TAB SELECTOR (SYNCED: RETOUCH FIRST, PHOTOBOOK SECOND, NO LARGE FRAME) */}
                  <div className="flex flex-wrap items-center gap-2 border-b border-stone-200 pb-2">
                    <button
                      type="button"
                      onClick={() => setActiveDetailTab('retouch')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                        activeDetailTab === 'retouch'
                          ? 'bg-rose-50 text-rose-800 border border-rose-300 font-semibold'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />
                      <span>
                        Yêu thích / Chỉnh ảnh ({retouchTotal}/{detailGallery.maxRetouch || 60})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveDetailTab('photobook')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                        activeDetailTab === 'photobook'
                          ? 'bg-amber-50 text-amber-900 border border-amber-300 font-semibold'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                      <span>
                        In Photobook ({photobookTotal}/{detailGallery.maxPhotobook})
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveDetailTab('notes')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5 ${
                        activeDetailTab === 'notes'
                          ? 'bg-blue-50 text-blue-800 border border-blue-300 font-semibold'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                      <span>Có Ghi Chú ({noteTotal})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveDetailTab('all')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        activeDetailTab === 'all'
                          ? 'bg-stone-900 text-white font-semibold'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      Toàn Bộ Thư Mục ({detailPhotos.length})
                    </button>
                  </div>
                </>
              );
            })()}

            {/* TAB CONTENT GRID */}
            {(() => {
              const displayedPhotos = detailPhotos.filter((p) => {
                const s = detailSelections[p.fileName];
                if (activeDetailTab === 'retouch') return Boolean(s?.retouch || s?.portrait);
                if (activeDetailTab === 'photobook') return Boolean(s?.photobook);
                if (activeDetailTab === 'notes') return Boolean(s?.note?.trim());
                return true;
              });

              if (displayedPhotos.length === 0) {
                return (
                  <div className="py-16 text-center text-stone-400 space-y-2">
                    <ImageIcon className="w-10 h-10 text-stone-300 mx-auto" />
                    <p className="text-xs">Chưa có ảnh nào trong mục này.</p>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-[480px] overflow-y-auto pr-1 custom-scrollbar">
                  {displayedPhotos.map((photo) => {
                    const sel = detailSelections[photo.fileName];
                    const isRetouchSel = Boolean(sel?.retouch || sel?.portrait);
                    const isPhotobookSel = Boolean(sel?.photobook);

                    return (
                      <div
                        key={photo.fileName}
                        className="group relative rounded-xl overflow-hidden bg-stone-100 border border-stone-200 flex flex-col justify-between"
                      >
                        <div className="relative aspect-[3/4] w-full overflow-hidden">
                          <img
                            src={photo.thumbUrl}
                            alt={photo.fileName}
                            className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />

                          {/* Accurate Synced Selection Badges */}
                          <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
                            {isRetouchSel && (
                              <span
                                className="px-1.5 py-0.5 rounded-full bg-[#8B2635]/95 text-white text-[9px] font-semibold inline-flex items-center gap-0.5 shadow-sm"
                                title="Yêu thích / Chỉnh ảnh"
                              >
                                <Heart className="w-2.5 h-2.5 fill-white" />
                                <span>Chỉnh ảnh</span>
                              </span>
                            )}
                            {isPhotobookSel && (
                              <span
                                className="px-1.5 py-0.5 rounded-full bg-[#A68256]/95 text-white text-[9px] font-semibold inline-flex items-center gap-0.5 shadow-sm"
                                title="Chọn In Photobook"
                              >
                                <BookOpen className="w-2.5 h-2.5" />
                                <span>In</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-2 space-y-1 bg-white">
                          <p className="font-mono text-[10px] text-stone-700 truncate" title={photo.fileName}>
                            {photo.fileName}
                          </p>
                          {sel?.note && (
                            <p className="text-[10px] text-blue-700 bg-blue-50/80 p-1 rounded font-light line-clamp-2" title={sel.note}>
                              💬 {sel.note}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}
      </Modal>

      {/* EDIT PROJECT MODAL (ZERO-PLACEHOLDER + DUAL SOURCE + PRESERVE CLIENT SELECTIONS) */}
      <Modal
        isOpen={Boolean(editingGallery)}
        onClose={() => !savingEdit && setEditingGallery(null)}
        title={`Chỉnh Sửa Dự Án: ${editingGallery?.coupleName || ''}`}
        subtitle="Cập nhật tên dự án, mã PIN, ảnh bìa, hạn mức chọn ảnh, trạng thái và nguồn thư mục (giữ nguyên toàn bộ lựa chọn của khách)"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {/* Couple / Project Name */}
          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
              Tên Dự Án / Tên Dâu Rể <span className="text-luxury-600">*</span>
            </label>
            <input
              type="text"
              required
              value={editForm.coupleName}
              onChange={(e) => setEditForm({ ...editForm, coupleName: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
            />
          </div>

          {/* 2-Track Delivery Type Switcher in Edit Modal */}
          <div className="space-y-2">
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 font-medium">
              Phân Luồng Trả Ảnh
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setEditForm({ ...editForm, deliveryType: 'PRE_EDIT', autoIngestToMedia: false })
                }
                className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  editForm.deliveryType === 'PRE_EDIT'
                    ? 'bg-amber-50 text-amber-950 border-amber-400'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                Luồng 1 · Trước Chỉnh Sửa
              </button>
              <button
                type="button"
                onClick={() =>
                  setEditForm({ ...editForm, deliveryType: 'POST_EDIT', autoIngestToMedia: true })
                }
                className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  editForm.deliveryType === 'POST_EDIT'
                    ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                Luồng 2 · Sau Chỉnh Sửa
              </button>
            </div>
            {editForm.deliveryType === 'POST_EDIT' && (
              <label className="flex items-center gap-2 text-xs text-[#44403C] cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={editForm.autoIngestToMedia}
                  onChange={(e) =>
                    setEditForm({ ...editForm, autoIngestToMedia: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-[#A68256] cursor-pointer"
                />
                <span>Tự động lưu Kho Media &amp; chạy AI Chunks cho Album, Blog, Fanpage</span>
              </label>
            )}
          </div>

          {/* Status & PIN Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                Trạng Thái Dự Án
              </label>
              <select
                value={editForm.status}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    status: e.target.value as 'OPEN' | 'SUBMITTED' | 'COMPLETED',
                  })
                }
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
              >
                <option value="OPEN">ĐANG CHỌN ẢNH (Mở khóa cho khách)</option>
                <option value="SUBMITTED">KHÁCH ĐÃ CHỐT</option>
                <option value="COMPLETED">ĐÃ HOÀN TẤT</option>
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                Mã PIN Bảo Mật
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={editForm.pinCode}
                  onChange={(e) =>
                    setEditForm({ ...editForm, pinCode: e.target.value })
                  }
                  className="flex-1 min-w-0 px-3 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono font-bold tracking-wider"
                />
                <button
                  type="button"
                  title="Tạo mã PIN 6 số ngẫu nhiên mới"
                  onClick={() =>
                    setEditForm({
                      ...editForm,
                      pinCode: Math.floor(100000 + Math.random() * 900000).toString(),
                    })
                  }
                  className="px-3 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-600 inline-flex items-center gap-1 text-xs cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Ngẫu nhiên</span>
                </button>
              </div>
            </div>
          </div>

          {/* Retouch & Photobook Limits — Track 1 (PRE_EDIT) ONLY */}
          {editForm.deliveryType !== 'POST_EDIT' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Hạn Mức Chỉnh Ảnh (Retouch)
                </label>
                <input
                  type="number"
                  value={editForm.maxRetouch}
                  onChange={(e) =>
                    setEditForm({ ...editForm, maxRetouch: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Hạn Mức Ảnh In Photobook
                </label>
                <input
                  type="number"
                  value={editForm.maxPhotobook}
                  onChange={(e) =>
                    setEditForm({ ...editForm, maxPhotobook: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
                />
              </div>
            </div>
          )}

          {/* Cover Image URL + Quick Pick from Project Photos */}
          <div className="space-y-2">
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 font-medium">
              Ảnh Bìa Đại Diện (URL hoặc Chọn Nhanh Bên Dưới)
            </label>
            <div className="flex items-center gap-2.5">
              <div className="w-14 h-14 rounded-xl overflow-hidden border border-stone-200 bg-stone-100 shrink-0 flex items-center justify-center">
                {editForm.coverImage ? (
                  <img
                    src={editForm.coverImage}
                    alt="Cover preview"
                    className="w-full h-full object-cover object-[50%_18%]"
                  />
                ) : (
                  <ImageIcon className="w-5 h-5 text-stone-300" />
                )}
              </div>
              <input
                type="text"
                value={editForm.coverImage}
                onChange={(e) => setEditForm({ ...editForm, coverImage: e.target.value })}
                className="flex-1 min-w-0 px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
              />
            </div>

            {editGalleryPhotos.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto pb-1 pt-0.5">
                {editGalleryPhotos.slice(0, 12).map((p) => {
                  const isCurrentCover =
                    editForm.coverImage === p.thumbUrl || editForm.coverImage === p.url;
                  return (
                    <button
                      key={p.fileName}
                      type="button"
                      onClick={() => setEditForm({ ...editForm, coverImage: p.thumbUrl || p.url })}
                      className={`w-11 h-11 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                        isCurrentCover
                          ? 'border-[#A68256] ring-1 ring-[#A68256]'
                          : 'border-stone-200 hover:border-stone-400'
                      }`}
                      title={`Chọn làm ảnh bìa: ${p.fileName}`}
                    >
                      <img
                        src={p.thumbUrl}
                        alt={p.fileName}
                        className="w-full h-full object-cover object-[50%_18%]"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dual Media Source Re-link / Re-sync */}
          <div className="space-y-2.5 pt-1 border-t border-stone-100">
            <div className="flex items-center justify-between">
              <label className="block text-xs uppercase tracking-wider text-charcoal-600 font-medium">
                Nguồn Thư Mục Ảnh &amp; Đồng Bộ Lại
              </label>
              <span className="text-[10px] text-emerald-700 font-medium">
                Giữ nguyên 100% ảnh khách đã chọn
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEditForm({ ...editForm, sourceType: 'MEDIA_FOLDER' })}
                className={`py-2 px-3 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  editForm.sourceType === 'MEDIA_FOLDER'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                <span>Kho Lưu Trữ Media</span>
              </button>
              <button
                type="button"
                onClick={() => setEditForm({ ...editForm, sourceType: 'GOOGLE_DRIVE' })}
                className={`py-2 px-3 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  editForm.sourceType === 'GOOGLE_DRIVE'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Link Google Drive</span>
              </button>
            </div>

            {editForm.sourceType === 'MEDIA_FOLDER' ? (
              <select
                value={editForm.folderSlug}
                onChange={(e) => setEditForm({ ...editForm, folderSlug: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
              >
                <option value="">-- Chọn thư mục ảnh từ Kho Media --</option>
                {folders.map((f) => {
                  const count = f.imageCount ?? f.fileCount ?? 0;
                  return (
                    <option key={f.slug} value={f.slug}>
                      📁 {f.name} ({count} ảnh • {f.formattedSize})
                    </option>
                  );
                })}
              </select>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editForm.driveFolderUrl}
                    onChange={(e) => {
                      setEditForm({ ...editForm, driveFolderUrl: e.target.value });
                      setEditDriveScanError('');
                    }}
                    className="flex-1 px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
                  />
                  <button
                    type="button"
                    disabled={editScanningDrive}
                    onClick={handleEditScanDriveFolder}
                    className="px-3.5 py-2.5 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    {editScanningDrive ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>Đồng Bộ Ảnh</span>
                  </button>
                </div>

                {editDriveScanError && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{editDriveScanError}</span>
                  </div>
                )}

                {editScannedDrivePhotos.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Đã đồng bộ {editScannedDrivePhotos.length} ảnh mới nhất từ Google Drive (sẵn sàng lưu)</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Studio Message */}
          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
              Lời Nhắn Riêng Gửi Dâu Rể
            </label>
            <textarea
              rows={2}
              value={editForm.studioMessage}
              onChange={(e) => setEditForm({ ...editForm, studioMessage: e.target.value })}
              className="w-full px-3.5 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400"
            />
          </div>

          {/* Allow Download Toggle */}
          <label className="flex items-center gap-2 text-xs text-charcoal-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={editForm.allowDownload}
              onChange={(e) => setEditForm({ ...editForm, allowDownload: e.target.checked })}
              className="w-4 h-4 rounded accent-[#A68256] cursor-pointer"
            />
            <span>Cho phép khách hàng tải ảnh .JPG chất lượng cao / file ZIP</span>
          </label>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              disabled={savingEdit}
              onClick={() => setEditingGallery(null)}
              className="px-4 py-2.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-5 py-2.5 rounded-xl bg-charcoal-900 hover:bg-[#A68256] text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {savingEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{savingEdit ? 'Đang lưu...' : 'Lưu Thay Đổi'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
