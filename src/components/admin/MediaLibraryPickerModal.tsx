'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Check,
  CheckSquare,
  Square,
  Search,
  RefreshCw,
  Loader2,
  X,
  ChevronRight,
  HardDrive,
  RectangleHorizontal,
  RectangleVertical,
  Sparkles,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { DriveMediaPicker } from '@/components/admin/DriveMediaPicker';

export interface MediaFileItem {
  id: string;
  filename: string;
  name: string;
  url: string;
  size: number;
  formattedSize: string;
  format: string;
  width?: number;
  height?: number;
  orientation?: 'landscape' | 'portrait' | 'square';
  createdAt: string;
  modifiedAt: string;
}

export interface MediaFolderItem {
  id?: string;
  slug: string;
  name: string;
  path: string;
  imageCount: number;
  totalBytes: number;
  formattedSize: string;
  coverImage?: string | null;
  driveFolderId?: string;
  createdAt: string;
  modifiedAt: string;
}

function getThumbnailUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (url.includes('-sm.webp') || url.includes('-md.webp')) return url;
  if (url.endsWith('.webp')) {
    return url.replace(/\.webp$/, '-sm.webp');
  }
  return url;
}

export interface AiCuratedMediaItem {
  id: string;
  url: string;
  name: string;
  folderName: string;
  chunkLabel: string;
  reason: string;
  role: 'HERO' | 'SUPPORT';
}

export interface MediaLibraryPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (selected: string[] | string) => void;
  multiple?: boolean;
  title?: string;
  subtitle?: string;
  allowedExtensions?: string[];
  isLogo?: boolean;
  defaultOrientation?: 'all' | 'landscape' | 'portrait';
  hideSelectAllFolder?: boolean;
  maxSelection?: number;
  aiCurator?: {
    loading: boolean;
    items: AiCuratedMediaItem[];
    onRunCurator: () => Promise<string[] | void>;
  };
}

export function MediaLibraryPickerModal({
  isOpen,
  onClose,
  onSelect,
  multiple = false,
  title = 'Kho Lưu Trữ Media & Thư Mục',
  subtitle = 'Duyệt các thư mục và chọn ảnh WebP đã đồng bộ từ máy chủ.',
  allowedExtensions,
  isLogo,
  defaultOrientation = 'all',
  hideSelectAllFolder = false,
  maxSelection,
  aiCurator,
}: MediaLibraryPickerModalProps) {
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'library' | 'ai'>('library');
  const [folders, setFolders] = useState<MediaFolderItem[]>([]);
  const [allMedia, setAllMedia] = useState<MediaFileItem[]>([]);
  const [activeFolderSlug, setActiveFolderSlug] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrientation, setSelectedOrientation] = useState<'all' | 'landscape' | 'portrait'>(defaultOrientation);
  const [loadedDimensions, setLoadedDimensions] = useState<Record<string, { width: number; height: number; orientation: 'landscape' | 'portrait' | 'square' }>>({});

  // Selected state
  const [singleSelected, setSingleSelected] = useState<string | null>(null);
  const [multiSelected, setMultiSelected] = useState<Set<string>>(new Set());

  // Google Drive secondary picker modal
  const [isDrivePickerOpen, setIsDrivePickerOpen] = useState(false);

  // Client-side fallback for dimensions & orientation
  const handleImageLoad = (url: string, naturalWidth: number, naturalHeight: number) => {
    if (!naturalWidth || !naturalHeight) return;
    setLoadedDimensions((prev) => {
      if (prev[url]) return prev;
      const orientation = naturalWidth > naturalHeight ? 'landscape' : naturalHeight > naturalWidth ? 'portrait' : 'square';
      return {
        ...prev,
        [url]: { width: naturalWidth, height: naturalHeight, orientation },
      };
    });
  };

  const getItemOrientation = useCallback((item: MediaFileItem) => {
    if (item.orientation) return item.orientation;
    if (item.width && item.height) {
      return item.width > item.height ? 'landscape' : item.height > item.width ? 'portrait' : 'square';
    }
    const loaded = loadedDimensions[item.url];
    if (loaded) return loaded.orientation;
    return undefined;
  }, [loadedDimensions]);

  // Fetch media library data
  const fetchLibrary = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/media');
      const data = await res.json();
      if (data.success) {
        setFolders(data.folders || []);
        setAllMedia(data.media || []);
      }
    } catch (err) {
      console.error('Failed to load media library:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLibrary();
      setSingleSelected(null);
      setMultiSelected(new Set());
      setSearchQuery('');
      setSelectedOrientation(defaultOrientation || 'all');
    }
  }, [isOpen, defaultOrientation]);

  // Current folder object
  const currentFolder = useMemo(() => {
    if (!activeFolderSlug) return null;
    return (
      folders.find(
        (f) =>
          f.slug === activeFolderSlug ||
          f.id === activeFolderSlug ||
          f.name === activeFolderSlug
      ) || null
    );
  }, [activeFolderSlug, folders]);

  // Files in current folder (or root) matching search query & allowed extensions
  const searchedFiles = useMemo(() => {
    let files = allMedia;
    if (activeFolderSlug) {
      const canonicalSlug = currentFolder?.slug || activeFolderSlug;
      files = allMedia.filter(
        (m) =>
          m.url.startsWith(`/uploads/folders/${canonicalSlug}/`) ||
          m.url.startsWith(`/uploads/folders/${activeFolderSlug}/`)
      );
    }

    if (allowedExtensions && allowedExtensions.length > 0) {
      const normalized = allowedExtensions.map((e) =>
        e.startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`
      );
      files = files.filter((m) => {
        const lowerUrl = m.url.toLowerCase();
        return normalized.some((ext) => lowerUrl.endsWith(ext));
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      files = files.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.filename.toLowerCase().includes(q) ||
          m.url.toLowerCase().includes(q)
      );
    }

    return files;
  }, [allMedia, activeFolderSlug, searchQuery, allowedExtensions]);

  // Compute orientation counts based on searchedFiles
  const orientationCounts = useMemo(() => {
    let landscape = 0;
    let portrait = 0;
    for (const f of searchedFiles) {
      const ori = getItemOrientation(f);
      if (ori === 'landscape') landscape++;
      else if (ori === 'portrait') portrait++;
    }
    return {
      all: searchedFiles.length,
      landscape,
      portrait,
    };
  }, [searchedFiles, getItemOrientation]);

  // Filtered files by selected orientation for display
  const currentFiles = useMemo(() => {
    if (selectedOrientation === 'all') return searchedFiles;
    return searchedFiles.filter((f) => getItemOrientation(f) === selectedOrientation);
  }, [searchedFiles, selectedOrientation, getItemOrientation]);

  // Handle single selection toggle
  const handleItemClick = (url: string) => {
    if (multiple) {
      setMultiSelected((prev) => {
        const next = new Set(prev);
        if (next.has(url)) {
          next.delete(url);
        } else {
          next.add(url);
        }
        return next;
      });
    } else {
      setSingleSelected(url);
    }
  };

  // Double click for rapid single select
  const handleDoubleClick = (url: string) => {
    if (!multiple) {
      onSelect(url);
      onClose();
    }
  };

  // Toggle select all in current view (multi mode)
  const handleToggleSelectAll = () => {
    if (currentFiles.length === 0) return;
    const allUrls = currentFiles.map((f) => f.url);
    const areAllSelected = allUrls.every((u) => multiSelected.has(u));

    setMultiSelected((prev) => {
      const next = new Set(prev);
      if (areAllSelected) {
        allUrls.forEach((u) => next.delete(u));
      } else {
        allUrls.forEach((u) => next.add(u));
      }
      return next;
    });
  };

  // Quick select an entire folder
  const handleSelectEntireFolder = (folderSlug: string) => {
    const targetFolder = folders.find(
      (f) => f.slug === folderSlug || f.id === folderSlug || f.name === folderSlug
    );
    const canonicalSlug = targetFolder?.slug || folderSlug;
    const folderFiles = allMedia.filter(
      (m) =>
        m.url.startsWith(`/uploads/folders/${canonicalSlug}/`) ||
        m.url.startsWith(`/uploads/folders/${folderSlug}/`)
    );
    if (folderFiles.length === 0) return;

    if (multiple) {
      setMultiSelected((prev) => {
        const next = new Set(prev);
        folderFiles.forEach((f) => next.add(f.url));
        return next;
      });
    } else {
      setSingleSelected(folderFiles[0].url);
    }
  };

  // Confirm selection
  const handleConfirm = () => {
    if (multiple) {
      onSelect(Array.from(multiSelected));
      onClose();
    } else {
      if (singleSelected) {
        onSelect(singleSelected);
        onClose();
      }
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        maxWidth="max-w-6xl"
      >
        <div className="flex flex-col h-[75vh] max-h-[800px] -mx-6 -my-4">
          {/* TOP TOOLBAR: BREADCRUMBS, SEARCH, DRIVE SYNC */}
          <div className="px-6 py-3.5 bg-stone-50/80 border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
            {/* Breadcrumb Navigation */}
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveFolderSlug(null)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  !activeFolderSlug
                    ? 'font-semibold text-stone-900 bg-white shadow-2xs border border-stone-200'
                    : 'text-stone-500 hover:text-stone-900 hover:bg-stone-200/60'
                }`}
              >
                <Folder className="w-3.5 h-3.5 text-amber-600" />
                <span>Kho Media Gốc</span>
              </button>

              {aiCurator && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      setViewMode('ai');
                      if (aiCurator.items.length === 0 && !aiCurator.loading) {
                        const topUrls = await aiCurator.onRunCurator();
                        if (Array.isArray(topUrls) && topUrls.length > 0 && multiple) {
                          setMultiSelected(new Set(topUrls.slice(0, maxSelection || 4)));
                        }
                      }
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition-colors cursor-pointer text-xs ${
                      viewMode === 'ai'
                        ? 'font-semibold bg-[#161412] text-[#E5C99B] border border-[#A68256]/60 shadow-2xs'
                        : 'text-[#8C6D46] bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#A68256]/35 font-medium'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>✦ Đề Xuất Bởi AI ({aiCurator.items.length})</span>
                  </button>

                  <button
                    type="button"
                    disabled={aiCurator.loading}
                    onClick={async () => {
                      setViewMode('ai');
                      const topUrls = await aiCurator.onRunCurator();
                      if (Array.isArray(topUrls) && topUrls.length > 0 && multiple) {
                        setMultiSelected(new Set(topUrls.slice(0, maxSelection || 4)));
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {aiCurator.loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>✦ AI Tự Chọn 4 Ảnh Khớp Chiến Dịch (Từ Knowledge Chunks)</span>
                  </button>
                </>
              )}

              {currentFolder && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold text-stone-900 bg-white shadow-2xs border border-stone-200">
                    <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
                    <span className="truncate max-w-[200px]">{currentFolder.name}</span>
                    <span className="text-[10px] text-stone-400 font-normal">
                      ({currentFolder.imageCount} ảnh)
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Right Tools: Search, Orientation Segmented Filter & Google Drive Sync */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {/* Search Box */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo tên file..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-stone-400 w-36 sm:w-44"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Segmented Control Orientation Filter */}
              <div className="flex items-center bg-stone-200/60 p-0.5 rounded-xl text-xs border border-stone-200/80">
                <button
                  type="button"
                  onClick={() => setSelectedOrientation('all')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1 ${
                    selectedOrientation === 'all'
                      ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Hiển thị tất cả ảnh"
                >
                  <span>Tất cả</span>
                  <span className="text-[10px] text-stone-400 font-mono">({orientationCounts.all})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedOrientation('landscape')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedOrientation === 'landscape'
                      ? 'bg-white text-amber-900 shadow-2xs font-semibold ring-1 ring-amber-300'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Chỉ lọc ảnh ngang (Landscape)"
                >
                  <RectangleHorizontal className="w-3.5 h-3.5 text-amber-600" />
                  <span>Ảnh ngang</span>
                  <span className="text-[10px] text-stone-400 font-mono">({orientationCounts.landscape})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedOrientation('portrait')}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedOrientation === 'portrait'
                      ? 'bg-white text-amber-900 shadow-2xs font-semibold ring-1 ring-amber-300'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Chỉ lọc ảnh dọc (Portrait)"
                >
                  <RectangleVertical className="w-3.5 h-3.5 text-amber-600" />
                  <span>Ảnh dọc</span>
                  <span className="text-[10px] text-stone-400 font-mono">({orientationCounts.portrait})</span>
                </button>
              </div>

              <button
                type="button"
                onClick={fetchLibrary}
                disabled={loading}
                className="p-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-600 transition-colors cursor-pointer"
                title="Làm mới danh sách"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setIsDrivePickerOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-medium transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5 text-amber-700" />
                <span className="hidden md:inline">Đồng Bộ Từ Google Drive</span>
                <span className="md:hidden">Drive</span>
              </button>
            </div>
          </div>

          {/* MAIN CONTENT AREA */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {aiCurator && viewMode === 'ai' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5DDD0]">
                  <div>
                    <h4 className="font-serif text-base font-medium text-[#161412]">
                      ✦ Top Ảnh Đề Xuất Từ Knowledge Chunks ({aiCurator.items.length} ảnh)
                    </h4>
                    <p className="text-[11px] text-stone-500">
                      AI đã tự động chọn sẵn 4 ảnh điểm ngữ cảnh cao nhất (#1 HERO + 3 ảnh bổ trợ). Bạn có thể đổi 1–2 tấm tùy ý rồi bấm Chèn ảnh.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewMode('library')}
                    className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs text-stone-700 cursor-pointer"
                  >
                    ← Quay về Thư Mục Media
                  </button>
                </div>

                {aiCurator.loading ? (
                  <div className="flex flex-col items-center justify-center h-64 text-stone-500 gap-3">
                    <Loader2 className="w-7 h-7 animate-spin text-[#A68256]" />
                    <span className="text-xs font-medium text-[#161412]">
                      Gemini AI đang đọc Knowledge Chunks &amp; chấm điểm ngữ cảnh toàn kho Media...
                    </span>
                  </div>
                ) : aiCurator.items.length === 0 ? (
                  <div className="py-16 text-center text-xs text-stone-400">
                    Bấm nút &ldquo;✦ AI Tự Chọn 4 Ảnh Khớp Chiến Dịch&rdquo; phía trên để AI phân tích Knowledge Chunks.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {aiCurator.items.map((item, idx) => {
                      const isSelected = multiple ? multiSelected.has(item.url) : singleSelected === item.url;
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            if (multiple) {
                              setMultiSelected((prev) => {
                                const next = new Set(prev);
                                if (next.has(item.url)) {
                                  next.delete(item.url);
                                } else {
                                  if (maxSelection && next.size >= maxSelection) {
                                    const first = next.values().next().value;
                                    if (first) next.delete(first);
                                  }
                                  next.add(item.url);
                                }
                                return next;
                              });
                            } else {
                              setSingleSelected(item.url);
                            }
                          }}
                          className={`group rounded-2xl overflow-hidden border transition-all cursor-pointer bg-white flex flex-col ${
                            isSelected
                              ? 'border-[#A68256] ring-2 ring-[#A68256]/40 shadow-md'
                              : 'border-stone-200 hover:border-[#A68256]/60'
                          }`}
                        >
                          <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden">
                            <img
                              src={getThumbnailUrl(item.url)}
                              alt={item.chunkLabel}
                              className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-300"
                              onError={(e) => {
                                if (e.currentTarget.src !== item.url) e.currentTarget.src = item.url;
                              }}
                            />
                            <span
                              className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${
                                idx === 0
                                  ? 'bg-[#161412] text-[#E5C99B] border border-[#A68256]/60'
                                  : 'bg-black/65 text-white'
                              }`}
                            >
                              {idx === 0 ? '#1 HERO' : `#${idx + 1}`}
                            </span>
                            <span
                              className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center border transition-colors ${
                                isSelected
                                  ? 'bg-[#A68256] border-[#A68256] text-white'
                                  : 'bg-white/85 border-stone-300 text-transparent'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          </div>
                          <div className="p-3 space-y-1 flex-1 bg-[#FDFBF7]">
                            <p className="text-[11px] font-semibold text-[#161412] line-clamp-1">
                              ✦ {item.chunkLabel}
                            </p>
                            <p className="text-[10px] text-stone-500 line-clamp-2 leading-relaxed">
                              {item.reason}
                            </p>
                            <p className="text-[9px] font-mono uppercase text-[#8C6D46] pt-0.5 truncate">
                              {item.folderName}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : loading ? (
              <div className="flex flex-col items-center justify-center h-64 text-stone-400 gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-stone-600" />
                <span className="text-xs font-light">Đang tải Kho Lưu Trữ Media...</span>
              </div>
            ) : (
              <>
                {/* ROOT VIEW: FOLDERS LIST */}
                {!activeFolderSlug && folders.length > 0 && !searchQuery && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                      <Folder className="w-3.5 h-3.5 text-amber-600" />
                      <span>Thư Mục Đã Tạo ({folders.length})</span>
                    </h4>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                      {folders.map((folder) => (
                        <div
                          key={folder.slug}
                          onClick={() => setActiveFolderSlug(folder.slug)}
                          className="group p-3 rounded-2xl border border-stone-200/80 bg-white hover:border-amber-500 hover:bg-amber-50/30 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                        >
                          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-stone-100 border border-stone-100 mb-2.5 flex items-center justify-center">
                            {folder.coverImage ? (
                              <img
                                src={getThumbnailUrl(folder.coverImage)}
                                alt={folder.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                loading="lazy"
                                decoding="async"
                                onError={(e) => {
                                  if (folder.coverImage && e.currentTarget.src !== folder.coverImage) {
                                    e.currentTarget.src = folder.coverImage;
                                  }
                                }}
                              />
                            ) : (
                              <Folder className="w-8 h-8 fill-amber-200 text-amber-500" />
                            )}
                            <div className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-[10px] font-mono text-white">
                              {folder.imageCount} ảnh
                            </div>
                          </div>

                          <div className="min-w-0">
                            <h5 className="font-serif text-xs font-semibold text-stone-900 group-hover:text-amber-900 truncate">
                              {folder.name}
                            </h5>
                            <p className="text-[10px] text-stone-400 mt-0.5 truncate">
                              {folder.formattedSize}
                            </p>
                          </div>

                          {multiple && !hideSelectAllFolder && folder.imageCount > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSelectEntireFolder(folder.slug);
                              }}
                              className="mt-2.5 w-full py-1.5 px-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/90 rounded-xl text-[10px] font-semibold flex items-center justify-center gap-1 transition-all shadow-2xs cursor-pointer"
                            >
                              <span>📥 Chọn cả thư mục ({folder.imageCount} ảnh)</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* IMAGES GRID */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-stone-600" />
                      <span>
                        {activeFolderSlug
                          ? `Hình Ảnh Trong "${currentFolder?.name || activeFolderSlug}" (${currentFiles.length})`
                          : `Tất Cả Ảnh (${currentFiles.length})`}
                      </span>
                    </h4>

                    {multiple && !hideSelectAllFolder && currentFiles.length > 0 && (
                      <div className="flex items-center gap-2">
                        {activeFolderSlug && (
                          <button
                            type="button"
                            onClick={() => handleSelectEntireFolder(activeFolderSlug)}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-medium border border-amber-300 transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <span>📁 Chọn hết {currentFiles.length} ảnh</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleToggleSelectAll}
                          className="text-xs text-amber-800 hover:text-amber-900 font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          {currentFiles.every((f) => multiSelected.has(f.url)) ? (
                            <>
                              <CheckSquare className="w-3.5 h-3.5 text-amber-700" />
                              <span>Bỏ chọn</span>
                            </>
                          ) : (
                            <>
                              <Square className="w-3.5 h-3.5 text-stone-400" />
                              <span>Chọn tất cả</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {currentFiles.length === 0 ? (
                    <div className="text-center py-16 bg-stone-50/50 rounded-2xl border border-dashed border-stone-200 text-stone-400 space-y-2">
                      <ImageIcon className="w-8 h-8 mx-auto text-stone-300" />
                      <p className="text-xs font-light">
                        {searchQuery
                          ? 'Không tìm thấy ảnh nào khớp với từ khóa.'
                          : selectedOrientation !== 'all'
                          ? `Không có ${selectedOrientation === 'landscape' ? 'ảnh ngang' : 'ảnh dọc'} nào trong danh sách.`
                          : 'Thư mục này hiện chưa có ảnh nào.'}
                      </p>
                      {selectedOrientation !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setSelectedOrientation('all')}
                          className="text-xs text-amber-800 hover:underline inline-flex items-center gap-1 pt-1 font-medium cursor-pointer"
                        >
                          <span>Bỏ lọc để xem tất cả ({searchedFiles.length} ảnh)</span>
                        </button>
                      )}
                      {selectedOrientation === 'all' && (
                        <button
                          type="button"
                          onClick={() => setIsDrivePickerOpen(true)}
                          className="text-xs text-amber-800 hover:underline inline-flex items-center gap-1 pt-1 font-medium cursor-pointer"
                        >
                          <span>Nhập ảnh từ Google Drive ngay</span>
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                      {currentFiles.map((file) => {
                        const isSelected = multiple
                          ? multiSelected.has(file.url)
                          : singleSelected === file.url;

                        const itemOri = getItemOrientation(file);
                        const itemWidth = file.width || loadedDimensions[file.url]?.width;
                        const itemHeight = file.height || loadedDimensions[file.url]?.height;

                        return (
                          <div
                            key={file.url}
                            onClick={() => handleItemClick(file.url)}
                            onDoubleClick={() => handleDoubleClick(file.url)}
                            className={`group relative rounded-2xl border bg-white overflow-hidden transition-all cursor-pointer flex flex-col ${
                              isSelected
                                ? 'border-amber-600 ring-2 ring-amber-500/30 shadow-md'
                                : 'border-stone-200/80 hover:border-stone-300 hover:shadow-xs'
                            }`}
                          >
                            {/* Checkbox indicator */}
                            <div className="absolute top-2 left-2 z-10">
                              {multiple ? (
                                <div
                                  className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                                    isSelected
                                      ? 'bg-amber-600 text-white shadow-xs'
                                      : 'bg-black/40 backdrop-blur-xs text-transparent group-hover:text-white/60'
                                  }`}
                                >
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                </div>
                              ) : isSelected ? (
                                <div className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center shadow-xs">
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                </div>
                              ) : null}
                            </div>

                            {/* Format & Size badge */}
                            <div className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-xs text-[9px] font-mono text-white">
                              {file.formattedSize}
                            </div>

                            {/* Thumbnail */}
                            <div className="relative aspect-square w-full bg-stone-100 overflow-hidden">
                              <img
                                src={getThumbnailUrl(file.url)}
                                alt={file.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                loading="lazy"
                                decoding="async"
                                onLoad={(e) => handleImageLoad(file.url, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
                                onError={(e) => {
                                  if (e.currentTarget.src !== file.url) {
                                    e.currentTarget.src = file.url;
                                  }
                                }}
                              />
                            </div>

                            {/* Hover Orientation & Dimensions Badge */}
                            <div className="absolute bottom-11 left-1.5 right-1.5 z-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                              <div className="px-2 py-0.5 rounded-md bg-stone-900/90 backdrop-blur-xs text-white text-[9px] font-mono flex items-center justify-center gap-1 shadow-md">
                                {itemOri === 'landscape' ? (
                                  <>
                                    <RectangleHorizontal className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                                    <span>Ngang</span>
                                  </>
                                ) : itemOri === 'portrait' ? (
                                  <>
                                    <RectangleVertical className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                                    <span>Dọc</span>
                                  </>
                                ) : itemOri === 'square' ? (
                                  <span>Vuông</span>
                                ) : null}
                                {itemWidth && itemHeight && (
                                  <>
                                    <span className="text-stone-400">•</span>
                                    <span>{itemWidth}×{itemHeight}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* File info */}
                            <div className="p-2 min-w-0 bg-white">
                              <p className="text-[11px] font-medium text-stone-800 truncate" title={file.name}>
                                {file.name}
                              </p>
                              <div className="flex items-center justify-between text-[9px] text-stone-400 mt-0.5 font-mono">
                                <span className="flex items-center gap-1">
                                  {itemOri === 'landscape' && (
                                    <span title="Ảnh ngang">
                                      <RectangleHorizontal className="w-2.5 h-2.5 text-amber-600" />
                                    </span>
                                  )}
                                  {itemOri === 'portrait' && (
                                    <span title="Ảnh dọc">
                                      <RectangleVertical className="w-2.5 h-2.5 text-amber-600" />
                                    </span>
                                  )}
                                  <span>{itemOri === 'landscape' ? 'Ngang' : itemOri === 'portrait' ? 'Dọc' : file.format}</span>
                                </span>
                                {itemWidth && itemHeight ? (
                                  <span>{itemWidth}×{itemHeight}</span>
                                ) : (
                                  <span>{file.formattedSize}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* BOTTOM ACTION BAR */}
          <div className="px-6 py-4 bg-stone-50 border-t border-stone-200/80 flex items-center justify-between shrink-0">
            <div>
              {multiple ? (
                <span className="text-xs font-medium text-stone-700">
                  Đã chọn{' '}
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold font-mono text-xs">
                    {multiSelected.size}
                  </span>{' '}
                  ảnh
                </span>
              ) : singleSelected ? (
                <div className="flex items-center gap-2 text-xs text-stone-600 truncate max-w-md">
                  <Check className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span className="truncate">Đã chọn: <strong className="text-stone-900 font-mono text-[11px]">{singleSelected}</strong></span>
                </div>
              ) : (
                <span className="text-xs text-stone-400 font-light">
                  * Nhấp chuột để chọn ảnh, hoặc nhấp đúp để chọn nhanh.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-stone-600 hover:bg-stone-200 transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                onClick={handleConfirm}
                disabled={multiple ? multiSelected.size === 0 : !singleSelected}
                className="px-6 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4 text-amber-400" />
                <span>
                  {multiple
                    ? `Chèn ${multiSelected.size} Ảnh Đã Chọn`
                    : 'Xác Nhận Chọn Ảnh Này'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </Modal>

      {/* Google Drive Import Submodal */}
      {isDrivePickerOpen && (
        <DriveMediaPicker
          isOpen={isDrivePickerOpen}
          onClose={() => setIsDrivePickerOpen(false)}
          onSuccess={(convertedUrls) => {
            setIsDrivePickerOpen(false);
            fetchLibrary(); // Auto-refresh media library when Drive sync finishes
            if (convertedUrls && convertedUrls.length > 0) {
              if (multiple) {
                setMultiSelected((prev) => new Set([...Array.from(prev), ...convertedUrls]));
              } else {
                setSingleSelected(convertedUrls[0]);
              }
            }
          }}
          mode={multiple ? 'multiple' : 'single'}
          allowedExtensions={allowedExtensions}
          isLogo={isLogo}
        />
      )}
    </>
  );
}

export default MediaLibraryPickerModal;

