'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  RefreshCw,
  Play,
  Trash2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Loader2,
  ShieldCheck,
  KeyRound,
  RotateCcw,
} from 'lucide-react';

interface ApiKeyPoolItem {
  index: number;
  keyMask: string;
  status: 'ACTIVE' | 'COOLDOWN_RPM' | 'EXHAUSTED_RPD' | 'INVALID';
  cooldownUntil: string | null;
  remainingSec: number;
  lastUsedAt: string | null;
  lastError: string | null;
  lastRawError?: string | null;
  lastModelTried?: string | null;
}

interface KeyTestResultItem {
  index: number;
  keyMask: string;
  ok: boolean;
  httpStatus: number;
  modelUsed: string;
  durationMs: number;
  detail: string;
}

interface AiJobItem {
  id: string;
  jobType: string;
  status: string;
  label: string | null;
  targetId: string | null;
  modelUsed: string | null;
  durationMs: number | null;
  retryAfter: string | null;
  lastError: string | null;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

interface MonitorData {
  activeModel: string;
  hasApiKey: boolean;
  keyPool?: ApiKeyPoolItem[];
  stats: {
    processing: number;
    pending: number;
    waitingQuota: number;
    completedToday: number;
  };
  quotaWait: {
    isWaiting: boolean;
    nextRetryAt: string | null;
    nextRetryTimeVn: string | null;
    label: string | null;
  };
  jobs: AiJobItem[];
}

const JOB_TYPE_LABELS: Record<string, string> = {
  MEDIA_CHUNK: 'Vision Chunking',
  BLOG_GENERATE: 'Auto-Blog SEO',
  SOCIAL_POST_GENERATE: 'Auto-Post Fanpage',
  ADS_GENERATE: 'Meta Ads Copilot',
  CONCIERGE_CHAT: 'AI Wedding Concierge',
};

function formatTimeVn(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return '—';
  }
}

export default function AiMonitorClient() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<'retry' | 'clear' | 'reset_pool' | 'test_keys' | null>(null);
  const [testResults, setTestResults] = useState<Record<string, KeyTestResultItem>>({});
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchMonitor = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/ai-monitor', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể tải dữ liệu Giám Sát AI.');
      }
      setData(json);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi tải dữ liệu.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMonitor();
    const timer = setInterval(fetchMonitor, 8000);
    return () => clearInterval(timer);
  }, [fetchMonitor]);

  const handleTestAllKeys = async () => {
    setBusyAction('test_keys');
    setBanner(null);
    try {
      const res = await fetch('/api/admin/ai-monitor/test-keys', { method: 'POST' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Không thể kiểm tra Pool API Key.');
      }
      const mapped: Record<string, KeyTestResultItem> = {};
      for (const r of json.results || []) {
        mapped[r.keyMask] = r;
      }
      setTestResults(mapped);
      setBanner({ type: 'success', text: json.message || 'Đã kiểm tra xong toàn bộ API Key.' });
      await fetchMonitor();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi kiểm tra Pool API Key.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAction = async (action: 'retry_waiting' | 'clear_old' | 'reset_key_pool') => {
    setBusyAction(
      action === 'retry_waiting' ? 'retry' : action === 'reset_key_pool' ? 'reset_pool' : 'clear'
    );
    setBanner(null);
    try {
      const res = await fetch('/api/admin/ai-monitor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Thao tác thất bại.');
      }
      setBanner({ type: 'success', text: json.message || 'Thao tác thành công!' });
      await fetchMonitor();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi thao tác.' });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="bg-stone-950 text-stone-100 rounded-2xl p-6 border border-stone-800 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 text-[10px] font-mono font-bold uppercase tracking-wider inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                SUPER ADMIN ONLY
              </span>
              <span className="text-[11px] font-mono text-stone-400">
                Model hiện hành: <strong className="text-amber-300">{data?.activeModel || '...'}</strong>
              </span>
            </div>
            <h1 className="font-serif text-2xl font-bold text-white flex items-center gap-2.5">
              <Activity className="w-6 h-6 text-amber-400" />
              Trung Tâm Giám Sát Tiến Trình AI (Live Operations)
            </h1>
            <p className="text-xs text-stone-400 max-w-2xl">
              Theo dõi thời gian thực hàng đợi tuần tự AiJobQueue, trạng thái hồi hạn mức PlusMoments AI (WAITING_QUOTA) và nhật ký hoạt động của AI Wedding Concierge, Auto-Blog, Auto-Post &amp; Trợ Thủ Quảng Cáo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchMonitor}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs font-semibold inline-flex items-center gap-1.5 border border-stone-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>↻ Làm mới</span>
            </button>
            <button
              type="button"
              onClick={() => handleAction('retry_waiting')}
              disabled={busyAction !== null}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'retry' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>▶ Chạy Lại Tác Vụ Lỗi / Chờ</span>
            </button>
            <button
              type="button"
              onClick={() => handleAction('clear_old')}
              disabled={busyAction !== null}
              className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-red-950/60 text-stone-300 hover:text-red-200 text-xs font-semibold inline-flex items-center gap-1.5 border border-stone-700 hover:border-red-700/60 cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'clear' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              <span>🗑 Xóa Tác Vụ Đã Xong / Lỗi Cũ</span>
            </button>
          </div>
        </div>
      </div>

      {/* BANNER */}
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* 4 KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <p className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-indigo-600" />
            Đang chạy (PROCESSING)
          </p>
          <p className="font-serif text-3xl font-bold text-indigo-700 mt-1">
            {data?.stats.processing ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-sm">
          <p className="text-[11px] uppercase tracking-wider text-stone-500 font-semibold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-stone-500" />
            Đang chờ (PENDING)
          </p>
          <p className="font-serif text-3xl font-bold text-stone-800 mt-1">
            {data?.stats.pending ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-sm">
          <p className="text-[11px] uppercase tracking-wider text-amber-700 font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            Chờ hồi Token (WAITING_QUOTA)
          </p>
          <p className="font-serif text-3xl font-bold text-amber-700 mt-1">
            {data?.stats.waitingQuota ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-4 shadow-sm">
          <p className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Hoàn thành hôm nay
          </p>
          <p className="font-serif text-3xl font-bold text-emerald-700 mt-1">
            {data?.stats.completedToday ?? 0}
          </p>
        </div>
      </div>

      {/* API KEY POOL STATUS CARD */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-base font-bold text-stone-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-600" />
              Trạng Thái Pool API Key ({data?.keyPool?.length || 0} key dự phòng)
            </h2>
            <p className="text-[11px] text-stone-500">
              Chia tải Round-Robin giữa các key và tự động chuyển dự phòng khi 1 key chạm giới hạn 429.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTestAllKeys}
              disabled={busyAction !== null || !data?.keyPool?.length}
              className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'test_keys' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>Kiểm Tra {data?.keyPool?.length || 0} Key (Test Pool)</span>
            </button>
            <button
              type="button"
              onClick={() => handleAction('reset_key_pool')}
              disabled={busyAction !== null}
              className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'reset_pool' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>Reset Trạng Thái Pool</span>
            </button>
          </div>
        </div>

        {!data?.keyPool || data.keyPool.length === 0 ? (
          <p className="text-xs text-stone-400">
            Chưa có API Key nào trong Pool. Vào Cài đặt Admin để dán danh sách API Key dự phòng.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase tracking-wider text-stone-500">
                  <th className="py-2.5 px-3">API Key</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 px-3">Model thử gần nhất</th>
                  <th className="py-2.5 px-3">Lỗi gần nhất / Kết quả Test (Raw Error)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.keyPool.map((item) => {
                  const isReady = item.status === 'ACTIVE';
                  const isRpm = item.status === 'COOLDOWN_RPM';
                  const isRpd = item.status === 'EXHAUSTED_RPD';
                  const recoverLabel = item.cooldownUntil
                    ? new Date(item.cooldownUntil).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '--:--';
                  const testRes = testResults[item.keyMask];
                  return (
                    <tr key={item.keyMask} className="hover:bg-stone-50/70">
                      <td className="py-2.5 px-3 font-mono font-semibold text-stone-800 whitespace-nowrap">
                        {item.keyMask}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            isReady
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isRpm
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : isRpd
                                  ? 'bg-orange-50 text-orange-800 border-orange-200'
                                  : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {isReady
                            ? 'Sẵn sàng'
                            : isRpm
                              ? `Nghỉ nhịp RPM (còn ${item.remainingSec}s)`
                              : isRpd
                                ? `Hết hạn mức ngày (hồi lúc ${recoverLabel})`
                                : 'Key lỗi'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-stone-600 whitespace-nowrap">
                        {testRes?.modelUsed || item.lastModelTried || data.activeModel}
                      </td>
                      <td className="py-2.5 px-3 max-w-[420px]">
                        {testRes ? (
                          <span
                            className={`text-[11px] font-medium ${
                              testRes.ok ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {testRes.detail}
                          </span>
                        ) : item.lastRawError || item.lastError ? (
                          <span className="text-[11px] text-red-600">
                            {item.lastRawError || item.lastError}
                          </span>
                        ) : (
                          <span className="text-[11px] text-stone-400">Không có lỗi</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* REAL-TIME QUEUE TABLE */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 flex items-center justify-between">
          <h2 className="font-serif text-base font-bold text-stone-900">
            Danh Sách Hàng Đợi & Nhật Ký Tiến Trình AI ({data?.jobs.length || 0} bản ghi gần nhất)
          </h2>
          <span className="text-[11px] text-stone-400 font-mono">Auto-refresh mỗi 8s</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-[10px] uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Loại tác vụ & Mô tả</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4">Model AI</th>
                <th className="py-3 px-4">Lần thử / Thời gian</th>
                <th className="py-3 px-4">Chờ hồi hạn mức</th>
                <th className="py-3 px-4">Lỗi chi tiết</th>
                <th className="py-3 px-4">Cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading && !data ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-400">
                    Đang tải dữ liệu hàng đợi AI...
                  </td>
                </tr>
              ) : !data || data.jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-400">
                    Chưa có tác vụ AI nào được ghi nhận trong hàng đợi.
                  </td>
                </tr>
              ) : (
                data.jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-stone-50/80 transition-colors">
                    <td className="py-3 px-4 max-w-[260px]">
                      <p className="font-semibold text-stone-900">
                        {JOB_TYPE_LABELS[job.jobType] || job.jobType}
                      </p>
                      {job.label && (
                        <p className="text-[11px] text-stone-500 truncate" title={job.label}>
                          {job.label}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                          job.status === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : job.status === 'WAITING_QUOTA'
                              ? 'bg-amber-50 text-amber-800 border border-amber-300'
                              : job.status === 'PROCESSING'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : job.status === 'FAILED'
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : 'bg-stone-100 text-stone-700 border border-stone-200'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-stone-700">
                      {job.modelUsed || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-stone-600 whitespace-nowrap">
                      {job.attempts} lần
                      {job.durationMs ? ` • ${(job.durationMs / 1000).toFixed(1)}s` : ''}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-amber-800 whitespace-nowrap">
                      {job.retryAfter ? formatTimeVn(job.retryAfter) : '—'}
                    </td>
                    <td className="py-3 px-4 max-w-[240px]">
                      {job.lastError ? (
                        <p className="text-[11px] text-red-600 line-clamp-2" title={job.lastError}>
                          {job.lastError}
                        </p>
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-stone-500 whitespace-nowrap">
                      {formatTimeVn(job.updatedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
