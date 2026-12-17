'use client';

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Search, Aperture, Clock, CheckCircle2 } from 'lucide-react';
import type { ChunkMatchProofItem } from '@/lib/media-usage-guard';

interface ChunkMatchInspectorProps {
  proofs?: ChunkMatchProofItem[] | null;
  compact?: boolean;
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function ChunkMatchInspector({ proofs, compact = false }: ChunkMatchInspectorProps) {
  const [open, setOpen] = useState(false);

  const items = Array.isArray(proofs) ? proofs : [];
  if (items.length === 0) return null;

  const avgScore = Math.round(
    items.reduce((sum, item) => sum + Number(item.matchScore || 0), 0) / items.length
  );

  return (
    <div className="w-full space-y-2">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50/90 hover:bg-amber-100 text-amber-950 text-[11px] font-semibold border border-amber-300/80 transition-colors cursor-pointer"
      >
        <Search className="w-3 h-3 text-amber-700" />
        <span>Soi Chi Tiết Khớp Chunks ({avgScore}% TB)</span>
        {open ? (
          <ChevronUp className="w-3 h-3 text-amber-700" />
        ) : (
          <ChevronDown className="w-3 h-3 text-amber-700" />
        )}
      </button>

      {open && (
        <div className="rounded-xl border border-stone-200 bg-stone-50/90 overflow-hidden shadow-sm">
          <div className="px-3 py-2 bg-stone-900 text-stone-100 flex items-center justify-between text-[11px]">
            <span className="font-semibold flex items-center gap-1.5">
              <Aperture className="w-3.5 h-3.5 text-amber-400" />
              Đối Chiếu PlusMoments AI ↔ Knowledge Chunks ({items.length} ảnh)
            </span>
            <span className="text-amber-300 font-mono font-bold">Độ khớp TB: {avgScore}%</span>
          </div>

          <div className="divide-y divide-stone-200 max-h-[380px] overflow-y-auto">
            {items.map((item, idx) => {
              const lastUsedStr = formatShortDate(item.lastUsedInPostAt);
              const neverUsed = !item.usedInPostCount || item.usedInPostCount === 0;
              return (
                <div
                  key={`${item.mediaId}-${idx}`}
                  className={`p-3 grid grid-cols-1 ${
                    compact ? 'md:grid-cols-12' : 'lg:grid-cols-12'
                  } gap-3 bg-white/80 hover:bg-white transition-colors`}
                >
                  {/* Column 1: Thumbnail + File & Album */}
                  <div className="md:col-span-3 lg:col-span-3 flex items-start gap-2.5">
                    <div className="relative w-14 h-14 rounded-lg overflow-hidden border border-stone-200 bg-stone-100 shrink-0">
                      <img
                        src={item.url}
                        alt={item.fileName}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-0.5 left-0.5 px-1 py-0.2 rounded bg-black/75 text-amber-300 text-[9px] font-mono font-bold">
                        #{idx + 1}
                      </span>
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] font-semibold text-stone-900 truncate" title={item.fileName}>
                        {item.fileName}
                      </p>
                      <p className="text-[10px] text-amber-800 font-medium truncate" title={item.albumName}>
                        Bộ: {item.albumName}
                      </p>
                      <div className="pt-0.5">
                        {neverUsed ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-medium">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Chưa từng đăng
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200 text-[9.5px]">
                            <Clock className="w-2.5 h-2.5" />
                            {lastUsedStr ? `Gần nhất: ${lastUsedStr}` : `${item.usedInPostCount} lần`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Raw Knowledge Chunk Excerpt + Matched Keywords */}
                  <div className="md:col-span-5 lg:col-span-5 space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      Knowledge Chunk Gốc
                    </p>
                    <p className="text-[11px] text-stone-700 leading-relaxed line-clamp-3">
                      {item.rawChunkExcerpt}
                    </p>
                    {item.matchedKeywords && item.matchedKeywords.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {item.matchedKeywords.map((kw, kIdx) => (
                          <span
                            key={kIdx}
                            className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200/80 text-[9.5px] font-medium"
                          >
                            {kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Column 3: AI Reasoning + Match Score Progress Bar */}
                  <div className="md:col-span-4 lg:col-span-4 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold uppercase tracking-wider text-stone-400">
                        Lý do AI khớp
                      </span>
                      <span className="font-mono font-bold text-amber-700">{item.matchScore}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400"
                        style={{ width: `${Math.min(100, Math.max(10, item.matchScore))}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-stone-600 leading-relaxed">
                      {item.aiReasoning}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
