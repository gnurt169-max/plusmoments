'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Database,
  Download,
  Upload,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  X,
} from 'lucide-react';
import { SNAPSHOT_TABLES } from '@/lib/db-snapshot';

interface ParsedSnapshotPreview {
  file: File;
  schemaVersion: string;
  exportedAt: string;
  sourceHost: string;
  counts: Record<string, number>;
  totalRecords: number;
}

interface ParityRow {
  key: string;
  label: string;
  expectedCount: number;
  importedCount: number;
  matched: boolean;
}

const TABLE_LABEL_MAP = new Map(SNAPSHOT_TABLES.map((t) => [t.key, t.label]));

export function DatabaseSnapshotSyncCard() {
  const [isLocalhost, setIsLocalhost] = useState<boolean>(false);
  const [hostLabel, setHostLabel] = useState<string>('');
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState<ParsedSnapshotPreview | null>(null);
  const [prodConfirmText, setProdConfirmText] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [importParity, setImportParity] = useState<ParityRow[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const h = window.location.hostname.toLowerCase();
    setHostLabel(window.location.host);
    setIsLocalhost(
      h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.local')
    );
  }, []);

  const handleExportSnapshot = async () => {
    setExporting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/system/snapshot/export', {
        method: 'GET',
        cache: 'no-store',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Xuất snapshot thất bại (HTTP ${res.status}).`);
      }

      const disposition = res.headers.get('content-disposition') || '';
      const filenameMatch = disposition.match(/filename="?([^"]+)"?/i);
      const filename = filenameMatch?.[1] || `plusmoments-snapshot-${Date.now()}.json`;

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      setNotice({
        type: 'success',
        text: `Đã tải file dữ liệu "${filename}" (${(blob.size / (1024 * 1024)).toFixed(2)} MB) về máy thành công!`,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Lỗi khi tải dữ liệu snapshot.' });
    } finally {
      setExporting(false);
    }
  };

  const handleSelectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setNotice(null);
    setImportParity(null);
    setProdConfirmText('');

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.web?.client_id || parsed?.installed?.client_id) {
        throw new Error(
          'Đây là tệp cấu hình Google OAuth (client_secret_*.json), không phải bản sao lưu Database. Vui lòng dùng nút "Nạp tệp client_secret_*.json" ở mục "Đăng Nhập Khách Hàng — Google & Facebook OAuth" ngay bên dưới.'
        );
      }
      if (!parsed || parsed.schemaVersion !== '1.0' || !parsed.data || typeof parsed.data !== 'object') {
        throw new Error('File JSON không đúng định dạng PlusMoments Snapshot (thiếu schemaVersion "1.0" hoặc data).');
      }

      const counts: Record<string, number> = {};
      let totalRecords = 0;
      for (const [k, rows] of Object.entries(parsed.data)) {
        const count = Array.isArray(rows) ? rows.length : 0;
        if (count > 0) {
          counts[k] = count;
          totalRecords += count;
        }
      }

      setPreview({
        file,
        schemaVersion: parsed.schemaVersion,
        exportedAt: parsed.exportedAt || '',
        sourceHost: parsed.sourceHost || 'unknown',
        counts,
        totalRecords,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Không thể đọc file JSON snapshot.' });
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    if (!isLocalhost && prodConfirmText.trim().toUpperCase() !== 'GHI DE PRODUCTION') {
      setNotice({
        type: 'error',
        text: 'Vui lòng nhập chính xác cụm từ "GHI DE PRODUCTION" để xác nhận ghi đè trên Production.',
      });
      return;
    }

    setImporting(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('file', preview.file);
      if (!isLocalhost) {
        formData.append('confirmProductionOverwrite', 'true');
      }

      const res = await fetch('/api/admin/system/snapshot/import', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Nạp dữ liệu snapshot thất bại.');
      }

      if (Array.isArray(data.parity)) {
        setImportParity(data.parity);
      } else if (data.importedCounts) {
        setImportParity(
          Object.entries(data.importedCounts).map(([key, count]) => ({
            key,
            label: TABLE_LABEL_MAP.get(key) || key,
            expectedCount: Number(data.expectedCounts?.[key] ?? count),
            importedCount: Number(count),
            matched: Number(data.expectedCounts?.[key] ?? count) === Number(count),
          }))
        );
      }
      setPreview(null);
      setProdConfirmText('');
      setNotice({
        type: 'success',
        text: data.message || `Đã nạp thành công ${data.totalImported} bản ghi vào Database!`,
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Lỗi khi nạp dữ liệu snapshot.' });
    } finally {
      setImporting(false);
    }
  };

  const keyHighlights = preview
    ? [
        { label: 'Thư mục Media', count: preview.counts.MediaFolder || 0 },
        { label: 'Ảnh Kho Media', count: preview.counts.MediaFile || 0 },
        { label: 'Bộ Sưu Tập', count: preview.counts.Album || 0 },
        { label: 'Bài Blog SEO', count: preview.counts.BlogPost || 0 },
        { label: 'Gói Dịch Vụ', count: preview.counts.ServicePackage || 0 },
        { label: 'Dự án Proofing', count: preview.counts.ClientGallery || 0 },
        { label: 'Bài Fanpage', count: preview.counts.ScheduledSocialPost || 0 },
        { label: 'Chiến dịch Ads', count: preview.counts.AdCampaignDraft || 0 },
      ].filter((item) => item.count > 0)
    : [];

  return (
    <div className="bg-white rounded-2xl border border-[#E5DDD0] p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6D46] font-semibold">
              <Database className="w-3.5 h-3.5 text-[#A68256]" />
              SUPER ADMIN • DATA SNAPSHOT SYNC
            </span>
            {isLocalhost ? (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                Đang ở: LOCALHOST ({hostLabel}) — An toàn để nạp
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-900 border border-amber-300">
                Đang ở: PRODUCTION ({hostLabel || 'plusmoments.vn'}) — Chỉ nên tải về
              </span>
            )}
          </div>
          <h2 className="font-serif text-lg font-medium text-[#161412]">
            Đồng Bộ Dữ Liệu Test (Production ↔ Localhost)
          </h2>
          <p className="text-xs text-[#57534E] leading-relaxed">
            Tải toàn bộ dữ liệu PostgreSQL trên Production thành 1 file <code>.json</code> duy nhất, sau đó đẩy lên Database Localhost để test đầy đủ tính năng thật (ảnh <code>/uploads/*</code> trên Localhost tự động lấy từ Production không cần copy 314MB).
          </p>
        </div>
      </div>

      {/* 2 PRIMARY ACTION BUTTONS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={handleExportSnapshot}
          disabled={exporting || importing}
          className="py-3 px-4 rounded-xl bg-[#161412] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
        >
          {exporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4 text-[#E5C99B]" />
          )}
          <span>{exporting ? 'Đang đóng gói toàn bộ PostgreSQL...' : 'Tải Dữ Liệu Về (.JSON)'}</span>
        </button>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleSelectFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={exporting || importing}
            className={`w-full py-3 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 border transition-colors cursor-pointer disabled:opacity-60 ${
              isLocalhost
                ? 'bg-[#FAF7F2] hover:bg-[#F3EDE4] text-[#161412] border-[#A68256]/60'
                : 'bg-amber-50/70 hover:bg-amber-100/80 text-amber-950 border-amber-300'
            }`}
          >
            {importing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4 text-[#A68256]" />
            )}
            <span>{importing ? 'Đang nạp vào Database...' : 'Đẩy Dữ Liệu Lên (.JSON)'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {importParity && importParity.length > 0 && (
        <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] overflow-hidden">
          <div className="px-3.5 py-2.5 bg-[#161412] text-[#FAF7F2] flex items-center justify-between text-[11px]">
            <span className="font-semibold">
              Đối Chiếu Sau Khi Nạp (File JSON vs Thực Tế Trong PostgreSQL)
            </span>
            <span className="font-mono text-[#E5C99B]">
              {importParity.filter((r) => r.expectedCount > 0 || r.importedCount > 0).length} bảng có dữ liệu
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-[11px] text-left border-collapse">
              <thead className="bg-stone-100/90 text-stone-600 sticky top-0">
                <tr>
                  <th className="py-1.5 px-3 font-semibold">Bảng Dữ Liệu</th>
                  <th className="py-1.5 px-3 font-semibold text-right">Trong File JSON</th>
                  <th className="py-1.5 px-3 font-semibold text-right">Đã Nạp Vào DB</th>
                  <th className="py-1.5 px-3 font-semibold text-right">Trạng Thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DDD0]/80 bg-white">
                {importParity
                  .filter((r) => r.expectedCount > 0 || r.importedCount > 0)
                  .map((row) => (
                    <tr
                      key={row.key}
                      className={
                        row.key === 'MediaFolder' || row.key === 'MediaFile'
                          ? 'bg-amber-50/40 font-medium'
                          : ''
                      }
                    >
                      <td className="py-1.5 px-3 text-[#161412]">
                        {row.label}{' '}
                        <span className="text-[10px] font-mono text-stone-400">({row.key})</span>
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono text-stone-700">
                        {row.expectedCount.toLocaleString('vi-VN')}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono font-bold text-[#161412]">
                        {row.importedCount.toLocaleString('vi-VN')}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        {row.matched ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                            Khớp 100%
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-semibold">
                            Lệch {row.expectedCount - row.importedCount}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* IMPORT CONFIRMATION MODAL */}
      {preview && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !importing) setPreview(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E5DDD0] shadow-2xl overflow-hidden">
            <div
              className={`px-5 py-4 flex items-center justify-between gap-3 ${
                isLocalhost ? 'bg-[#161412] text-[#FAF7F2]' : 'bg-red-700 text-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {isLocalhost ? (
                  <Database className="w-4 h-4 text-[#E5C99B] shrink-0" />
                ) : (
                  <ShieldAlert className="w-5 h-5 shrink-0" />
                )}
                <h3 className="font-serif text-base font-medium truncate">
                  Xác Nhận Nạp Snapshot Vào {isLocalhost ? 'Localhost DB' : 'PRODUCTION DB'}
                </h3>
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={() => setPreview(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-1 text-[#57534E]">
                <p>
                  File: <strong className="text-[#161412] font-mono">{preview.file.name}</strong> (
                  {(preview.file.size / (1024 * 1024)).toFixed(2)} MB)
                </p>
                <p>
                  Nguồn xuất: <strong className="text-[#161412]">{preview.sourceHost}</strong> • Tổng{' '}
                  <strong className="text-[#8C6D46]">
                    {preview.totalRecords.toLocaleString('vi-VN')} bản ghi
                  </strong>
                </p>
              </div>

              {keyHighlights.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#161412]">
                    Tóm tắt dữ liệu trong file:
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {keyHighlights.map((item) => (
                      <div
                        key={item.label}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-50 border border-stone-200 flex items-center justify-between"
                      >
                        <span className="text-stone-600">{item.label}</span>
                        <span className="font-mono font-bold text-stone-900">
                          {item.count.toLocaleString('vi-VN')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!isLocalhost && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-2">
                  <p className="text-red-800 font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>CẢNH BÁO: Bạn đang ở môi trường PRODUCTION!</span>
                  </p>
                  <p className="text-red-700 leading-relaxed">
                    Thao tác này sẽ xóa sạch dữ liệu hiện tại trên Production và ghi đè bằng file snapshot. Nếu thực sự chắc chắn, hãy nhập chính xác chữ{' '}
                    <strong className="font-mono">GHI DE PRODUCTION</strong> vào ô bên dưới:
                  </p>
                  <input
                    type="text"
                    value={prodConfirmText}
                    onChange={(e) => setProdConfirmText(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-red-300 bg-white font-mono text-xs text-red-900 focus:outline-none focus:ring-2 focus:ring-red-400"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => setPreview(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 font-medium cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={
                    importing ||
                    (!isLocalhost && prodConfirmText.trim().toUpperCase() !== 'GHI DE PRODUCTION')
                  }
                  onClick={handleConfirmImport}
                  className={`px-4 py-2 rounded-xl text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${
                    isLocalhost
                      ? 'bg-[#161412] hover:bg-[#A68256]'
                      : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {importing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{importing ? 'Đang nạp dữ liệu...' : 'Nạp Ngay Vào Database'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
