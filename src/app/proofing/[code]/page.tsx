'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Lock,
  Heart,
  BookOpen,
  PenLine,
  Download,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  X,
  Send,
  Check,
  AlertCircle,
  RotateCcw,
  Sparkles,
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

  // PIN Screen State
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);

  // Filter Tabs
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'retouch' | 'photobook' | 'notes' | 'unselected'
  >('all');

  // Note Modal (from grid)
  const [editingNoteCtx, setEditingNoteCtx] = useState<{
    photo: PhotoItem;
    editorialNumber: string;
  } | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Reset All Confirmation Modal
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // Final Submit Modal
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [generalNote, setGeneralNote] = useState('');
  const [isSubmittingFinal, setIsSubmittingFinal] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ type: 'info' | 'warn'; text: string } | null>(null);

  // Luxury Fullscreen Lightbox State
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

  const favCount = useMemo(
    () => Object.values(selections).filter((s) => isRetouchSelected(s)).length,
    [selections]
  );

  const printCount = useMemo(
    () => Object.values(selections).filter((s) => Boolean(s?.photobook)).length,
    [selections]
  );

  const noteCount = useMemo(
    () => Object.values(selections).filter((s) => Boolean(s?.note?.trim())).length,
    [selections]
  );

  const totalSelectedUnique = Object.keys(selections).length;

  // Map original index for editorial numbering (01, 02, 03...)
  const photoIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    photos.forEach((p, i) => map.set(p.fileName, i + 1));
    return map;
  }, [photos]);

  const displayedPhotos = useMemo(() => {
    return photos.filter((p) => {
      const s = selections[p.fileName];
      if (activeFilter === 'retouch') return isRetouchSelected(s);
      if (activeFilter === 'photobook') return Boolean(s?.photobook);
      if (activeFilter === 'notes') return Boolean(s?.note?.trim());
      if (activeFilter === 'unselected') return !isRetouchSelected(s) && !s?.photobook;
      return true;
    });
  }, [photos, selections, activeFilter]);

  const updateSelection = useCallback(
    async (
      fileName: string,
      patch: { retouch?: boolean; photobook?: boolean; note?: string }
    ) => {
      if (isLocked) {
        showToast('Danh sách đã chốt. Liên hệ Studio nếu cần mở khóa chọn lại.', 'warn');
        return;
      }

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

  const handleResetAllSelections = async () => {
    try {
      setIsResetting(true);
      const res = await fetch(`/api/proofing/${code}/select`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetAll: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể đặt lại lựa chọn.');
      }
      setSelections({});
      setActiveFilter('all');
      setIsResetModalOpen(false);
      showToast('Đã đặt lại toàn bộ lựa chọn về 0 để hai bạn chọn lại từ đầu.');
    } catch (err: any) {
      showToast(err.message || 'Lỗi khi đặt lại lựa chọn.', 'warn');
    } finally {
      setIsResetting(false);
    }
  };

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
          colors: ['#A68256', '#D4B996', '#FAF7F2', '#8B2635'],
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

  // Keyboard navigation in Lightbox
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
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIndex, displayedPhotos.length]);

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

  // PIN UNLOCK SCREEN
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
                  ✦ PLUSMOMENTS ATELIER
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
                  ✦ PLUSMOMENTS ATELIER
                </p>
                <h1 className="font-serif text-2xl text-[#1C1917]">
                  {gallery?.coupleName || 'Phòng Triển Lãm Ảnh Riêng Tư'}
                </h1>
              </div>
            )}

            <p className="text-xs text-[#57534E] leading-relaxed text-center">
              Vui lòng nhập <strong>Mã PIN 6 số</strong> do PlusMoments Studio gửi qua Zalo để mở bộ ảnh riêng tư của hai bạn.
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

      {/* STICKY EDITORIAL HEADER */}
      <header className="sticky top-0 z-30 bg-[#161412]/[0.95] backdrop-blur-xl text-[#FAF7F2] border-b border-[#A68256]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#D4B996]">
              ✦ PLUSMOMENTS ATELIER
            </p>
            <h1 className="font-serif text-lg sm:text-2xl font-normal tracking-wide truncate">
              {gallery?.coupleName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3.5 py-1.5 rounded-full bg-white/10 border border-[#D4B996]/30 text-xs flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-[#E5C99B]" strokeWidth={1.6} />
              <span className="text-stone-300 hidden sm:inline">Yêu thích (Chỉnh ảnh):</span>
              <span
                className={`font-mono font-semibold ${
                  favCount > (gallery?.maxRetouch || 60)
                    ? 'text-amber-300'
                    : favCount === (gallery?.maxRetouch || 60)
                    ? 'text-emerald-400'
                    : 'text-white'
                }`}
              >
                {favCount} / {gallery?.maxRetouch || 60}
              </span>
            </div>

            <div className="px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-stone-200" strokeWidth={1.6} />
              <span className="text-stone-300 hidden sm:inline">In Photobook:</span>
              <span
                className={`font-mono font-semibold ${
                  printCount > (gallery?.maxPhotobook || 40)
                    ? 'text-amber-300'
                    : printCount === (gallery?.maxPhotobook || 40)
                    ? 'text-emerald-400'
                    : 'text-white'
                }`}
              >
                {printCount} / {gallery?.maxPhotobook || 40}
              </span>
            </div>

            {gallery?.allowDownload && (
              <a
                href={`/api/proofing/${code}/download?type=selected`}
                className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[#FAF7F2] text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span className="hidden md:inline">Tải Ảnh Đã Chọn (.ZIP)</span>
              </a>
            )}

            {!isLocked && (
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(true)}
                className="px-4 py-1.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>✦ Gửi Chốt Danh Sách</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN GALLERY AREA */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 flex-1">
        {/* Submitted Notice */}
        {isLocked && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F3ECE1] border border-[#A68256]/40 text-[#2C241E] flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#8C6D46] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-semibold text-[#1C1917]">
                Ekip hậu kỳ PlusMoments đã tiếp nhận danh sách chọn ảnh của hai bạn!
              </p>
              <p className="text-[#44403C] leading-relaxed">
                Danh sách đã chốt gồm <strong>{favCount} ảnh Yêu thích (Chỉnh ảnh)</strong> và{' '}
                <strong>{printCount} ảnh In Photobook</strong> ({noteCount} ghi chú). Nếu muốn điều chỉnh thêm, hai bạn chỉ cần nhắn Studio để mở khóa chọn lại nhé.
              </p>
            </div>
          </div>
        )}

        {/* Studio Welcome Message */}
        {gallery?.studioMessage && (
          <div className="p-4 rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 text-xs sm:text-sm text-[#44403C] flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" />
            <span>{gallery.studioMessage}</span>
          </div>
        )}

        {/* CLEAN EMOTIONAL FILTER BAR + RESET ALL BUTTON (NO SEARCH BAR, NO SHORTCUT TIP) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5DDD0]">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            {[
              { id: 'all', label: `Tất Cả (${photos.length})` },
              { id: 'retouch', label: `♡ Yêu Thích (${favCount})` },
              { id: 'photobook', label: `📖 In Photobook (${printCount})` },
              { id: 'notes', label: `✎ Có Ghi Chú (${noteCount})` },
              {
                id: 'unselected',
                label: `Chưa Chọn (${Math.max(0, photos.length - totalSelectedUnique)})`,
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

          {!isLocked && totalSelectedUnique > 0 && (
            <button
              type="button"
              onClick={() => setIsResetModalOpen(true)}
              className="px-3.5 py-2 rounded-full bg-white border border-[#D6CEC2] text-[#57534E] hover:border-[#8B2635] hover:text-[#8B2635] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Đặt lại tất cả</span>
            </button>
          )}
        </div>

        {/* EDITORIAL PHOTO GRID (ZERO RAW FILENAMES) */}
        {displayedPhotos.length === 0 ? (
          <div className="py-20 text-center rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/30 space-y-3">
            <p className="font-serif text-xl text-[#1C1917]">
              Chưa có khung hình nào trong mục này
            </p>
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className="px-5 py-2 rounded-full bg-[#1C1917] text-[#FAF7F2] text-xs cursor-pointer"
            >
              Xem Tất Cả Ảnh
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {displayedPhotos.map((photo, idx) => {
              const sel = selections[photo.fileName];
              const isFav = isRetouchSelected(sel);
              const isPrint = Boolean(sel?.photobook);
              const hasNote = Boolean(sel?.note?.trim());
              const editorialNum = String(photoIndexMap.get(photo.fileName) || idx + 1).padStart(
                2,
                '0'
              );

              return (
                <article
                  key={photo.fileName}
                  className={`rounded-xl overflow-hidden bg-white border transition-all duration-300 flex flex-col shadow-[0_8px_30px_rgba(28,25,23,0.04)] group ${
                    isFav || isPrint
                      ? 'border-[#A68256] ring-1 ring-[#A68256]/25'
                      : 'border-[#EAE3D9] hover:border-[#A68256]/60'
                  }`}
                >
                  {/* Clean Portrait Frame */}
                  <div
                    onClick={() => setLightboxIndex(idx)}
                    className="relative aspect-[4/5] bg-[#EFE7DB] overflow-hidden cursor-zoom-in"
                  >
                    <img
                      src={photo.smallUrl || photo.thumbUrl || photo.url}
                      alt={`Khoảnh khắc #${editorialNum}`}
                      loading="lazy"
                      className="w-full h-full object-cover object-[50%_18%] group-hover:scale-[1.02] transition-transform duration-500 ease-out"
                    />

                    {/* Subtle Editorial Index Number on Hover (Zero Technical Filename) */}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#161412]/55 backdrop-blur-sm text-[#FAF7F2]/90 font-serif text-[11px] tracking-wider opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                      {editorialNum}
                    </span>

                    {/* Selected Refined Corner Badges Top-Right */}
                    {(isFav || isPrint) && (
                      <div className="absolute top-2.5 right-2.5 flex items-center gap-1 pointer-events-none">
                        {isFav && (
                          <span className="w-6 h-6 rounded-full bg-[#8B2635]/95 text-white flex items-center justify-center shadow-sm">
                            <Heart className="w-3 h-3 fill-current" strokeWidth={1.6} />
                          </span>
                        )}
                        {isPrint && (
                          <span className="w-6 h-6 rounded-full bg-[#1C1917]/95 text-[#E5C99B] border border-[#A68256]/60 flex items-center justify-center shadow-sm">
                            <BookOpen className="w-3 h-3" strokeWidth={1.6} />
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Trio Action Bar: Yêu thích — In — Ghi chú */}
                  <div className="grid grid-cols-3 gap-1.5 p-2.5 bg-[#FAF8F5] border-t border-[#EFE9E0]">
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateSelection(photo.fileName, { retouch: !isFav })}
                      className={`py-2 px-1 rounded-lg text-[10px] sm:text-[11px] font-medium border flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50 ${
                        isFav
                          ? 'bg-[#8B2635] text-white border-[#8B2635]'
                          : 'bg-white text-[#57534E] border-[#E7E0D6] hover:border-[#8B2635]/50 hover:text-[#8B2635]'
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 shrink-0 ${isFav ? 'fill-current' : ''}`}
                        strokeWidth={1.6}
                      />
                      <span className="truncate">Yêu thích</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateSelection(photo.fileName, { photobook: !isPrint })}
                      className={`py-2 px-1 rounded-lg text-[10px] sm:text-[11px] font-medium border flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50 ${
                        isPrint
                          ? 'bg-[#1C1917] text-[#FAF7F2] border-[#1C1917]'
                          : 'bg-white text-[#57534E] border-[#E7E0D6] hover:border-[#1C1917]/50 hover:text-[#1C1917]'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                      <span className="truncate">In</span>
                    </button>

                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => {
                        setEditingNoteCtx({ photo, editorialNumber: editorialNum });
                        setNoteDraft(sel?.note || '');
                      }}
                      className={`relative py-2 px-1 rounded-lg text-[10px] sm:text-[11px] font-medium border flex items-center justify-center gap-1 transition-all cursor-pointer disabled:opacity-50 ${
                        hasNote
                          ? 'bg-[#F5EFE6] text-[#785A32] border-[#A68256]'
                          : 'bg-white text-[#57534E] border-[#E7E0D6] hover:border-[#A68256] hover:text-[#785A32]'
                      }`}
                    >
                      <PenLine className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                      <span className="truncate">Ghi chú</span>
                      {hasNote && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#A68256] absolute top-1 right-1" />
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* LUXURY FULLSCREEN LIGHTBOX (NO RAW FILENAME — EDITORIAL INDEX ONLY) */}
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
            <div className="flex items-center gap-2.5">
              <span className="font-serif text-sm sm:text-base text-[#FAF7F2]">
                Ảnh {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                {String(displayedPhotos.length).padStart(2, '0')}
              </span>
              <span className="text-stone-600 hidden sm:inline">•</span>
              <span className="text-xs text-[#D4B996] hidden sm:inline font-serif italic">
                {gallery?.coupleName}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 text-xs">
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#FAF7F2] font-mono">
                <Heart className="w-3 h-3 text-[#E5C99B] fill-current" />
                {favCount}/{gallery?.maxRetouch || 60}
              </span>
              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-stone-200 font-mono">
                <BookOpen className="w-3 h-3" />
                {printCount}/{gallery?.maxPhotobook || 40}
              </span>

              {gallery?.allowDownload && (
                <a
                  href={`/api/proofing/${code}/download?file=${encodeURIComponent(
                    activeLightboxPhoto.fileName
                  )}&idx=${photoIndexMap.get(activeLightboxPhoto.fileName) || lightboxIndex + 1}`}
                  className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#A68256] border border-white/15 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span className="hidden sm:inline">Tải ảnh</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => setIsZoomed((z) => !z)}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isZoomed ? (
                  <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.6} />
                ) : (
                  <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.6} />
                )}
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

          {/* Main Image Canvas */}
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
                alt={`Ảnh ${lightboxIndex + 1}`}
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

          {/* Floating Glass Dock: Yêu thích — In Photobook — Ghi chú chỉnh sửa */}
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
                  className={`flex-1 sm:flex-none px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50 ${
                    isRetouchSelected(selections[activeLightboxPhoto.fileName])
                      ? 'bg-[#8B2635] text-white border-[#8B2635]'
                      : 'bg-white/10 text-stone-200 border-white/20 hover:border-[#A68256]'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      isRetouchSelected(selections[activeLightboxPhoto.fileName])
                        ? 'fill-current'
                        : ''
                    }`}
                    strokeWidth={1.6}
                  />
                  <span>Yêu thích</span>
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
                  className={`flex-1 sm:flex-none px-4 py-2.5 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50 ${
                    selections[activeLightboxPhoto.fileName]?.photobook
                      ? 'bg-[#FAF7F2] text-[#1C1917] border-[#FAF7F2]'
                      : 'bg-white/10 text-stone-200 border-white/20 hover:border-[#A68256]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>In Photobook</span>
                </button>
              </div>

              <div className="flex-1 flex items-center gap-2">
                <input
                  type="text"
                  disabled={isLocked}
                  value={lightboxNoteDraft}
                  onChange={(e) => setLightboxNoteDraft(e.target.value)}
                  placeholder="Ghi chú chỉnh sửa riêng cho ảnh này..."
                  className="flex-1 px-4 py-2 rounded-full bg-white/10 border border-white/20 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-[#D4B996] disabled:opacity-50"
                />
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      updateSelection(activeLightboxPhoto.fileName, {
                        note: lightboxNoteDraft,
                      });
                      showToast('Đã lưu ghi chú chỉnh sửa cho ảnh này!');
                    }}
                    className="px-4 py-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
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

      {/* RETOUCH NOTE MODAL (FROM GRID — EDITORIAL NUMBER ONLY) */}
      {editingNoteCtx && (
        <div
          className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingNoteCtx(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg text-[#1C1917]">
                Ghi Chú Chỉnh Sửa — Ảnh #{editingNoteCtx.editorialNumber}
              </h3>
              <button
                type="button"
                onClick={() => setEditingNoteCtx(null)}
                className="text-stone-400 hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Chia sẻ yêu cầu chỉnh sửa riêng cho khoảnh khắc này..."
              className="w-full p-3 rounded-xl bg-white border border-[#D4B996]/70 text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingNoteCtx(null)}
                className="px-4 py-2 rounded-full border border-stone-200 text-xs text-[#57534E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSelection(editingNoteCtx.photo.fileName, { note: noteDraft });
                  setEditingNoteCtx(null);
                  showToast('Đã lưu ghi chú chỉnh sửa!');
                }}
                className="px-5 py-2 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold cursor-pointer"
              >
                Lưu Ghi Chú
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESET ALL SELECTIONS CONFIRMATION MODAL */}
      {isResetModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsResetModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-xl text-[#1C1917]">
              Đặt Lại Tất Cả Lựa Chọn?
            </h3>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
              Bạn có chắc muốn xóa toàn bộ ảnh <strong>Yêu thích</strong>,{' '}
              <strong>In Photobook</strong> và <strong>Ghi chú</strong> đã chọn để chọn lại từ đầu?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsResetModalOpen(false)}
                className="px-4 py-2 rounded-full border border-[#D6CEC2] text-xs text-[#57534E] cursor-pointer"
              >
                Giữ Lại
              </button>
              <button
                type="button"
                disabled={isResetting}
                onClick={handleResetAllSelections}
                className="px-5 py-2 rounded-full bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isResetting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác Nhận Đặt Lại</span>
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
                ♡ Yêu thích (Chỉnh ảnh): <strong>{favCount} / {gallery?.maxRetouch || 60}</strong> ảnh
              </p>
              <p>
                📖 In Photobook: <strong>{printCount} / {gallery?.maxPhotobook || 40}</strong> ảnh
              </p>
              <p>
                ✎ Ghi chú chỉnh sửa: <strong>{noteCount}</strong> ảnh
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
                placeholder="Chia sẻ phong cách màu sắc hoặc lưu ý chung hai bạn mong muốn..."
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
