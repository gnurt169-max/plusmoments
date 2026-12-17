'use client';

import React, { useState, useEffect } from 'react';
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
  Sparkles,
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
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

interface ClientGalleryItem {
  id: string;
  code: string;
  pinCode: string;
  coupleName: string;
  shootDate?: string | null;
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
  fileName: string;
  url: string;
  thumbUrl: string;
  smallUrl: string;
  sizeBytes: number;
}

export default function AdminProofingPage() {
  const [galleries, setGalleries] = useState<ClientGalleryItem[]>([]);
  const [folders, setFolders] = useState<MediaFolderOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create Project Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scanningDrive, setScanningDrive] = useState(false);
  const [driveScanError, setDriveScanError] = useState('');
  const [scannedDriveFolderId, setScannedDriveFolderId] = useState('');
  const [scannedDrivePhotos, setScannedDrivePhotos] = useState<
    Array<{ id: string; fileName: string; url: string; thumbUrl: string; smallUrl: string; sizeBytes: number }>
  >([]);
  const [createForm, setCreateForm] = useState({
    coupleName: '',
    sourceType: 'MEDIA_FOLDER' as 'MEDIA_FOLDER' | 'GOOGLE_DRIVE',
    folderSlug: '',
    driveFolderUrl: '',
    studioMessage: '',
    code: '',
    pinCode: '',
    maxRetouch: 60,
    maxPhotobook: 40,
    allowDownload: true,
  });

  // Details Modal State
  const [selectedGalleryId, setSelectedGalleryId] = useState<string | null>(null);
  const [detailGallery, setDetailGallery] = useState<ClientGalleryItem | null>(null);
  const [detailPhotos, setDetailPhotos] = useState<ProofingPhoto[]>([]);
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
    pinCode: '',
    coverImage: '',
    maxRetouch: 60,
    maxPhotobook: 40,
    status: 'OPEN' as 'OPEN' | 'SUBMITTED' | 'COMPLETED',
    sourceType: 'MEDIA_FOLDER' as 'MEDIA_FOLDER' | 'GOOGLE_DRIVE',
    folderSlug: '',
    driveFolderUrl: '',
    studioMessage: '',
    allowDownload: true,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchGalleries = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/proofing');
      const data = await res.json();
      if (data.success) {
        setGalleries(data.galleries || []);
      }
    } catch {
      showToast('Không thể tải danh sách dự án trả ảnh.');
    } finally {
      setLoading(false);
    }
  };

  const fetchFolders = async () => {
    try {
      const res = await fetch('/api/admin/media/folders');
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

  // Open Create Modal with auto-generated PIN
  const handleOpenCreateModal = () => {
    const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
    setScannedDriveFolderId('');
    setScannedDrivePhotos([]);
    setDriveScanError('');
    setCreateForm({
      coupleName: '',
      sourceType: 'MEDIA_FOLDER',
      folderSlug: folders[0]?.slug || '',
      driveFolderUrl: '',
      studioMessage: '',
      code: '',
      pinCode: randomPin,
      maxRetouch: 60,
      maxPhotobook: 40,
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

    try {
      setSubmitting(true);
      const res = await fetch('/api/admin/proofing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...createForm,
          driveFolderId: scannedDriveFolderId || undefined,
          drivePhotos: scannedDrivePhotos.length > 0 ? scannedDrivePhotos : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi khi tạo dự án.');
      }

      showToast(`✨ Đã tạo dự án trả ảnh cho ${createForm.coupleName} thành công!`);
      setIsCreateOpen(false);
      fetchGalleries();
    } catch (err: any) {
      alert(err.message || 'Lỗi tạo dự án.');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit Modal pre-filled with existing project data
  const handleOpenEditModal = async (item: ClientGalleryItem) => {
    setEditingGallery(item);
    setEditDriveScanError('');
    setEditScannedDriveFolderId('');
    setEditScannedDrivePhotos([]);
    setEditGalleryPhotos([]);
    setEditForm({
      coupleName: item.coupleName || '',
      pinCode: item.pinCode || '',
      coverImage: item.coverImage || '',
      maxRetouch: item.maxRetouch || 60,
      maxPhotobook: item.maxPhotobook || 40,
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
    if (!/^\d{4,8}$/.test(editForm.pinCode.trim())) {
      alert('Mã PIN bảo mật phải gồm từ 4 đến 8 chữ số.');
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
          pinCode: editForm.pinCode.trim(),
          coverImage: editForm.coverImage.trim() || null,
          maxRetouch: editForm.maxRetouch,
          maxPhotobook: editForm.maxPhotobook,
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

      showToast(`Đã lưu thay đổi cho dự án "${editForm.coupleName.trim()}"!`);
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
    setActiveDetailTab('retouch');
    setIsCopiedFileList(false);

    try {
      const res = await fetch(`/api/admin/proofing/${id}`);
      const data = await res.json();
      if (data.success) {
        setDetailGallery(data.gallery);
        setDetailPhotos(data.photos || []);
        setDetailSelections(data.selections || {});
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

    const text = `PlusMoments Studio xin gửi tới hai bạn ${item.coupleName} cổng xem & chọn ảnh cưới riêng tư:
🔗 Đường dẫn mở nhanh: ${proofingUrl}
🔑 Mã PIN: ${item.pinCode}
✨ Hạn mức gói: ${item.maxRetouch || 60} ảnh Chỉnh Ảnh (Retouch) và ${item.maxPhotobook} ảnh In Photobook. Chúc hai bạn xem ảnh thật nhiều cảm xúc!`;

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
      `\n✦ FILE CHỈNH ẢNH / RETOUCH (${retouchFiles.length}):\n${retouchFiles.join(', ') || '(Chưa chọn)'}`,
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

  // Stats Counters
  const totalCount = galleries.length;
  const openCount = galleries.filter((g) => g.status === 'OPEN').length;
  const submittedCount = galleries.filter((g) => g.status === 'SUBMITTED').length;
  const completedCount = galleries.filter((g) => g.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[100] px-4 py-3 bg-stone-900 text-amber-300 text-xs rounded-xl shadow-2xl border border-amber-500/30 flex items-center gap-2 animate-bounce">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div>
          <h1 className="font-serif text-2xl font-light text-charcoal-900 tracking-wide flex items-center gap-2.5">
            <span>Cổng Trả Ảnh Khách Hàng (Proofing)</span>
            <span className="text-xs bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full font-mono font-medium border border-amber-300">
              Mã PIN Bảo Mật
            </span>
          </h1>
          <p className="text-xs text-charcoal-500 font-light mt-1">
            Tạo liên kết chọn ảnh in riêng tư cho dâu rể, bảo vệ quyền riêng tư bằng mã PIN và kết nối trực tiếp với Kho Media.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-charcoal-900 hover:bg-charcoal-800 text-white rounded-xl text-xs font-semibold uppercase tracking-wider transition-all shadow-md hover:shadow-lg cursor-pointer"
        >
          <Plus className="w-4 h-4 text-amber-400" />
          <span>Tạo Dự Án Trả Ảnh Mới</span>
        </button>
      </div>

      {/* STATS OVERVIEW CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white border border-stone-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-stone-500 block">Tổng Dự Án</span>
          <span className="font-serif text-2xl text-charcoal-900 font-light">{totalCount}</span>
        </div>
        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-amber-800 block">Đang Chọn Ảnh</span>
          <span className="font-serif text-2xl text-amber-900 font-light">{openCount}</span>
        </div>
        <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-emerald-800 block">Khách Đã Chốt</span>
          <span className="font-serif text-2xl text-emerald-900 font-light">{submittedCount}</span>
        </div>
        <div className="p-4 rounded-2xl bg-stone-100 border border-stone-200 shadow-2xs space-y-1">
          <span className="text-[10px] uppercase font-mono text-stone-600 block">Đã Hoàn Tất</span>
          <span className="font-serif text-2xl text-stone-800 font-light">{completedCount}</span>
        </div>
      </div>

      {/* GALLERIES LIST */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-stone-400 space-y-3 bg-white rounded-2xl border border-stone-200">
          <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
          <p className="text-xs">Đang tải danh sách dự án trả ảnh...</p>
        </div>
      ) : galleries.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-stone-200 p-8 space-y-4">
          <Folder className="w-12 h-12 text-stone-300 mx-auto" />
          <div className="space-y-1">
            <h3 className="font-serif text-lg text-charcoal-800">Chưa có dự án trả ảnh nào</h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Nhấp &ldquo;Tạo Dự Án Trả Ảnh Mới&rdquo; để gửi link chọn ảnh in Photobook và Ảnh Cổng bảo mật cho dâu rể.
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-charcoal-900 text-white rounded-xl text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo dự án đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {galleries.map((item) => {
            const isSubmitted = item.status === 'SUBMITTED';
            const isCompleted = item.status === 'COMPLETED';

            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
              >
                {/* CARD HEADER & COVER */}
                <div>
                  <div className="relative h-40 bg-stone-100 overflow-hidden border-b border-stone-200/80">
                    {item.coverImage ? (
                      <img
                        src={item.coverImage}
                        alt={item.coupleName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
                        <ImageIcon className="w-8 h-8 text-stone-300" />
                      </div>
                    )}

                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                    {/* Status Badge */}
                    <div className="absolute top-3 left-3">
                      {isSubmitted ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[10px] font-semibold tracking-wider uppercase backdrop-blur-sm flex items-center gap-1 shadow-sm">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Đã Chốt Danh Sách</span>
                        </span>
                      ) : isCompleted ? (
                        <span className="px-2.5 py-1 rounded-full bg-stone-700/90 text-white text-[10px] font-semibold tracking-wider uppercase backdrop-blur-sm">
                          Đã Bàn Giao Xong
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/90 text-white text-[10px] font-semibold tracking-wider uppercase backdrop-blur-sm flex items-center gap-1 shadow-sm">
                          <Clock className="w-3 h-3" />
                          <span>Đang Chọn Ảnh</span>
                        </span>
                      )}
                    </div>

                    {/* PIN & Total Photos Badge */}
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
                      </div>
                    </div>
                  </div>

                  {/* SELECTIONS PROGRESS BAR */}
                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {/* Retouch Progress (First) */}
                      <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-stone-600">
                          <span className="flex items-center gap-1 font-medium text-stone-800">
                            <Sparkles className="w-3 h-3 text-[#A68256]" />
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
                              width: `${Math.min(100, (item.photobookCount / item.maxPhotobook) * 100)}%`,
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
                      <span>Xem Lựa Chọn</span>
                    </button>
                  </div>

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

      {/* CREATE PROJECT MODAL (ZERO-PLACEHOLDER + DUAL MEDIA SOURCE) */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Tạo Dự Án Trả Ảnh & Chọn Ảnh Mới"
        subtitle="Kết nối Kho Media nội bộ hoặc Thư mục Google Drive và cấp mã PIN riêng cho cặp đôi"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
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

          {/* Dual Media Source Selector Tabs */}
          <div className="space-y-2.5">
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 font-medium">
              Nguồn Thư Mục Ảnh <span className="text-luxury-600">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCreateForm({ ...createForm, sourceType: 'MEDIA_FOLDER' })}
                className={`py-2.5 px-3 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  createForm.sourceType === 'MEDIA_FOLDER'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                <span>Kho Lưu Trữ Media</span>
              </button>
              <button
                type="button"
                onClick={() => setCreateForm({ ...createForm, sourceType: 'GOOGLE_DRIVE' })}
                className={`py-2.5 px-3 rounded-xl text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  createForm.sourceType === 'GOOGLE_DRIVE'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>Link Thư Mục Google Drive</span>
              </button>
            </div>

            {createForm.sourceType === 'MEDIA_FOLDER' ? (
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
                  Hệ thống tự động quét toàn bộ ảnh chất lượng cao trong thư mục Kho Media nội bộ.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="url"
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
                  Dán đường dẫn thư mục Google Drive đã bật quyền công khai (Bất kỳ ai có đường liên kết đều có thể xem).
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

          {/* Security PIN (Standalone clean row — Wedding Date removed) */}
          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
              Mã PIN Bảo Mật (6 số) <span className="text-luxury-600">*</span>
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                required
                maxLength={8}
                value={createForm.pinCode}
                onChange={(e) =>
                  setCreateForm({ ...createForm, pinCode: e.target.value.replace(/\D/g, '') })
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

          {/* Retouch Limit (Column 1 - FIRST) & Photobook Limit (Column 2 - SECOND) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                Hạn Mức Chỉnh Ảnh (Retouch)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={createForm.maxRetouch}
                onChange={(e) =>
                  setCreateForm({ ...createForm, maxRetouch: parseInt(e.target.value, 10) || 60 })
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
                min={1}
                max={300}
                value={createForm.maxPhotobook}
                onChange={(e) =>
                  setCreateForm({ ...createForm, maxPhotobook: parseInt(e.target.value, 10) || 40 })
                }
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
              />
            </div>
          </div>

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
              onClick={() => setIsCreateOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-charcoal-900 hover:bg-charcoal-800 text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-2 disabled:opacity-50 shadow-md"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> : <Plus className="w-4 h-4 text-amber-400" />}
              <span>Khởi Tạo Cổng Trả Ảnh</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* DETAILS & SELECTION EXPORT MODAL */}
      <Modal
        isOpen={Boolean(selectedGalleryId)}
        onClose={() => setSelectedGalleryId(null)}
        title={detailGallery ? `Kết Quả Chọn Ảnh: ${detailGallery.coupleName}` : 'Chi Tiết Dự Án'}
        subtitle={
          detailGallery
            ? `Đường dẫn: /proofing/${detailGallery.code} • Mã PIN: ${detailGallery.pinCode}`
            : undefined
        }
        maxWidth="max-w-4xl"
      >
        {detailLoading || !detailGallery ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3 text-stone-400">
            <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
            <p className="text-xs">Đang tải kết quả chọn ảnh từ khách hàng...</p>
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
                Mã PIN Bảo Mật (4–8 số) <span className="text-luxury-600">*</span>
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  maxLength={8}
                  value={editForm.pinCode}
                  onChange={(e) =>
                    setEditForm({ ...editForm, pinCode: e.target.value.replace(/\D/g, '') })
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

          {/* Retouch Limit (FIRST) & Photobook Limit (SECOND) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                Hạn Mức Chỉnh Ảnh (Retouch)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={editForm.maxRetouch}
                onChange={(e) =>
                  setEditForm({ ...editForm, maxRetouch: parseInt(e.target.value, 10) || 60 })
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
                min={1}
                max={300}
                value={editForm.maxPhotobook}
                onChange={(e) =>
                  setEditForm({ ...editForm, maxPhotobook: parseInt(e.target.value, 10) || 40 })
                }
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
              />
            </div>
          </div>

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
                    type="url"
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
