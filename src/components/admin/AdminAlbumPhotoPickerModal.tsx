'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, FolderOpen, Check, Loader2, Image as ImageIcon, Sparkles } from 'lucide-react';

interface AlbumMediaSummary {
  id: string;
  url: string;
  altText?: string | null;
}

interface CmsAlbumSummary {
  id: string;
  title: string;
  coupleNames?: string | null;
  concept?: string | null;
  coverImage?: string | null;
  media: AlbumMediaSummary[];
}

interface AdminAlbumPhotoPickerModalProps {
  isOpen: boolean;
  multiple?: boolean;
  title?: string;
  onClose: () => void;
  onSelect: (urls: string[]) => void;
}

export function AdminAlbumPhotoPickerModal({
  isOpen,
  multiple = false,
  title = 'Chọn Ảnh Từ Bộ Sưu Tập Album CMS',
  onClose,
  onSelect,
}: AdminAlbumPhotoPickerModalProps) {
  const [albums, setAlbums] = useState<CmsAlbumSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedUrls([]);
    if (albums.length > 0) return;

    const loadAlbums = async () => {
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
      } catch (err) {
        console.error('Failed to load CMS albums:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAlbums();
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

  const activeAlbum = useMemo(() => {
    return (
      filteredAlbums.find((a) => a.id === selectedAlbumId) ||
      filteredAlbums[0] ||
      null
    );
  }, [filteredAlbums, selectedAlbumId]);

  const activeAlbumPhotos = useMemo(() => {
    if (!activeAlbum) return [];
    const seen = new Set<string>();
    const urls: string[] = [];
    if (activeAlbum.coverImage) {
      seen.add(activeAlbum.coverImage);
      urls.push(activeAlbum.coverImage);
    }
    for (const m of activeAlbum.media || []) {
      if (m.url && !seen.has(m.url)) {
        seen.add(m.url);
        urls.push(m.url);
      }
    }
    return urls;
  }, [activeAlbum]);

  if (!isOpen) return null;

  const toggleUrl = (url: string) => {
    if (!multiple) {
      onSelect([url]);
      onClose();
      return;
    }
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleSelectAllInAlbum = () => {
    if (!multiple) return;
    setSelectedUrls((prev) => Array.from(new Set([...prev, ...activeAlbumPhotos])));
  };

  const handleConfirm = () => {
    if (selectedUrls.length === 0) return;
    onSelect(selectedUrls);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-[84vh] bg-white rounded-2xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-[#FAF8F5]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#8C6D46]/10 text-[#8C6D46] flex items-center justify-center">
              <FolderOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-medium text-stone-900">
                {title}
              </h3>
              <p className="text-[11px] text-stone-500">
                {multiple
                  ? 'Chọn nhiều ảnh từ các Bộ Sưu Tập cưới có sẵn trong CMS mà không cần tải lại'
                  : 'Nhấp chọn 1 bức ảnh từ bất kỳ Bộ Sưu Tập nào trong CMS'}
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

        {/* Body: Left Albums Sidebar + Right Photos Grid */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Sidebar: Album List */}
          <div className="w-full md:w-72 border-b md:border-b-0 md:border-r border-stone-200 flex flex-col bg-stone-50/70 shrink-0 max-h-48 md:max-h-none">
            <div className="p-3 border-b border-stone-200">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên album, cặp đôi..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg bg-white border border-stone-300 text-xs focus:outline-none focus:border-[#8C6D46]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {loading ? (
                <div className="p-6 text-center text-xs text-stone-500">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#8C6D46]" />
                  Đang tải Album CMS...
                </div>
              ) : filteredAlbums.length === 0 ? (
                <div className="p-6 text-center text-xs text-stone-400">
                  Không tìm thấy album nào.
                </div>
              ) : (
                filteredAlbums.map((alb) => {
                  const isActive = activeAlbum?.id === alb.id;
                  const photoCount = (alb.media?.length || 0) + (alb.coverImage ? 1 : 0);
                  return (
                    <button
                      key={alb.id}
                      type="button"
                      onClick={() => setSelectedAlbumId(alb.id)}
                      className={`w-full text-left p-2.5 rounded-xl flex items-center gap-2.5 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#8C6D46]/12 border border-[#8C6D46]/40 text-stone-900'
                          : 'hover:bg-white border border-transparent text-stone-700'
                      }`}
                    >
                      <div className="w-10 h-12 rounded-lg overflow-hidden bg-stone-200 shrink-0">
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
                        <div className="text-xs font-semibold truncate">
                          {alb.title}
                        </div>
                        <div className="text-[10px] text-stone-500 truncate">
                          {alb.coupleNames || alb.concept || 'PlusMoments'} • {photoCount} ảnh
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: Photos of Selected Album */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-white">
            {activeAlbum && (
              <div className="px-5 py-3 border-b border-stone-100 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900 truncate">
                    {activeAlbum.title}
                  </div>
                  <div className="text-[11px] text-stone-500">
                    {activeAlbumPhotos.length} khung hình sẵn sàng sử dụng
                  </div>
                </div>
                {multiple && activeAlbumPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAllInAlbum}
                    className="px-3 py-1.5 rounded-lg bg-[#8C6D46]/10 hover:bg-[#8C6D46]/20 text-[#8C6D46] text-[11px] font-medium cursor-pointer shrink-0"
                  >
                    + Chọn tất cả ảnh album này
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4">
              {activeAlbumPhotos.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-stone-400">
                  Album này chưa có ảnh nào.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {activeAlbumPhotos.map((url, idx) => {
                    const isPicked = selectedUrls.includes(url);
                    return (
                      <button
                        key={`${url}-${idx}`}
                        type="button"
                        onClick={() => toggleUrl(url)}
                        className={`group relative aspect-[3/4] rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                          isPicked
                            ? 'border-[#8C6D46] ring-2 ring-[#8C6D46]/30'
                            : 'border-stone-200 hover:border-[#8C6D46]/60'
                        }`}
                      >
                        <img
                          src={url}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-300"
                        />
                        {isPicked && (
                          <div className="absolute inset-0 bg-[#8C6D46]/25 flex items-center justify-center">
                            <span className="w-8 h-8 rounded-full bg-[#8C6D46] text-white flex items-center justify-center shadow-md">
                              <Check className="w-4 h-4" />
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-stone-200 bg-stone-50 flex items-center justify-between">
          <div className="text-xs text-stone-600">
            {multiple ? (
              <span>
                Đã chọn <strong className="text-[#8C6D46]">{selectedUrls.length}</strong> ảnh
              </span>
            ) : (
              <span>Nhấp trực tiếp vào ảnh để chọn ngay</span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              Đóng
            </button>
            {multiple && (
              <button
                type="button"
                disabled={selectedUrls.length === 0}
                onClick={handleConfirm}
                className="h-9 px-5 rounded-lg bg-[#8C6D46] hover:bg-[#725735] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Thêm {selectedUrls.length} Ảnh Vào Thiệp</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminAlbumPhotoPickerModal;
