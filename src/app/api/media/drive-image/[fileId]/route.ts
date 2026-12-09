import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface Props {
  params: { fileId: string };
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{15,100}$/;
const ALLOWED_SIZES = new Set(['w480', 'w800', 'w1200', 'w1600', 'w2048']);

export async function GET(request: Request, { params }: Props) {
  const fileId = (params?.fileId || '').trim();
  if (!VALID_ID_REGEX.test(fileId)) {
    return NextResponse.json({ error: 'Invalid fileId' }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const rawSz = (searchParams.get('sz') || 'w1200').trim();
  const sz = ALLOWED_SIZES.has(rawSz) ? rawSz : 'w1200';

  const candidates = [
    `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=${sz}`,
    `https://lh3.googleusercontent.com/d/${encodeURIComponent(fileId)}=${sz}`,
  ];

  for (const upstreamUrl of candidates) {
    try {
      const upstreamRes = await fetch(upstreamUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/jpeg,image/png,*/*',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(12_000),
      });

      const contentType = upstreamRes.headers.get('content-type') || '';
      if (upstreamRes.ok && contentType.startsWith('image/')) {
        const buf = await upstreamRes.arrayBuffer();
        return new NextResponse(buf, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    } catch {
      // try next candidate
    }
  }

  return NextResponse.json({ error: 'Image unavailable' }, { status: 404 });
}
