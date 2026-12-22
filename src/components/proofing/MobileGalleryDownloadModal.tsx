'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  Smartphone,
  FolderArchive,
  Download,
  Check,
  CheckCircle2,
  Loader2,
  Images,
  Copy,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import {
  BatchPhotoDescriptor,
  chunkPhotosIntoBatches,
  copyCurrentPageUrl,
  downloadFilesSequentially,
  MOBILE_PHOTO_BATCH_SIZE,
  MobileSaveEnv,
  prepareBatchJpegFiles,
  shareFilesViaWebShare,
} from '@/lib/mobile-gallery-save';

type DownloadScope = 'selected' | 'retouch' | 'photobook' | 'all';

interface MobileGalleryDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  code: string;
  coupleName: string;
  urlPin: string;
  mobileEnv: MobileSaveEnv;
  allPhotos: BatchPhotoDescriptor[];
  selectedPhotos: BatchPhotoDescriptor[];
  favPhotos: BatchPhotoDescriptor[];
  photobookPhotos: BatchPhotoDescriptor[];
  onNotify: (msg: string, type?: 'info' | 'warn') => void;
}

interface ReadyBatchState {
  scope: DownloadScope;
  batchNumber: number;
  files: File[];
  failedCount: number;
}

export default function MobileGalleryDownloadModal({
  isOpen,
  onClose,
  code,
  coupleName,
  urlPin,
  mobileEnv,
  allPhotos,
  selectedPhotos,
  favPhotos,
  photobookPhotos,
  onNotify,
}: MobileGalleryDownloadModalProps) {
  const defaultScope: DownloadScope = selectedPhotos.length > 0 ? 'selected' : 'all';
  const [scope, setScope] = useState<DownloadScope>(defaultScope);
  const [preparingBatch, setPreparingBatch] = useState<number | null>(null);
  const [progress, setProgress] = useState({ completed: 0, total: 0, percent: 0 });
  const [readyBatch, setReadyBatch] = useState<ReadyBatchState | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [isExecutingSave, setIsExecutingSave] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  // Sync default scope when opening modal
  useEffect(() => {
    if (isOpen) {
      setScope(selectedPhotos.length > 0 ? 'selected' : 'all');
      setBatchError(null);
    } else {
      abortRef.current?.abort();
      abortRef.current = null;
      setPreparingBatch(null);
      setReadyBatch(null);
      setIsExecutingSave(false);
    }
  }, [isOpen, selectedPhotos.length]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const activeItems = useMemo(() => {
    if (scope === 'selected') return selectedPhotos;
    if (scope === 'retouch') return favPhotos;
    if (scope === 'photobook') return photobookPhotos;
    return allPhotos;
  }, [scope, selectedPhotos, favPhotos, photobookPhotos, allPhotos]);

  const batches = useMemo(
    () => chunkPhotosIntoBatches(activeItems, MOBILE_PHOTO_BATCH_SIZE),
    [activeItems]
  );

  if (!isOpen) return null;

  const pinSuffix = urlPin ? `&pin=${encodeURIComponent(urlPin)}` : '';
  const zipSelectedHref = `/api/proofing/${encodeURIComponent(code)}/download?type=selected${pinSuffix}`;
  const zipAllHref = `/api/proofing/${encodeURIComponent(code)}/download?type=all${pinSuffix}`;
  const isIOSNativeShare = mobileEnv.isIOS && mobileEnv.canShareFiles;

  const handleChangeScope = (nextScope: DownloadScope) => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPreparingBatch(null);
    setReadyBatch(null);
    setBatchError(null);
    setScope(nextScope);
  };

  const handlePrepareBatch = async (batchNumber: number, items: BatchPhotoDescriptor[]) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // Free previous batch Files from mobile Safari RAM before loading next batch
    setReadyBatch(null);
    setBatchError(null);
    setPreparingBatch(batchNumber);
    setProgress({ completed: 0, total: items.length, percent: 0 });

    try {
      const { files, failedCount } = await prepareBatchJpegFiles(items, {
        concurrency: 3,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      if (controller.signal.aborted) return;

      if (files.length === 0) {
        setBatchError('Không thể tải ảnh trong đợt này. Vui lòng thử lại sau ít phút.');
        setPreparingBatch(null);
        return;
      }

      setReadyBatch({
        scope,
        batchNumber,
        files,
        failedCount,
      });
      setPreparingBatch(null);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setBatchError(err?.message || 'Có lỗi khi chuẩn bị ảnh. Vui lòng thử lại.');
      setPreparingBatch(null);
    }
  };

  const handleCancelPrepare = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPreparingBatch(null);
  };

  // Must invoke navigator.share synchronously inside user tap gesture for iOS Safari
  const handleSaveReadyBatch = async () => {
    if (!readyBatch || readyBatch.files.length === 0) return;

    const batchKey = `${readyBatch.scope}-${readyBatch.batchNumber}`;
    const filesToSave = readyBatch.files;
    setBatchError(null);

    if (isIOSNativeShare) {
      const shareRes = await shareFilesViaWebShare(filesToSave);
      if (shareRes.status === 'shared') {
        setSavedKeys((prev) => ({ ...prev, [batchKey]: true }));
        setReadyBatch(null);
        onNotify(`Đã lưu Đợt ${readyBatch.batchNumber} (${filesToSave.length} ảnh) vào Thư viện Ảnh.`);
        return;
      }
      if (shareRes.status === 'cancelled') {
        // User dismissed iOS Share Sheet — keep files in memory for quick retry
        return;
      }
      if (shareRes.status === 'needs_gesture') {
        setBatchError('Vui lòng chạm lại nút Lưu bên dưới để mở hộp thoại Lưu vào Ảnh.');
        return;
      }
      // Fallback to sequential direct JPG download if Web Share failed unexpectedly
    }

    try {
      setIsExecutingSave(true);
      await downloadFilesSequentially(filesToSave, 380);
      setSavedKeys((prev) => ({ ...prev, [batchKey]: true }));
      setReadyBatch(null);
      onNotify(
        mobileEnv.isAndroid
          ? `Đã tải Đợt ${readyBatch.batchNumber} (${filesToSave.length} ảnh .JPG) vào Bộ sưu tập điện thoại.`
          : `Đã tải Đợt ${readyBatch.batchNumber} (${filesToSave.length} ảnh .JPG) về thiết bị.`
      );
    } catch {
      setBatchError('Không thể hoàn tất tải đợt ảnh này. Bạn có thể thử lại hoặc dùng tệp .ZIP.');
    } finally {
      setIsExecutingSave(false);
    }
  };

  const handleCopyUrl = async () => {
    const ok = await copyCurrentPageUrl();
    if (ok) {
      setCopiedLink(true);
      onNotify('Đã sao chép đường dẫn! Dán vào Safari hoặc Chrome để lưu ảnh mượt nhất.');
      window.setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const scopeOptions: Array<{ id: DownloadScope; label: string; count: number }> = [
    { id: 'selected', label: 'Ảnh đã chọn', count: selectedPhotos.length },
    { id: 'retouch', label: 'Yêu thích', count: favPhotos.length },
    { id: 'photobook', label: 'In Photobook', count: photobookPhotos.length },
    { id: 'all', label: 'Tất cả ảnh', count: allPhotos.length },
  ];

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#141210]/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-modal-title"
        className="w-full sm:max-w-xl max-h-[92dvh] bg-[#FBF9F5] text-[#1C1917] rounded-t-3xl sm:rounded-2xl border border-[#A68256]/35 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E8E0D5] bg-[#FAF6F0] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.24em] text-[#A68256]">
              PLUSMOMENTS ARCHIVE • .JPG CHẤT LƯỢNG CAO
            </p>
            <h2
              id="download-modal-title"
              className="font-serif text-lg sm:text-xl text-[#1C1917] truncate mt-0.5"
            >
              Lưu &amp; Tải Ảnh — {coupleName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tải ảnh"
            className="w-10 h-10 rounded-full border border-[#E5DDD0] bg-white hover:bg-[#F3ECE1] text-[#57534E] hover:text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* In-App Browser Reminder */}
          {mobileEnv.isInAppBrowser && (
            <div className="p-3.5 rounded-xl bg-[#F5EDE1] border border-[#A68256]/40 text-xs text-[#2C241E] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" strokeWidth={1.7} />
                <p className="leading-relaxed">
                  Đang mở trong trình duyệt <strong>{mobileEnv.inAppName}</strong>. Hãy mở bằng{' '}
                  <strong>Safari</strong> hoặc <strong>Chrome</strong> (bấm dấu ⋯ góc trên) để lưu ảnh
                  trực tiếp vào Thư viện Ảnh.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#141210] text-[#FAF7F2] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Đã sao chép' : 'Sao chép link'}</span>
              </button>
            </div>
          )}

          {/* OPTION 1: DIRECT TO MOBILE PHOTO GALLERY (10-PHOTO BATCHES) */}
          <section className="rounded-2xl bg-white border border-[#E6DDD0] p-4 sm:p-5 space-y-4 shadow-[0_8px_24px_rgba(24,20,16,0.04)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#141210] text-[#E5C99B] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" strokeWidth={1.6} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-base sm:text-lg text-[#1C1917] leading-snug">
                      Lưu thẳng vào Thư viện Ảnh (theo đợt 10 ảnh)
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#F3ECE1] border border-[#A68256]/35 text-[10px] font-medium uppercase tracking-wider text-[#8C6D46]">
                      Khuyên dùng cho điện thoại
                    </span>
                  </div>
                  <p className="text-xs text-[#57534E] font-light leading-relaxed mt-1">
                    {isIOSNativeShare
                      ? 'Ảnh tự động xuất chuẩn .JPG sắc nét. Sau khi chuẩn bị xong từng đợt 10 ảnh, chạm Lưu và chọn "Lưu hình ảnh" để vào thẳng Apple Photos.'
                      : mobileEnv.isAndroid
                        ? 'Tải trực tiếp từng đợt 10 ảnh .JPG chất lượng cao vào thẳng Bộ sưu tập / Thư viện Ảnh trên điện thoại.'
                        : 'Tải từng đợt 10 ảnh .JPG trực tiếp không cần giải nén (hoặc tải toàn bộ dạng .ZIP ở mục bên dưới).'}
                  </p>
                </div>
              </div>
            </div>

            {/* Scope Selector Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {scopeOptions.map((opt) => {
                const isActive = scope === opt.id;
                const isDisabled = opt.count === 0;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleChangeScope(opt.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs transition-colors shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isActive
                        ? 'bg-[#141210] text-[#FAF7F2] font-medium'
                        : 'bg-[#F6F1E9] text-[#57534E] hover:bg-[#EDE4D7]'
                    }`}
                  >
                    {opt.label}{' '}
                    <span className={isActive ? 'text-[#D4B996] ml-0.5' : 'text-[#A8A29E] ml-0.5'}>
                      ({opt.count})
                    </span>
                  </button>
                );
              })}
            </div>

            {batchError && (
              <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#E5B4B4] text-xs text-[#8B2635] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{batchError}</span>
              </div>
            )}

            {/* Batch List */}
            {batches.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#78716C] bg-[#FAF7F2] rounded-xl border border-dashed border-[#DFD5C7]">
                Chưa có ảnh nào trong mục này. Hãy chọn ảnh hoặc chuyển sang &ldquo;Tất cả ảnh&rdquo;.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[290px] overflow-y-auto pr-1">
                {batches.map((batch) => {
                  const key = `${scope}-${batch.batchNumber}`;
                  const isPreparingThis = preparingBatch === batch.batchNumber;
                  const isReadyThis =
                    readyBatch?.scope === scope && readyBatch?.batchNumber === batch.batchNumber;
                  const isSavedThis = Boolean(savedKeys[key]);

                  return (
                    <div
                      key={key}
                      className={`p-3.5 rounded-xl border transition-colors ${
                        isReadyThis
                          ? 'bg-[#F8F2E7] border-[#A68256]'
                          : isSavedThis
                            ? 'bg-[#F6F8F5] border-[#C6D5C4]'
                            : 'bg-[#FAF7F2] border-[#EAE2D6]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono shrink-0 ${
                              isSavedThis
                                ? 'bg-[#2E5E3E] text-white'
                                : isReadyThis
                                  ? 'bg-[#A68256] text-white'
                                  : 'bg-white border border-[#DFD5C7] text-[#57534E]'
                            }`}
                          >
                            {isSavedThis ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              String(batch.batchNumber).padStart(2, '0')
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-medium text-[#1C1917] flex items-center gap-1.5">
                              <span>
                                Đợt {batch.batchNumber}: Ảnh {batch.startNumber} – {batch.endNumber}
                              </span>
                              <span className="text-[11px] font-normal text-[#78716C]">
                                ({batch.items.length} ảnh)
                              </span>
                            </p>
                            {isReadyThis && (
                              <p className="text-[11px] text-[#8C6D46] mt-0.5">
                                Đã tải xong {readyBatch.files.length} ảnh .JPG
                                {readyBatch.failedCount > 0
                                  ? ` (${readyBatch.failedCount} ảnh bị bỏ qua)`
                                  : ''}{' '}
                                — Sẵn sàng lưu vào Thư viện!
                              </p>
                            )}
                            {isSavedThis && !isReadyThis && (
                              <p className="text-[11px] text-[#2E5E3E] flex items-center gap-1 mt-0.5">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Đã lưu đợt này</span>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Action Button per Batch State */}
                        <div className="shrink-0">
                          {isPreparingThis ? (
                            <button
                              type="button"
                              onClick={handleCancelPrepare}
                              className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-full border border-[#D6CEC2] bg-white text-xs text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                            >
                              Hủy
                            </button>
                          ) : isReadyThis ? (
                            <button
                              type="button"
                              disabled={isExecutingSave}
                              onClick={handleSaveReadyBatch}
                              className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-semibold tracking-wide inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                            >
                              {isExecutingSave ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Images className="w-4 h-4" strokeWidth={1.7} />
                              )}
                              <span>
                                {isExecutingSave
                                  ? 'Đang lưu...'
                                  : `Lưu ${readyBatch.files.length} ảnh vào Thư viện`}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={preparingBatch !== null}
                              onClick={() => handlePrepareBatch(batch.batchNumber, batch.items)}
                              className={`w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-full text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 ${
                                isSavedThis
                                  ? 'bg-white border border-[#D6CEC2] text-[#44403C] hover:border-[#A68256]'
                                  : 'bg-[#141210] hover:bg-[#A68256] text-[#FAF7F2]'
                              }`}
                            >
                              {isSavedThis ? (
                                <RotateCcw className="w-3.5 h-3.5" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {isSavedThis ? 'Lưu lại đợt này' : `Chuẩn bị ${batch.items.length} ảnh`}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Live Preparation Progress Bar */}
                      {isPreparingThis && (
                        <div className="mt-3 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                            <span className="inline-flex items-center gap-1.5">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A68256]" />
                              Đang chuẩn bị {progress.completed}/{progress.total} ảnh .JPG...
                            </span>
                            <span className="font-mono text-[#8C6D46]">{progress.percent}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-[#E8DFD3] overflow-hidden">
                            <div
                              className="h-full bg-[#A68256] transition-all duration-200 rounded-full"
                              style={{ width: `${Math.max(6, progress.percent)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* OPTION 2: FULL ZIP ARCHIVE (DESKTOP / BULK) */}
          <section className="rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFE8DC] text-[#6F5534] flex items-center justify-center shrink-0">
                <FolderArchive className="w-5 h-5" strokeWidth={1.6} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-serif text-base text-[#1C1917]">
                    Tải toàn bộ file nén (.ZIP)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#DFD5C7] text-[10px] font-medium uppercase tracking-wider text-[#78716C]">
                    Khuyên dùng cho máy tính
                  </span>
                </div>
                <p className="text-xs text-[#57534E] font-light leading-relaxed mt-1">
                  Đóng gói sẵn toàn bộ ảnh định dạng .JPG độ nét cao vào một tệp .ZIP duy nhất, phù hợp
                  khi tải hàng trăm ảnh trên máy tính.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {selectedPhotos.length > 0 ? (
                <a
                  href={zipSelectedHref}
                  className="min-h-[44px] px-4 py-2.5 rounded-full bg-white hover:bg-[#141210] text-[#1C1917] hover:text-[#FAF7F2] border border-[#D8CFC2] hover:border-[#141210] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" strokeWidth={1.7} />
                  <span>Ảnh đã chọn ({selectedPhotos.length}) • .ZIP</span>
                </a>
              ) : (
                <div className="min-h-[44px] px-4 py-2.5 rounded-full bg-[#F2ECE3] text-[#A8A29E] border border-[#E6DDD0] text-xs inline-flex items-center justify-center">
                  Chưa chọn ảnh nào
                </div>
              )}

              <a
                href={zipAllHref}
                className="min-h-[44px] px-4 py-2.5 rounded-full bg-white hover:bg-[#141210] text-[#1C1917] hover:text-[#FAF7F2] border border-[#D8CFC2] hover:border-[#141210] text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.7} />
                <span>Toàn bộ bộ ảnh ({allPhotos.length}) • .ZIP</span>
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
