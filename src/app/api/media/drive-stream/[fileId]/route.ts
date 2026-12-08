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
    // e.g. "bytes 0-2097151/48291042"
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

async function fetchUpstreamChunk(
  url: string,
  rangeHeader: string,
  signal: AbortSignal
): Promise<Response | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Range: rangeHeader,
        Connection: 'keep-alive',
        'User-Agent': UPSTREAM_USER_AGENT,
        Accept: 'video/mp4,video/webm,video/*,*/*;q=0.8',
      },
      redirect: 'follow',
      cache: 'no-store',
      keepalive: true,
      signal,
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    // Abort if Google Drive returns an HTML page (private file or >100MB virus-scan gate)
    if (!res.ok || contentType.includes('text/html') || !res.body) {
      res.body?.cancel().catch(() => {});
      return null;
    }

    return res;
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
    upstreamRes = await fetchUpstreamChunk(cached.finalUrl, fastRangeHeader, request.signal);

    // If cached Google CDN signed URL expired early, evict and fall back to fresh resolution
    if (!upstreamRes) {
      resolvedUrlCache.delete(fileId);
    }
  }

  // 2. COLD PATH: Resolve Google Drive redirect chain with bounded 2MB initial chunk & cache final CDN URL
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

    for (const url of candidateUrls) {
      upstreamRes = await fetchUpstreamChunk(url, initialRangeHeader, request.signal);
      if (upstreamRes) break;
    }

    if (upstreamRes && upstreamRes.url) {
      const totalSize = extractTotalSize(upstreamRes);
      const contentType = normalizeContentType(upstreamRes.headers.get('content-type'));
      if (totalSize > 0) {
        setCachedEntry(fileId, {
          finalUrl: upstreamRes.url,
          totalSize,
          contentType,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
      }
    }
  }

  if (!upstreamRes || !upstreamRes.body) {
    return NextResponse.json(
      {
        error:
          'Google Drive video is not directly streamable (private sharing or virus-scan HTML gate). Use iframe fallback.',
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
