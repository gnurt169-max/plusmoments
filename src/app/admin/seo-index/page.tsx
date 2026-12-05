'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  SearchCheck,
  RefreshCw,
  Zap,
  Search,
  ExternalLink,
  CheckCircle2,
  Clock,
  HelpCircle,
  AlertTriangle,
  Loader2,
  Globe,
  StopCircle,
  Sparkles,
  Check,
  Settings,
} from 'lucide-react';

interface UrlAuditItem {
  id: string;
  url: string;
  category: 'CORE' | 'ALBUM' | 'BLOG' | 'INVITATION' | string;
  title: string;
  isIndexed: boolean;
  verdict: string | null;
  coverageState: string | null;
  userCanonical: string | null;
  googleCanonical: string | null;
  canonicalMismatch: boolean;
  lastCrawlTime: string | null;
  lastCheckedAt: string | null;
  lastRequestedAt: string | null;
  updatedAt: string;
}

interface AuditStats {
  total: number;
  indexed: number;
  notIndexed: number;
  unchecked: number;
  canonicalIssues: number;
  indexedPercent: number;
}

const CATEGORY_META: Record<string, { label: string; badgeClass: string }> = {
  CORE: { label: 'Trang chính', badgeClass: 'bg-stone-100 text-stone-700 border-stone-200' },
  ALBUM: { label: 'Album', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  BLOG: { label: 'Blog', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  INVITATION: { label: 'Thiệp cưới', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
};

function buildGscInspectLink(targetUrl: string, siteUrl: string) {
  return `https://search.google.com/search-console/inspect?resource_id=${encodeURIComponent(
    siteUrl || 'sc-domain:plusmoments.vn'
  )}&id=${encodeURIComponent(targetUrl)}&hl=vi`;
}

function buildGoogleSiteSearchLink(targetUrl: string) {
  const clean = targetUrl.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return `https://www.google.com/search?q=${encodeURIComponent(`site:${clean}`)}`;
}

function formatDateTimeVN(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function AdminSeoIndexAuditorPage() {
  const [items, setItems] = useState<UrlAuditItem[]>([]);
  const [stats, setStats] = useState<AuditStats>({
    total: 0,
    indexed: 0,
    notIndexed: 0,
    unchecked: 0,
    canonicalIssues: 0,
    indexedPercent: 0,
  });
  const [configured, setConfigured] = useState<boolean>(true);
  const [credentialSource, setCredentialSource] = useState<'ENV' | 'DATABASE' | 'NONE'>('NONE');
  const [serviceAccountEmail, setServiceAccountEmail] = useState<string | null>(null);
  const [siteUrl, setSiteUrl] = useState<string>('sc-domain:plusmoments.vn');
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'INDEXED' | 'NOT_INDEXED' | 'UNCHECKED' | 'CANONICAL'
  >('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Per-row & Batch operation states
  const [inspectingUrl, setInspectingUrl] = useState<string | null>(null);
  const [requestingUrl, setRequestingUrl] = useState<string | null>(null);
  const [batchScanState, setBatchScanState] = useState<{
    running: boolean;
    processed: number;
    total: number;
  }>({ running: false, processed: 0, total: 0 });
  const [isBatchIndexing, setIsBatchIndexing] = useState<boolean>(false);
  const stopBatchRef = useRef<boolean>(false);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const applySnapshot = (data: any) => {
    if (Array.isArray(data.items)) setItems(data.items);
    if (data.stats) setStats(data.stats);
    if (typeof data.configured === 'boolean') setConfigured(data.configured);
    if (typeof data.credentialSource === 'string') setCredentialSource(data.credentialSource);
    if (data.serviceAccountEmail !== undefined) setServiceAccountEmail(data.serviceAccountEmail);
    if (typeof data.siteUrl === 'string') setSiteUrl(data.siteUrl);
  };

  const fetchSnapshot = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/seo/index-audit');
      const data = await res.json();
      if (data.success) {
        applySnapshot(data);
      } else {
        showToast(data.error || 'Không thể tải dữ liệu Google Index Auditor');
      }
    } catch (err: any) {
      showToast('Lỗi kết nối: ' + (err?.message || ''));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSnapshot();
  }, []);

  const handleSyncUrls = async () => {
    try {
      setSyncing(true);
      const res = await fetch('/api/admin/seo/index-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync' }),
      });
      const data = await res.json();
      if (data.success) {
        applySnapshot(data);
        showToast(data.message || `Đã đồng bộ ${data.syncedCount || 0} URL.`);
      } else {
        showToast(data.error || 'Đồng bộ thất bại');
      }
    } catch (err: any) {
      showToast('Lỗi đồng bộ: ' + (err?.message || ''));
    } finally {
      setSyncing(false);
    }
  };

  const handleInspectSingle = async (url: string) => {
    try {
      setInspectingUrl(url);
      const res = await fetch('/api/admin/seo/index-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'inspect', urls: [url] }),
      });
      const data = await res.json();
      if (!data.success) {
        showToast(data.error || 'Kiểm tra thất bại');
        return;
      }
      if (data.configured === false) {
        setConfigured(false);
        showToast(data.message || 'Chưa cấu hình GOOGLE_INDEXING_CREDENTIALS.');
        return;
      }
      applySnapshot(data);
      const resItem = data.results?.[0];
      showToast(
        resItem?.isIndexed
          ? `✅ Đã Index: ${resItem.coverageState}`
          : `⏳ ${resItem?.coverageState || 'Chưa Index'}`
      );
    } catch (err: any) {
      showToast('Lỗi kiểm tra: ' + (err?.message || ''));
    } finally {
      setInspectingUrl(null);
    }
  };

  // Batch inspect all URLs in chunks of 5 with live progress %
  const handleInspectAllBatch = async () => {
    const targetUrls = items.map((i) => i.url);
    if (targetUrls.length === 0) {
      showToast('Chưa có URL nào để kiểm tra. Hãy bấm Đồng Bộ trước.');
      return;
    }

    stopBatchRef.current = false;
    setBatchScanState({ running: true, processed: 0, total: targetUrls.length });

    const BATCH_SIZE = 5;
    let processed = 0;

    try {
      for (let i = 0; i < targetUrls.length; i += BATCH_SIZE) {
        if (stopBatchRef.current) {
          showToast(`Đã dừng quét tại ${processed}/${targetUrls.length} URL.`);
          break;
        }
        const chunk = targetUrls.slice(i, i + BATCH_SIZE);
        const res = await fetch('/api/admin/seo/index-audit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'inspect', urls: chunk }),
        });
        const data = await res.json();
        if (!data.success) {
          showToast(data.error || 'Quét lô bị gián đoạn');
          break;
        }
        if (data.configured === false) {
          setConfigured(false);
          showToast(data.message || 'Chưa cấu hình GOOGLE_INDEXING_CREDENTIALS.');
          break;
        }
        applySnapshot(data);
        processed += chunk.length;
        setBatchScanState({ running: true, processed, total: targetUrls.length });
      }

      if (!stopBatchRef.current && processed === targetUrls.length) {
        showToast(`✅ Hoàn tất quét Google Index cho toàn bộ ${processed} URL!`);
      }
    } catch (err: any) {
      showToast('Lỗi khi quét hàng loạt: ' + (err?.message || ''));
    } finally {
      setBatchScanState((prev) => ({ ...prev, running: false }));
    }
  };

  const handleRequestIndexSingle = async (url: string) => {
    try {
      setRequestingUrl(url);
      const res = await fetch('/api/admin/seo/index-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request-index', urls: [url] }),
      });
      const data = await res.json();
      if (data.success) {
        applySnapshot(data);
        showToast(data.message || 'Đã gửi yêu cầu Google Index!');
      } else {
        showToast(data.error || 'Không thể gửi yêu cầu Google Index');
      }
    } catch (err: any) {
      showToast('Lỗi gửi yêu cầu Index: ' + (err?.message || ''));
    } finally {
      setRequestingUrl(null);
    }
  };

  const handleRequestIndexAllUnindexed = async () => {
    const unindexedUrls = items.filter((item) => !item.isIndexed).map((item) => item.url);
    if (unindexedUrls.length === 0) {
      showToast('Tuyệt vời! Toàn bộ URL đều đã được đánh dấu Đã Index.');
      return;
    }

    try {
      setIsBatchIndexing(true);
      const BATCH_SIZE = 15;
      let totalSucceeded = 0;

      for (let i = 0; i < unindexedUrls.length; i += BATCH_SIZE) {
        const chunk = unindexedUrls.slice(i, i + BATCH_SIZE);
        const res = await fetch('/api/admin/seo/index-audit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'request-index', urls: chunk }),
        });
        const data = await res.json();
        if (!data.success) {
          showToast(data.error || 'Gửi ép Index thất bại');
          break;
        }
        applySnapshot(data);
        if (data.batchResult?.configured === false) {
          showToast(data.message);
          return;
        }
        totalSucceeded += data.batchResult?.succeeded || 0;
      }

      showToast(
        `⚡ Đã gửi yêu cầu ép Google Index thành công cho ${totalSucceeded}/${unindexedUrls.length} URL chưa Index!`
      );
    } catch (err: any) {
      showToast('Lỗi ép Index hàng loạt: ' + (err?.message || ''));
    } finally {
      setIsBatchIndexing(false);
    }
  };

  const handleManualToggle = async (item: UrlAuditItem) => {
    try {
      const res = await fetch('/api/admin/seo/index-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'mark-manual',
          url: item.url,
          isIndexed: !item.isIndexed,
        }),
      });
      const data = await res.json();
      if (data.success) {
        applySnapshot(data);
        showToast(data.message);
      }
    } catch (err: any) {
      showToast('Lỗi cập nhật trạng thái: ' + (err?.message || ''));
    }
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (statusFilter === 'INDEXED' && !item.isIndexed) return false;
      if (statusFilter === 'NOT_INDEXED' && (item.isIndexed || !item.lastCheckedAt)) return false;
      if (statusFilter === 'UNCHECKED' && item.lastCheckedAt) return false;
      if (statusFilter === 'CANONICAL' && !item.canonicalMismatch) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.url.toLowerCase().includes(q) &&
        !(item.coverageState || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, categoryFilter, statusFilter, searchQuery]);

  const batchPercent =
    batchScanState.total > 0
      ? Math.round((batchScanState.processed / batchScanState.total) * 100)
      : 0;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-medium shadow-xl border border-stone-700 flex items-center gap-2 max-w-md">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* PAGE HEADER */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#8C6D46]/12 text-[#8C6D46] flex items-center justify-center">
              <SearchCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-light text-stone-900">
                Kiểm Tra Google Index Toàn Trang
              </h1>
              <p className="text-xs text-stone-500 mt-0.5">
                Giám sát trạng thái lập chỉ mục qua Google Search Console URL Inspection API ({siteUrl}) và ép Index hàng loạt.
                {configured && serviceAccountEmail && (
                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[10px]">
                    ✓ {credentialSource === 'ENV' ? '.env' : 'Database'} • {serviceAccountEmail}
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* ACTION TOOLBAR */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing || batchScanState.running}
            onClick={handleSyncUrls}
            className="h-10 px-3.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-50 text-stone-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-[#8C6D46]' : ''}`} />
            <span>🔄 Đồng Bộ Danh Sách URL Mới Nhất</span>
          </button>

          {batchScanState.running ? (
            <button
              type="button"
              onClick={() => {
                stopBatchRef.current = true;
              }}
              className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <StopCircle className="w-3.5 h-3.5" />
              <span>Dừng Quét ({batchPercent}%)</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={loading || items.length === 0}
              onClick={handleInspectAllBatch}
              className="h-10 px-4 rounded-xl bg-stone-900 hover:bg-[#8C6D46] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <SearchCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>🔍 Quét Kiểm Tra Tất Cả URL</span>
            </button>
          )}

          <button
            type="button"
            disabled={isBatchIndexing || batchScanState.running || items.length === 0}
            onClick={handleRequestIndexAllUnindexed}
            className="h-10 px-4 rounded-xl bg-[#8C6D46] hover:bg-[#725735] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isBatchIndexing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5 text-amber-200" />
            )}
            <span>⚡ Ép Google Index Toàn Bộ URL Chưa Index</span>
          </button>
        </div>
      </div>

      {/* LIVE BATCH PROGRESS BAR */}
      {batchScanState.running && (
        <div className="p-4 rounded-2xl bg-white border border-[#8C6D46]/30 shadow-2xs space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-stone-800 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8C6D46]" />
              <span>
                Đang quét từng lô 5 URL qua Google Search Console URL Inspection API...
              </span>
            </span>
            <span className="font-mono font-semibold text-[#8C6D46]">
              {batchScanState.processed} / {batchScanState.total} URL ({batchPercent}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full bg-[#8C6D46] transition-all duration-300 rounded-full"
              style={{ width: `${batchPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* FALLBACK CREDENTIALS NOTICE (WHEN UNCONFIGURED) */}
      {!configured && (
        <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold">
                Chế độ kiểm tra thủ công (Chưa cấu hình Google Service Account JSON)
              </div>
              <p className="text-amber-900/80 leading-relaxed">
                Bạn có thể dán trực tiếp file <strong>Google Service Account JSON</strong> (đã cấp quyền Owner trên <code>{siteUrl}</code>) ngay trong mục <strong>Cài Đặt &amp; Tracking SEO</strong> mà không cần sửa file <code>.env</code> trên VPS, hoặc bấm <strong>Soi GSC ↗</strong> / <strong>Google ↗</strong> để kiểm tra thủ công từng dòng.
              </p>
            </div>
          </div>

          <Link
            href="/admin/settings?tab=seo#google-service-account"
            className="shrink-0 h-9 px-4 rounded-xl bg-stone-900 hover:bg-[#8C6D46] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Settings className="w-3.5 h-3.5 text-amber-300" />
            <span>Dán Service Account JSON Ngay</span>
          </Link>
        </div>
      )}

      {/* 4 OVERVIEW KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-2xs">
          <div className="text-[11px] font-mono uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#8C6D46]" />
            <span>Tổng số URL trên web</span>
          </div>
          <div className="font-serif text-3xl text-stone-900 mt-1.5">{stats.total}</div>
          <div className="text-[11px] text-stone-500 mt-1">
            Đồng bộ tự động từ DB &amp; Sitemap
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-emerald-200/80 shadow-2xs">
          <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>✅ Đã Index trên Google</span>
          </div>
          <div className="flex items-baseline gap-2 mt-1.5">
            <span className="font-serif text-3xl text-emerald-700">{stats.indexed}</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-mono font-semibold text-emerald-700">
              {stats.indexedPercent}%
            </span>
          </div>
          <div className="text-[11px] text-stone-500 mt-1">
            Verdict = PASS trên Search Console
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-amber-200/80 shadow-2xs">
          <div className="text-[11px] font-mono uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>⏳ Chưa Index / Chờ quét</span>
          </div>
          <div className="font-serif text-3xl text-amber-700 mt-1.5">{stats.notIndexed}</div>
          <div className="text-[11px] text-stone-500 mt-1">
            Ưu tiên bấm Ép Google Index ngay
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-2xs">
          <div className="text-[11px] font-mono uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-stone-400" />
            <span>❓ Chưa kiểm tra</span>
          </div>
          <div className="font-serif text-3xl text-stone-700 mt-1.5">{stats.unchecked}</div>
          <div className="text-[11px] text-stone-500 mt-1">
            {stats.canonicalIssues > 0 ? (
              <span className="text-rose-600 font-medium">
                ⚠️ {stats.canonicalIssues} URL lệch Canonical
              </span>
            ) : (
              'Bấm Quét Kiểm Tra để cập nhật'
            )}
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="p-4 rounded-2xl bg-white border border-stone-200/90 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `Tất cả (${stats.total})` },
                { id: 'INDEXED', label: `✅ Đã Index (${stats.indexed})` },
                { id: 'NOT_INDEXED', label: `⏳ Chưa Index (${stats.notIndexed})` },
                { id: 'UNCHECKED', label: `❓ Chưa kiểm tra (${stats.unchecked})` },
                ...(stats.canonicalIssues > 0
                  ? [{ id: 'CANONICAL' as const, label: `⚠️ Lệch Canonical (${stats.canonicalIssues})` }]
                  : []),
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tiêu đề, đường dẫn URL..."
              className="w-full h-9 pl-8 pr-3 rounded-lg border border-stone-300 bg-stone-50/50 text-xs focus:outline-none focus:bg-white focus:border-[#8C6D46]"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-100 text-xs">
          <span className="text-[11px] text-stone-400 mr-1">Phân loại:</span>
          {[
            { id: 'ALL', label: 'Tất cả loại' },
            { id: 'CORE', label: 'Trang chính' },
            { id: 'ALBUM', label: 'Album' },
            { id: 'BLOG', label: 'Blog' },
            { id: 'INVITATION', label: 'Thiệp cưới' },
          ].map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#8C6D46] text-white border-[#8C6D46]'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* DETAILED URL AUDIT TABLE */}
      <div className="bg-white rounded-2xl border border-stone-200/90 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-14 text-center text-xs text-stone-500">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#8C6D46]" />
            Đang đồng bộ &amp; tải danh sách URL toàn trang...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-14 text-center text-xs text-stone-400">
            Không có URL nào khớp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50/80 text-[10px] font-mono uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4 font-semibold">Tiêu Đề &amp; Đường Dẫn URL</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Loại Trang</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Trạng Thái Index</th>
                  <th className="py-3 px-3 font-semibold">Chi Tiết Từ Google (coverageState)</th>
                  <th className="py-3 px-3 font-semibold whitespace-nowrap">Googlebot Quét</th>
                  <th className="py-3 px-4 font-semibold text-right whitespace-nowrap">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredItems.map((item) => {
                  const cat = CATEGORY_META[item.category] || {
                    label: item.category,
                    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
                  };
                  const isRowInspecting = inspectingUrl === item.url;
                  const isRowRequesting = requestingUrl === item.url;

                  return (
                    <tr key={item.id} className="hover:bg-stone-50/70 transition-colors">
                      {/* Title & URL */}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-medium text-stone-900 line-clamp-1">
                          {item.title}
                        </div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-mono text-[#8C6D46] hover:underline truncate block mt-0.5"
                        >
                          {item.url.replace(/^https?:\/\//i, '')}
                        </a>
                      </td>

                      {/* Category Badge */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${cat.badgeClass}`}
                        >
                          {cat.label}
                        </span>
                      </td>

                      {/* Index Status Badge (+ manual toggle when unconfigured) */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {item.isIndexed ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Đã Index</span>
                            </span>
                          ) : item.lastCheckedAt ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                              <Clock className="w-3 h-3" />
                              <span>Chưa Index</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-stone-600 text-[11px] font-medium">
                              <HelpCircle className="w-3 h-3" />
                              <span>Chưa kiểm tra</span>
                            </span>
                          )}

                          {item.canonicalMismatch && (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-medium"
                              title={`Google chọn: ${item.googleCanonical || '—'} | Web khai báo: ${item.userCanonical || '—'}`}
                            >
                              <AlertTriangle className="w-2.5 h-2.5" />
                              <span>Lệch Canonical</span>
                            </span>
                          )}

                          {!configured && (
                            <button
                              type="button"
                              onClick={() => handleManualToggle(item)}
                              className="text-[10px] text-stone-400 hover:text-[#8C6D46] underline underline-offset-2 cursor-pointer"
                            >
                              {item.isIndexed ? 'Đánh dấu Chưa Index' : 'Đánh dấu Đã Index'}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Coverage State */}
                      <td className="py-3 px-3 max-w-[260px]">
                        <div className="text-[11px] text-stone-700 leading-snug">
                          {item.coverageState || (
                            <span className="text-stone-400 italic">Chưa có dữ liệu từ GSC</span>
                          )}
                        </div>
                        {item.canonicalMismatch && item.googleCanonical && (
                          <div className="text-[10px] text-rose-600 font-mono truncate mt-0.5">
                            Google Canonical: {item.googleCanonical}
                          </div>
                        )}
                        {item.lastRequestedAt && (
                          <div className="text-[10px] text-emerald-700 flex items-center gap-1 mt-0.5">
                            <Check className="w-2.5 h-2.5" />
                            <span>Đã gửi ép Index: {formatDateTimeVN(item.lastRequestedAt)}</span>
                          </div>
                        )}
                      </td>

                      {/* Last Crawl Time */}
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] text-stone-600">
                        <div>{formatDateTimeVN(item.lastCrawlTime)}</div>
                        {item.lastCheckedAt && (
                          <div className="text-[10px] text-stone-400">
                            Check: {formatDateTimeVN(item.lastCheckedAt)}
                          </div>
                        )}
                      </td>

                      {/* Actions Cluster */}
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isRowInspecting || batchScanState.running}
                            onClick={() => handleInspectSingle(item.url)}
                            className="h-7 px-2.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-50 text-stone-700 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                            title="Kiểm tra lại trạng thái Index qua Google URL Inspection API"
                          >
                            {isRowInspecting ? (
                              <Loader2 className="w-3 h-3 animate-spin text-[#8C6D46]" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                            <span>Quét lại</span>
                          </button>

                          <button
                            type="button"
                            disabled={isRowRequesting}
                            onClick={() => handleRequestIndexSingle(item.url)}
                            className="h-7 px-2.5 rounded-lg bg-[#8C6D46]/12 hover:bg-[#8C6D46]/25 border border-[#8C6D46]/30 disabled:opacity-50 text-[#8C6D46] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            title="Gửi yêu cầu Google Indexing API (URL_UPDATED)"
                          >
                            {isRowRequesting ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Zap className="w-3 h-3" />
                            )}
                            <span>Ép Index</span>
                          </button>

                          <a
                            href={buildGscInspectLink(item.url, siteUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-2 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-600 text-[11px] inline-flex items-center gap-1"
                            title="Mở Google Search Console URL Inspection cho URL này"
                          >
                            <span>Soi GSC</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>

                          <a
                            href={buildGoogleSiteSearchLink(item.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-2 rounded-lg border border-stone-200 hover:bg-stone-100 text-stone-600 text-[11px] inline-flex items-center gap-1"
                            title="Tìm kiếm site: trên Google"
                          >
                            <Search className="w-3 h-3" />
                            <span>Google</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
