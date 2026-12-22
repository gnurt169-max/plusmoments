import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const ALLOWED_TEMPLATES = new Set(['compact2', 'compact', 'qr_only', 'print']);

function sanitizeAddInfo(raw: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/[\r\n\t<>#%{}|\\^~\[\]`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function slugifyFilenamePart(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function buildWhitelistedVietQrTarget(searchParams: URLSearchParams): {
  targetUrl: string;
  amount: number;
  addInfo: string;
} | null {
  const rawUrl = searchParams.get('url')?.trim();

  if (rawUrl) {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return null;
    }

    // Strict SSRF whitelist: ONLY https://img.vietqr.io/image/{bank}-{account}-{template}.png
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname !== 'img.vietqr.io' ||
      parsed.port !== '' ||
      parsed.username !== '' ||
      parsed.password !== ''
    ) {
      return null;
    }

    const pathMatch = parsed.pathname.match(
      /^\/image\/([0-9A-Za-z]{4,16})-([0-9A-Za-z]{4,32})-(compact2|compact|qr_only|print)\.png$/
    );
    if (!pathMatch) return null;

    const [, bankPart, accountPart, templatePart] = pathMatch;
    const rawAmount = parsed.searchParams.get('amount') || '';
    const amountNum = /^\d+$/.test(rawAmount) ? Math.min(999_999_999_999, Number(rawAmount)) : 0;
    const addInfo = sanitizeAddInfo(parsed.searchParams.get('addInfo'));

    const cleanParams = new URLSearchParams();
    if (amountNum > 0) cleanParams.set('amount', String(amountNum));
    if (addInfo) cleanParams.set('addInfo', addInfo);
    const qs = cleanParams.toString();

    return {
      targetUrl: `https://img.vietqr.io/image/${bankPart}-${accountPart}-${templatePart}.png${qs ? `?${qs}` : ''}`,
      amount: amountNum,
      addInfo,
    };
  }

  const bankBin = (searchParams.get('bankBin') || '').trim();
  const accountNo = (searchParams.get('accountNo') || '').replace(/\s+/g, '').trim();
  const template = (searchParams.get('template') || 'compact2').trim();
  const rawAmount = (searchParams.get('amount') || '').replace(/[^\d]/g, '');
  const amountNum = rawAmount ? Math.min(999_999_999_999, Number(rawAmount)) : 0;
  const addInfo = sanitizeAddInfo(searchParams.get('addInfo'));

  if (
    !/^[0-9A-Za-z]{4,16}$/.test(bankBin) ||
    !/^[0-9A-Za-z]{4,32}$/.test(accountNo) ||
    !ALLOWED_TEMPLATES.has(template)
  ) {
    return null;
  }

  const cleanParams = new URLSearchParams();
  if (amountNum > 0) cleanParams.set('amount', String(amountNum));
  if (addInfo) cleanParams.set('addInfo', addInfo);
  const qs = cleanParams.toString();

  return {
    targetUrl: `https://img.vietqr.io/image/${bankBin}-${accountNo}-${template}.png${qs ? `?${qs}` : ''}`,
    amount: amountNum,
    addInfo,
  };
}

export async function GET(request: Request) {
  try {
    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const { searchParams } = new URL(request.url);
    const resolved = buildWhitelistedVietQrTarget(searchParams);

    if (!resolved) {
      return NextResponse.json(
        {
          success: false,
          error: 'Tham số hoặc URL VietQR không hợp lệ (chỉ cho phép host img.vietqr.io).',
        },
        { status: 400 }
      );
    }

    const upstream = await fetch(resolved.targetUrl, {
      method: 'GET',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        {
          success: false,
          error: `Không thể tải ảnh từ máy chủ VietQR (HTTP ${upstream.status}).`,
        },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Phản hồi từ VietQR không phải định dạng hình ảnh hợp lệ.',
        },
        { status: 502 }
      );
    }

    const imageBuffer = await upstream.arrayBuffer();

    const fileSuffix =
      resolved.amount > 0
        ? `${resolved.amount}`
        : resolved.addInfo
        ? slugifyFilenamePart(resolved.addInfo) || 'custom'
        : 'custom';
    const filename = `VietQR-PlusMoments-${fileSuffix}.png`;

    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error: any) {
    console.error('[GET /api/admin/vietqr/download ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Không thể tải ảnh mã QR lúc này. Vui lòng thử lại.',
      },
      { status: 500 }
    );
  }
}
