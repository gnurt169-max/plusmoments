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
} from 'lucide-react';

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
  const [busyAction, setBusyAction] = useState<'retry' | 'clear' | null>(null);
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

  const handleAction = async (action: 'retry_waiting' | 'clear_old') => {
    setBusyAction(action === 'retry_waiting' ? 'retry' : 'clear');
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
