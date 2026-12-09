'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Lock,
  Sparkles,
  BookOpen,
  Pencil,
  Download,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  X,
  Send,
  Search,
  Check,
  AlertCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface GalleryMeta {
  id: string;
  code: string;
  coupleName: string;
  sourceType?: string;
  studioMessage?: string | null;
  coverImage?: string | null;
  maxRetouch: number;
  maxPhotobook: number;
  allowDownload: boolean;
  status: 'OPEN' | 'SUBMITTED' | 'COMPLETED';
  clientNote?: string | null;
  submittedAt?: string | null;
}

interface PhotoItem {
  id?: string;
  fileName: string;
  url: string;
  thumbUrl: string;
  smallUrl: string;
  sizeBytes?: number;
}

interface SelectionState {
  retouch?: boolean;
  photobook?: boolean;
  portrait?: boolean; // legacy alias
  note?: string;
}

interface StudioInfo {
  siteName: string;
  hotline: string;
  zalo: string;
  email: string;
}

export default function ClientProofingPage({
  params,
}: {
  params: { code: string };
}) {
  const { code } = params;

  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [gallery, setGallery] = useState<GalleryMeta | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [selections, setSelections] = useState<Record<string, SelectionState>>({});
  const [studio, setStudio] = useState<StudioInfo | null>(null);

  // PIN Screen State
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  // Filters & Search
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'retouch' | 'photobook' | 'notes' | 'unselected'
  >('all');
  const [fileSearchQuery, setFileSearchQuery] = useState('');

  // Note Modal (from grid)
  const [editingNotePhoto, setEditingNotePhoto] = useState<PhotoItem | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Submit Modal
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [generalNote, setGeneralNote] = useState('');
  const [isSubmittingFinal, setIsSubmittingFinal] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ type: 'info' | 'warn'; text: string } | null>(null);

  // Luxury Lightbox State
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const [lightboxNoteDraft, setLightboxNoteDraft] = useState('');
  const touchStartXRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, type: 'info' | 'warn' = 'info') => {
    setToast({ text, type });
    window.setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchGallery = useCallback(async () => {
    try {
      setLoading(true);
      const urlPin =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('pin')?.trim() || ''
          : '';
      const queryStr = urlPin ? `?pin=${encodeURIComponent(urlPin)}` : '';
      const res = await fetch(`/api/proofing/${code}${queryStr}`);
      const data = await res.json();

      if (res.ok && data.authenticated) {
        setAuthenticated(true);
        setGallery({
          ...data.gallery,
          maxRetouch: data.gallery?.maxRetouch || 60,
          maxPhotobook: data.gallery?.maxPhotobook || 40,
        });
        setPhotos(data.photos || []);
        setSelections(data.selections || {});
        setStudio(data.studio || null);
      } else {
        setAuthenticated(false);
        setGallery({
          id: '',
          code,
          coupleName: data.coupleName || 'Dâu & Rể',
          studioMessage: data.studioMessage || null,
          coverImage: data.coverImage || null,
          maxRetouch: 60,
          maxPhotobook: 40,
          allowDownload: true,
          status: 'OPEN',
        });
        setStudio(data.studio || null);
      }
    } catch {
      setPinError('Không thể tải thông tin bộ sưu tập. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    fetchGallery();
  }, [fetchGallery]);

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) {
      setPinError('Vui lòng nhập mã PIN bảo mật.');
      return;
    }
    try {
      setIsVerifyingPin(true);
      setPinError('');
      const res = await fetch(`/api/proofing/${code}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinCode: pinInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPinError(data.error || 'Mã PIN chưa chính xác.');
        return;
      }
      await fetchGallery();
    } catch {
      setPinError('Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setIsVerifyingPin(false);
    }
  };

  const isLocked = gallery?.status === 'SUBMITTED' || gallery?.status === 'COMPLETED';

  const isRetouchSelected = (sel?: SelectionState) => Boolean(sel?.retouch || sel?.portrait);

  const retouchCount = useMemo(
    () => Object.values(selections).filter((s) => isRetouchSelected(s)).length,
    [selections]
  );

  const photobookCount = useMemo(
    () => Object.values(selections).filter((s) => Boolean(s?.photobook)).length,
    [selections]
  );

  const notesCount = useMemo(
    () => Object.values(selections).filter((s) => Boolean(s?.note?.trim())).length,
    [selections]
  );

  const displayedPhotos = useMemo(() => {
    const q = fileSearchQuery.trim().toLowerCase();
    return photos.filter((p) => {
      if (q && !p.fileName.toLowerCase().includes(q)) return false;
      const s = selections[p.fileName];
      if (activeFilter === 'retouch') return isRetouchSelected(s);
      if (activeFilter === 'photobook') return Boolean(s?.photobook);
      if (activeFilter === 'notes') return Boolean(s?.note?.trim());
      if (activeFilter === 'unselected') return !isRetouchSelected(s) && !s?.photobook;
      return true;
    });
  }, [photos, selections, activeFilter, fileSearchQuery]);

  const updateSelection = useCallback(
    async (
      fileName: string,
      patch: { retouch?: boolean; photobook?: boolean; note?: string }
    ) => {
      if (isLocked) {
        showToast('Danh sách đã chốt. Liên hệ Studio nếu cần mở khóa chọn lại.', 'warn');
        return;
      }

      // Optimistic update
      setSelections((prev) => {
        const curr = prev[fileName] || {};
        const next: SelectionState = {
          retouch: patch.retouch !== undefined ? patch.retouch : isRetouchSelected(curr),
          photobook: patch.photobook !== undefined ? patch.photobook : Boolean(curr.photobook),
          note: patch.note !== undefined ? patch.note : curr.note || '',
        };
        if (patch.note && patch.note.trim().length > 0) {
          next.retouch = true;
        }
        const clone = { ...prev };
        if (!next.retouch && !next.photobook && !next.note) {
          delete clone[fileName];
        } else {
          clone[fileName] = next;
        }
        return clone;
      });

      try {
        const res = await fetch(`/api/proofing/${code}/select`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName, ...patch }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          showToast(data.error || 'Không thể lưu lựa chọn.', 'warn');
          await fetchGallery();
          return;
        }
        if (data.selections) {
          setSelections(data.selections);
        }
        if (data.overLimitWarning) {
          showToast(data.overLimitWarning, 'warn');
        }
      } catch {
        showToast('Lỗi kết nối khi lưu lựa chọn.', 'warn');
      }
    },
    [code, fetchGallery, isLocked, showToast]
  );

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmittingFinal(true);
      const res = await fetch(`/api/proofing/${code}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientNote: generalNote }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể gửi chốt danh sách.');
      }
      setGallery((prev) =>
        prev ? { ...prev, status: 'SUBMITTED', clientNote: generalNote } : prev
      );
      setIsSubmitModalOpen(false);
      try {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 },
          colors: ['#A68256', '#D4B996', '#FAF7F2', '#1C1917'],
        });
      } catch {}
      showToast('✦ Đã gửi danh sách chọn ảnh thành công tới PlusMoments!');
    } catch (err: any) {
      showToast(err.message || 'Lỗi gửi danh sách.', 'warn');
    } finally {
      setIsSubmittingFinal(false);
    }
  };

  // Sync Lightbox note input when photo changes
  const activeLightboxPhoto =
    lightboxIndex !== null && displayedPhotos[lightboxIndex]
      ? displayedPhotos[lightboxIndex]
      : null;

  useEffect(() => {
    if (activeLightboxPhoto) {
      setLightboxNoteDraft(selections[activeLightboxPhoto.fileName]?.note || '');
      setIsZoomed(false);
    }
  }, [activeLightboxPhoto?.fileName]);

  // Preload adjacent images in Lightbox
  useEffect(() => {
    if (lightboxIndex === null || displayedPhotos.length === 0) return;
    const prevIdx = (lightboxIndex - 1 + displayedPhotos.length) % displayedPhotos.length;
    const nextIdx = (lightboxIndex + 1) % displayedPhotos.length;
    [displayedPhotos[prevIdx]?.url, displayedPhotos[nextIdx]?.url].forEach((src) => {
      if (src) {
        const img = new window.Image();
        img.src = src;
      }
    });
  }, [lightboxIndex, displayedPhotos]);

  // Keyboard shortcuts in Lightbox: ArrowLeft, ArrowRight, Escape, R (Retouch), P (Photobook)
  useEffect(() => {
    if (lightboxIndex === null) return;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (e.key === 'Escape') {
        setLightboxIndex(null);
        return;
      }
      if (isTyping) return;

      if (e.key === 'ArrowRight') {
        setLightboxIndex((curr) =>
          curr === null ? null : (curr + 1) % displayedPhotos.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((curr) =>
          curr === null
            ? null
            : (curr - 1 + displayedPhotos.length) % displayedPhotos.length
        );
      } else if ((e.key === 'r' || e.key === 'R') && activeLightboxPhoto && !isLocked) {
        const sel = selections[activeLightboxPhoto.fileName];
        updateSelection(activeLightboxPhoto.fileName, { retouch: !isRetouchSelected(sel) });
      } else if ((e.key === 'p' || e.key === 'P') && activeLightboxPhoto && !isLocked) {
        const sel = selections[activeLightboxPhoto.fileName];
        updateSelection(activeLightboxPhoto.fileName, { photobook: !Boolean(sel?.photobook) });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIndex, displayedPhotos.length, activeLightboxPhoto, selections, isLocked, updateSelection]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center gap-3 text-[#57534E]">
        <Loader2 className="w-7 h-7 animate-spin text-[#A68256]" />
        <p className="text-xs uppercase tracking-[0.22em] font-mono">
          Đang mở phòng triển lãm ảnh riêng tư...
        </p>
      </div>
    );
  }

  // PIN UNLOCK SCREEN (QUIET LUXURY)
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 shadow-[0_24px_64px_rgba(28,25,23,0.08)] overflow-hidden">
          {gallery?.coverImage && (
            <div className="h-52 relative overflow-hidden bg-[#1C1917]">
              <img
                src={gallery.coverImage}
                alt={gallery.coupleName}
                className="w-full h-full object-cover object-[50%_18%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#161412]/80 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-[#FAF7F2]">
                <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#D4B996]">
                  ✦ PLUSMOMENTS PRIVATE PROOFING
                </p>
                <h1 className="font-serif text-2xl font-normal mt-0.5">
                  {gallery.coupleName}
                </h1>
              </div>
            </div>
          )}

          <form onSubmit={handleVerifyPin} className="p-6 sm:p-8 space-y-5">
            {!gallery?.coverImage && (
              <div className="text-center space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#A68256]">
                  ✦ PLUSMOMENTS PRIVATE PROOFING
                </p>
                <h1 className="font-serif text-2xl text-[#1C1917]">
                  {gallery?.coupleName || 'Cổng Trả Ảnh Riêng Tư'}
                </h1>
              </div>
            )}

            <p className="text-xs text-[#57534E] leading-relaxed text-center">
              Vui lòng nhập <strong>Mã PIN 6 số</strong> do PlusMoments Studio gửi qua Zalo để truy cập và chọn ảnh.
            </p>

            {pinError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pinError}</span>
              </div>
            )}

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#57534E] font-medium mb-1.5 text-center">
                Mã PIN Bảo Mật (6 Chữ Số)
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                className="w-full py-3 px-4 rounded-xl bg-white border border-[#D4B996]/70 text-center font-mono text-xl tracking-[0.45em] text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifyingPin}
              className="w-full py-3.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isVerifyingPin ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-4 h-4 text-[#D4B996]" />
              )}
              <span>Mở Phòng Xem Ảnh</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] flex flex-col">
      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-4 sm:right-6 z-[80] max-w-sm px-4 py-3 rounded-2xl shadow-2xl border text-xs flex items-center gap-2.5 ${
            toast.type === 'warn'
              ? 'bg-[#2C241E] text-[#FDE68A] border-[#A68256]/60'
              : 'bg-[#161412] text-[#FAF7F2] border-[#A68256]/50'
          }`}
        >
          <Sparkles className="w-4 h-4 text-[#D4B996] shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* STICKY LUXURY HEADER */}
      <header className="sticky top-0 z-30 bg-[#161412]/[0.95] backdrop-blur-xl text-[#FAF7F2] border-b border-[#A68256]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#D4B996]">
              ✦ PLUSMOMENTS CLIENT PROOFING
            </p>
            <h1 className="font-serif text-lg sm:text-xl font-normal truncate">
              {gallery?.coupleName}
            </h1>
          </div>

          {/* 2 Core Counters: Chỉnh Ảnh (Retouch) FIRST, In Photobook SECOND */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-full bg-white/10 border border-[#D4B996]/35 text-xs flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#D4B996]" />
              <span className="text-stone-300 hidden sm:inline">Chỉnh Ảnh (Retouch):</span>
              <span
                className={`font-mono font-bold ${
                  retouchCount > (gallery?.maxRetouch || 60)
                    ? 'text-amber-300'
                    : retouchCount === (gallery?.maxRetouch || 60)
                    ? 'text-emerald-400'
                    : 'text-white'
                }`}
              >
                {retouchCount} / {gallery?.maxRetouch || 60}
              </span>
            </div>

            <div className="px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-rose-300" />
              <span className="text-stone-300 hidden sm:inline">In Photobook:</span>
              <span
                className={`font-mono font-bold ${
                  photobookCount > (gallery?.maxPhotobook || 40)
                    ? 'text-amber-300'
                    : photobookCount === (gallery?.maxPhotobook || 40)
                    ? 'text-emerald-400'
                    : 'text-white'
                }`}
              >
                {photobookCount} / {gallery?.maxPhotobook || 40}
              </span>
            </div>

            {gallery?.allowDownload && gallery.sourceType !== 'GOOGLE_DRIVE' && (
              <a
                href={`/api/proofing/${code}/download?type=selected`}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[#FAF7F2] text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Tải Ảnh Đã Chọn</span>
              </a>
            )}

            {!isLocked && (
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(true)}
                className="px-4 py-1.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi Chốt Danh Sách</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 flex-1">
        {/* High-Contrast Quiet Luxury Submitted Notice */}
        {isLocked && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F3ECE1] border border-[#A68256]/40 text-[#2C241E] flex items-start gap-3 shadow-xs">
            <CheckCircle2 className="w-5 h-5 text-[#8C6D46] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-semibold text-[#1C1917]">
                Ekip hậu kỳ PlusMoments đã tiếp nhận danh sách chọn ảnh của hai bạn!
              </p>
              <p className="text-[#44403C] leading-relaxed">
                Danh sách đã chốt gồm <strong>{retouchCount} ảnh Chỉnh Ảnh (Retouch)</strong> và{' '}
                <strong>{photobookCount} ảnh In Photobook</strong> ({notesCount} ghi chú chi tiết). Nếu muốn điều chỉnh thêm, hai bạn chỉ cần nhắn Studio để mở khóa chọn lại nhé.
              </p>
            </div>
          </div>
        )}

        {/* Studio Message */}
        {gallery?.studioMessage && (
          <div className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 text-xs sm:text-sm text-[#44403C] flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" />
            <span>{gallery.studioMessage}</span>
          </div>
        )}

        {/* Quiet Luxury Filter Bar + Filename Search */}
        <div className="space-y-3 pb-4 border-b border-[#E5DDD0]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {[
                { id: 'all', label: `Tất Cả (${photos.length})` },
                { id: 'retouch', label: `✦ Chỉnh Ảnh (${retouchCount})` },
                { id: 'photobook', label: `📖 In Photobook (${photobookCount})` },
                { id: 'notes', label: `✎ Có Ghi Chú (${notesCount})` },
                {
                  id: 'unselected',
                  label: `Chưa Chọn (${Math.max(0, photos.length - Object.keys(selections).length)})`,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id as any)}
                  className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer shrink-0 ${
                    activeFilter === tab.id
                      ? 'bg-[#1C1917] text-[#FAF7F2] shadow-xs'
                      : 'bg-white border border-[#E5DDD0] text-[#44403C] hover:border-[#A68256] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Filename Search */}
            <div className="relative w-full md:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#8C6D46] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={fileSearchQuery}
                onChange={(e) => setFileSearchQuery(e.target.value)}
                placeholder="Tìm tên file gốc (VD: 8492)..."
                className="w-full pl-9 pr-8 py-2 rounded-full bg-white border border-[#E5DDD0] text-xs text-[#1C1917] placeholder:text-[#A8A29E] font-mono focus:outline-none focus:border-[#A68256]"
              />
              {fileSearchQuery && (
                <button
                  type="button"
                  onClick={() => setFileSearchQuery('')}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[#78716C]">
            Mẹo: Nhấp vào ảnh để xem chất lượng cao · Phím <strong>R</strong> (Chọn Chỉnh Ảnh) · Phím <strong>P</strong> (In Photobook)
          </p>
        </div>

        {/* PHOTO GRID */}
        {displayedPhotos.length === 0 ? (
          <div className="py-20 text-center rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/30 space-y-2">
            <p className="font-serif text-xl text-[#1C1917]">
              Không có ảnh nào trong mục lọc này
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setFileSearchQuery('');
              }}
              className="px-4 py-2 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs cursor-pointer"
            >
              Xem Tất Cả Ảnh
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {displayedPhotos.map((photo, idx) => {
              const sel = selections[photo.fileName];
              const isRetouch = isRetouchSelected(sel);
              const isPhotobook = Boolean(sel?.photobook);
              const hasNote = Boolean(sel?.note?.trim());

              return (
                <article
                  key={photo.fileName}
                  className={`rounded-2xl overflow-hidden bg-white border transition-all flex flex-col ${
                    isRetouch || isPhotobook
                      ? 'border-[#A68256] shadow-[0_8px_24px_rgba(166,130,86,0.14)]'
                      : 'border-[#E5DDD0] hover:border-[#A68256]/60'
                  }`}
                >
                  {/* Image */}
                  <div
                    onClick={() => setLightboxIndex(idx)}
                    className="relative aspect-[4/5] bg-[#EFE7DB] overflow-hidden cursor-zoom-in group"
                  >
                    <img
                      src={photo.smallUrl || photo.thumbUrl || photo.url}
                      alt={photo.fileName}
                      loading="lazy"
                      className="w-full h-full object-cover object-[50%_18%] group-hover:scale-[1.03] transition-transform duration-500"
                    />

                    {/* Selected Status Pills Top-Left */}
                    {(isRetouch || isPhotobook || hasNote) && (
                      <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1 pointer-events-none">
                        {isRetouch && (
                          <span className="px-2 py-0.5 rounded-full bg-[#1C1917]/90 text-[#E5C99B] text-[10px] font-semibold">
                            ✦ Chỉnh Ảnh
                          </span>
                        )}
                        {isPhotobook && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-semibold">
                            📖 Photobook
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer: Original Filename + 3 Action Buttons */}
                  <div className="p-2.5 sm:p-3 space-y-2 bg-[#FDFBF7]">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] text-[#44403C] truncate font-medium">
                        {photo.fileName}
                      </span>
                      {hasNote && (
                        <span
                          title={sel?.note}
                          className="w-2 h-2 rounded-full bg-[#A68256] shrink-0"
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          updateSelection(photo.fileName, { retouch: !isRetouch })
                        }
                        className={`py-1.5 px-1 rounded-lg text-[10px] sm:text-[11px] font-medium border flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                          isRetouch
                            ? 'bg-[#1C1917] text-[#E5C99B] border-[#1C1917]'
                            : 'bg-white text-[#44403C] border-[#E5DDD0] hover:border-[#A68256]'
                        }`}
                      >
                        <Sparkles className="w-3 h-3 shrink-0" />
                        <span className="truncate">Chỉnh</span>
                      </button>

                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() =>
                          updateSelection(photo.fileName, { photobook: !isPhotobook })
                        }
                        className={`py-1.5 px-1 rounded-lg text-[10px] sm:text-[11px] font-medium border flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                          isPhotobook
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-[#44403C] border-[#E5DDD0] hover:border-rose-400'
                        }`}
                      >
                        <BookOpen className="w-3 h-3 shrink-0" />
                        <span className="truncate">In</span>
                      </button>

                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => {
                          setEditingNotePhoto(photo);
                          setNoteDraft(sel?.note || '');
                        }}
                        className={`py-1.5 px-1 rounded-lg text-[10px] sm:text-[11px] font-medium border flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                          hasNote
                            ? 'bg-[#A68256] text-white border-[#A68256]'
                            : 'bg-white text-[#44403C] border-[#E5DDD0] hover:border-[#A68256]'
                        }`}
                      >
                        <Pencil className="w-3 h-3 shrink-0" />
                        <span className="truncate">Note</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* LUXURY FULLSCREEN PROOFING LIGHTBOX (HAUTE COUTURE GALLERY VIEWER) */}
      {lightboxIndex !== null && activeLightboxPhoto && (
        <div
          className="fixed inset-0 z-50 h-[100dvh] bg-[#12100E]/[0.97] backdrop-blur-2xl flex flex-col justify-between select-none"
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const delta = endX - touchStartXRef.current;
            touchStartXRef.current = null;
            if (Math.abs(delta) > 45) {
              if (delta < 0) {
                setLightboxIndex((curr) =>
                  curr === null ? null : (curr + 1) % displayedPhotos.length
                );
              } else {
                setLightboxIndex((curr) =>
                  curr === null
                    ? null
                    : (curr - 1 + displayedPhotos.length) % displayedPhotos.length
                );
              }
            }
          }}
        >
          {/* Top Bar */}
          <div className="z-30 px-4 sm:px-6 py-3.5 border-b border-[#A68256]/25 flex flex-wrap items-center justify-between gap-2 text-[#FAF7F2]">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono text-xs text-[#D4B996]">
                {String(lightboxIndex + 1).padStart(2, '0')} / {String(displayedPhotos.length).padStart(2, '0')}
              </span>
              <span className="text-stone-600">•</span>
              <span className="font-mono text-xs sm:text-sm truncate text-white">
                {activeLightboxPhoto.fileName}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 text-xs">
              <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-[#E5C99B] font-mono">
                ✦ Chỉnh Ảnh: {retouchCount}/{gallery?.maxRetouch || 60}
              </span>
              <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-rose-200 font-mono">
                📖 Photobook: {photobookCount}/{gallery?.maxPhotobook || 40}
              </span>

              <button
                type="button"
                onClick={() => setIsZoomed((z) => !z)}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isZoomed ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isZoomed ? 'Thu nhỏ' : 'Zoom 1.8x'}</span>
              </button>

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 inline-flex items-center gap-1 cursor-pointer"
              >
                <span className="hidden sm:inline text-[11px] font-mono">ESC</span>
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main Image Canvas + Prev/Next */}
          <div className="relative flex-1 flex items-center justify-center overflow-hidden px-3 sm:px-16 py-3">
            <button
              type="button"
              aria-label="Ảnh trước"
              onClick={() =>
                setLightboxIndex((curr) =>
                  curr === null
                    ? null
                    : (curr - 1 + displayedPhotos.length) % displayedPhotos.length
                )
              }
              className="absolute left-2 sm:left-5 z-30 w-11 h-11 rounded-full bg-white/10 hover:bg-[#A68256] border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div
              onDoubleClick={() => setIsZoomed((z) => !z)}
              className="max-h-full max-w-full flex items-center justify-center overflow-auto"
            >
              <img
                src={activeLightboxPhoto.url}
                alt={activeLightboxPhoto.fileName}
                className={`max-h-[68dvh] max-w-full rounded-xl border border-white/10 shadow-2xl object-contain transition-transform duration-300 ${
                  isZoomed ? 'scale-[1.8] cursor-zoom-out' : 'scale-100 cursor-zoom-in'
                }`}
              />
            </div>

            <button
              type="button"
              aria-label="Ảnh kế tiếp"
              onClick={() =>
                setLightboxIndex((curr) =>
                  curr === null ? null : (curr + 1) % displayedPhotos.length
                )
              }
              className="absolute right-2 sm:right-5 z-30 w-11 h-11 rounded-full bg-white/10 hover:bg-[#A68256] border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Floating Glass Dock Bottom Controls */}
          <div className="z-30 px-4 py-3.5 border-t border-[#A68256]/25 bg-[#161412]/90 backdrop-blur-xl">
            <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => {
                    const sel = selections[activeLightboxPhoto.fileName];
                    updateSelection(activeLightboxPhoto.fileName, {
                      retouch: !isRetouchSelected(sel),
                    });
                  }}
                  className={`flex-1 sm:flex-none px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50 ${
                    isRetouchSelected(selections[activeLightboxPhoto.fileName])
                      ? 'bg-[#A68256] text-[#FAF7F2] border-[#E5C99B]'
                      : 'bg-white/10 text-stone-200 border-white/20 hover:border-[#A68256]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Chỉnh Ảnh (R)</span>
                </button>

                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => {
                    const sel = selections[activeLightboxPhoto.fileName];
                    updateSelection(activeLightboxPhoto.fileName, {
                      photobook: !Boolean(sel?.photobook),
                    });
                  }}
                  className={`flex-1 sm:flex-none px-4 py-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50 ${
                    selections[activeLightboxPhoto.fileName]?.photobook
                      ? 'bg-rose-600 text-white border-rose-400'
                      : 'bg-white/10 text-stone-200 border-white/20 hover:border-rose-400'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>In Photobook (P)</span>
                </button>
              </div>

              {/* Inline Retouch Note Input */}
              <div className="flex-1 flex items-center gap-2">
                <input
                  type="text"
                  disabled={isLocked}
                  value={lightboxNoteDraft}
                  onChange={(e) => setLightboxNoteDraft(e.target.value)}
                  placeholder="Ghi chú Retouch riêng cho tấm này..."
                  className="flex-1 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-[#D4B996] disabled:opacity-50"
                />
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      updateSelection(activeLightboxPhoto.fileName, {
                        note: lightboxNoteDraft,
                      });
                      showToast('Đã lưu ghi chú Retouch cho ảnh này!');
                    }}
                    className="px-4 py-2 rounded-full bg-[#FAF7F2] hover:bg-[#D4B996] text-[#1C1917] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Lưu</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RETOUCH NOTE MODAL (FROM GRID) */}
      {editingNotePhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingNotePhoto(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-[#1C1917]">
                Ghi Chú Retouch — <span className="font-mono text-sm">{editingNotePhoto.fileName}</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingNotePhoto(null)}
                className="text-stone-400 hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="VD: Chỉnh da mịn tự nhiên, xóa người phía sau..."
              className="w-full p-3 rounded-xl bg-white border border-[#D4B996]/70 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingNotePhoto(null)}
                className="px-4 py-2 rounded-full border border-stone-200 text-xs text-[#57534E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSelection(editingNotePhoto.fileName, { note: noteDraft });
                  setEditingNotePhoto(null);
                  showToast('Đã lưu ghi chú Retouch!');
                }}
                className="px-5 py-2 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold cursor-pointer"
              >
                Lưu Ghi Chú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FINAL SUBMIT MODAL */}
      {isSubmitModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsSubmitModalOpen(false);
          }}
        >
          <form
            onSubmit={handleFinalSubmit}
            className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-xl text-[#1C1917]">
              Xác Nhận Gửi Danh Sách Chọn Ảnh
            </h3>
            <div className="p-3.5 rounded-xl bg-[#F3ECE1] border border-[#A68256]/30 text-xs space-y-1.5 text-[#2C241E]">
              <p>
                ✦ Chỉnh Ảnh (Retouch): <strong>{retouchCount} / {gallery?.maxRetouch || 60}</strong> ảnh
              </p>
              <p>
                📖 In Photobook: <strong>{photobookCount} / {gallery?.maxPhotobook || 40}</strong> ảnh
              </p>
              <p>
                ✎ Ghi chú Retouch chi tiết: <strong>{notesCount}</strong> ảnh
              </p>
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[#57534E] font-medium mb-1">
                Lời Nhắn Chung Cho Ekip Hậu Kỳ (Tùy chọn)
              </label>
              <textarea
                rows={3}
                value={generalNote}
                onChange={(e) => setGeneralNote(e.target.value)}
                placeholder="VD: Hai bạn thích tone màu ấm sáng tự nhiên..."
                className="w-full p-3 rounded-xl bg-white border border-[#D4B996]/70 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="px-4 py-2 rounded-full border border-stone-200 text-xs text-[#57534E] cursor-pointer"
              >
                Xem Lại
              </button>
              <button
                type="submit"
                disabled={isSubmittingFinal}
                className="px-5 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSubmittingFinal && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>✦ Xác Nhận Gửi Studio</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
