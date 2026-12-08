/**
 * Video URL resolution helper for PlusMoments Service Packages & Cinema Modals.
 * Prioritizes native HTML5 <video> streaming (including Google Drive direct streams)
 * with seamless fallback to iframe embed when direct streaming is blocked (e.g. >100MB Drive files).
 */

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const url = rawUrl.trim();

  // Pattern 1: /file/d/<FILE_ID>/...
  const matchFileD = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (matchFileD?.[1]) return matchFileD[1];

  // Pattern 2: ?id=<FILE_ID> or &id=<FILE_ID>
  const matchIdParam = url.match(/[?&]id=([a-zA-Z0-9_-]+)/i);
  if (matchIdParam?.[1]) return matchIdParam[1];

  // Pattern 3: /d/<FILE_ID>
  const matchD = url.match(/\/d\/([a-zA-Z0-9_-]+)/i);
  if (matchD?.[1]) return matchD[1];

  // Pattern 4: Raw Google Drive File ID (20-60 alphanumeric/-/_ chars)
  if (/^[a-zA-Z0-9_-]{20,60}$/.test(url)) {
    return url;
  }

  return null;
}

export interface ResolvedPackageVideo {
  /** Direct HTML5 <video> stream URLs to attempt in order */
  videoUrls: string[];
  /** Safe iframe embed URL (primary for YouTube/Vimeo, fallback for Google Drive >100MB) */
  fallbackIframeUrl: string | null;
  /** True when the underlying source is Google Drive (enables top-right [↗] pop-out blocker on iframe fallback) */
  isGoogleDrive: boolean;
}

export function resolvePackageVideoSources(rawUrl: string): ResolvedPackageVideo | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;

  // 1. Direct HTML5 video files (.mp4, .webm, .mov, .m4v, Cloudinary/S3/R2 video URLs)
  if (
    /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(url) ||
    /res\.cloudinary\.com\/.+\/video\/upload\//i.test(url)
  ) {
    return {
      videoUrls: [url],
      fallbackIframeUrl: null,
      isGoogleDrive: false,
    };
  }

  // 2. YouTube watch / share / embed / shorts URL
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch?.[1]) {
    return {
      videoUrls: [],
      fallbackIframeUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
      isGoogleDrive: false,
    };
  }

  // 3. Vimeo URL
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vimeoMatch?.[1]) {
    return {
      videoUrls: [],
      fallbackIframeUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&playsinline=1&title=0&byline=0&portrait=0`,
      isGoogleDrive: false,
    };
  }

  // 4. Google Drive URL or File ID:
  // Route through our same-origin HTTP Range-streaming proxy so HTML5 <video> plays & seeks natively on iOS Safari & Chrome Mobile,
  // with graceful fallback to /preview iframe if the Drive file is private or exceeds direct-stream limits (HTTP 422).
  const driveFileId = extractGoogleDriveFileId(url);
  if (driveFileId) {
    return {
      videoUrls: [`/api/media/drive-stream/${encodeURIComponent(driveFileId)}`],
      fallbackIframeUrl: `https://drive.google.com/file/d/${driveFileId}/preview?vq=hd1080&autoplay=1`,
      isGoogleDrive: true,
    };
  }

  // 5. Generic iframe URL fallback
  return {
    videoUrls: [],
    fallbackIframeUrl: url,
    isGoogleDrive: false,
  };
}
