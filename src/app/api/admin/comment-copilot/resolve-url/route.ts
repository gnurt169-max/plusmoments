import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';

export const dynamic = 'force-dynamic';

const SYSTEM_FB_SEGMENTS = new Set([
  'groups',
  'posts',
  'videos',
  'photos',
  'photo',
  'share',
  'p',
  'r',
  'v',
  'reel',
  'reels',
  'watch',
  'permalink.php',
  'story.php',
  'profile.php',
  'people',
  'pages',
  'pg',
  'events',
  'marketplace',
  'hashtag',
  'login',
  'login.php',
]);

const NOISE_TITLE_PATTERNS = [
  /^facebook$/i,
  /đăng nhập hoặc đăng ký để xem/i,
  /log in or sign up to view/i,
  /log into facebook/i,
  /đăng nhập vào facebook/i,
  /see posts, photos and more on facebook/i,
  /xem bài viết, ảnh và nội dung khác trên facebook/i,
];

function decodeHtmlEntities(input: string): string {
  return (input || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
        return '';
      }
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanFacebookTitle(raw: string): string {
  let out = decodeHtmlEntities(raw)
    .replace(/\s*[|\-–—]\s*Facebook\s*$/i, '')
    .replace(/\s*[-–—]\s*Trang chủ\s*$/i, '')
    .replace(/\s*[-–—]\s*Home\s*$/i, '')
    .replace(/^\(\d+\)\s*/, '')
    .trim();

  if (!out || NOISE_TITLE_PATTERNS.some((re) => re.test(out))) {
    return '';
  }
  return out;
}

function extractMetaTag(html: string, attrName: string, attrValue: string): string {
  const escapedVal = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+${attrName}=["']${escapedVal}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${escapedVal}["']`,
    'i'
  );
  const m = html.match(re1) || html.match(re2);
  return m?.[1] ? decodeHtmlEntities(m[1]) : '';
}

function stripTrackingParams(urlObj: URL): string {
  const clean = new URL(urlObj.toString());
  const keysToDelete: string[] = [];
  clean.searchParams.forEach((_v, k) => {
    if (
      k === 'fbclid' ||
      k === 'mibextid' ||
      k === 'rdid' ||
      k === 'share_url' ||
      k.startsWith('__cft__') ||
      k.startsWith('__tn__') ||
      k.startsWith('utm_')
    ) {
      keysToDelete.push(k);
    }
  });
  keysToDelete.forEach((k) => clean.searchParams.delete(k));
  return clean.toString();
}

function parseSlugAndKind(urlObj: URL): {
  slug: string;
  sourceKind: 'PAGE' | 'GROUP' | 'POST';
} {
  const segments = urlObj.pathname
    .split('/')
    .map((s) => decodeURIComponent(s).trim())
    .filter(Boolean);

  if (segments[0]?.toLowerCase() === 'groups' && segments[1]) {
    const isPost = segments.includes('posts') || segments.includes('permalink');
    return {
      slug: segments[1],
      sourceKind: isPost ? 'POST' : 'GROUP',
    };
  }

  const isPost =
    segments.includes('posts') ||
    segments.includes('permalink.php') ||
    segments.includes('story.php') ||
    segments.includes('photo') ||
    segments.includes('photos') ||
    segments.includes('reel') ||
    segments.includes('videos') ||
    segments[0] === 'share';

  // Pick first non-system segment as pageSlug
  for (const seg of segments) {
    const lower = seg.toLowerCase();
    if (!SYSTEM_FB_SEGMENTS.has(lower) && !/^\d{12,}$/.test(seg)) {
      return { slug: seg, sourceKind: isPost ? 'POST' : 'PAGE' };
    }
  }

  return { slug: '', sourceKind: isPost ? 'POST' : 'PAGE' };
}

function formatSlugFallback(slug: string): string {
  if (!slug) return '';
  if (/^\d+$/.test(slug)) return `Facebook ID ${slug}`;
  if (slug.includes('.') && !slug.includes('-')) {
    return slug.charAt(0).toUpperCase() + slug.slice(1);
  }
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
}

async function inferVietnameseNameFromSlugWithGemini(
  slug: string,
  sourceKind: 'PAGE' | 'GROUP' | 'POST'
): Promise<string> {
  if (!slug || /^\d+$/.test(slug)) return '';

  try {
    const setting = await prisma.systemSetting.findUnique({ where: { id: 'default' } });
    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
    if (!apiKey) return formatSlugFallback(slug);

    const modelName = (setting?.geminiModel || 'gemini-3.1-flash-lite')
      .replace(/^models\//, '')
      .trim();
    const safeModel =
      modelName && !modelName.includes('2.5') && !modelName.includes('2.0') && !modelName.includes('1.5')
        ? modelName
        : 'gemini-3.1-flash-lite';

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      safeModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const prompt = `Chuyển đổi đường dẫn slug Facebook "${slug}" (loại: ${sourceKind}) thành tên Fanpage hoặc Hội nhóm tiếng Việt tự nhiên, đúng dấu, ngắn gọn (VD: "hoicodausapcuoitphcm" -> "Hội Cô Dâu Sắp Cưới TP.HCM", "marry.vn" -> "Marry.vn", "plusmoments.vn" -> "PlusMoments.vn"). Chỉ trả về duy nhất tên Page/Group, không giải thích.`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 60 },
      }),
      signal: AbortSignal.timeout(4500),
    });

    const data = await res.json().catch(() => null);
    const out = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    if (res.ok && out) {
      return out.replace(/^["'“”]+|["'“”]+$/g, '').split('\n')[0].trim();
    }
  } catch {
    // Fallback cleanly to formatted slug
  }

  return formatSlugFallback(slug);
}

export async function POST(request: Request) {
  try {
    const session = await getFreshAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const allowed =
      hasModulePermission(session, 'ADMIN_ONLY') ||
      hasModulePermission(session, 'CONTACT') ||
      hasModulePermission(session, 'BLOG');
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const rawUrl = String(body?.url || '').trim();
    if (!rawUrl) {
      return NextResponse.json({ success: false, error: 'Thiếu đường dẫn URL.' }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    } catch {
      return NextResponse.json({ success: false, error: 'Đường dẫn URL không hợp lệ.' }, { status: 400 });
    }

    let resolvedUrlObj = parsedUrl;
    let ogTitle = '';
    let ogDescription = '';
    let htmlTitle = '';

    // Step 1 & 2: Follow redirects (for share/p/..., fb.watch, m.facebook.com) & fetch OG metadata (5s timeout)
    try {
      const fetchRes = await fetch(parsedUrl.toString(), {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(5000),
      });

      if (fetchRes.url) {
        try {
          const destUrl = new URL(fetchRes.url);
          // Only adopt redirected URL if it didn't redirect to /login
          if (!destUrl.pathname.toLowerCase().startsWith('/login')) {
            resolvedUrlObj = destUrl;
          }
        } catch {}
      }

      const contentType = fetchRes.headers.get('content-type') || '';
      if (fetchRes.ok && contentType.includes('text/html')) {
        const html = (await fetchRes.text()).slice(0, 120000);
        ogTitle = cleanFacebookTitle(extractMetaTag(html, 'property', 'og:title'));
        ogDescription = decodeHtmlEntities(
          extractMetaTag(html, 'property', 'og:description') ||
            extractMetaTag(html, 'name', 'description')
        );
        const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        htmlTitle = titleMatch?.[1] ? cleanFacebookTitle(titleMatch[1]) : '';
      }
    } catch {
      // Timeout or blocked by Facebook login wall -> gracefully continue to Step 3 slug/Gemini fallback
    }

    const cleanUrl = stripTrackingParams(resolvedUrlObj);
    const { slug, sourceKind } = parseSlugAndKind(resolvedUrlObj);

    // Filter noisy descriptions
    let postSummary = ogDescription;
    if (
      !postSummary ||
      NOISE_TITLE_PATTERNS.some((re) => re.test(postSummary)) ||
      postSummary.length < 12
    ) {
      postSummary = '';
    } else if (postSummary.length > 320) {
      postSummary = `${postSummary.slice(0, 317)}...`;
    }

    // Derive pageName: prefer clean og:title / <title>, otherwise infer from URL slug via Gemini
    let pageName = ogTitle || htmlTitle;

    // Often Facebook post og:title is "Page Name - Post excerpt..." -> extract the Page Name cleanly
    if (pageName && pageName.includes(' - ')) {
      const [firstPart, ...rest] = pageName.split(' - ');
      if (firstPart.trim().length >= 2 && firstPart.trim().length <= 65) {
        if (!postSummary && rest.join(' - ').trim().length >= 15) {
          postSummary = rest.join(' - ').trim();
        }
        pageName = firstPart.trim();
      }
    }

    if (!pageName && slug) {
      pageName = await inferVietnameseNameFromSlugWithGemini(slug, sourceKind);
    }

    if (!pageName) {
      pageName =
        sourceKind === 'GROUP'
          ? 'Hội Nhóm Cưới Hỏi Facebook'
          : 'Fanpage Facebook';
    }

    return NextResponse.json({
      success: true,
      pageName,
      postSummary,
      sourceKind,
      cleanUrl,
    });
  } catch (error: any) {
    console.error('[RESOLVE_SOCIAL_URL_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể nhận diện thông tin từ URL.' },
      { status: 500 }
    );
  }
}
