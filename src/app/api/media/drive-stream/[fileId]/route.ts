import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const FILE_ID_REGEX = /^[a-zA-Z0-9_-]{10,100}$/;

const UPSTREAM_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

interface RouteContext {
  params: { fileId: string };
}

async function fetchDriveStream(
  url: string,
  rangeHeader: string,
  signal: AbortSignal
): Promise<Response | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Range: rangeHeader,
        'User-Agent': UPSTREAM_USER_AGENT,
        Accept: 'video/mp4,video/webm,video/*,*/*;q=0.8',
      },
      redirect: 'follow',
      cache: 'no-store',
      signal,
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    // If Google Drive returns an HTML page (private permission gate or >100MB virus-scan warning),
    // abort this upstream stream so we can try the fallback URL or return HTTP 422 for iframe fallback.
    if (!res.ok || contentType.includes('text/html') || !res.body) {
      res.body?.cancel().catch(() => {});
      return null;
    }

    return res;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest, { params }: RouteContext) {
  const fileId = (params?.fileId || '').trim();

  if (!FILE_ID_REGEX.test(fileId)) {
    return NextResponse.json(
      { error: 'Invalid Google Drive fileId format.' },
      { status: 400 }
    );
  }

  const incomingRange = request.headers.get('range');
  const rangeHeader =
    incomingRange && incomingRange.startsWith('bytes=') ? incomingRange : 'bytes=0-';

  const candidateUrls = [
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`,
    `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
  ];

  let upstreamRes: Response | null = null;

  for (const url of candidateUrls) {
    upstreamRes = await fetchDriveStream(url, rangeHeader, request.signal);
    if (upstreamRes) break;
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

  const rawContentType = upstreamRes.headers.get('content-type') || '';
  const safeContentType =
    !rawContentType || rawContentType.toLowerCase().includes('octet-stream')
      ? 'video/mp4'
      : rawContentType;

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
