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
  Aperture,
  Copy,
  Images,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import MobileGalleryDownloadModal from '@/components/proofing/MobileGalleryDownloadModal';
import {
  BatchPhotoDescriptor,
  buildCleanPhotoFilename,
  buildProofingSingleJpgUrl,
  copyCurrentPageUrl,
  detectMobileSaveEnv,
  MobileSaveEnv,
  saveSinglePhotoToGallery,
  shareFilesViaWebShare,
  triggerDirectJpgDownload,
} from '@/lib/mobile-gallery-save';

interface GalleryMeta {
  id: string;
  code: string;
  coupleName: string;
  deliveryType?: 'PRE_EDIT' | 'POST_EDIT';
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
  width?: number;
  height?: number;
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

  // Note Modal (from Masonry grid)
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

  // Mobile Direct-to-Gallery Download State
  const [mobileEnv, setMobileEnv] = useState<MobileSaveEnv>({
    isIOS: false,
    isAndroid: false,
    isMobile: false,
    isInAppBrowser: false,
    inAppName: null,
    canShareFiles: false,
  });
  const [urlPin, setUrlPin] = useState('');
  const [inAppBannerDismissed, setInAppBannerDismissed] = useState(false);
  const [copiedInAppLink, setCopiedInAppLink] = useState(false);
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [savingPhotoState, setSavingPhotoState] = useState<{
    fileName: string;
    percent: number;
  } | null>(null);
  const [pendingShareGesture, setPendingShareGesture] = useState<{
    files: File[];
    title: string;
  } | null>(null);

  useEffect(() => {
    setMobileEnv(detectMobileSaveEnv());
    if (typeof window !== 'undefined') {
      const pinParam = new URLSearchParams(window.location.search).get('pin')?.trim() || '';
      setUrlPin(pinParam);
    }
  }, []);

  // Luxury Fullscreen Lightbox State
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isLightboxNoteOpen, setIsLightboxNoteOpen] = useState(false);
  const [lightboxNoteDraft, setLightboxNoteDraft] = useState('');
  const touchStartXRef = useRef<number | null>(null);

  // Zero-CLS Deterministic Masonry State + Client Dimension Cache
  const [colCount, setColCount] = useState(4);
  const [dimCache, setDimCache] = useState<Record<string, { w: number; h: number }>>({});
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const dimPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Responsive column count (2 mobile, 3 tablet, 4 desktop)
  useEffect(() => {
    const syncCols = () => {
      const w = window.innerWidth;
      if (w < 768) setColCount(2);
      else if (w < 1024) setColCount(3);
      else setColCount(4);
    };
    syncCols();
    window.addEventListener('resize', syncCols);
    return () => window.removeEventListener('resize', syncCols);
  }, []);

  // Load cached photo dimensions from localStorage on project load
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storageKey = `plusmoments_proofing_ratios_${gallery?.id || code}`;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setDimCache((prev) => ({ ...parsed, ...prev }));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [gallery?.id, code]);

  const handlePhotoLoaded = useCallback(
    (fileName: string, imgEl: HTMLImageElement) => {
      setLoadedMap((prev) => (prev[fileName] ? prev : { ...prev, [fileName]: true }));
      const nw = imgEl.naturalWidth;
      const nh = imgEl.naturalHeight;
      if (!nw || !nh) return;

      setDimCache((prev) => {
        const existing = prev[fileName];
        if (existing && existing.w === nw && existing.h === nh) return prev;
        const next = { ...prev, [fileName]: { w: nw, h: nh } };

        if (dimPersistTimerRef.current) clearTimeout(dimPersistTimerRef.current);
        dimPersistTimerRef.current = setTimeout(() => {
          try {
            const storageKey = `plusmoments_proofing_ratios_${gallery?.id || code}`;
            localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {
            // ignore quota errors
          }
        }, 400);

        return next;
      });
    },
    [gallery?.id, code]
  );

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

  const photoIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    photos.forEach((p, i) => map.set(p.fileName, i + 1));
    return map;
  }, [photos]);

  const toPhotoDescriptor = useCallback(
    (p: PhotoItem): BatchPhotoDescriptor => {
      const idx = photoIndexMap.get(p.fileName) || 1;
      return {
        fileName: p.fileName,
        editorialIndex: idx,
        downloadUrl: buildProofingSingleJpgUrl(code, p.fileName, idx, urlPin || undefined),
        outputFileName: buildCleanPhotoFilename(gallery?.coupleName || 'PlusMoments', idx),
        previewUrl: p.smallUrl || p.thumbUrl || p.url,
      };
    },
    [code, gallery?.coupleName, photoIndexMap, urlPin]
  );

  const allPhotoDescriptors = useMemo(
    () => photos.map(toPhotoDescriptor),
    [photos, toPhotoDescriptor]
  );

  const favPhotoDescriptors = useMemo(
    () =>
      photos
        .filter((p) => isRetouchSelected(selections[p.fileName]))
        .map(toPhotoDescriptor),
    [photos, selections, toPhotoDescriptor]
  );

  const photobookPhotoDescriptors = useMemo(
    () =>
      photos
        .filter((p) => Boolean(selections[p.fileName]?.photobook))
        .map(toPhotoDescriptor),
    [photos, selections, toPhotoDescriptor]
  );

  const selectedPhotoDescriptors = useMemo(
    () =>
      photos
        .filter((p) => {
          const s = selections[p.fileName];
          return Boolean(isRetouchSelected(s) || s?.photobook || s?.note?.trim());
        })
        .map(toPhotoDescriptor),
    [photos, selections, toPhotoDescriptor]
  );

  const handleSaveSinglePhoto = useCallback(
    async (photo: PhotoItem, editorialIndex: number) => {
      if (savingPhotoState) return;

      const downloadUrl = buildProofingSingleJpgUrl(
        code,
        photo.fileName,
        editorialIndex,
        urlPin || undefined
      );
      const outputFileName = buildCleanPhotoFilename(
        gallery?.coupleName || 'PlusMoments',
        editorialIndex
      );

      setSavingPhotoState({ fileName: photo.fileName, percent: 0 });
      try {
        const result = await saveSinglePhotoToGallery({
          url: downloadUrl,
          filename: outputFileName,
          env: mobileEnv,
          onProgress: (percent) => {
            setSavingPhotoState((curr) =>
              curr && curr.fileName === photo.fileName ? { ...curr, percent } : curr
            );
          },
        });

        if (result.status === 'shared') {
          showToast('Đã lưu ảnh chất lượng cao vào Thư viện Ảnh.');
        } else if (result.status === 'downloaded') {
          showToast(
            mobileEnv.isAndroid
              ? 'Đã lưu ảnh .JPG vào Bộ sưu tập điện thoại.'
              : 'Đã tải ảnh .JPG chất lượng cao về máy.'
          );
        } else if (result.status === 'needs_gesture') {
          setPendingShareGesture({
            files: result.files,
            title: `Ảnh #${String(editorialIndex).padStart(2, '0')} đã tải xong`,
          });
        }
        // 'cancelled': user closed share sheet — stay silent
      } catch (err: any) {
        showToast(err?.message || 'Không thể tải ảnh lúc này. Vui lòng thử lại.', 'warn');
      } finally {
        setSavingPhotoState(null);
      }
    },
    [code, gallery?.coupleName, mobileEnv, savingPhotoState, showToast, urlPin]
  );

  const handleConfirmPendingShareGesture = async () => {
    if (!pendingShareGesture || pendingShareGesture.files.length === 0) return;
    const files = pendingShareGesture.files;
    // Call navigator.share synchronously inside user tap gesture
    const res = await shareFilesViaWebShare(files);
    if (res.status === 'shared') {
      setPendingShareGesture(null);
      showToast('Đã lưu ảnh vào Thư viện Ảnh.');
      return;
    }
    if (res.status === 'cancelled') {
      return;
    }
    // Fallback direct download if share is unavailable
    files.forEach((file) => triggerDirectJpgDownload(file));
    setPendingShareGesture(null);
    showToast('Đã tải ảnh .JPG về thiết bị.');
  };

  const handleCopyInAppUrl = async () => {
    const ok = await copyCurrentPageUrl();
    if (ok) {
      setCopiedInAppLink(true);
      showToast('Đã sao chép đường dẫn! Dán vào Safari hoặc Chrome để lưu ảnh gốc trực tiếp.');
      window.setTimeout(() => setCopiedInAppLink(false), 2500);
    }
  };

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

  // Deterministic Balanced Column Masonry (Zero CSS columns-* reflow)
  const masonryColumns = useMemo(() => {
    const cols: Array<Array<{ photo: PhotoItem; displayIdx: number; w: number; h: number }>> =
      Array.from({ length: colCount }, () => []);
    const heights = new Array(colCount).fill(0);

    displayedPhotos.forEach((photo, displayIdx) => {
      const cached = dimCache[photo.fileName];
      const w = cached?.w || photo.width || 3;
      const h = cached?.h || photo.height || 4;
      const ratioHeight = h / Math.max(1, w);

      // Find shortest column deterministically
      let targetCol = 0;
      for (let c = 1; c < colCount; c++) {
        if (heights[c] < heights[targetCol]) {
          targetCol = c;
        }
      }
      cols[targetCol].push({ photo, displayIdx, w, h });
      heights[targetCol] += ratioHeight;
    });

    return cols;
  }, [displayedPhotos, colCount, dimCache]);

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
          colors: ['#A68256', '#D4B996', '#FBF9F5', '#8B2635'],
        });
      } catch {}
      showToast('Đã gửi danh sách chọn ảnh thành công tới PlusMoments!');
    } catch (err: any) {
      showToast(err.message || 'Lỗi gửi danh sách.', 'warn');
    } finally {
      setIsSubmittingFinal(false);
    }
  };

  const activeLightboxPhoto =
    lightboxIndex !== null && displayedPhotos[lightboxIndex]
      ? displayedPhotos[lightboxIndex]
      : null;

  useEffect(() => {
    if (activeLightboxPhoto) {
      setLightboxNoteDraft(selections[activeLightboxPhoto.fileName]?.note || '');
      setIsZoomed(false);
      setIsLightboxNoteOpen(false);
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
        if (isLightboxNoteOpen) {
          setIsLightboxNoteOpen(false);
        } else {
          setLightboxIndex(null);
        }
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
  }, [lightboxIndex, displayedPhotos.length, isLightboxNoteOpen]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] flex flex-col items-center justify-center gap-3 text-[#57534E]">
        <Loader2 className="w-7 h-7 animate-spin text-[#A68256]" />
        <p className="text-[11px] uppercase tracking-[0.26em] font-mono">
          Đang mở Lookbook riêng tư...
        </p>
      </div>
    );
  }

  // PIN UNLOCK SCREEN
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white border border-[#EAE3D9] shadow-[0_24px_64px_rgba(28,25,23,0.06)] overflow-hidden">
          {gallery?.coverImage && (
            <div className="h-56 relative overflow-hidden bg-[#141210]">
              <img
                src={gallery.coverImage}
                alt={gallery.coupleName}
                className="w-full h-full object-cover object-[50%_18%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#141210]/80 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-6 right-6 text-[#FAF7F2]">
                <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#D4B996]">
                  PLUSMOMENTS ATELIER
                </p>
                <h1 className="font-serif text-3xl font-normal mt-0.5">
                  {gallery.coupleName}
                </h1>
              </div>
            </div>
          )}

          <form onSubmit={handleVerifyPin} className="p-7 sm:p-8 space-y-5">
            {!gallery?.coverImage && (
              <div className="text-center space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-[0.26em] text-[#A68256]">
                  PLUSMOMENTS ATELIER
                </p>
                <h1 className="font-serif text-3xl text-[#1C1917]">
                  {gallery?.coupleName || 'Private Wedding Lookbook'}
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
              <label className="block text-[11px] uppercase tracking-[0.2em] text-[#78716C] font-medium mb-2 text-center">
                Mã PIN Bảo Mật
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                className="w-full py-3 px-4 rounded-xl bg-[#FBF9F5] border border-[#D4B996]/70 text-center font-mono text-xl tracking-[0.45em] text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>

            <button
              type="submit"
              disabled={isVerifyingPin}
              className="w-full py-3.5 rounded-full bg-[#141210] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.2em] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isVerifyingPin ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-[#D4B996]" strokeWidth={1.6} />
              )}
              <span>Mở Phòng Xem Ảnh</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isPostEdit = gallery?.deliveryType === 'POST_EDIT';

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#1C1917] flex flex-col">
      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 right-4 sm:right-6 z-[80] max-w-sm px-4 py-3 rounded-2xl shadow-2xl border text-xs flex items-center gap-2.5 ${
            toast.type === 'warn'
              ? 'bg-[#2C241E] text-[#FDE68A] border-[#A68256]/60'
              : 'bg-[#141210] text-[#FAF7F2] border-[#A68256]/50'
          }`}
        >
          <Aperture className="w-4 h-4 text-[#D4B996] shrink-0" strokeWidth={1.6} />
          <span>{toast.text}</span>
        </div>
      )}

      {/* HAUTE COUTURE STICKY HEADER */}
      <header className="sticky top-0 z-30 bg-[#141210]/[0.95] backdrop-blur-2xl text-[#FAF7F2] border-b border-[#A68256]/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.28em] text-[#D4B996]">
              {isPostEdit ? 'PLUSMOMENTS ATELIER · BỘ ẢNH HOÀN THIỆN' : 'PLUSMOMENTS ATELIER'}
            </p>
            <h1 className="font-serif text-xl sm:text-2xl lg:text-[26px] font-normal tracking-wide leading-tight truncate">
              {gallery?.coupleName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
            {isPostEdit ? (
              <div className="flex items-center gap-2 text-xs font-mono text-[#E5C99B] px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-[#A68256]/35">
                <Images className="w-3.5 h-3.5 text-[#D4B996]" strokeWidth={1.6} />
                <span>{photos.length} ảnh hoàn thiện</span>
              </div>
            ) : (
              /* Editorial Magazine Counters (Track 1: PRE_EDIT) */
              <div className="flex items-center gap-3 text-xs font-mono text-stone-200 px-3.5 py-1.5 rounded-full bg-white/[0.06] border border-white/10">
                <span
                  className="inline-flex items-center gap-1.5"
                  title="Yêu thích (Chỉnh ảnh)"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      favCount > 0 ? 'text-[#E5C99B] fill-current' : 'text-stone-400'
                    }`}
                    strokeWidth={1.6}
                  />
                  <span
                    className={
                      favCount > (gallery?.maxRetouch || 60)
                        ? 'text-amber-300 font-semibold'
                        : 'text-[#FAF7F2]'
                    }
                  >
                    {favCount} / {gallery?.maxRetouch || 60}
                  </span>
                </span>

                <span className="text-stone-600">·</span>

                <span
                  className="inline-flex items-center gap-1.5"
                  title="In Photobook"
                >
                  <BookOpen
                    className={`w-3.5 h-3.5 ${
                      printCount > 0 ? 'text-[#E5C99B]' : 'text-stone-400'
                    }`}
                    strokeWidth={1.6}
                  />
                  <span
                    className={
                      printCount > (gallery?.maxPhotobook || 40)
                        ? 'text-amber-300 font-semibold'
                        : 'text-[#FAF7F2]'
                    }
                  >
                    {printCount} / {gallery?.maxPhotobook || 40}
                  </span>
                </span>
              </div>
            )}

            {gallery?.allowDownload && (
              <button
                type="button"
                onClick={() => setIsDownloadModalOpen(true)}
                title="Lưu ảnh vào Thư viện Ảnh hoặc tải file nén .ZIP"
                className={`min-h-[38px] px-4 py-2 rounded-full text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isPostEdit
                    ? 'bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] font-semibold uppercase tracking-[0.14em] shadow-sm'
                    : 'bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-[#FAF7F2]'
                }`}
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span className="md:hidden">Lưu Ảnh</span>
                <span className="hidden md:inline">
                  {isPostEdit ? 'Tải / Lưu Bộ Ảnh' : 'Tải / Lưu Ảnh'}
                </span>
              </button>
            )}

            {!isPostEdit && !isLocked && (
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(true)}
                className="px-4 sm:px-5 py-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-[11px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
              >
                <Send className="w-3.5 h-3.5" strokeWidth={1.6} />
                <span>Gửi Chốt Danh Sách</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ZALO / FACEBOOK / INSTAGRAM IN-APP BROWSER HINT BANNER */}
      {mobileEnv.isInAppBrowser && !inAppBannerDismissed && gallery?.allowDownload && (
        <div className="bg-[#F4ECE0] border-b border-[#DFD2BE] text-[#2C241E]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.7} />
              <p className="leading-snug text-[#3B3229]">
                Mẹo: Mở bằng <strong>Safari</strong> hoặc <strong>Chrome</strong> (bấm dấu{' '}
                <strong>⋯</strong> góc trên) để lưu ảnh gốc trực tiếp vào Thư viện Ảnh
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyInAppUrl}
                className="min-h-[34px] px-3 py-1.5 rounded-full bg-[#141210] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedInAppLink ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedInAppLink ? 'Đã sao chép' : 'Sao chép đường dẫn'}</span>
              </button>
              <button
                type="button"
                onClick={() => setInAppBannerDismissed(true)}
                aria-label="Ẩn thông báo"
                className="w-8 h-8 rounded-full hover:bg-[#E7DAC6] text-[#6E6256] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN LOOKBOOK AREA */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 space-y-8 flex-1">
        {/* Track 2 (POST_EDIT) Delivery Notice vs Track 1 Submitted Notice */}
        {isPostEdit ? (
          <div className="p-4 sm:p-5 rounded-xl bg-[#F3ECE1] border border-[#A68256]/35 text-[#2C241E] flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#8C6D46] shrink-0 mt-0.5" strokeWidth={1.6} />
            <div className="space-y-1 text-xs sm:text-sm">
              <p className="font-medium text-[#1C1917]">
                Bộ ảnh cưới hoàn thiện của hai bạn đã sẵn sàng lưu giữ.
              </p>
              <p className="text-[#44403C] leading-relaxed font-light">
                Trọn bộ gồm <strong>{photos.length} ảnh chất lượng cao</strong> đã hoàn tất hậu kỳ. Bấm vào từng khoảnh khắc để xem toàn màn hình hoặc bấm nút tải về để lưu trực tiếp vào Thư viện Ảnh.
              </p>
            </div>
          </div>
        ) : (
          isLocked && (
            <div className="p-4 sm:p-5 rounded-xl bg-[#F3ECE1] border border-[#A68256]/35 text-[#2C241E] flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#8C6D46] shrink-0 mt-0.5" strokeWidth={1.6} />
              <div className="space-y-1 text-xs sm:text-sm">
                <p className="font-medium text-[#1C1917]">
                  Ekip hậu kỳ PlusMoments đã tiếp nhận danh sách chọn ảnh của hai bạn.
                </p>
                <p className="text-[#44403C] leading-relaxed font-light">
                  Đã chốt <strong>{favCount} ảnh Yêu thích (Chỉnh ảnh)</strong> và{' '}
                  <strong>{printCount} ảnh In Photobook</strong> ({noteCount} ghi chú). Nếu cần điều chỉnh thêm, hai bạn chỉ cần nhắn Studio để mở khóa chọn lại.
                </p>
              </div>
            </div>
          )
        )}

        {/* Studio Welcome Message */}
        {gallery?.studioMessage && (
          <div className="p-4 rounded-xl bg-white/80 border border-[#EAE3D9] text-xs sm:text-sm text-[#44403C] font-light flex items-start gap-2.5">
            <Aperture className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" strokeWidth={1.6} />
            <span>{gallery.studioMessage}</span>
          </div>
        )}

        {/* MINIMALIST EDITORIAL UNDERLINE FILTER TABS (Track 1: PRE_EDIT ONLY) */}
        {!isPostEdit && (
        <nav
          aria-label="Lọc ảnh"
          className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8E0D5]"
        >
          <div className="flex items-center gap-6 sm:gap-8 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'Tất cả', count: photos.length },
              { id: 'retouch', label: 'Yêu thích', count: favCount },
              { id: 'photobook', label: 'In Photobook', count: printCount },
              { id: 'notes', label: 'Có ghi chú', count: noteCount },
              {
                id: 'unselected',
                label: 'Chưa chọn',
                count: Math.max(0, photos.length - totalSelectedUnique),
              },
            ].map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id as any)}
                  className={`pb-3.5 text-xs sm:text-[13px] tracking-wide transition-colors cursor-pointer shrink-0 relative ${
                    isActive
                      ? 'text-[#1C1917] font-medium border-b-2 border-[#A68256] -mb-px'
                      : 'text-[#78716C] hover:text-[#1C1917] font-light'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`ml-1.5 font-mono text-[11px] ${
                      isActive ? 'text-[#A68256]' : 'text-[#A8A29E]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {!isLocked && totalSelectedUnique > 0 && (
            <button
              type="button"
              onClick={() => setIsResetModalOpen(true)}
              className="pb-3.5 text-xs text-[#78716C] hover:text-[#8B2635] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Đặt lại lựa chọn</span>
            </button>
          )}
        </nav>
        )}

        {/* HAUTE COUTURE DETERMINISTIC ZERO-CLS MASONRY LOOKBOOK */}
        {displayedPhotos.length === 0 ? (
          <div className="py-24 text-center space-y-3">
            <p className="font-serif text-2xl font-light text-[#1C1917]">
              Chưa có khoảnh khắc nào trong mục này
            </p>
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className="text-xs uppercase tracking-[0.2em] text-[#A68256] hover:text-[#1C1917] border-b border-[#A68256] pb-1 cursor-pointer transition-colors"
            >
              Xem tất cả khoảnh khắc
            </button>
          </div>
        ) : (
          <div className="flex items-start gap-4 sm:gap-5 lg:gap-6">
            {masonryColumns.map((columnItems, colIdx) => (
              <div key={colIdx} className="flex-1 min-w-0 flex flex-col gap-4 sm:gap-5 lg:gap-6">
                {columnItems.map(({ photo, displayIdx, w, h }) => {
                  const sel = selections[photo.fileName];
                  const isFav = isRetouchSelected(sel);
                  const isPrint = Boolean(sel?.photobook);
                  const hasNote = Boolean(sel?.note?.trim());
                  const editorialIndexNum = photoIndexMap.get(photo.fileName) || displayIdx + 1;
                  const editorialNum = String(editorialIndexNum).padStart(2, '0');
                  const isEager = displayIdx < 12;
                  const isLoaded = Boolean(loadedMap[photo.fileName]);
                  const isSavingThisCard = savingPhotoState?.fileName === photo.fileName;

                  return (
                    <figure
                      key={photo.fileName}
                      onClick={() => setLightboxIndex(displayIdx)}
                      style={{ aspectRatio: `${w} / ${h}` }}
                      className={`relative w-full rounded-lg overflow-hidden bg-[#EFECE6] cursor-zoom-in group shadow-[0_12px_36px_rgba(24,20,16,0.06)] transition-shadow duration-300 ${
                        isFav || isPrint
                          ? 'ring-2 ring-[#A68256] shadow-[0_14px_40px_rgba(166,130,86,0.2)]'
                          : ''
                      }`}
                    >
                      {/* Natural Aspect Ratio Wedding Photo — Zero Flicker */}
                      <img
                        src={photo.smallUrl || photo.thumbUrl || photo.url}
                        alt={`Khoảnh khắc #${editorialNum}`}
                        loading={isEager ? 'eager' : 'lazy'}
                        decoding="async"
                        fetchPriority={isEager ? 'high' : 'auto'}
                        onLoad={(e) => handlePhotoLoaded(photo.fileName, e.currentTarget)}
                        ref={(el) => {
                          if (el && el.complete && el.naturalWidth > 0 && !loadedMap[photo.fileName]) {
                            handlePhotoLoaded(photo.fileName, el);
                          }
                        }}
                        className={`w-full h-full object-cover transition-[opacity,transform] duration-500 ease-out group-hover:scale-[1.02] ${
                          isLoaded ? 'opacity-100' : 'opacity-0'
                        }`}
                      />

                      {/* Subtle Editorial Index Number Top-Left on Hover */}
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-[#141210]/45 backdrop-blur-sm text-[#FAF7F2]/90 font-serif text-[11px] tracking-wider opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                        {editorialNum}
                      </span>

                      {/* Subtle Quick-Save .JPG Icon Top-Right (Mobile Always Visible, Desktop on Hover) */}
                      {gallery?.allowDownload && (
                        <button
                          type="button"
                          disabled={Boolean(savingPhotoState)}
                          title="Lưu ảnh .JPG vào Thư viện Ảnh"
                          aria-label={`Lưu ảnh #${editorialNum} vào Thư viện Ảnh`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSaveSinglePhoto(photo, editorialIndexNum);
                          }}
                          className={`absolute top-2.5 right-2.5 z-20 w-9 h-9 rounded-full bg-[#161412]/[0.58] hover:bg-[#A68256] backdrop-blur-md border border-white/20 text-[#FAF7F2] flex items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer disabled:opacity-60 ${
                            isSavingThisCard
                              ? 'opacity-100 bg-[#A68256]'
                              : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
                          }`}
                        >
                          {isSavingThisCard ? (
                            <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.7} />
                          ) : (
                            <Download className="w-3.5 h-3.5" strokeWidth={1.7} />
                          )}
                        </button>
                      )}

                      {/* Subtle Bottom Gradient + Center-Aligned Selection Dock (Track 1: PRE_EDIT ONLY) */}
                      {!isPostEdit && (
                        <>
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/40 via-black/10 to-transparent"
                          />

                          {/* CENTER-ALIGNED ATELIER FLOATING GLASS DOCK (Heart — BookOpen — PenLine) */}
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 bg-[#161412]/[0.65] backdrop-blur-xl border border-white/20 shadow-[0_10px_28px_rgba(0,0,0,0.3)] rounded-full px-2.5 py-1.5 flex items-center gap-2"
                          >
                            <button
                              type="button"
                              disabled={isLocked}
                              title="Yêu thích"
                              aria-label="Yêu thích"
                              onClick={() => updateSelection(photo.fileName, { retouch: !isFav })}
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer disabled:opacity-50 ${
                                isFav
                                  ? 'bg-[#8B2635] text-white shadow-sm'
                                  : 'text-[#FAF7F2]/90 hover:bg-white/15 hover:ring-1 hover:ring-white/40 hover:text-white'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isFav ? 'fill-current' : ''}`}
                                strokeWidth={1.6}
                              />
                            </button>

                            <button
                              type="button"
                              disabled={isLocked}
                              title="In Photobook"
                              aria-label="In Photobook"
                              onClick={() => updateSelection(photo.fileName, { photobook: !isPrint })}
                              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer disabled:opacity-50 ${
                                isPrint
                                  ? 'bg-[#A68256] text-white shadow-sm'
                                  : 'text-[#FAF7F2]/90 hover:bg-white/15 hover:ring-1 hover:ring-white/40 hover:text-white'
                              }`}
                            >
                              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.6} />
                            </button>

                            <button
                              type="button"
                              disabled={isLocked}
                              title="Ghi chú chỉnh sửa"
                              aria-label="Ghi chú chỉnh sửa"
                              onClick={() => {
                                setEditingNoteCtx({ photo, editorialNumber: editorialNum });
                                setNoteDraft(sel?.note || '');
                              }}
                              className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 cursor-pointer disabled:opacity-50 ${
                                hasNote
                                  ? 'bg-[#FAF7F2] text-[#1C1917] shadow-sm'
                                  : 'text-[#FAF7F2]/90 hover:bg-white/15 hover:ring-1 hover:ring-white/40 hover:text-white'
                              }`}
                            >
                              <PenLine className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.6} />
                              {hasNote && (
                                <span className="w-2 h-2 rounded-full bg-[#A68256] border border-[#161412] absolute -top-0.5 -right-0.5" />
                              )}
                            </button>
                          </div>
                        </>
                      )}
                    </figure>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </main>

      {/* LUXURY FULLSCREEN LIGHTBOX (SYNCHRONIZED ICON-ONLY FLOATING GLASS DOCK) */}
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
          <div className="z-30 px-4 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-2 text-[#FAF7F2]">
            <div className="flex items-center gap-2.5">
              <span className="font-serif text-sm sm:text-base tracking-wide text-[#FAF7F2]">
                Ảnh {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                {String(displayedPhotos.length).padStart(2, '0')}
              </span>
              <span className="text-stone-600 hidden sm:inline">·</span>
              <span className="text-xs text-[#D4B996] hidden sm:inline font-serif italic">
                {gallery?.coupleName}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {gallery?.allowDownload && (() => {
                const lbEditorialIdx =
                  photoIndexMap.get(activeLightboxPhoto.fileName) || lightboxIndex + 1;
                const isSavingLb = savingPhotoState?.fileName === activeLightboxPhoto.fileName;
                return (
                  <button
                    type="button"
                    disabled={Boolean(savingPhotoState)}
                    onClick={() => handleSaveSinglePhoto(activeLightboxPhoto, lbEditorialIdx)}
                    title="Lưu ảnh .JPG chất lượng cao vào Thư viện Ảnh"
                    className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#A68256]/90 hover:bg-[#A68256] text-[#FAF7F2] border border-[#D4B996]/40 inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isSavingLb ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.7} />
                        <span>
                          {savingPhotoState && savingPhotoState.percent > 0
                            ? `${savingPhotoState.percent}%`
                            : 'Đang tải...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" strokeWidth={1.7} />
                        <span className="sm:hidden">Lưu vào Ảnh</span>
                        <span className="hidden sm:inline">Tải ảnh (.JPG)</span>
                      </>
                    )}
                  </button>
                );
              })()}

              <button
                type="button"
                onClick={() => setIsZoomed((z) => !z)}
                title={isZoomed ? 'Thu nhỏ' : 'Phóng to 1.8x'}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isZoomed ? (
                  <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.6} />
                ) : (
                  <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.6} />
                )}
                <span className="hidden sm:inline">{isZoomed ? 'Thu nhỏ' : '1.8x'}</span>
              </button>

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Đóng trình xem ảnh"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Main Image Canvas */}
          <div className="relative flex-1 flex items-center justify-center overflow-hidden px-3 sm:px-16 py-4">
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
                className={`max-h-[72dvh] max-w-full rounded-lg border border-white/10 shadow-2xl object-contain transition-transform duration-300 ${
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

          {/* Bottom Icon-Only Floating Glass Capsule (Track 1: PRE_EDIT ONLY) */}
          {!isPostEdit && (
          <div className="z-30 px-4 pb-5 pt-2 flex flex-col items-center gap-3">
            {isLightboxNoteOpen && (
              <div className="w-full max-w-md p-2.5 rounded-2xl bg-[#1C1917]/95 border border-[#A68256]/40 backdrop-blur-xl shadow-2xl flex items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  disabled={isLocked}
                  value={lightboxNoteDraft}
                  onChange={(e) => setLightboxNoteDraft(e.target.value)}
                  placeholder="Ghi chú chỉnh sửa riêng cho ảnh này..."
                  className="flex-1 px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder:text-stone-400 focus:outline-none focus:border-[#D4B996]"
                />
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      updateSelection(activeLightboxPhoto.fileName, {
                        note: lightboxNoteDraft,
                      });
                      setIsLightboxNoteOpen(false);
                      showToast('Đã lưu ghi chú chỉnh sửa!');
                    }}
                    className="px-4 py-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Lưu</span>
                  </button>
                )}
              </div>
            )}

            <div className="backdrop-blur-xl bg-[#161412]/75 border border-white/20 shadow-2xl rounded-full px-3 py-2 flex items-center gap-2.5">
              <button
                type="button"
                disabled={isLocked}
                title="Yêu thích"
                aria-label="Yêu thích"
                onClick={() => {
                  const sel = selections[activeLightboxPhoto.fileName];
                  updateSelection(activeLightboxPhoto.fileName, {
                    retouch: !isRetouchSelected(sel),
                  });
                }}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
                  isRetouchSelected(selections[activeLightboxPhoto.fileName])
                    ? 'bg-[#8B2635] text-white shadow-md'
                    : 'text-[#FAF7F2]/90 hover:bg-white/15'
                }`}
              >
                <Heart
                  className={`w-4 h-4 ${
                    isRetouchSelected(selections[activeLightboxPhoto.fileName])
                      ? 'fill-current'
                      : ''
                  }`}
                  strokeWidth={1.6}
                />
              </button>

              <button
                type="button"
                disabled={isLocked}
                title="In Photobook"
                aria-label="In Photobook"
                onClick={() => {
                  const sel = selections[activeLightboxPhoto.fileName];
                  updateSelection(activeLightboxPhoto.fileName, {
                    photobook: !Boolean(sel?.photobook),
                  });
                }}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
                  selections[activeLightboxPhoto.fileName]?.photobook
                    ? 'bg-[#A68256] text-white shadow-md'
                    : 'text-[#FAF7F2]/90 hover:bg-white/15'
                }`}
              >
                <BookOpen className="w-4 h-4" strokeWidth={1.6} />
              </button>

              <button
                type="button"
                disabled={isLocked}
                title="Ghi chú chỉnh sửa"
                aria-label="Ghi chú chỉnh sửa"
                onClick={() => setIsLightboxNoteOpen((open) => !open)}
                className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 ${
                  Boolean(selections[activeLightboxPhoto.fileName]?.note?.trim()) ||
                  isLightboxNoteOpen
                    ? 'bg-[#FAF7F2] text-[#1C1917] shadow-md'
                    : 'text-[#FAF7F2]/90 hover:bg-white/15'
                }`}
              >
                <PenLine className="w-4 h-4" strokeWidth={1.6} />
                {Boolean(selections[activeLightboxPhoto.fileName]?.note?.trim()) && (
                  <span className="w-2 h-2 rounded-full bg-[#A68256] border border-[#161412] absolute top-1 right-1" />
                )}
              </button>
            </div>
          </div>
          )}
        </div>
      )}

      {/* RETOUCH NOTE MODAL (FROM MASONRY GRID) */}
      {editingNoteCtx && (
        <div
          className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingNoteCtx(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#FBF9F5] border border-[#A68256]/35 p-6 space-y-4 shadow-2xl">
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
                className="px-4 py-2 rounded-full border border-[#D6CEC2] text-xs text-[#57534E] cursor-pointer"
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
                className="px-5 py-2 rounded-full bg-[#141210] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-medium cursor-pointer transition-colors"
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
          <div className="w-full max-w-md rounded-2xl bg-[#FBF9F5] border border-[#A68256]/35 p-6 space-y-4 shadow-2xl">
            <h3 className="font-serif text-xl text-[#1C1917]">
              Đặt Lại Tất Cả Lựa Chọn?
            </h3>
            <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed font-light">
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
                className="px-5 py-2 rounded-full bg-[#8B2635] hover:bg-[#701D2A] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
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
            className="w-full max-w-md rounded-2xl bg-[#FBF9F5] border border-[#A68256]/35 p-6 space-y-4 shadow-2xl"
          >
            <h3 className="font-serif text-xl text-[#1C1917]">
              Xác Nhận Gửi Danh Sách Chọn Ảnh
            </h3>
            <div className="p-4 rounded-xl bg-[#F3ECE1] border border-[#A68256]/30 text-xs space-y-1.5 text-[#2C241E]">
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
                className="px-4 py-2 rounded-full border border-[#D6CEC2] text-xs text-[#57534E] cursor-pointer"
              >
                Xem Lại
              </button>
              <button
                type="submit"
                disabled={isSubmittingFinal}
                className="px-5 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSubmittingFinal && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xác Nhận Gửi Studio</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SAFARI USER-GESTURE RECOVERY SHEET (WHEN FETCH EXCEEDS ACTIVATION WINDOW) */}
      {pendingShareGesture && (
        <div
          className="fixed inset-0 z-[75] bg-[#141210]/75 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingShareGesture(null);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#FBF9F5] border border-[#A68256]/40 p-6 space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#141210] text-[#E5C99B] flex items-center justify-center">
              <Images className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif text-xl text-[#1C1917]">
                {pendingShareGesture.title}
              </h3>
              <p className="text-xs text-[#57534E] leading-relaxed font-light">
                Chạm nút bên dưới rồi chọn <strong>&ldquo;Lưu hình ảnh&rdquo;</strong> để lưu thẳng ảnh
                .JPG sắc nét vào Thư viện Ảnh trên điện thoại.
              </p>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmPendingShareGesture}
                className="w-full min-h-[48px] px-5 py-3 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer"
              >
                <Images className="w-4 h-4" strokeWidth={1.7} />
                <span>Chạm để Lưu vào Thư viện Ảnh</span>
              </button>
              <div className="flex items-center justify-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    pendingShareGesture.files.forEach((f) => triggerDirectJpgDownload(f));
                    setPendingShareGesture(null);
                    showToast('Đã tải tệp .JPG về thiết bị.');
                  }}
                  className="text-xs text-[#78716C] hover:text-[#1C1917] underline underline-offset-4 cursor-pointer"
                >
                  Tải tệp .JPG trực tiếp
                </button>
                <button
                  type="button"
                  onClick={() => setPendingShareGesture(null)}
                  className="text-xs text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MULTI-PHOTO DOWNLOAD & MOBILE 10-PHOTO BATCH SAVE MODAL */}
      {gallery?.allowDownload && (
        <MobileGalleryDownloadModal
          isOpen={isDownloadModalOpen}
          onClose={() => setIsDownloadModalOpen(false)}
          code={code}
          coupleName={gallery.coupleName}
          urlPin={urlPin}
          mobileEnv={mobileEnv}
          allPhotos={allPhotoDescriptors}
          selectedPhotos={selectedPhotoDescriptors}
          favPhotos={favPhotoDescriptors}
          photobookPhotos={photobookPhotoDescriptors}
          onNotify={showToast}
        />
      )}
    </div>
  );
}
