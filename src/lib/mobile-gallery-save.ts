export interface MobileSaveEnv {
  isIOS: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  isInAppBrowser: boolean;
  inAppName: string | null;
  canShareFiles: boolean;
}

export interface BatchPhotoDescriptor {
  fileName: string;
  downloadUrl: string;
  outputFileName: string;
  editorialIndex: number;
  previewUrl?: string;
}

export interface PhotoBatchGroup {
  batchNumber: number; // 1-based
  startNumber: number; // 1-based position within selection
  endNumber: number;
  items: BatchPhotoDescriptor[];
}

export type WebShareResult =
  | { status: 'shared' }
  | { status: 'cancelled' }
  | { status: 'needs_gesture'; files: File[] }
  | { status: 'unsupported' }
  | { status: 'failed'; message: string };

export type SinglePhotoSaveResult =
  | { status: 'shared'; file: File }
  | { status: 'downloaded'; file: File }
  | { status: 'cancelled'; file: File }
  | { status: 'needs_gesture'; files: File[]; fileName: string };

export const MOBILE_PHOTO_BATCH_SIZE = 10;

export function detectMobileSaveEnv(): MobileSaveEnv {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isMobile: false,
      isInAppBrowser: false,
      inAppName: null,
      canShareFiles: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIPadOS =
    navigator.platform === 'MacIntel' &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || isIPadOS;
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || /Mobi|Mobile/i.test(ua);

  let inAppName: string | null = null;
  if (/Zalo/i.test(ua)) inAppName = 'Zalo';
  else if (/Messenger/i.test(ua)) inAppName = 'Messenger';
  else if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) inAppName = 'Facebook';
  else if (/Instagram/i.test(ua)) inAppName = 'Instagram';
  else if (/Line\//i.test(ua)) inAppName = 'LINE';
  else if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) inAppName = 'TikTok';

  let canShareFiles = false;
  try {
    if (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      typeof File !== 'undefined'
    ) {
      const probe = new File(['probe'], 'probe.jpg', { type: 'image/jpeg' });
      canShareFiles = navigator.canShare({ files: [probe] });
    }
  } catch {
    canShareFiles = false;
  }

  return {
    isIOS,
    isAndroid,
    isMobile,
    isInAppBrowser: Boolean(inAppName),
    inAppName,
    canShareFiles,
  };
}

export function formatCoupleFileSlug(coupleName: string): string {
  const cleaned = (coupleName || 'Couple')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return cleaned || 'Wedding';
}

export function buildCleanPhotoFilename(coupleName: string, index1Based: number): string {
  const slug = formatCoupleFileSlug(coupleName);
  const num = String(Math.max(1, index1Based)).padStart(3, '0');
  return `PlusMoments-${slug}-${num}.jpg`;
}

export function buildProofingSingleJpgUrl(
  code: string,
  fileName: string,
  editorialIndex: number,
  pin?: string
): string {
  const params = new URLSearchParams({
    file: fileName,
    idx: String(Math.max(1, editorialIndex)),
  });
  if (pin) params.set('pin', pin);
  return `/api/proofing/${encodeURIComponent(code)}/download-image?${params.toString()}`;
}

export function chunkPhotosIntoBatches(
  items: BatchPhotoDescriptor[],
  batchSize = MOBILE_PHOTO_BATCH_SIZE
): PhotoBatchGroup[] {
  const safeSize = Math.max(1, Math.min(10, batchSize));
  const groups: PhotoBatchGroup[] = [];
  for (let i = 0; i < items.length; i += safeSize) {
    const slice = items.slice(i, i + safeSize);
    groups.push({
      batchNumber: groups.length + 1,
      startNumber: i + 1,
      endNumber: i + slice.length,
      items: slice,
    });
  }
  return groups;
}

export async function fetchPhotoAsJpegFile(
  url: string,
  filename: string,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<File> {
  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    signal,
  });

  if (!res.ok) {
    let errMsg = `Không thể tải ảnh (HTTP ${res.status}).`;
    try {
      const json = await res.json();
      if (json?.error) errMsg = json.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errMsg);
  }

  const contentLengthHeader = res.headers.get('content-length');
  const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;

  let blob: Blob;
  if (res.body && totalBytes > 0 && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let receivedBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        receivedBytes += value.byteLength;
        const pct = Math.min(99, Math.round((receivedBytes / totalBytes) * 100));
        onProgress(pct);
      }
    }

    onProgress(100);
    blob = new Blob(chunks as BlobPart[], { type: 'image/jpeg' });
  } else {
    onProgress?.(50);
    const rawBlob = await res.blob();
    blob = rawBlob.type === 'image/jpeg' ? rawBlob : new Blob([rawBlob], { type: 'image/jpeg' });
    onProgress?.(100);
  }

  return new File([blob], filename, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

export function triggerDirectJpgDownload(file: File): void {
  const objectUrl = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = file.name;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 15_000);
}

/**
 * Triggers native Web Share API with pure image files.
 * On iOS Safari, omitting title/text/url ensures Apple displays
 * "Lưu hình ảnh" / "Lưu N hình ảnh" directly to the Photos library.
 */
export async function shareFilesViaWebShare(files: File[]): Promise<WebShareResult> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    files.length === 0
  ) {
    return { status: 'unsupported' };
  }

  try {
    if (!navigator.canShare({ files })) {
      return { status: 'unsupported' };
    }
  } catch {
    return { status: 'unsupported' };
  }

  try {
    await navigator.share({ files });
    return { status: 'shared' };
  } catch (err: any) {
    const name = err?.name || '';
    if (name === 'AbortError') {
      return { status: 'cancelled' };
    }
    if (name === 'NotAllowedError') {
      return { status: 'needs_gesture', files };
    }
    return {
      status: 'failed',
      message: err?.message || 'Không thể mở hộp thoại lưu ảnh.',
    };
  }
}

/**
 * Smart single-photo save:
 * - iOS (when Web Share files supported): fetches high-res .JPG and calls navigator.share({ files }).
 *   If Safari user-activation timed out during download, returns `needs_gesture` so the UI
 *   can show an instant 1-tap "Chạm để Lưu vào Thư viện Ảnh" button with files already in RAM.
 * - Android Chrome & Desktop: triggers direct .JPG download straight to Gallery/Downloads.
 */
export async function saveSinglePhotoToGallery(options: {
  url: string;
  filename: string;
  env?: MobileSaveEnv;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<SinglePhotoSaveResult> {
  const env = options.env || detectMobileSaveEnv();
  const file = await fetchPhotoAsJpegFile(
    options.url,
    options.filename,
    options.onProgress,
    options.signal
  );

  // On iOS, Web Share API is the only way to save directly to Apple Photos Library
  if (env.isIOS && env.canShareFiles) {
    const shareRes = await shareFilesViaWebShare([file]);
    if (shareRes.status === 'shared') {
      return { status: 'shared', file };
    }
    if (shareRes.status === 'cancelled') {
      return { status: 'cancelled', file };
    }
    if (shareRes.status === 'needs_gesture') {
      return { status: 'needs_gesture', files: [file], fileName: file.name };
    }
    // Unsupported or unexpected failure -> fallback to direct download
    triggerDirectJpgDownload(file);
    return { status: 'downloaded', file };
  }

  // Android Chrome & Desktop save .jpg directly into Gallery / Downloads
  triggerDirectJpgDownload(file);
  return { status: 'downloaded', file };
}

/**
 * Concurrently downloads a batch of up to 10 photos into memory (concurrency = 3)
 * so the user can save all of them in a single tap without Safari RAM crashes
 * or user-activation timeouts.
 */
export async function prepareBatchJpegFiles(
  items: BatchPhotoDescriptor[],
  options?: {
    concurrency?: number;
    onProgress?: (progress: { completed: number; total: number; percent: number }) => void;
    signal?: AbortSignal;
  }
): Promise<{ files: File[]; failedCount: number }> {
  const safeItems = items.slice(0, MOBILE_PHOTO_BATCH_SIZE);
  const total = safeItems.length;
  if (total === 0) return { files: [], failedCount: 0 };

  const concurrency = Math.max(1, Math.min(4, options?.concurrency ?? 3));
  const results: Array<File | null> = new Array(total).fill(null);
  let cursor = 0;
  let completed = 0;
  let failedCount = 0;

  options?.onProgress?.({ completed: 0, total, percent: 0 });

  const worker = async () => {
    while (true) {
      if (options?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const idx = cursor++;
      if (idx >= total) break;

      const item = safeItems[idx];
      try {
        const file = await fetchPhotoAsJpegFile(
          item.downloadUrl,
          item.outputFileName,
          undefined,
          options?.signal
        );
        results[idx] = file;
      } catch (err: any) {
        if (err?.name === 'AbortError') throw err;
        failedCount += 1;
      } finally {
        completed += 1;
        options?.onProgress?.({
          completed,
          total,
          percent: Math.round((completed / total) * 100),
        });
      }
    }
  };

  const workerCount = Math.min(concurrency, total);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const files = results.filter((f): f is File => f !== null);
  return { files, failedCount };
}

/**
 * Triggers direct .JPG downloads sequentially with gentle spacing
 * so Android Chrome / Desktop browsers save every photo reliably to Gallery/Downloads.
 */
export async function downloadFilesSequentially(
  files: File[],
  delayMs = 380
): Promise<void> {
  for (let i = 0; i < files.length; i++) {
    triggerDirectJpgDownload(files[i]);
    if (i < files.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, delayMs));
    }
  }
}

export async function copyCurrentPageUrl(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const href = window.location.href;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(href);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = href;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
