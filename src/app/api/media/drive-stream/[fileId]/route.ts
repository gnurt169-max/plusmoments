import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,100}$/;
const CHUNK_SIZE_BYTES = 2 * 1024 * 1024; // 2MB max byte-range chunk for <150ms seeking
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CACHE_ENTRIES = 200;

const UPSTREAM_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

interface ResolvedDriveEntry {
  finalUrl: string;
  totalSize: number;
  contentType: string;
  cookie?: string;
  expiresAt: number;
}

// Persist resolved Google CDN URLs across requests in Node.js server memory
const globalForDriveCache = globalThis as unknown as {
  __pmDriveStreamCache?: Map<string, ResolvedDriveEntry>;
};

const resolvedUrlCache =
  globalForDriveCache.__pmDriveStreamCache ??
  (globalForDriveCache.__pmDriveStreamCache = new Map<string, ResolvedDriveEntry>());

function getCachedEntry(fileId: string): ResolvedDriveEntry | null {
  const entry = resolvedUrlCache.get(fileId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    resolvedUrlCache.delete(fileId);
    return null;
  }
  return entry;
}

function setCachedEntry(fileId: string, entry: ResolvedDriveEntry) {
  if (resolvedUrlCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = resolvedUrlCache.keys().next().value;
    if (oldestKey) resolvedUrlCache.delete(oldestKey);
  }
  resolvedUrlCache.set(fileId, entry);
}

interface ParsedRange {
  start: number;
  end: number | null;
}

function parseByteRange(rangeHeader: string | null): ParsedRange {
  if (!rangeHeader) return { start: 0, end: null };
  const match = rangeHeader.match(/bytes=(\d+)-(\d*)/i);
  if (!match) return { start: 0, end: null };
  const start = parseInt(match[1], 10);
  const end = match[2] ? parseInt(match[2], 10) : null;
  if (!Number.isFinite(start) || start < 0) return { start: 0, end: null };
  if (end !== null && (!Number.isFinite(end) || end < start)) {
    return { start, end: null };
  }
  return { start, end };
}

function extractTotalSize(res: Response): number {
  const contentRange = res.headers.get('content-range');
  if (contentRange) {
    const match = contentRange.match(/\/(\d+)$/);
    if (match?.[1]) {
      const total = parseInt(match[1], 10);
      if (Number.isFinite(total) && total > 0) return total;
    }
  }
  const contentLength = res.headers.get('content-length');
  if (res.status === 200 && contentLength) {
    const len = parseInt(contentLength, 10);
    if (Number.isFinite(len) && len > 0) return len;
  }
  return 0;
}

function normalizeContentType(raw: string | null): string {
  if (!raw || raw.toLowerCase().includes('octet-stream')) {
    return 'video/mp4';
  }
  return raw;
}

function extractCookieHeader(res: Response): string {
  const headersWithGetSetCookie = res.headers as Headers & {
    getSetCookie?: () => string[];
  };

  let rawCookies: string[] = [];
  if (typeof headersWithGetSetCookie.getSetCookie === 'function') {
    rawCookies = headersWithGetSetCookie.getSetCookie();
  } else {
    const single = res.headers.get('set-cookie');
    if (single) {
      rawCookies = single.split(/,(?=\s*[a-zA-Z0-9_-]+=)/);
    }
  }

  return rawCookies
    .map((c) => c.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');
}

function extractInputValue(html: string, fieldName: string): string | null {
  const escaped = fieldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<input[^>]+name=["']${escaped}["'][^>]+value=["']([^"']*)["']`,
    'i'
  );
  const matchA = html.match(patternA);
  if (matchA?.[1] !== undefined) return matchA[1];

  const patternB = new RegExp(
    `<input[^>]+value=["']([^"']*)["'][^>]+name=["']${escaped}["']`,
    'i'
  );
  const matchB = html.match(patternB);
  if (matchB?.[1] !== undefined) return matchB[1];

  return null;
}

/**
 * Parses Google Drive's >100MB virus-scan warning HTML form and constructs
 * the confirmed direct download URL with id, export, confirm, uuid, and at tokens.
 */
function buildConfirmedDriveDownloadUrl(html: string, fileId: string): string | null {
  const formActionMatch =
    html.match(/<form[^>]+id=["']download-form["'][^>]+action=["']([^"']+)["']/i) ||
    html.match(/<form[^>]+action=["'](https:\/\/drive\.usercontent\.google\.com\/download[^"']*)["']/i) ||
    html.match(/action=["'](https:\/\/drive\.google\.com\/uc[^"']*)["']/i);

  const actionUrl = (
    formActionMatch?.[1] || 'https://drive.usercontent.google.com/download'
  ).replace(/&amp;/g, '&');

  const idVal = extractInputValue(html, 'id') || fileId;
  const exportVal = extractInputValue(html, 'export') || 'download';
  const confirmVal =
    extractInputValue(html, 'confirm') ||
    html.match(/[?&]confirm=([0-9A-Za-z_-]+)/i)?.[1] ||
    't';
  const uuidVal =
    extractInputValue(html, 'uuid') ||
    html.match(/[?&]uuid=([0-9A-Za-z_-]+)/i)?.[1] ||
    null;
  const atVal =
    extractInputValue(html, 'at') ||
    html.match(/[?&]at=([0-9A-Za-z_:-]+)/i)?.[1] ||
    null;

  // Require at least a form action, uuid, or explicit confirm token in the HTML to confirm this is a virus-scan gate
  if (!formActionMatch && !uuidVal && !extractInputValue(html, 'confirm')) {
    return null;
  }

  try {
    const parsed = new URL(actionUrl);
    parsed.searchParams.set('id', idVal);
    parsed.searchParams.set('export', exportVal);
    parsed.searchParams.set('confirm', confirmVal);
    if (uuidVal) parsed.searchParams.set('uuid', uuidVal);
    if (atVal) parsed.searchParams.set('at', atVal);
    return parsed.toString();
  } catch {
    const params = new URLSearchParams({
      id: idVal,
      export: exportVal,
      confirm: confirmVal,
    });
    if (uuidVal) params.set('uuid', uuidVal);
    if (atVal) params.set('at', atVal);
    return `https://drive.usercontent.google.com/download?${params.toString()}`;
  }
}

interface UpstreamResult {
  response: Response;
  cookie?: string;
}

async function fetchUpstreamChunk(
  url: string,
  rangeHeader: string,
  signal: AbortSignal,
  cookie?: string
): Promise<Response | null> {
  try {
    const headers: Record<string, string> = {
      Range: rangeHeader,
      Connection: 'keep-alive',
      'User-Agent': UPSTREAM_USER_AGENT,
      Accept: 'video/mp4,video/webm,video/*,*/*;q=0.8',
    };
    if (cookie) {
      headers.Cookie = cookie;
    }

    const res = await fetch(url, {
      method: 'GET',
      headers,
      redirect: 'follow',
      cache: 'no-store',
      keepalive: true,
      signal,
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!res.ok || contentType.includes('text/html') || !res.body) {
      res.body?.cancel().catch(() => {});
      return null;
    }

    return res;
  } catch {
    return null;
  }
}

/**
 * Resolves a Google Drive download URL into a live video stream, automatically
 * bypassing the >100MB virus-scan HTML confirmation page by parsing form tokens & cookies.
 */
async function resolveDriveVideoStream(
  candidateUrl: string,
  fileId: string,
  rangeHeader: string,
  signal: AbortSignal
): Promise<UpstreamResult | null> {
  try {
    const res = await fetch(candidateUrl, {
      method: 'GET',
      headers: {
        Range: rangeHeader,
        Connection: 'keep-alive',
        'User-Agent': UPSTREAM_USER_AGENT,
        Accept: 'video/mp4,video/webm,video/*,text/html;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      cache: 'no-store',
      keepalive: true,
      signal,
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    // Case 1: Direct binary video stream returned immediately
    if (res.ok && !contentType.includes('text/html') && res.body) {
      return { response: res };
    }

    // Case 2: Google Drive returned the >100MB virus-scan confirmation HTML page
    if (res.ok && contentType.includes('text/html')) {
      const cookie = extractCookieHeader(res);
      const html = await res.text();
      const confirmedUrl = buildConfirmedDriveDownloadUrl(html, fileId);
      if (!confirmedUrl) return null;

      const confirmedRes = await fetchUpstreamChunk(
        confirmedUrl,
        rangeHeader,
        signal,
        cookie || undefined
      );
      if (confirmedRes) {
        return {
          response: confirmedRes,
          cookie: cookie || undefined,
        };
      }
      return null;
    }

    res.body?.cancel().catch(() => {});
    return null;
  } catch {
    return null;
  }
}

interface RouteContext {
  params: { fileId: string };
}

export async function GET(request: NextRequest, { params }: RouteContext) {
  const fileId = (params?.fileId || '').trim();

  if (!FILE_ID_REGEX.test(fileId)) {
    return NextResponse.json(
      { error: 'Invalid Google Drive fileId format.' },
      { status: 400 }
    );
  }

  const parsedRange = parseByteRange(request.headers.get('range'));
  const cached = getCachedEntry(fileId);

  let upstreamRes: Response | null = null;

  // 1. FAST PATH: Direct CDN fetch using cached post-redirect URL + bounded 2MB chunk
  if (cached) {
    if (cached.totalSize > 0 && parsedRange.start >= cached.totalSize) {
      return new Response(null, {
        status: 416,
        headers: {
          'Content-Range': `bytes */${cached.totalSize}`,
          'Accept-Ranges': 'bytes',
        },
      });
    }

    const boundedEnd =
      parsedRange.end !== null
        ? Math.min(
            parsedRange.end,
            parsedRange.start + CHUNK_SIZE_BYTES - 1,
            cached.totalSize > 0 ? cached.totalSize - 1 : parsedRange.end
          )
        : cached.totalSize > 0
          ? Math.min(parsedRange.start + CHUNK_SIZE_BYTES - 1, cached.totalSize - 1)
          : parsedRange.start + CHUNK_SIZE_BYTES - 1;

    const fastRangeHeader = `bytes=${parsedRange.start}-${boundedEnd}`;
    upstreamRes = await fetchUpstreamChunk(
      cached.finalUrl,
      fastRangeHeader,
      request.signal,
      cached.cookie
    );

    if (!upstreamRes) {
      resolvedUrlCache.delete(fileId);
    }
  }

  // 2. COLD PATH: Resolve Google Drive redirect / >100MB virus-scan form & cache final CDN URL
  if (!upstreamRes) {
    const initialEnd =
      parsedRange.end !== null
        ? Math.min(parsedRange.end, parsedRange.start + CHUNK_SIZE_BYTES - 1)
        : parsedRange.start + CHUNK_SIZE_BYTES - 1;

    const initialRangeHeader = `bytes=${parsedRange.start}-${initialEnd}`;

    const candidateUrls = [
      `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`,
      `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
    ];

    let resolvedResult: UpstreamResult | null = null;
    for (const url of candidateUrls) {
      resolvedResult = await resolveDriveVideoStream(
        url,
        fileId,
        initialRangeHeader,
        request.signal
      );
      if (resolvedResult) break;
    }

    if (resolvedResult) {
      upstreamRes = resolvedResult.response;
      if (upstreamRes.url) {
        const totalSize = extractTotalSize(upstreamRes);
        const contentType = normalizeContentType(upstreamRes.headers.get('content-type'));
        if (totalSize > 0) {
          setCachedEntry(fileId, {
            finalUrl: upstreamRes.url,
            totalSize,
            contentType,
            cookie: resolvedResult.cookie,
            expiresAt: Date.now() + CACHE_TTL_MS,
          });
        }
      }
    }
  }

  if (!upstreamRes || !upstreamRes.body) {
    return NextResponse.json(
      {
        error:
          'Google Drive video is not directly streamable (private sharing or blocked). Use iframe fallback.',
      },
      { status: 422 }
    );
  }

  const safeContentType = normalizeContentType(upstreamRes.headers.get('content-type'));
  const contentRange = upstreamRes.headers.get('content-range');
  const contentLength = upstreamRes.headers.get('content-length');

  const responseHeaders = new Headers();
  responseHeaders.set('Content-Type', safeContentType);
  responseHeaders.set('Accept-Ranges', 'bytes');
  responseHeaders.set('Cache-Control', 'public, max-age=3600');

  if (contentLength) {
    responseHeaders.set('Content-Length', contentLength);
  }
  if (contentRange) {
    responseHeaders.set('Content-Range', contentRange);
  }

  const status = contentRange || upstreamRes.status === 206 ? 206 : 200;

  return new Response(upstreamRes.body, {
    status,
    headers: responseHeaders,
  });
}
