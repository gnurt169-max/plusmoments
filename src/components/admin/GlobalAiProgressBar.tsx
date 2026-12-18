'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Activity, ArrowUpRight, Clock, Cpu } from 'lucide-react';

interface LiveAiStatusPayload {
  isRunning: boolean;
  activeJob: {
    label: string;
    jobType: string;
    processedCount: number;
    totalCount: number;
    percent: number;
    currentItem: string;
    activeKeyIndex: number;
    totalActiveKeys: number;
    totalKeys: number;
  } | null;
  pendingCount: number;
  waitingQuotaUntil: string | null;
  waitingQuotaVn: string | null;
  poolSummary: {
    activeKeyIndex: number;
    totalActiveKeys: number;
    totalKeys: number;
  };
}

export function GlobalAiProgressBar() {
  const pathname = usePathname();
  const [status, setStatus] = useState<LiveAiStatusPayload | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch('/api/admin/ai-monitor/live-status', { cache: 'no-store' });
        if (!res.ok) {
          // Non-Super-Admin or unauthenticated -> stop polling cleanly
          if (res.status === 401 || res.status === 403) return;
        } else {
          const data = await res.json();
          if (!cancelled && data?.success) {
            setStatus(data);
            const nextDelay = data.isRunning ? 3500 : 15000;
            timerRef.current = setTimeout(poll, nextDelay);
            return;
          }
        }
      } catch {
        // Silent retry on network hiccup
      }
      if (!cancelled) {
        timerRef.current = setTimeout(poll, 15000);
      }
    };

    poll();

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!status) return null;

  // On /admin/ai-monitor itself, full monitor is already visible
  if (pathname === '/admin/ai-monitor') return null;

  const { isRunning, activeJob, pendingCount, waitingQuotaUntil, waitingQuotaVn, poolSummary } =
    status;

  // Idle state: keep workspace completely clean with zero height footprint unless active or waiting quota
  if (!isRunning && !waitingQuotaUntil && pendingCount === 0) {
    return null;
  }

  if (isRunning && activeJob) {
    const showCounts = activeJob.totalCount > 1;
    return (
      <div className="shrink-0 bg-[#161412] text-[#FAF7F2] border-b border-[#A68256]/35 px-4 sm:px-6 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#A68256]/25 border border-[#A68256]/50 shrink-0">
              <Activity className="w-3 h-3 text-[#E5C99B] animate-pulse" />
            </span>
            <p className="truncate font-medium">
              <span className="text-[#FAF7F2] font-semibold">
                {activeJob.label}
                {showCounts
                  ? `: ${activeJob.processedCount}/${activeJob.totalCount} ảnh (${activeJob.percent}%)`
                  : ''}
              </span>
              {activeJob.currentItem && (
                <span className="text-[#D6CFC4]">
                  {' '}
                  • Đang phân tích:{' '}
                  <span className="font-mono text-[#E5C99B]">{activeJob.currentItem}</span>
                </span>
              )}
              {poolSummary.totalKeys > 0 && (
                <span className="text-[#A8A29E]">
                  {' '}
                  • Pool:{' '}
                  <span className="font-mono text-emerald-300">
                    {poolSummary.totalActiveKeys}/{poolSummary.totalKeys} Key sẵn sàng
                  </span>
                </span>
              )}
            </p>
          </div>

          <Link
            href="/admin/ai-monitor"
            className="px-2.5 py-1 rounded-lg bg-[#A68256]/20 hover:bg-[#A68256] text-[#E5C99B] hover:text-white border border-[#A68256]/40 text-[10px] font-semibold inline-flex items-center gap-1 transition-colors shrink-0"
          >
            <span>Xem chi tiết</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="mt-1.5 w-full h-1 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#A68256] via-[#E5C99B] to-[#A68256] transition-all duration-500"
            style={{ width: `${Math.max(4, Math.min(100, activeJob.percent))}%` }}
          />
        </div>
      </div>
    );
  }

  if (waitingQuotaUntil) {
    return (
      <div className="shrink-0 bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950">
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span className="font-medium truncate">
            Đang chờ hồi hạn mức AI — Tự chạy lại lúc{' '}
            <strong className="font-mono">{waitingQuotaVn || 'ít phút nữa'}</strong>
            {poolSummary.totalKeys > 0
              ? ` • Pool: ${poolSummary.totalActiveKeys}/${poolSummary.totalKeys} Key sẵn sàng`
              : ''}
          </span>
        </div>
        <Link
          href="/admin/ai-monitor"
          className="px-2.5 py-1 rounded-lg bg-amber-900/10 hover:bg-amber-900/20 text-amber-950 text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <span>Xem chi tiết</span>
          <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>
    );
  }

  return (
    <div className="shrink-0 bg-[#FAF7F2] border-b border-[#E5DDD0] px-4 sm:px-6 py-1.5 flex items-center justify-between gap-2 text-[11px] text-[#57534E]">
      <div className="flex items-center gap-2">
        <Cpu className="w-3.5 h-3.5 text-[#A68256]" />
        <span>
          Hàng đợi AI đang chờ xử lý: <strong className="text-[#161412]">{pendingCount}</strong> tác vụ
          {poolSummary.totalKeys > 0
            ? ` • Pool: ${poolSummary.totalActiveKeys}/${poolSummary.totalKeys} Key sẵn sàng`
            : ''}
        </span>
      </div>
      <Link
        href="/admin/ai-monitor"
        className="text-[10px] font-semibold text-[#8C6D46] hover:underline inline-flex items-center gap-1"
      >
        <span>Xem chi tiết</span>
        <ArrowUpRight className="w-3 h-3" />
      </Link>
    </div>
  );
}
