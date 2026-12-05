import crypto from 'crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/prisma';

export interface GoogleServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export interface GoogleIndexResult {
  ok: boolean;
  configured: boolean;
  status: 'INDEX_REQUESTED' | 'PENDING' | 'ERROR';
  url: string;
  message: string;
  httpStatus?: number;
  gscInspectUrl: string;
}

const DEFAULT_BASE_URL = 'https://plusmoments.vn';
const INDEXING_SCOPE = 'https://www.googleapis.com/auth/indexing';
const WEBMASTERS_READONLY_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const INDEXING_ENDPOINT = 'https://indexing.googleapis.com/v3/urlNotifications:publish';
const URL_INSPECTION_ENDPOINT = 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect';

export interface GoogleUrlInspectionItem {
  url: string;
  ok: boolean;
  configured: boolean;
  isIndexed: boolean;
  verdict: 'PASS' | 'NEUTRAL' | 'FAIL' | 'UNKNOWN';
  coverageState: string;
  userCanonical: string | null;
  googleCanonical: string | null;
  canonicalMismatch: boolean;
  lastCrawlTime: string | null;
  error?: string;
}

export function getGscSiteUrl(baseUrl?: string | null): string {
  const cleanBase = getCanonicalBaseUrl(baseUrl);
  let domainHost = 'plusmoments.vn';
  try {
    domainHost = new URL(cleanBase).hostname.replace(/^www\./i, '');
  } catch {
    domainHost = 'plusmoments.vn';
  }
  return `sc-domain:${domainHost}`;
}

export function buildGoogleSiteSearchUrl(targetUrl: string): string {
  const clean = targetUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return `https://www.google.com/search?q=${encodeURIComponent(`site:${clean}`)}`;
}

export function getCanonicalBaseUrl(customBase?: string | null): string {
  const raw = customBase || process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_BASE_URL;
  return raw.replace(/\/+$/, '');
}

export function buildGscInspectUrl(targetUrl?: string | null, baseUrl?: string | null): string {
  const cleanBase = getCanonicalBaseUrl(baseUrl);
  let domainHost = 'plusmoments.vn';
  try {
    domainHost = new URL(cleanBase).hostname.replace(/^www\./i, '');
  } catch {
    domainHost = 'plusmoments.vn';
  }
  const resourceId = encodeURIComponent(`sc-domain:${domainHost}`);
  const targetInspectUrl = encodeURIComponent((targetUrl && targetUrl.trim()) || cleanBase);
  return `https://search.google.com/search-console/inspect?resource_id=${resourceId}&id=${targetInspectUrl}&hl=vi`;
}

export function parseServiceAccountJsonString(rawInput?: string | null): GoogleServiceAccount | null {
  const raw = rawInput?.trim();
  if (!raw) return null;

  let jsonString = raw;
  // Support base64-encoded JSON credentials as well
  if (!raw.startsWith('{')) {
    try {
      const decoded = Buffer.from(raw, 'base64').toString('utf-8').trim();
      if (decoded.startsWith('{')) {
        jsonString = decoded;
      }
    } catch {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(jsonString);
    if (
      parsed &&
      typeof parsed.client_email === 'string' &&
      typeof parsed.private_key === 'string' &&
      parsed.client_email.includes('@') &&
      parsed.private_key.includes('PRIVATE KEY')
    ) {
      return {
        client_email: parsed.client_email.trim(),
        private_key: parsed.private_key.replace(/\\n/g, '\n'),
        token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token',
      };
    }
  } catch (err) {
    console.error('[GOOGLE_INDEXING] Failed to parse Service Account JSON:', err);
  }
  return null;
}

export function parseGoogleIndexingCredentials(): GoogleServiceAccount | null {
  return parseServiceAccountJsonString(process.env.GOOGLE_INDEXING_CREDENTIALS);
}

/**
 * Resolves Google Service Account credentials with safe priority:
 * 1) Environment variable `GOOGLE_INDEXING_CREDENTIALS` (highest priority)
 * 2) Database fallback `SystemSetting.googleServiceAccountJson`
 */
export async function resolveGoogleIndexingCredentials(): Promise<{
  account: GoogleServiceAccount | null;
  source: 'ENV' | 'DATABASE' | 'NONE';
}> {
  const fromEnv = parseServiceAccountJsonString(process.env.GOOGLE_INDEXING_CREDENTIALS);
  if (fromEnv) {
    return { account: fromEnv, source: 'ENV' };
  }

  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
      select: { googleServiceAccountJson: true },
    });
    const fromDb = parseServiceAccountJsonString(setting?.googleServiceAccountJson);
    if (fromDb) {
      return { account: fromDb, source: 'DATABASE' };
    }
  } catch (err) {
    console.warn('[GOOGLE_INDEXING] Could not read DB googleServiceAccountJson:', err);
  }

  return { account: null, source: 'NONE' };
}

export function isGoogleIndexingConfigured(): boolean {
  return parseGoogleIndexingCredentials() !== null;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function fetchGoogleAccessTokenWithScope(
  sa: GoogleServiceAccount,
  scope: string
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const tokenUri = sa.token_uri || 'https://oauth2.googleapis.com/token';

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: sa.client_email,
      scope,
      aud: tokenUri,
      iat: now,
      exp: now + 3600,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  signer.end();

  const signature = base64UrlEncode(signer.sign(sa.private_key));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description ||
        tokenData.error ||
        `Google OAuth token request failed (HTTP ${tokenRes.status})`
    );
  }

  return tokenData.access_token as string;
}

async function fetchGoogleAccessToken(sa: GoogleServiceAccount): Promise<string> {
  return fetchGoogleAccessTokenWithScope(sa, INDEXING_SCOPE);
}

/**
 * Revalidate all key Next.js SEO caches immediately
 */
export function revalidateSeoPaths(slug?: string | null): void {
  try {
    revalidateTag('albums');
    revalidateTag('packages');
    revalidateTag('settings');

    revalidatePath('/', 'page');
    revalidatePath('/bo-suu-tap', 'page');
    revalidatePath('/albums', 'page');
    revalidatePath('/bang-gia', 'page');
    revalidatePath('/sitemap.xml');

    if (slug && slug.trim()) {
      const cleanSlug = slug.trim();
      revalidatePath(`/bo-suu-tap/${cleanSlug}`, 'page');
      revalidatePath(`/albums/${cleanSlug}`, 'page');
    }
  } catch (err) {
    console.warn('[SEO_REVALIDATE_WARNING]', err);
  }
}

/**
 * Request Google Indexing API for a single URL (with graceful fallback when credentials are unset)
 */
export async function requestGoogleUrlIndex(
  url: string,
  baseUrl?: string | null
): Promise<GoogleIndexResult> {
  const gscInspectUrl = buildGscInspectUrl(url, baseUrl);
  const { account: sa } = await resolveGoogleIndexingCredentials();

  if (!sa) {
    return {
      ok: true,
      configured: false,
      status: 'PENDING',
      url,
      message:
        'Đã xóa sạch cache Next.js và cập nhật Sitemap.xml mới nhất. Biến GOOGLE_INDEXING_CREDENTIALS chưa được cấu hình — bấm "Mở Google Search Console" để gửi yêu cầu Index 1-click.',
      gscInspectUrl,
    };
  }

  try {
    const accessToken = await fetchGoogleAccessToken(sa);
    const res = await fetch(INDEXING_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        url,
        type: 'URL_UPDATED',
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const apiErr = data?.error?.message || `HTTP ${res.status}`;
      return {
        ok: false,
        configured: true,
        status: 'ERROR',
        url,
        httpStatus: res.status,
        message: `Google Indexing API trả về lỗi: ${apiErr}`,
        gscInspectUrl,
      };
    }

    return {
      ok: true,
      configured: true,
      status: 'INDEX_REQUESTED',
      url,
      httpStatus: res.status,
      message: `⚡ Đã gửi yêu cầu Google Indexing API (URL_UPDATED) thành công cho ${url}!`,
      gscInspectUrl,
    };
  } catch (err: any) {
    return {
      ok: false,
      configured: true,
      status: 'ERROR',
      url,
      message: `Lỗi kết nối Google Indexing API: ${err?.message || 'Unknown error'}`,
      gscInspectUrl,
    };
  }
}

/**
 * Request Google Indexing API for multiple URLs in sequence (reuses one OAuth token)
 */
export async function requestGoogleBatchIndex(
  urls: string[],
  baseUrl?: string | null
): Promise<{
  configured: boolean;
  total: number;
  succeeded: number;
  failed: number;
  results: GoogleIndexResult[];
}> {
  const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
  const { account: sa } = await resolveGoogleIndexingCredentials();

  if (!sa) {
    return {
      configured: false,
      total: uniqueUrls.length,
      succeeded: 0,
      failed: 0,
      results: uniqueUrls.map((url) => ({
        ok: true,
        configured: false,
        status: 'PENDING',
        url,
        message: 'Đã làm mới cache & Sitemap.xml (chưa cấu hình GOOGLE_INDEXING_CREDENTIALS).',
        gscInspectUrl: buildGscInspectUrl(url, baseUrl),
      })),
    };
  }

  let accessToken: string;
  try {
    accessToken = await fetchGoogleAccessToken(sa);
  } catch (err: any) {
    return {
      configured: true,
      total: uniqueUrls.length,
      succeeded: 0,
      failed: uniqueUrls.length,
      results: uniqueUrls.map((url) => ({
        ok: false,
        configured: true,
        status: 'ERROR',
        url,
        message: `Lỗi xác thực Google Service Account: ${err?.message || 'Unknown error'}`,
        gscInspectUrl: buildGscInspectUrl(url, baseUrl),
      })),
    };
  }

  const results: GoogleIndexResult[] = [];
  let succeeded = 0;
  let failed = 0;

  for (const url of uniqueUrls) {
    const gscInspectUrl = buildGscInspectUrl(url, baseUrl);
    try {
      const res = await fetch(INDEXING_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ url, type: 'URL_UPDATED' }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        succeeded += 1;
        results.push({
          ok: true,
          configured: true,
          status: 'INDEX_REQUESTED',
          url,
          httpStatus: res.status,
          message: 'Đã gửi URL_UPDATED thành công.',
          gscInspectUrl,
        });
      } else {
        failed += 1;
        results.push({
          ok: false,
          configured: true,
          status: 'ERROR',
          url,
          httpStatus: res.status,
          message: data?.error?.message || `HTTP ${res.status}`,
          gscInspectUrl,
        });
      }
    } catch (err: any) {
      failed += 1;
      results.push({
        ok: false,
        configured: true,
        status: 'ERROR',
        url,
        message: err?.message || 'Network error',
        gscInspectUrl,
      });
    }
  }

  return {
    configured: true,
    total: uniqueUrls.length,
    succeeded,
    failed,
    results,
  };
}

function normalizeCanonicalForCompare(u?: string | null): string {
  if (!u) return '';
  return u.trim().replace(/\/+$/, '').toLowerCase();
}

/**
 * Inspect a batch of URLs (recommended <= 10/call) via Google Search Console URL Inspection API.
 * Uses scope `webmasters.readonly` (and `indexing`) signed with GOOGLE_INDEXING_CREDENTIALS.
 */
export async function inspectGoogleUrlsBatch(
  urls: string[],
  baseUrl?: string | null
): Promise<{
  configured: boolean;
  siteUrl: string;
  results: GoogleUrlInspectionItem[];
  message?: string;
}> {
  const siteUrl = getGscSiteUrl(baseUrl);
  const uniqueUrls = Array.from(new Set(urls.map((u) => u.trim()).filter(Boolean))).slice(0, 10);
  const { account: sa } = await resolveGoogleIndexingCredentials();

  if (!sa) {
    return {
      configured: false,
      siteUrl,
      results: [],
      message:
        'Chưa cấu hình Google Service Account JSON (trong .env hoặc Cài Đặt & Tracking SEO). Hãy dán file JSON trong phần Cài Đặt SEO hoặc bấm "Soi trên GSC" / "Tìm trên Google".',
    };
  }

  const accessToken = await fetchGoogleAccessTokenWithScope(
    sa,
    `${WEBMASTERS_READONLY_SCOPE} ${INDEXING_SCOPE}`
  );

  const results: GoogleUrlInspectionItem[] = [];

  for (let i = 0; i < uniqueUrls.length; i++) {
    const url = uniqueUrls[i];
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, 220));
    }

    try {
      const res = await fetch(URL_INSPECTION_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          inspectionUrl: url,
          siteUrl,
          languageCode: 'vi',
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const apiErr = data?.error?.message || `HTTP ${res.status}`;
        results.push({
          url,
          ok: false,
          configured: true,
          isIndexed: false,
          verdict: 'UNKNOWN',
          coverageState: `Lỗi API: ${apiErr}`,
          userCanonical: null,
          googleCanonical: null,
          canonicalMismatch: false,
          lastCrawlTime: null,
          error: apiErr,
        });
        continue;
      }

      const indexStatus = data?.inspectionResult?.indexStatusResult || {};
      const rawVerdict = String(indexStatus.verdict || 'UNKNOWN').toUpperCase();
      const verdict: 'PASS' | 'NEUTRAL' | 'FAIL' | 'UNKNOWN' =
        rawVerdict === 'PASS' || rawVerdict === 'NEUTRAL' || rawVerdict === 'FAIL'
          ? rawVerdict
          : 'UNKNOWN';

      const isIndexed = verdict === 'PASS';
      const coverageState =
        typeof indexStatus.coverageState === 'string' && indexStatus.coverageState.trim()
          ? indexStatus.coverageState.trim()
          : isIndexed
            ? 'Submitted and indexed'
            : 'Chưa xác định trạng thái từ Google';
      const userCanonical =
        typeof indexStatus.userCanonical === 'string' ? indexStatus.userCanonical : null;
      const googleCanonical =
        typeof indexStatus.googleCanonical === 'string' ? indexStatus.googleCanonical : null;
      const canonicalMismatch = Boolean(
        userCanonical &&
          googleCanonical &&
          normalizeCanonicalForCompare(userCanonical) !==
            normalizeCanonicalForCompare(googleCanonical)
      );
      const lastCrawlTime =
        typeof indexStatus.lastCrawlTime === 'string' ? indexStatus.lastCrawlTime : null;

      results.push({
        url,
        ok: true,
        configured: true,
        isIndexed,
        verdict,
        coverageState,
        userCanonical,
        googleCanonical,
        canonicalMismatch,
        lastCrawlTime,
      });
    } catch (err: any) {
      results.push({
        url,
        ok: false,
        configured: true,
        isIndexed: false,
        verdict: 'UNKNOWN',
        coverageState: `Lỗi kết nối: ${err?.message || 'Network error'}`,
        userCanonical: null,
        googleCanonical: null,
        canonicalMismatch: false,
        lastCrawlTime: null,
        error: err?.message || 'Network error',
      });
    }
  }

  return {
    configured: true,
    siteUrl,
    results,
  };
}

/**
 * Validates Service Account JSON & tests real connectivity against Google Search Console URL Inspection API.
 */
export async function testGoogleSearchConsoleConnection(
  overrideJson?: string | null,
  baseUrl?: string | null
): Promise<{
  ok: boolean;
  source: 'OVERRIDE' | 'ENV' | 'DATABASE' | 'NONE';
  clientEmail?: string;
  siteUrl: string;
  verdict?: string;
  coverageState?: string;
  message: string;
}> {
  const cleanBase = getCanonicalBaseUrl(baseUrl);
  const siteUrl = getGscSiteUrl(cleanBase);

  let sa: GoogleServiceAccount | null = null;
  let source: 'OVERRIDE' | 'ENV' | 'DATABASE' | 'NONE' = 'NONE';

  if (overrideJson && overrideJson.trim()) {
    sa = parseServiceAccountJsonString(overrideJson);
    if (!sa) {
      return {
        ok: false,
        source: 'OVERRIDE',
        siteUrl,
        message:
          'Nội dung Google Service Account JSON không hợp lệ (cần có đủ client_email và private_key chuẩn JSON của Google Cloud).',
      };
    }
    source = 'OVERRIDE';
  } else {
    const resolved = await resolveGoogleIndexingCredentials();
    sa = resolved.account;
    source = resolved.source;
  }

  if (!sa) {
    return {
      ok: false,
      source: 'NONE',
      siteUrl,
      message: 'Chưa tìm thấy Google Service Account JSON trong .env hoặc cơ sở dữ liệu.',
    };
  }

  try {
    const accessToken = await fetchGoogleAccessTokenWithScope(
      sa,
      `${WEBMASTERS_READONLY_SCOPE} ${INDEXING_SCOPE}`
    );

    const res = await fetch(URL_INSPECTION_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        inspectionUrl: cleanBase,
        siteUrl,
        languageCode: 'vi',
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = data?.error?.message || `HTTP ${res.status}`;
      return {
        ok: false,
        source,
        clientEmail: sa.client_email,
        siteUrl,
        message: `Xác thực OAuth thành công (${sa.client_email}), nhưng GSC trả về lỗi: ${errMsg}. Hãy chắc chắn bạn đã thêm email "${sa.client_email}" làm Chủ sở hữu (Owner) trên tài sản "${siteUrl}" trong Google Search Console.`,
      };
    }

    const indexStatus = data?.inspectionResult?.indexStatusResult || {};
    return {
      ok: true,
      source,
      clientEmail: sa.client_email,
      siteUrl,
      verdict: indexStatus.verdict || 'UNKNOWN',
      coverageState: indexStatus.coverageState || '',
      message: `Kết nối Google Search Console thành công (${sa.client_email}) trên ${siteUrl}! Trang chủ: ${indexStatus.coverageState || indexStatus.verdict || 'OK'}.`,
    };
  } catch (err: any) {
    return {
      ok: false,
      source,
      clientEmail: sa.client_email,
      siteUrl,
      message: `Không thể kết nối tới Google OAuth/GSC: ${err?.message || 'Unknown error'}`,
    };
  }
}
