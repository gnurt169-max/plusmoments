'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, Sparkles, Loader2, Image as ImageIcon, Check } from 'lucide-react';
import { INVITATION_TEMPLATES, type FineArtThemeId } from '@/lib/invitations/templates';

interface AlbumOption {
  id: string;
  title: string;
  coupleNames?: string | null;
  concept?: string | null;
  coverImage?: string | null;
  published?: boolean;
  media?: Array<{ id: string; url: string }>;
}

interface AdminSampleFromAlbumModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (message: string) => void;
}

export function AdminSampleFromAlbumModal({
  isOpen,
  onClose,
  onCreated,
}: AdminSampleFromAlbumModalProps) {
  const [albums, setAlbums] = useState<AlbumOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [selectedTheme, setSelectedTheme] = useState<'auto' | FineArtThemeId>('auto');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (albums.length > 0) return;

    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch('/api/admin/albums');
        const data = await res.json();
        if (data.success && Array.isArray(data.albums)) {
          setAlbums(data.albums);
          if (data.albums.length > 0) {
            setSelectedAlbumId(data.albums[0].id);
          }
        }
      } catch (err: any) {
        setErrorMsg('Không thể tải danh sách Album: ' + (err?.message || ''));
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isOpen, albums.length]);

  const filteredAlbums = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return albums;
    return albums.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.coupleNames || '').toLowerCase().includes(q) ||
        (a.concept || '').toLowerCase().includes(q)
    );
  }, [albums, search]);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    if (!selectedAlbumId) {
      setErrorMsg('Vui lòng chọn 1 Album cưới.');
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg('');
      const res = await fetch('/api/admin/invitations/seed-samples', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          albumId: selectedAlbumId,
          ...(selectedTheme !== 'auto' ? { themeId: selectedTheme } : {}),
        }),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMsg(data.error || 'Không thể tạo thiệp mẫu từ Album này');
        return;
      }
      onCreated(data.message || 'Đã tạo thiệp mẫu thành công!');
      onClose();
    } catch (err: any) {
      setErrorMsg('Lỗi kết nối máy chủ: ' + (err?.message || ''));
    } finally {
      setSubmitting(false);
    }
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
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-medium text-stone-900">
                Biến 1 Album CMS Thành Thiệp Mẫu 1-Click
              </h3>
              <p className="text-[11px] text-stone-500">
                Tự động lấy ảnh bìa, 6–10 ảnh đẹp nhất, tên cặp đôi và lời chúc mẫu tinh tế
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
        <div className="p-6 overflow-y-auto space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {errorMsg}
            </div>
          )}

          {/* Step 1: Choose Theme */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-stone-800">
              1. Chọn Giao Diện Giấy Mỹ Thuật
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <button
                type="button"
                onClick={() => setSelectedTheme('auto')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  selectedTheme === 'auto'
                    ? 'border-[#8C6D46] bg-[#8C6D46]/10 ring-1 ring-[#8C6D46]/30'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="text-[11px] font-semibold text-stone-900">Tự Động</div>
                <div className="text-[10px] text-stone-500">Theo Concept</div>
              </button>
              {Object.values(INVITATION_TEMPLATES).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTheme(tpl.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    selectedTheme === tpl.id
                      ? 'border-[#8C6D46] bg-[#8C6D46]/10 ring-1 ring-[#8C6D46]/30'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold text-stone-900 truncate">
                      {tpl.name.split(' ')[0]}
                    </span>
                    <span
                      className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: tpl.palette.canvas }}
                    />
                  </div>
                  <div className="text-[10px] text-stone-500 truncate">
                    {tpl.vietnameseName.split('&')[0]}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Choose Album */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-stone-800">
                2. Chọn Bộ Sưu Tập Ảnh Cưới Trong CMS
              </label>
              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm album..."
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-stone-300 text-xs focus:outline-none focus:border-[#8C6D46]"
                />
              </div>
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-stone-500">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#8C6D46]" />
                Đang tải danh sách Album...
              </div>
            ) : filteredAlbums.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-400 border border-dashed border-stone-200 rounded-xl">
                Chưa tìm thấy Album nào phù hợp.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {filteredAlbums.map((alb) => {
                  const active = selectedAlbumId === alb.id;
                  const count = (alb.media?.length || 0) + (alb.coverImage ? 1 : 0);
                  return (
                    <button
                      key={alb.id}
                      type="button"
                      onClick={() => setSelectedAlbumId(alb.id)}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        active
                          ? 'border-[#8C6D46] bg-[#8C6D46]/8 ring-1 ring-[#8C6D46]/30'
                          : 'border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <div className="w-11 h-14 rounded-lg overflow-hidden bg-stone-100 shrink-0 relative">
                        {alb.coverImage ? (
                          <img
                            src={alb.coverImage}
                            alt=""
                            className="w-full h-full object-cover object-[50%_18%]"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-400">
                            <ImageIcon className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-stone-900 line-clamp-1">
                          {alb.title}
                        </div>
                        <div className="text-[10px] text-stone-500 truncate mt-0.5">
                          {alb.coupleNames || alb.concept || 'PlusMoments'} • {count} ảnh
                        </div>
                      </div>
                      {active && (
                        <span className="w-5 h-5 rounded-full bg-[#8C6D46] text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-stone-200 bg-stone-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={submitting || !selectedAlbumId}
            onClick={handleGenerate}
            className="h-9 px-5 rounded-lg bg-[#8C6D46] hover:bg-[#725735] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang Tạo Thiệp Mẫu...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Tạo Thiệp Mẫu Ngay</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminSampleFromAlbumModal;
