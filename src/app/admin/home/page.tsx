'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import {
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Aperture,
  Plus,
  Trash2,
  MessageSquareHeart,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Search,
  CheckSquare,
  Square,
  FolderHeart,
  X,
} from 'lucide-react';
import { TestimonialsManager } from '@/components/admin/TestimonialsManager';
import { SingleImagePicker } from '@/components/admin/ImageFieldPicker';

interface StatItem {
  label: string;
  value: string;
}

interface AdminHeroAlbumOption {
  id: string;
  slug: string;
  title: string;
  coupleNames: string | null;
  concept: string;
  location: string;
  coverImage: string;
  featured: boolean;
  mediaCount: number;
}

function normalizeSearchText(str: string): string {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export default function AdminHomePageConfig() {
  const [activeTab, setActiveTab] = useState<'hero' | 'testimonials'>('hero');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  // Available albums from PostgreSQL & Picker Modal states
  const [availableAlbums, setAvailableAlbums] = useState<AdminHeroAlbumOption[]>([]);
  const [isAlbumPickerOpen, setIsAlbumPickerOpen] = useState(false);
  const [albumSearch, setAlbumSearch] = useState('');

  // HTML5 Drag & Drop reordering state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('tab') === 'testimonials') {
        setActiveTab('testimonials');
      }
    }
  }, []);

  const [formData, setFormData] = useState({
    heroBadge: 'Luxury Wedding Photography & Cinematic Art',
    heroTitle: 'Nơi Tình Yêu Trở Thành Tác Phẩm Nghệ Thuật',
    heroSubtitle:
      'PlusMoments không đơn thuần chụp lại những tư thế, chúng tôi lưu giữ ánh nhìn say đắm, những cái ôm siết chặt và rung cảm thuần khiết nhất của hai bạn trong từng khung hình điện ảnh.',
    heroBannerImage: '',
    heroAlbumIds: [] as string[],
    stats: [
      { label: 'Cặp Đôi Hạnh Phúc', value: '500+' },
      { label: 'Váy Cưới Cao Cấp', value: '100%' },
      { label: 'Đánh Giá Tuyệt Đối', value: '5.0 ★' },
    ] as StatItem[],
    philosophyTitle: 'Nghệ Thuật Của Những Rung Cảm',
    philosophyText:
      'Chúng tôi không tìm kiếm sự hoàn hảo của những bức tượng sáp. Chúng tôi đi tìm giọt nước mắt hạnh phúc của người cha, ánh mắt rung rinh của chú rể và nụ cười rạng ngời của cô dâu trong khoảnh khắc thiêng liêng nhất cuộc đời.',
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    fetch('/api/admin/home', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        const fetchedAlbums: AdminHeroAlbumOption[] = Array.isArray(data.albums)
          ? data.albums
          : [];
        setAvailableAlbums(fetchedAlbums);

        if (data.config) {
          let parsedStats: StatItem[] = [];
          try {
            parsedStats = JSON.parse(data.config.statsJson || '[]');
          } catch {
            parsedStats = [
              { label: 'Cặp Đôi Hạnh Phúc', value: '500+' },
              { label: 'Váy Cưới Cao Cấp', value: '100%' },
              { label: 'Đánh Giá Tuyệt Đối', value: '5.0 ★' },
            ];
          }

          // If Admin hasn't saved heroAlbumIds yet, pre-populate with all currently published albums so UI mirrors live Homepage
          const initialIds: string[] = Array.isArray(data.config.heroAlbumIds)
            ? data.config.heroAlbumConfigured
              ? data.config.heroAlbumIds
              : fetchedAlbums.map((a) => a.id)
            : fetchedAlbums.map((a) => a.id);

          setFormData({
            heroBadge: data.config.heroBadge || '',
            heroTitle: data.config.heroTitle || '',
            heroSubtitle: data.config.heroSubtitle || '',
            heroBannerImage: data.config.heroBannerImage || '',
            heroAlbumIds: initialIds,
            stats: parsedStats,
            philosophyTitle: data.config.philosophyTitle || '',
            philosophyText: data.config.philosophyText || '',
          });
        }
      })
      .catch(() => setErrorMessage('Không thể tải cấu hình trang chủ.'))
      .finally(() => setLoading(false));
  }, []);

  const albumMap = useMemo(() => {
    const map = new Map<string, AdminHeroAlbumOption>();
    availableAlbums.forEach((a) => map.set(a.id, a));
    return map;
  }, [availableAlbums]);

  const selectedAlbums = useMemo(() => {
    return formData.heroAlbumIds
      .map((id) => albumMap.get(id))
      .filter((a): a is AdminHeroAlbumOption => Boolean(a));
  }, [formData.heroAlbumIds, albumMap]);

  const selectedIdSet = useMemo(
    () => new Set(formData.heroAlbumIds),
    [formData.heroAlbumIds]
  );

  const filteredModalAlbums = useMemo(() => {
    const q = normalizeSearchText(albumSearch);
    if (!q) return availableAlbums;
    return availableAlbums.filter((album) => {
      const hay = normalizeSearchText(
        `${album.title} ${album.coupleNames || ''} ${album.concept} ${album.location} ${album.slug}`
      );
      return hay.includes(q);
    });
  }, [availableAlbums, albumSearch]);

  const handleAddStat = () => {
    setFormData((prev) => ({
      ...prev,
      stats: [...prev.stats, { label: 'Chỉ số mới', value: '100+' }],
    }));
  };

  const handleRemoveStat = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      stats: prev.stats.filter((_, i) => i !== index),
    }));
  };

  const handleStatChange = (index: number, key: 'label' | 'value', val: string) => {
    setFormData((prev) => {
      const updated = [...prev.stats];
      updated[index] = { ...updated[index], [key]: val };
      return { ...prev, stats: updated };
    });
  };

  // Unlimited Album Selection Handlers
  const handleToggleAlbumInHero = (albumId: string) => {
    setFormData((prev) => {
      const exists = prev.heroAlbumIds.includes(albumId);
      const nextIds = exists
        ? prev.heroAlbumIds.filter((id) => id !== albumId)
        : [...prev.heroAlbumIds, albumId];
      return { ...prev, heroAlbumIds: nextIds };
    });
  };

  const handleSelectAllAlbums = () => {
    setFormData((prev) => {
      const currentValid = prev.heroAlbumIds.filter((id) => albumMap.has(id));
      const remaining = availableAlbums
        .map((a) => a.id)
        .filter((id) => !currentValid.includes(id));
      return {
        ...prev,
        heroAlbumIds: [...currentValid, ...remaining],
      };
    });
    showToast(`Đã chọn toàn bộ ${availableAlbums.length} Album đang có lên Hero!`);
  };

  const handleClearAllAlbums = () => {
    setFormData((prev) => ({ ...prev, heroAlbumIds: [] }));
    showToast('Đã bỏ chọn tất cả Album khỏi danh sách Hero.');
  };

  const handleRemoveHeroAlbum = (albumId: string) => {
    setFormData((prev) => ({
      ...prev,
      heroAlbumIds: prev.heroAlbumIds.filter((id) => id !== albumId),
    }));
  };

  const handleMoveHeroAlbum = (index: number, direction: 'left' | 'right') => {
    const targetIndex = direction === 'left' ? index - 1 : index + 1;
    setFormData((prev) => {
      const list = prev.heroAlbumIds.filter((id) => albumMap.has(id));
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const copy = [...list];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return { ...prev, heroAlbumIds: copy };
    });
  };

  // Smooth HTML5 Drag-and-Drop Handlers (Splice reorder, auto-renumber #1 -> #N)
  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', String(index));
    } catch {
      // ignore safari quirk
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    e.preventDefault();
    const sourceIndex = draggedIndex;
    setDraggedIndex(null);
    setDragOverIndex(null);
    if (sourceIndex === null || sourceIndex === targetIndex) return;

    setFormData((prev) => {
      const list = prev.heroAlbumIds.filter((id) => albumMap.has(id));
      if (
        sourceIndex < 0 ||
        sourceIndex >= list.length ||
        targetIndex < 0 ||
        targetIndex >= list.length
      ) {
        return prev;
      }
      const reordered = [...list];
      const [moved] = reordered.splice(sourceIndex, 1);
      reordered.splice(targetIndex, 0, moved);
      return { ...prev, heroAlbumIds: reordered };
    });
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage('');

    try {
      const cleanOrderedIds = formData.heroAlbumIds.filter((id) =>
        albumMap.has(id)
      );
      const res = await fetch('/api/admin/home', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          heroBadge: formData.heroBadge,
          heroTitle: formData.heroTitle,
          heroSubtitle: formData.heroSubtitle,
          heroBannerImage: formData.heroBannerImage,
          heroAlbumIds: cleanOrderedIds,
          statsJson: JSON.stringify(formData.stats),
          philosophyTitle: formData.philosophyTitle,
          philosophyText: formData.philosophyText,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lỗi cập nhật cấu hình trang chủ.');
      }

      showToast(
        `Đã lưu thứ tự ${cleanOrderedIds.length} Album Hero và làm mới trang chủ!`
      );
    } catch (err: any) {
      setErrorMessage(err.message || 'Lỗi kết nối khi cập nhật.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-charcoal-400 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-luxury-600" />
        <span className="text-xs">Đang tải cấu hình trang chủ...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 relative">
      {toastMessage && (
        <div className="fixed top-24 right-8 z-50 flex items-center gap-2 px-5 py-3 rounded-2xl bg-charcoal-900 text-white text-xs shadow-2xl border border-luxury-500/40 animate-in fade-in duration-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-medium">{toastMessage}</span>
        </div>
      )}

      <div>
        <h1 className="font-serif text-3xl font-light text-charcoal-900">
          Quản Lý Nội Dung Trang Chủ (Home CMS)
        </h1>
        <p className="text-xs text-charcoal-500 mt-1">
          Tùy chỉnh biểu ngữ Hero, chọn và kéo thả thứ tự Album lơ lửng dẫn thẳng vào Bộ Sưu Tập, và quản lý đánh giá dâu rể.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('hero')}
          className={`px-4 py-2.5 rounded-xl text-xs font-medium uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'hero'
              ? 'bg-charcoal-900 text-white shadow-md'
              : 'text-charcoal-600 bg-white hover:bg-stone-100 border border-stone-200'
          }`}
        >
          <Aperture className="w-3.5 h-3.5 text-luxury-400" />
          <span>Hero Banner &amp; Triết Lý</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('testimonials')}
          className={`px-4 py-2.5 rounded-xl text-xs font-medium uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === 'testimonials'
              ? 'bg-charcoal-900 text-white shadow-md'
              : 'text-charcoal-600 bg-white hover:bg-stone-100 border border-stone-200'
          }`}
        >
          <MessageSquareHeart className="w-3.5 h-3.5 text-luxury-400" />
          <span>Cảm Xúc Dâu Rể (Testimonials)</span>
        </button>
      </div>

      {activeTab === 'testimonials' ? (
        <TestimonialsManager />
      ) : (
        <>
          {errorMessage && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Live Hero Preview With Top 4 Selected Floating Albums */}
          <div className="relative rounded-3xl overflow-hidden bg-charcoal-950 text-white p-8 sm:p-12 shadow-2xl border border-charcoal-800">
            <div className="absolute inset-0 -z-0 opacity-40">
              {formData.heroBannerImage && (
                <Image
                  src={formData.heroBannerImage}
                  alt="Hero Preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              )}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-charcoal-950 via-charcoal-950/70 to-transparent -z-0" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(197,160,89,0.12)_0%,_transparent_70%)] pointer-events-none" />

            {/* Mini Floating Album Cards in Live Preview */}
            {selectedAlbums.slice(0, 4).map((album, idx) => {
              const posClasses = [
                'top-4 left-4 -rotate-6',
                'top-4 right-4 rotate-6',
                'bottom-6 left-6 rotate-4',
                'bottom-6 right-6 -rotate-4',
              ][idx];
              return (
                <div
                  key={album.id}
                  className={`absolute hidden md:block w-20 h-26 rounded-xl p-1 bg-white/10 backdrop-blur-md border border-[#C5A059]/45 shadow-xl overflow-hidden z-10 transition-transform ${posClasses}`}
                >
                  <div className="relative w-full h-full rounded-lg overflow-hidden">
                    <img
                      src={album.coverImage}
                      alt={album.title}
                      className="w-full h-full object-cover object-[50%_18%]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/75 text-[#E5C585] text-[7px] font-mono font-bold">
                      #{idx + 1}
                    </span>
                    <span className="absolute inset-x-1 bottom-1 font-serif text-[8px] text-[#FAF7F2] truncate">
                      {album.coupleNames || album.title}
                    </span>
                  </div>
                </div>
              );
            })}

            <div className="relative z-10 max-w-2xl space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[10px] tracking-widest uppercase text-amber-200">
                <Aperture className="w-3 h-3" />
                <span>{formData.heroBadge || 'Hero Badge'}</span>
              </div>

              <h2 className="font-serif text-2xl sm:text-4xl font-light leading-tight">
                {formData.heroTitle || 'Tiêu Đề Hero'}
              </h2>

              <p className="text-xs sm:text-sm text-stone-300 line-clamp-3 font-light leading-relaxed">
                {formData.heroSubtitle || 'Mô tả phụ giới thiệu phong cách ảnh cưới...'}
              </p>

              <div className="pt-6 grid grid-cols-3 gap-4 border-t border-white/15">
                {formData.stats.map((st, i) => (
                  <div key={i} className="text-left">
                    <p className="font-serif text-xl sm:text-2xl font-light text-amber-200">
                      {st.value}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-stone-400">
                      {st.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Configuration Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 1. Hero Banner & Text */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm space-y-6">
              <h3 className="font-serif text-lg font-light text-charcoal-900 border-b border-stone-100 pb-3">
                1. Biểu Ngữ Hero &amp; Ảnh Bìa
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                    Dòng Tagline Badge
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.heroBadge}
                    onChange={(e) => setFormData({ ...formData, heroBadge: e.target.value })}
                    className="w-full px-4 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-luxury-400"
                  />
                </div>

                <div>
                  <SingleImagePicker
                    label="Ảnh Bìa Chính Hero Banner (1920x1080)"
                    value={formData.heroBannerImage}
                    onChange={(url) => setFormData({ ...formData, heroBannerImage: url })}
                    aspectRatio="video"
                    defaultOrientation="landscape"
                    required
                    modalTitle="Chọn Ảnh Banner Hero Trang Chủ"
                    helperText="Ảnh bìa lớn toàn màn hình xuất hiện ngay khi người dùng truy cập trang chủ."
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Tiêu Đề Chính Hero (Hỗ trợ xuống dòng tự nhiên)
                </label>
                <input
                  type="text"
                  required
                  value={formData.heroTitle}
                  onChange={(e) => setFormData({ ...formData, heroTitle: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-stone-50 border border-stone-200 rounded-xl font-serif focus:bg-white focus:outline-none focus:ring-2 focus:ring-luxury-400"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Đoạn Văn Giới Thiệu Cảm Xúc (Hero Subtitle)
                </label>
                <textarea
                  rows={3}
                  required
                  value={formData.heroSubtitle}
                  onChange={(e) =>
                    setFormData({ ...formData, heroSubtitle: e.target.value })
                  }
                  className="w-full px-4 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-luxury-400 resize-none leading-relaxed"
                />
              </div>
            </div>

            {/* =========================================================================
                2. BỘ SƯU TẬP ALBUM LƠ LỬNG ĐẦU TRANG (UNLIMITED DRAG & DROP ALBUM SELECTOR)
            ========================================================================= */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-serif text-lg font-light text-charcoal-900">
                      2. Danh Sách Album Hiển Thị Trên Hero (Kéo Thả Sắp Xếp)
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-[#FAF7F2] text-[#8C6D46] border border-[#A68256]/40">
                      {selectedAlbums.length} / {availableAlbums.length} Album Đã Chọn
                    </span>
                    {selectedAlbums.length > 8 && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Tự động luân phiên mượt trên 8 khung Hero
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-charcoal-500 font-light mt-1">
                    Chọn không giới hạn Album từ Bộ Sưu Tập và kéo thả để sắp xếp thứ tự hiển thị từ #1 đến #{Math.max(1, selectedAlbums.length)}. Khách bấm vào ảnh lơ lửng trên Hero sẽ đi thẳng tới trang chi tiết Album tương ứng.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAlbumPickerOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4 text-[#E5C585]" />
                    <span>Chọn Album</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSelectAllAlbums}
                    disabled={
                      availableAlbums.length === 0 ||
                      selectedAlbums.length === availableAlbums.length
                    }
                    className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE7DB] text-[#1C1917] border border-[#A68256]/35 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-[#A68256]" />
                    <span>Chọn Tất Cả Album Đang Có ({availableAlbums.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearAllAlbums}
                    disabled={selectedAlbums.length === 0}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-red-50 text-stone-600 hover:text-red-700 border border-stone-200 hover:border-red-200 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>Bỏ Chọn Tất Cả</span>
                  </button>
                </div>
              </div>

              {/* Instruction note box (No 8-item cap, drag & drop guidance) */}
              <div className="p-4 bg-[#FAF7F2] border border-[#A68256]/30 rounded-xl text-xs text-[#57534E] flex items-start gap-2.5">
                <GripVertical className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong className="text-[#1C1917]">Hướng dẫn sắp xếp Album Hero:</strong> Nắm giữ và <strong>kéo thả trực tiếp giữa các thẻ Album</strong> bên dưới để thay đổi thứ tự từ <strong>#1 → #N</strong> (hoặc bấm nút <code className="px-1 py-0.5 bg-white border border-stone-200 rounded text-[10px]">&lt;</code> / <code className="px-1 py-0.5 bg-white border border-stone-200 rounded text-[10px]">&gt;</code> trên màn hình nhỏ). Trang chủ giữ nguyên <strong>8 vị trí lơ lửng quanh viền</strong> để bảo vệ độ thoáng cho tiêu đề; nếu chọn nhiều hơn 8 Album, Hero sẽ tự động chuyển cảnh luân phiên êm ái từng thẻ mỗi 5,5 giây và tạm dừng khi khách di chuột vào xem tên Album.
                </div>
              </div>

              {/* Draggable Grid of Selected Albums */}
              {selectedAlbums.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5 pt-1">
                  {selectedAlbums.map((album, idx) => {
                    const isDragging = draggedIndex === idx;
                    const isDragOver = dragOverIndex === idx && draggedIndex !== idx;
                    const displayLabel = album.coupleNames || album.title;

                    return (
                      <div
                        key={album.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, idx)}
                        onDragOver={(e) => handleDragOver(e, idx)}
                        onDrop={(e) => handleDrop(e, idx)}
                        onDragEnd={handleDragEnd}
                        className={`group relative rounded-2xl overflow-hidden border-2 bg-[#FDFBF7] transition-all duration-200 flex flex-col cursor-grab active:cursor-grabbing select-none ${
                          isDragging
                            ? 'opacity-45 scale-95 border-[#A68256] ring-2 ring-[#A68256]/40'
                            : isDragOver
                            ? 'border-[#A68256] ring-2 ring-[#A68256]/45 scale-[1.03] shadow-lg'
                            : 'border-stone-200 hover:border-[#A68256]/70 shadow-xs'
                        }`}
                      >
                        {/* Album Cover Thumbnail */}
                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-stone-900">
                          <img
                            src={album.coverImage}
                            alt={album.title}
                            draggable={false}
                            className="w-full h-full object-cover object-[50%_18%] pointer-events-none"
                          />

                          <div className="absolute inset-0 bg-gradient-to-t from-[#14110E]/85 via-transparent to-black/30 pointer-events-none" />

                          {/* Top-Left: Order Badge + Drag Handle */}
                          <div className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1C1917]/85 backdrop-blur-xs text-[#E5C585] text-[10px] font-mono font-bold shadow-md">
                            <GripVertical className="w-3 h-3 text-[#D4B996]" />
                            <span>#{idx + 1}</span>
                          </div>

                          {/* Top-Right: Remove from Homepage Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveHeroAlbum(album.id);
                            }}
                            aria-label={`Gỡ Album ${album.title} khỏi Hero`}
                            title="Gỡ Album khỏi Homepage"
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#1C1917]/80 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-md cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>

                          {/* Bottom Title inside Thumbnail */}
                          <div className="absolute inset-x-0 bottom-0 p-2 pointer-events-none">
                            <p className="font-serif text-xs text-[#FAF7F2] leading-snug line-clamp-1 drop-shadow-sm">
                              {displayLabel}
                            </p>
                            {album.concept && (
                              <p className="text-[9.5px] text-stone-300/90 truncate mt-0.5">
                                {album.concept}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Compact Reorder Bar for Mobile / Quick Shift */}
                        <div className="px-2 py-1.5 bg-white border-t border-stone-100 flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveHeroAlbum(idx, 'left')}
                            disabled={idx === 0}
                            aria-label="Dời lên trước"
                            title="Dời lên trước"
                            className="p-1 rounded-md text-stone-500 hover:text-charcoal-900 hover:bg-stone-100 disabled:opacity-25 cursor-pointer transition-colors"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>

                          <span className="text-[10px] font-mono text-stone-500 truncate">
                            {idx < 8 ? `Khe #${idx + 1}` : `Luân phiên`}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleMoveHeroAlbum(idx, 'right')}
                            disabled={idx === selectedAlbums.length - 1}
                            aria-label="Dời ra sau"
                            title="Dời ra sau"
                            className="p-1 rounded-md text-stone-500 hover:text-charcoal-900 hover:bg-stone-100 disabled:opacity-25 cursor-pointer transition-colors"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 border-2 border-dashed border-[#A68256]/30 bg-[#FAF7F2]/60 rounded-2xl flex flex-col items-center justify-center text-center p-4 space-y-2">
                  <div className="w-12 h-12 rounded-full bg-white border border-[#A68256]/25 text-[#A68256] flex items-center justify-center">
                    <FolderHeart className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-medium text-[#1C1917]">
                    Chưa có Album nào trong danh sách riêng
                  </p>
                  <p className="text-[11px] text-[#57534E] max-w-md">
                    Nếu để trống và lưu, trang chủ sẽ tự động hiển thị toàn bộ Album đang công khai theo thứ tự mặc định. Bấm <strong>+ Chọn Album</strong> hoặc <strong>Chọn Tất Cả</strong> để chủ động sắp xếp.
                  </p>
                </div>
              )}
            </div>

            {/* 3. Dynamic Stats Configuration */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div>
                  <h3 className="font-serif text-lg font-light text-charcoal-900">
                    3. Số Liệu Thống Kê Nổi Bật (Stats Highlights)
                  </h3>
                  <p className="text-xs text-charcoal-500 font-light mt-0.5">
                    Các con số bảo chứng uy tín thương hiệu (ví dụ: 500+ Cặp Đôi, 100% Concept Độc Bản).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddStat}
                  className="px-3.5 py-1.5 rounded-lg bg-luxury-100 text-luxury-800 hover:bg-luxury-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm Chỉ Số</span>
                </button>
              </div>

              <div className="space-y-3">
                {formData.stats.map((stat, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <input
                      type="text"
                      placeholder="Con số (vd: 500+)"
                      value={stat.value}
                      onChange={(e) => handleStatChange(idx, 'value', e.target.value)}
                      className="w-36 px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl font-mono focus:bg-white focus:ring-2 focus:ring-luxury-400"
                    />
                    <input
                      type="text"
                      placeholder="Nhãn (vd: Cặp Đôi Hạnh Phúc)"
                      value={stat.label}
                      onChange={(e) => handleStatChange(idx, 'label', e.target.value)}
                      className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-luxury-400"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveStat(idx)}
                      className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 4. Philosophy Section */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-sm space-y-4">
              <h3 className="font-serif text-lg font-light text-charcoal-900 border-b border-stone-100 pb-3">
                4. Triết Lý Nghệ Thuật &amp; Thông Điệp Cưới
              </h3>

              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Tiêu Đề Thông Điệp
                </label>
                <input
                  type="text"
                  value={formData.philosophyTitle}
                  onChange={(e) =>
                    setFormData({ ...formData, philosophyTitle: e.target.value })
                  }
                  className="w-full px-4 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-luxury-400"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                  Nội Dung Triết Lý
                </label>
                <textarea
                  rows={3}
                  value={formData.philosophyText}
                  onChange={(e) =>
                    setFormData({ ...formData, philosophyText: e.target.value })
                  }
                  className="w-full px-4 py-2.5 text-xs bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-luxury-400 resize-none leading-relaxed"
                />
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex items-center justify-end gap-4 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-8 py-3 rounded-xl bg-charcoal-900 text-white font-medium text-xs uppercase tracking-wider hover:bg-[#A68256] transition-all flex items-center gap-2 shadow-lg disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-luxury-400" />
                    <span>Đang Lưu Cấu Hình...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-luxury-400" />
                    <span>Lưu Thay Đổi Trang Chủ (Revalidate)</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Unlimited Album Picker Modal */}
          {isAlbumPickerOpen && (
            <div
              className="fixed inset-0 z-50 bg-[#141210]/70 backdrop-blur-md flex items-center justify-center p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsAlbumPickerOpen(false);
              }}
            >
              <div className="w-full max-w-4xl max-h-[86vh] rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 shadow-2xl flex flex-col overflow-hidden">
                {/* Modal Header */}
                <div className="px-6 py-4 bg-[#1C1917] text-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4B996]">
                      HERO ALBUM SELECTOR • KHÔNG GIỚI HẠN SỐ LƯỢNG
                    </p>
                    <h3 className="font-serif text-lg sm:text-xl font-normal">
                      Chọn Album Hiển Thị Trên Hero ({selectedAlbums.length} / {availableAlbums.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAlbumPickerOpen(false)}
                    aria-label="Đóng bộ chọn Album"
                    className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Search & Bulk Actions */}
                <div className="px-6 py-3.5 bg-[#FAF7F2] border-b border-[#A68256]/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={albumSearch}
                      onChange={(e) => setAlbumSearch(e.target.value)}
                      placeholder="Tìm nhanh theo tên cặp đôi, tên Album hoặc bối cảnh..."
                      className="w-full pl-10 pr-4 py-2 text-xs bg-white border border-[#D4B996]/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleSelectAllAlbums}
                      className="px-3 py-2 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-[#E5C585]" />
                      <span>Chọn Tất Cả ({availableAlbums.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleClearAllAlbums}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-red-50 text-stone-600 hover:text-red-700 border border-stone-200 text-[11px] font-medium cursor-pointer transition-colors"
                    >
                      Bỏ Chọn Tất Cả
                    </button>
                  </div>
                </div>

                {/* Scrollable Album Grid */}
                <div className="flex-1 min-h-0 overflow-y-auto p-6">
                  {filteredModalAlbums.length === 0 ? (
                    <div className="py-16 text-center text-xs text-stone-500">
                      Không tìm thấy Album phù hợp với từ khóa &ldquo;{albumSearch}&rdquo;.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                      {filteredModalAlbums.map((album) => {
                        const isSelected = selectedIdSet.has(album.id);
                        const orderIdx = formData.heroAlbumIds.indexOf(album.id);
                        const displayLabel = album.coupleNames || album.title;

                        return (
                          <button
                            key={album.id}
                            type="button"
                            onClick={() => handleToggleAlbumInHero(album.id)}
                            className={`group text-left rounded-2xl overflow-hidden border-2 transition-all cursor-pointer flex flex-col bg-white ${
                              isSelected
                                ? 'border-[#A68256] ring-2 ring-[#A68256]/30 shadow-md'
                                : 'border-stone-200 hover:border-[#A68256]/60'
                            }`}
                          >
                            <div className="relative aspect-[3/4] w-full bg-stone-900 overflow-hidden">
                              <img
                                src={album.coverImage}
                                alt={album.title}
                                className="w-full h-full object-cover object-[50%_18%] group-hover:scale-105 transition-transform duration-500"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#14110E]/85 via-transparent to-black/20" />

                              {isSelected ? (
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#A68256] text-[#FAF7F2] text-[10px] font-mono font-bold shadow">
                                  #{orderIdx + 1}
                                </span>
                              ) : (
                                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/55 text-stone-200 text-[9.5px] font-mono">
                                  {album.mediaCount} ảnh
                                </span>
                              )}

                              <span
                                className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                                  isSelected
                                    ? 'bg-[#A68256] text-white shadow'
                                    : 'bg-black/40 border border-white/40 text-transparent'
                                }`}
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </span>

                              <div className="absolute inset-x-0 bottom-0 p-2.5">
                                <p className="font-serif text-xs text-[#FAF7F2] leading-snug line-clamp-1">
                                  {displayLabel}
                                </p>
                                <p className="text-[10px] text-stone-300/90 line-clamp-1 mt-0.5">
                                  {album.title}
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="px-6 py-3.5 bg-[#FAF7F2] border-t border-[#A68256]/20 flex items-center justify-between gap-3 shrink-0">
                  <p className="text-[11px] text-[#57534E]">
                    Đã chọn <strong className="text-[#1C1917]">{selectedAlbums.length}</strong> Album • Đóng cửa sổ để kéo thả sắp xếp và bấm <strong>Lưu Thay Đổi</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAlbumPickerOpen(false)}
                    className="px-5 py-2 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs font-medium cursor-pointer transition-colors"
                  >
                    Xong ({selectedAlbums.length} Album)
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
