'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Clock, Zap, CheckCircle2, ArrowRight } from 'lucide-react';

interface LiveMonitorSnapshot {
  activeModel: string;
  stats: {
    processing: number;
    pending: number;
    waitingQuota: number;
    completedToday: number;
  };
  currentRunningJob?: {
    id: string;
    jobType: string;
    label: string | null;
  } | null;
  quotaWait?: {
    isWaiting: boolean;
    nextRetryAt: string | null;
    nextRetryTimeVn: string | null;
    label: string | null;
  } | null;
}

function formatCountdown(iso?: string | null): string {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((new Date(iso).getTime() - Date.now()) / 1000));
  if (diffSec <= 0) return 'sẵn sàng chạy lại';
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  if (h > 0) return `còn ${h}g ${m}p`;
  if (m > 0) return `còn ${m}p ${s}s`;
  return `còn ${s}s`;
}

export default function AiLiveStatusWidget() {
  const [data, setData] = useState<LiveMonitorSnapshot | null>(null);
  const [tick, setTick] = useState(0);

  const loadSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/ai-monitor', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success) {
        setData(json);
      }
    } catch {
      // Silent ignore on polling hiccup
    }
  }, []);

  useEffect(() => {
    loadSnapshot();
    const poll = setInterval(loadSnapshot, 8000);
    const secTimer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(secTimer);
    };
  }, [loadSnapshot]);

  if (!data) return null;

  const isRunning = Boolean(data.currentRunningJob) || data.stats.processing > 0;
  const isWaiting = Boolean(data.quotaWait?.isWaiting);
  void tick;

  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm transition-colors ${
        isRunning
          ? 'bg-indigo-50/90 border-indigo-200 text-indigo-950'
          : isWaiting
            ? 'bg-amber-50/95 border-amber-300 text-amber-950'
            : 'bg-stone-900 border-stone-800 text-stone-100'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isRunning
                ? 'bg-indigo-600 text-white'
                : isWaiting
                  ? 'bg-amber-500 text-white'
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
            }`}
          >
            {isRunning ? (
              <Zap className="w-4 h-4 animate-pulse" />
            ) : isWaiting ? (
              <Clock className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold">
                SUPER ADMIN • AI LIVE
              </span>
              <span className="text-xs font-semibold truncate">
                {isRunning
                  ? `Đang chạy: ${data.currentRunningJob?.label || data.currentRunningJob?.jobType || 'Tác vụ AI'}`
                  : isWaiting
                    ? `Hệ thống AI đang chờ hồi hạn mức — Tự chạy lại lúc ${data.quotaWait?.nextRetryTimeVn || '--:--'} (${formatCountdown(data.quotaWait?.nextRetryAt)})`
                    : `● Hệ thống PlusMoments AI sẵn sàng (${data.activeModel})`}
              </span>
            </div>
            <p
              className={`text-[11px] mt-0.5 ${
                isRunning || isWaiting ? 'text-stone-600' : 'text-stone-400'
              }`}
            >
              Đang chạy: <strong>{data.stats.processing}</strong> • Đang chờ:{' '}
              <strong>{data.stats.pending}</strong> • Chờ hồi Token:{' '}
              <strong>{data.stats.waitingQuota}</strong> • Hoàn thành hôm nay:{' '}
              <strong>{data.stats.completedToday}</strong>
            </p>
          </div>
        </div>

        <Link
          href="/admin/ai-monitor"
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
            isRunning || isWaiting
              ? 'bg-stone-900 hover:bg-stone-800 text-white'
              : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Trung Tâm Giám Sát AI</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {isRunning && (
        <div className="w-full h-1.5 bg-indigo-200 rounded-full overflow-hidden mt-3">
          <div className="h-full w-2/3 bg-indigo-600 rounded-full animate-pulse" />
        </div>
      )}
    </div>
  );
}
