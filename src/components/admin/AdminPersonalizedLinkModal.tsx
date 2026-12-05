'use client';

import React, { useState, useMemo } from 'react';
import { X, Copy, Check, ExternalLink, Send, UserPlus, Sparkles } from 'lucide-react';

interface AdminPersonalizedLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  slug: string;
  groomName: string;
  brideName: string;
}

function buildGuestUrl(origin: string, slug: string, guestName: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const trimmed = guestName.trim();
  if (!trimmed) return `${cleanOrigin}/thiep-cuoi/${slug}`;
  const encoded = encodeURIComponent(trimmed).replace(/%20/g, '+');
  return `${cleanOrigin}/thiep-cuoi/${slug}?to=${encoded}`;
}

export function AdminPersonalizedLinkModal({
  isOpen,
  onClose,
  slug,
  groomName,
  brideName,
}: AdminPersonalizedLinkModalProps) {
  const [singleGuest, setSingleGuest] = useState('Anh Minh & Gia Đình');
  const [batchGuestsText, setBatchGuestsText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin = useMemo(() => {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return window.location.origin;
    }
    return 'https://plusmoments.vn';
  }, []);

  const singleUrl = useMemo(
    () => buildGuestUrl(origin, slug, singleGuest),
    [origin, slug, singleGuest]
  );

  const batchList = useMemo(() => {
    return batchGuestsText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .slice(0, 50)
      .map((name, idx) => ({
        id: `batch-${idx}`,
        name,
        url: buildGuestUrl(origin, slug, name),
      }));
  }, [batchGuestsText, origin, slug]);

  if (!isOpen) return null;

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const buildZaloMessage = (guest: string, url: string) => {
    const recipient = guest.trim() || 'Quý Khách';
    return `Trân trọng kính mời ${recipient} đến chung vui Lễ Thành Hôn cùng ${groomName} & ${brideName}.\nXem thiệp mời điện tử tại đây: ${url}`;
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden max-h-[88vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#FAF8F5] border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#8C6D46]/12 text-[#8C6D46] flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-medium text-stone-900">
                Tạo Link Mời Cá Nhân Hóa Gửi Zalo
              </h3>
              <p className="text-[11px] text-stone-500">
                Thiệp của <strong>{groomName} &amp; {brideName}</strong> — tự động in tên khách lên phong bì dấu sáp 3D
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-stone-200/70 text-stone-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* 1. Quick Single Guest Generator */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#8C6D46]/25 space-y-3">
            <label className="block text-xs font-semibold text-stone-800">
              1. Gõ Tên Khách Mời (Hiển thị ngay trên phong bì thiệp)
            </label>
            <input
              type="text"
              value={singleGuest}
              onChange={(e) => setSingleGuest(e.target.value)}
              placeholder="VD: Anh Minh & Gia Đình, Chị Lan, Bạn Thảo..."
              className="w-full h-10 px-3.5 rounded-lg bg-white border border-stone-300 text-sm text-stone-900 focus:outline-none focus:border-[#8C6D46]"
            />

            {/* Generated URL preview */}
            <div className="p-2.5 rounded-lg bg-white border border-stone-200 font-mono text-[11px] text-stone-700 break-all">
              {singleUrl}
            </div>

            {/* 1-Click Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyText(singleUrl, 'single-url')}
                className="h-9 px-4 rounded-lg bg-[#8C6D46] hover:bg-[#725735] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'single-url' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Đã Copy Link Zalo!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link Gửi Zalo 1-Click</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  copyText(buildZaloMessage(singleGuest, singleUrl), 'single-msg')
                }
                className="h-9 px-3.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'single-msg' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-amber-300" />
                    <span>Đã Copy Lời Mời + Link!</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 text-amber-300" />
                    <span>Copy Kèm Lời Mời Zalo</span>
                  </>
                )}
              </button>

              <a
                href={singleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3.5 rounded-lg border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Xem Thử</span>
              </a>
            </div>
          </div>

          {/* 2. Batch Guest Link Generator */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#8C6D46]" />
                <span>2. Tạo Hàng Loạt Nhiều Khách Mời (Mỗi dòng 1 tên)</span>
              </label>
              {batchList.length > 0 && (
                <span className="text-[11px] font-mono text-[#8C6D46]">
                  {batchList.length} khách
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={batchGuestsText}
              onChange={(e) => setBatchGuestsText(e.target.value)}
              placeholder={'Anh Minh & Gia Đình\nChị Hương & Anh Tuấn\nBạn Ngọc Hân'}
              className="w-full p-3 rounded-xl border border-stone-300 text-xs text-stone-800 focus:outline-none focus:border-[#8C6D46]"
            />

            {batchList.length > 0 && (
              <div className="border border-stone-200 rounded-xl divide-y divide-stone-100 max-h-52 overflow-y-auto">
                {batchList.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-stone-50"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-stone-900 truncate">
                        {item.name}
                      </div>
                      <div className="text-[10px] font-mono text-stone-400 truncate">
                        {item.url}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(item.url, item.id)}
                        className="px-2.5 py-1 rounded-md bg-[#8C6D46]/10 hover:bg-[#8C6D46]/20 text-[#8C6D46] text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Đã copy</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-stone-200 bg-stone-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium cursor-pointer"
          >
            Hoàn Tất
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminPersonalizedLinkModal;
