'use client';

import React, { useState, useEffect, useMemo, useId } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  X,
  Loader2,
  ArrowRight,
  CreditCard,
  QrCode,
  ShieldCheck,
  Clock,
  BookOpen,
  Images,
  Calculator,
  Plus,
  Minus,
  CheckCircle2,
  Play,
  Film,
} from 'lucide-react';
import { GoogleDriveVideoPlayer, GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import { Modal } from '@/components/ui/Modal';
import { getStoredTrafficSource, trackEvent, trackBeginCheckout, trackPackageView, trackConsultationSubmit } from '@/lib/tracking';
import {
  parseArrayOrLines,
  extractPackageInclusions,
  isMockString,
} from '@/lib/package-features';
import type { PricingPackageData } from './LuxuryPricingSection';

function getSmallThumbnailUrl(url: string): string {
  if (!url) return '';
  if (url.includes('-sm.webp') || url.includes('-md.webp')) return url;
  if (url.endsWith('.webp')) {
    return url.replace(/\.webp$/, '-sm.webp');
  }
  return url;
}

export interface PackageDetailModalProps {
  packageData: PricingPackageData | null;
  isOpen: boolean;
  onClose: () => void;
}

export type ModalMediaItem =
  | { type: 'image'; id: string; url: string; indexInImages: number }
  | { type: 'video'; id: string; video: GoogleDriveVideoItem };

export function PackageDetailModal({
  packageData,
  isOpen,
  onClose,
}: PackageDetailModalProps) {
  const router = useRouter();
  const uniqueId = useId();
  const idPrefix = `booking-${uniqueId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  // Portal mount check for SSR safety
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Active Media, Image & Fullscreen Lightbox State
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [cinemaVideoModalOpen, setCinemaVideoModalOpen] = useState(false);

  // Reset active media when package or modal changes
  useEffect(() => {
    setActiveMediaIndex(0);
    setActiveImageIndex(0);
    setCinemaVideoModalOpen(false);
  }, [packageData?.id, isOpen]);

  // Form State
  const [formData, setFormData] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    weddingDate: '',
    notes: '',
    website_url: '',
    confirm_hp_field: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Interactive Package Add-ons & Custom Estimate Calculator State
  const [availableAddons, setAvailableAddons] = useState<Array<{
    id: string;
    name: string;
    description?: string | null;
    price: number;
    unit: string;
    allowQuantity: boolean;
  }>>([]);
  const [selectedAddonQuantities, setSelectedAddonQuantities] = useState<Record<string, number>>({});
  const [loadingAddons, setLoadingAddons] = useState(false);

  // Fetch active add-ons from API
  useEffect(() => {
    if (!isOpen) return;
    setLoadingAddons(true);
    fetch('/api/addons')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.addons)) {
          setAvailableAddons(data.addons);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingAddons(false));
  }, [isOpen]);

  // Reset form and track ViewContent when modal opens or package changes
  useEffect(() => {
    if (isOpen && packageData) {
      setActiveImageIndex(0);
      setIsLightboxOpen(false);
      setIsSuccess(false);
      setErrorMessage('');
      setSelectedAddonQuantities({});

      trackPackageView({
        id: packageData.id,
        name: packageData.name,
        price: packageData.price,
        category: packageData.category,
      });
    }
  }, [isOpen, packageData?.id]);

  // Selected add-ons list for consultation note
  const selectedAddonsList = useMemo(() => {
    return availableAddons
      .filter((addon) => (selectedAddonQuantities[addon.id] || 0) > 0)
      .map((addon) => {
        const qty = selectedAddonQuantities[addon.id] || 1;
        return {
          id: addon.id,
          name: addon.name,
          price: addon.price,
          unit: addon.unit,
          quantity: qty,
          total: addon.price * qty,
        };
      });
  }, [availableAddons, selectedAddonQuantities]);

  const handleToggleAddon = (addonId: string) => {
    setSelectedAddonQuantities((prev) => {
      const current = prev[addonId] || 0;
      if (current > 0) {
        const next = { ...prev };
        delete next[addonId];
        return next;
      }
      return { ...prev, [addonId]: 1 };
    });
  };

  const handleUpdateQuantity = (addonId: string, delta: number) => {
    setSelectedAddonQuantities((prev) => {
      const current = prev[addonId] || 0;
      const nextVal = current + delta;
      if (nextVal <= 0) {
        const next = { ...prev };
        delete next[addonId];
        return next;
      }
      return { ...prev, [addonId]: nextVal };
    });
  };

  // Parse demo images list
  const demoImagesList: string[] = useMemo(() => {
    if (!packageData) return [];
    let list: string[] = [];
    try {
      const parsed = JSON.parse(packageData.demoImages || '[]');
      list = (Array.isArray(parsed) ? parsed : []).filter(
        (u: string) => u && typeof u === 'string' && u.trim().length > 0
      );
    } catch {
      list = [];
    }
    if (list.length === 0 && packageData.coverImage && packageData.coverImage.trim()) {
      list = [packageData.coverImage.trim()];
    }
    return list;
  }, [packageData]);

  // Unified Media Items (Cover Image + Videos + Other Demo Images)
  const mediaItems = useMemo<ModalMediaItem[]>(() => {
    if (!packageData) return [];
    const items: ModalMediaItem[] = [];

    // 1. First image (Cover)
    if (demoImagesList.length > 0) {
      items.push({
        type: 'image',
        id: 'img-0',
        url: demoImagesList[0],
        indexInImages: 0,
      });
    }

    // 2. Google Drive Videos (inserted right after the first image so they are immediately visible in thumbnail row)
    const videos: GoogleDriveVideoItem[] = Array.isArray(packageData.videoLinks)
      ? packageData.videoLinks
      : [];
    videos.forEach((vid, idx) => {
      if (vid && vid.driveUrl && vid.driveUrl.trim()) {
        items.push({
          type: 'video',
          id: vid.id || `video-${idx}`,
          video: vid,
        });
      }
    });

    // 3. Remaining demo images
    for (let i = 1; i < demoImagesList.length; i++) {
      items.push({
        type: 'image',
        id: `img-${i}`,
        url: demoImagesList[i],
        indexInImages: i,
      });
    }

    return items;
  }, [packageData, demoImagesList]);

  const activeMedia = mediaItems[activeMediaIndex] || mediaItems[0] || null;
  const currentActiveImage = activeMedia?.type === 'image'
    ? activeMedia.url
    : (demoImagesList[activeImageIndex] || demoImagesList[0] || '');

  // 1. Điểm nhấn cốt lõi từ DB (highlightPoints) - hiển thị tại Khối 1
  const coreHighlightsList: string[] = useMemo(() => {
    if (!packageData) return [];
    if (Array.isArray(packageData.coreHighlights) && packageData.coreHighlights.length > 0) {
      return packageData.coreHighlights.filter((s) => !isMockString(s));
    }
    if (Array.isArray(packageData.highlights) && packageData.highlights.length > 0) {
      return packageData.highlights.filter((s) => !isMockString(s));
    }
    return parseArrayOrLines(packageData.highlightPoints);
  }, [packageData]);

  // 2. Toàn bộ 100% quyền lợi chi tiết từ DB (inclusions) - hiển thị tại Khối 2
  const fullInclusionsList: string[] = useMemo(() => {
    if (!packageData) return [];
    return extractPackageInclusions(packageData);
  }, [packageData]);

  // Keyboard navigation & ESC close for Fullscreen Lightbox & Cinema Video Modal
  useEffect(() => {
    if (!isLightboxOpen && !cinemaVideoModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (cinemaVideoModalOpen) {
          setCinemaVideoModalOpen(false);
        } else if (isLightboxOpen) {
          setIsLightboxOpen(false);
        }
      } else if (isLightboxOpen) {
        if (e.key === 'ArrowLeft') {
          setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : demoImagesList.length - 1));
        } else if (e.key === 'ArrowRight') {
          setActiveImageIndex((prev) => (prev < demoImagesList.length - 1 ? prev + 1 : 0));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, cinemaVideoModalOpen, demoImagesList.length]);

  if (!packageData) return null;

  // Form Submit Handler -> POST /api/leads -> Tư Vấn Gói Dịch Vụ Thiết Kế Riêng
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const traffic = getStoredTrafficSource();
      const notesContent = [
        formData.notes?.trim() ? `Ghi chú: ${formData.notes.trim()}` : null,
        selectedAddonsList.length > 0
          ? `Dịch vụ thêm quan tâm: ${selectedAddonsList.map((a) => `${a.name}${a.quantity > 1 ? ` (x${a.quantity})` : ''}`).join(', ')}`
          : null,
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: formData.customerName.trim(),
          customerName: formData.customerName.trim(),
          phone: formData.customerPhone.trim(),
          customerPhone: formData.customerPhone.trim(),
          email: formData.customerEmail.trim(),
          customerEmail: formData.customerEmail.trim(),
          weddingDate: formData.weddingDate.trim(),
          packageInterested: packageData.name,
          expectedPackage: packageData.name,
          notes: notesContent,
          _hp_website: formData.website_url,
          confirm_hp_field: formData.confirm_hp_field,
          ...traffic,
          sourceUrl: typeof window !== 'undefined' ? window.location.href : '',
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Có lỗi xảy ra khi gửi yêu cầu tư vấn. Vui lòng thử lại.');
      }

      // Track consultation lead event
      trackConsultationSubmit({
        leadId: data.lead?.id || 'lead_' + Date.now(),
        fullName: formData.customerName.trim(),
        phone: formData.customerPhone.trim(),
        email: formData.customerEmail.trim(),
        package: packageData.name,
      });

      setIsSuccess(true);
    } catch (err: any) {
      console.error('[PACKAGE_CONSULTATION_ERROR]:', err);
      setErrorMessage(err.message || 'Không thể gửi yêu cầu tư vấn. Vui lòng thử lại hoặc gọi Hotline.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={packageData.name}
        subtitle={
          packageData.subtitle?.trim() &&
          !packageData.subtitle.includes('Lưu giữ khoảnh khắc vĩnh cửu')
            ? packageData.subtitle.trim()
            : undefined
        }
        maxWidth="max-w-4xl"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* CỘT TRÁI: KHUNG XEM ẢNH/VIDEO TRỌN VẸN (KHÔNG BỊ CẮT) + TỐI ƯU TỐC ĐỘ */}
          <div className="lg:col-span-6 space-y-4">
            {activeMedia?.type === 'video' ? (
              <div className="w-full space-y-0 group">
                {/* 1. Khung phát video chuẩn aspect-video */}
                <GoogleDriveVideoPlayer
                  video={activeMedia.video}
                  autoMountOnScroll={false}
                  autoPlay={true}
                  coverImage={packageData.coverImage}
                  roundedClass="rounded-t-2xl"
                  className="w-full border-b-0"
                />

                {/* 2. Cinema Action Bar gắn liền sát đáy video */}
                <div className="rounded-b-2xl bg-[#1C1917] border border-t border-[#C5A059]/25 border-stone-800/80 px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-md">
                  {/* Left: Film Icon + Video Title + HD Badge */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-5 h-5 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/40 flex items-center justify-center text-[#E5C585] shrink-0">
                      <Film className="w-3 h-3" />
                    </div>
                    <span className="text-xs font-medium text-stone-200 truncate">
                      {activeMedia.video.title || 'Thước Phim Mẫu Của Gói'}
                    </span>
                    <span className="shrink-0 text-[9px] font-mono font-bold text-[#E5C585] bg-[#C5A059]/15 border border-[#C5A059]/30 px-1.5 py-0.5 rounded">
                      HD 1080P
                    </span>
                  </div>

                  {/* Right: Phóng To & Tua Phim Button */}
                  <button
                    type="button"
                    onClick={() => setCinemaVideoModalOpen(true)}
                    className="bg-[#C5A059] hover:bg-[#D4B26A] text-[#1C1917] text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1.5 transition-all shadow-sm cursor-pointer shrink-0 select-none active:scale-95"
                    title="Mở rạp chiếu phim để tua và chọn độ phân giải full HD"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Phóng To &amp; Tua Phim</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative group rounded-2xl overflow-hidden bg-[#F5F2EB] border border-amber-900/10 shadow-xs flex items-center justify-center min-h-[360px] sm:min-h-[440px] max-h-[500px]">
                {currentActiveImage ? (
                  <>
                    <button
                      type="button"
                      aria-label={`Xem ảnh phóng to toàn màn hình gói ${packageData.name}`}
                      className="relative w-full h-[360px] sm:h-[440px] flex items-center justify-center p-3 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A880] focus-visible:ring-offset-2 rounded-xl border-none bg-transparent"
                      onClick={() => {
                        if (activeMedia?.type === 'image') {
                          setActiveImageIndex(activeMedia.indexInImages);
                        }
                        setIsLightboxOpen(true);
                      }}
                    >
                      <img
                        src={currentActiveImage}
                        alt={packageData.name}
                        className="max-w-full max-h-full object-contain drop-shadow-sm select-none transition-transform duration-200 group-hover:scale-[1.01]"
                        loading="eager"
                      />
                    </button>

                    {/* Nút phóng to toàn màn hình với z-index cao & pointer-events-auto */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (activeMedia?.type === 'image') {
                          setActiveImageIndex(activeMedia.indexInImages);
                        }
                        setIsLightboxOpen(true);
                      }}
                      className="absolute bottom-3 right-3 z-20 px-3.5 py-1.5 rounded-full bg-black/70 hover:bg-black/90 text-white text-xs font-medium backdrop-blur-md transition-all flex items-center gap-1.5 shadow-md cursor-pointer pointer-events-auto select-none"
                      title="Xem trọn vẹn toàn màn hình"
                      aria-label="Xem trọn vẹn toàn màn hình"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-amber-200" />
                      <span>Xem Trọn Vẹn</span>
                    </button>
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
                    <Sparkles className="w-8 h-8 text-stone-300" />
                  </div>
                )}
              </div>
            )}

            {/* Thumbnail Row - Instant Switching giữa Video và Ảnh */}
            {mediaItems.length > 1 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-stone-500 font-light px-0.5">
                  <span className="font-mono text-[10px] tracking-wider uppercase text-amber-800">
                    Bộ Ảnh &amp; Phim Demo ({mediaItems.length} mục)
                  </span>
                  {packageData.galleryLayout && (
                    <span className="text-[10px] bg-amber-100/70 text-amber-900 px-2 py-0.5 rounded-full font-medium">
                      {packageData.galleryLayout === 'magazine-grid'
                        ? 'Lưới Tạp Chí 3 Cột'
                        : packageData.galleryLayout === 'cinematic-showcase'
                        ? 'Trình Diễn Điện Ảnh'
                        : 'Editorial Bất Đối Xứng'}
                    </span>
                  )}
                </div>
                <div
                  className={`pb-2 pt-1 no-scrollbar ${
                    packageData.galleryLayout === 'magazine-grid'
                      ? 'grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto pr-1'
                      : packageData.galleryLayout === 'cinematic-showcase'
                      ? 'flex items-center gap-2.5 overflow-x-auto'
                      : 'flex items-center gap-2.5 overflow-x-auto'
                  }`}
                >
                {mediaItems.map((item, i) => {
                  const isSelected = activeMediaIndex === i;
                  if (item.type === 'video') {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveMediaIndex(i)}
                        aria-label={`Xem video demo ${item.video.title || i + 1} của gói ${packageData.name}`}
                        className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer flex flex-col items-center justify-center p-1.5 bg-[#1C1917] group ${
                          isSelected
                            ? 'border-amber-500 ring-2 ring-amber-400/50 scale-105 shadow-md'
                            : 'border-stone-700 opacity-80 hover:opacity-100 hover:border-amber-400'
                        }`}
                      >
                        {packageData.coverImage && (
                          <img
                            src={getSmallThumbnailUrl(packageData.coverImage)}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover opacity-20 filter blur-2xs pointer-events-none"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/60 pointer-events-none" />

                        <div className="relative z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/15 border border-white/30 flex items-center justify-center group-hover:scale-110 group-hover:bg-[#C5A880] group-hover:border-[#C5A880] transition-all shadow-sm">
                          <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white fill-white translate-x-0.5" />
                        </div>

                        <span className="relative z-10 mt-1 text-[9px] font-mono font-bold uppercase tracking-wider text-amber-300 bg-amber-950/80 px-1.5 py-0.2 rounded border border-amber-500/40">
                          VIDEO
                        </span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveMediaIndex(i);
                        setActiveImageIndex(item.indexInImages);
                      }}
                      aria-label={`Xem ảnh demo ${item.indexInImages + 1} của gói ${packageData.name}`}
                      className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer bg-[#F5F2EB] ${
                        isSelected
                          ? 'border-amber-700 ring-2 ring-amber-400/40 scale-105 shadow-md'
                          : 'border-stone-200 opacity-60 hover:opacity-100 hover:border-amber-400'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={`Thumbnail ${item.indexInImages + 1}`}
                        className="w-full h-full object-cover select-none"
                        loading="lazy"
                      />
                    </button>
                  );
                })}
              </div>
              </div>
            )}

            {/* KHỐI ALBUM THỰC TẾ & CẨM NANG THAM KHẢO CHO GÓI NÀY (CỘT TRÁI) */}
            {(() => {
              const linkedAlbums = Array.isArray(packageData.albums) ? packageData.albums : [];
              const linkedBlogs = Array.isArray(packageData.blogPosts) ? packageData.blogPosts : [];
              const hasLinkedContent = linkedAlbums.length > 0 || linkedBlogs.length > 0;

              if (!hasLinkedContent) return null;

              return (
                <div className="pt-2 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#7A6243]">
                      <Sparkles className="w-4 h-4 text-[#C5A880] shrink-0" />
                      <span>ALBUM THỰC TẾ & CẨM NANG THAM KHẢO:</span>
                    </div>
                    <span className="text-[11px] text-stone-500 font-light">
                      {linkedAlbums.length + linkedBlogs.length} mục
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1 custom-scrollbar">
                    {/* Danh sách Album thực tế */}
                    {linkedAlbums.map((album) => {
                      const albumThumb = album.coverImage ? getSmallThumbnailUrl(album.coverImage) : '';
                      return (
                        <a
                          key={`album-${album.id || album.slug}`}
                          href={`/bo-suu-tap/${album.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center gap-3 p-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F5EFE6] border border-[#E8E0D5] hover:border-[#C5A880]/60 transition-all duration-200 shadow-2xs block"
                          title={album.title}
                        >
                          {/* Thumbnail nhỏ 72x56px */}
                          <div className="relative w-[72px] h-[56px] shrink-0 rounded-lg overflow-hidden bg-stone-200 border border-stone-200/60">
                            {albumThumb ? (
                              <img
                                src={albumThumb}
                                alt={album.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 select-none"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
                                <Images className="w-4 h-4 text-stone-300" />
                              </div>
                            )}
                          </div>

                          {/* Tiêu đề & Tag phân loại */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                <Images className="w-2.5 h-2.5" />
                                Album Ảnh Cưới
                              </span>
                              {album.concept && (
                                <span className="text-[10px] text-stone-500 truncate">
                                  {album.concept}
                                </span>
                              )}
                            </div>
                            <h4 className="text-xs font-medium text-charcoal-900 group-hover:text-[#855328] transition-colors line-clamp-2 leading-snug">
                              {album.title}
                            </h4>
                            <div className="flex items-center gap-2 mt-1 text-[11px] text-stone-500 font-light">
                              {album.location ? <span>{album.location} •</span> : null}
                              <span className="text-[#9A6436] font-medium group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-0.5">
                                Xem trọn bộ album <ArrowRight className="w-3 h-3 inline" />
                              </span>
                            </div>
                          </div>
                        </a>
                      );
                    })}

                    {/* Danh sách Cẩm nang & Kinh nghiệm */}
                    {linkedBlogs.map((post) => {
                      const postThumb = post.coverImage ? getSmallThumbnailUrl(post.coverImage) : '';
                      return (
                        <a
                          key={`post-${post.id || post.slug}`}
                          href={`/blog/${post.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex items-center gap-3 p-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F5EFE6] border border-[#E8E0D5] hover:border-[#C5A880]/60 transition-all duration-200 shadow-2xs block"
                          title={post.title}
                        >
                          {/* Thumbnail nhỏ 72x56px */}
                          <div className="relative w-[72px] h-[56px] shrink-0 rounded-lg overflow-hidden bg-stone-200 border border-stone-200/60">
                            {postThumb ? (
                              <img
                                src={postThumb}
                                alt={post.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 select-none"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-stone-100 text-stone-400">
                                <BookOpen className="w-4 h-4 text-stone-300" />
                              </div>
                            )}
                          </div>

                          {/* Tiêu đề & Tag phân loại */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-700 bg-stone-200/80 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                <BookOpen className="w-2.5 h-2.5 text-[#C5A880]" />
                                Cẩm Nang Cưới
                              </span>
                            </div>
                            <h4 className="text-xs font-medium text-charcoal-900 group-hover:text-[#855328] transition-colors line-clamp-2 leading-snug">
                              {post.title}
                            </h4>
                            <div className="flex items-center gap-2 mt-1 text-[11px] text-stone-500 font-light">
                              {post.readingMinutes ? <span>{post.readingMinutes} phút đọc •</span> : null}
                              <span className="text-[#9A6436] font-medium group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-0.5">
                                Đọc bài viết <ArrowRight className="w-3 h-3 inline" />
                              </span>
                            </div>
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

          </div>

          {/* CỘT PHẢI: QUYỀN LỢI & FORM ĐẶT MUA / THANH TOÁN VIETQR */}
          <div className="lg:col-span-6 space-y-6">
            {/* Bespoke Pricing Box */}
            <div className="p-4 sm:p-5 bg-[#FAF8F5] rounded-2xl border border-[#E8E2D9] shadow-sm">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#8C6D46] font-semibold">
                GÓI DỊCH VỤ THIẾT KẾ RIÊNG
              </p>
              <h4 className="font-serif text-2xl sm:text-[26px] font-medium text-[#1C1917] mt-1 leading-snug">
                Liên hệ để biết thêm chi tiết
              </h4>
              <p className="text-xs text-[#6B635B] mt-1 font-light leading-relaxed">
                Tùy chỉnh linh hoạt theo ngân sách &amp; concept của hai bạn
              </p>
            </div>

            {/* KHỐI 1: ĐIỂM NHẤN CỐT LÕI TRỌN GÓI (Chỉ render khi có dữ liệu thật từ highlightPoints) */}
            {coreHighlightsList.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-amber-300/60 shadow-2xs space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-amber-900">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>ĐIỂM NHẤN CỐT LÕI TRỌN GÓI:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {coreHighlightsList.map((item: string, idx: number) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-white/90 border border-amber-200/60 text-xs shadow-2xs"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />
                      <span className="font-medium text-stone-900 leading-snug">{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* KHỐI 2: CHI TIẾT 100% QUYỀN LỢI & SẢN PHẨM BÀN GIAO */}
            {fullInclusionsList.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-[#7A6243]">
                  <ShieldCheck className="w-4 h-4 text-[#C5A880] shrink-0" />
                  <span>CHI TIẾT 100% QUYỀN LỢI & SẢN PHẨM BÀN GIAO:</span>
                </div>
                <ul className="space-y-2 text-sm text-[#4A4036] max-h-[260px] overflow-y-auto pr-2 custom-scrollbar">
                  {fullInclusionsList.map((item: string, idx: number) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs text-[#4A4036] font-light leading-relaxed"
                    >
                      <span aria-hidden="true" className="text-[#C5A880] font-semibold shrink-0 leading-5">
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* KHỐI 3: THỜI GIAN & CAM KẾT BÀN GIAO FILE */}
            {(() => {
              const text = (packageData.deliveryProcess || packageData.deliverables)?.trim();
              if (!text || text.includes('Minimalism 25x35')) return null;
              return (
                <div className="p-3.5 bg-[#F9F7F4] rounded-xl text-xs text-[#7A6E64] border border-[#EAE5D9] leading-relaxed space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-[#4A4036] uppercase tracking-wider text-[11px]">
                    <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>THỜI GIAN & CAM KẾT BÀN GIAO FILE:</span>
                  </div>
                  <p className="text-charcoal-700 pl-5">{text}</p>
                </div>
              );
            })()}

            {/* KHỐI TÙY CHỌN DỊCH VỤ ADD-ONS & TỰ TÍNH DỰ TOÁN CHI PHÍ */}
            {availableAddons.length > 0 && (
              <div className="p-4 rounded-2xl bg-[#FBF9F5] border border-[#E8E0D5] space-y-3.5 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-charcoal-900">
                    <Calculator className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>TÙY CHỈNH THÊM DỊCH VỤ (ADD-ONS):</span>
                  </div>
                  <span className="text-[11px] text-stone-600 font-light">
                    Tùy chọn thêm
                  </span>
                </div>

                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 custom-scrollbar">
                  {availableAddons.map((addon) => {
                    const isSelected = (selectedAddonQuantities[addon.id] || 0) > 0;
                    const qty = selectedAddonQuantities[addon.id] || 1;

                    return (
                      <div
                        key={addon.id}
                        className={`p-3 rounded-xl border transition-all text-xs flex items-start justify-between gap-3 ${
                          isSelected
                            ? 'bg-white border-amber-400/80 shadow-2xs'
                            : 'bg-white/60 border-stone-200/80 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            id={`addon-${addon.id}`}
                            checked={isSelected}
                            onChange={() => handleToggleAddon(addon.id)}
                            className="mt-0.5 rounded border-stone-300 text-amber-700 focus:ring-amber-500 cursor-pointer"
                          />
                          <label htmlFor={`addon-${addon.id}`} className="cursor-pointer select-none">
                            <span className="font-medium text-stone-900 block leading-tight">
                              {addon.name}
                            </span>
                            {addon.description && (
                              <span className="text-[11px] text-stone-600 font-light block mt-0.5 leading-snug">
                                {addon.description}
                              </span>
                            )}
                            <span className="text-[#8C6D46] font-medium text-[11px] mt-0.5 block">
                              Dịch vụ bổ trợ theo yêu cầu
                            </span>
                          </label>
                        </div>

                        {isSelected && addon.allowQuantity && (
                          <div className="flex items-center gap-1.5 shrink-0 bg-stone-100 px-2 py-1 rounded-lg border border-stone-200">
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(addon.id, -1)}
                              className="p-1 hover:bg-stone-200 rounded text-stone-700 transition-colors cursor-pointer"
                              aria-label={`Giảm số lượng ${addon.name}`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="font-mono text-xs font-semibold px-1 text-stone-900 min-w-[16px] text-center">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQuantity(addon.id, 1)}
                              className="p-1 hover:bg-stone-200 rounded text-stone-700 transition-colors cursor-pointer"
                              aria-label={`Tăng số lượng ${addon.name}`}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {selectedAddonsList.length > 0 && (
                  <div className="pt-2.5 border-t border-stone-200/80">
                    <p className="text-xs text-[#8C6D46] font-medium">
                      Đã chọn {selectedAddonsList.length} dịch vụ thêm để nhận báo giá &amp; tư vấn chi tiết cùng gói chụp.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* FORM ĐĂNG KÝ TƯ VẤN & ĐẶT LỊCH */}
            <div className="pt-2 border-t border-stone-200">
              <div className="flex items-center justify-between mb-3">
                <p className="font-serif text-sm font-medium text-charcoal-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-700" />
                  <span>Đăng Ký Tư Vấn &amp; Đặt Lịch Chụp:</span>
                </p>
                <span className="text-[11px] text-amber-800 font-medium bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200/80">
                  Tư Vấn Miễn Phí
                </span>
              </div>

              {isSuccess ? (
                <div className="p-5 rounded-2xl bg-amber-50/80 border border-amber-300 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-amber-600 text-white flex items-center justify-center mx-auto shadow-sm">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h5 className="font-serif text-lg font-medium text-stone-900">
                    Gửi Yêu Cầu Tư Vấn Thành Công!
                  </h5>
                  <p className="text-xs text-stone-600 leading-relaxed max-w-sm mx-auto">
                    Cảm ơn hai bạn! Plus Moments đã nhận được thông tin đăng ký tư vấn cho gói <strong>{packageData.name}</strong>. Ekip sẽ liên hệ lại với hai bạn trong ít phút qua số điện thoại/Zalo để gửi bảng concept và tư vấn chi tiết.
                  </p>
                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                    <a
                      href={`https://zalo.me/0901577993?text=${encodeURIComponent(`Xin chào Plus Moments, mình vừa gửi yêu cầu tư vấn gói ${packageData.name}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0068FF] hover:bg-[#0054cc] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-sm"
                    >
                      <span>Nhắn Zalo Ngay (0901 577 993)</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSuccess(false);
                        onClose();
                      }}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition-all cursor-pointer"
                    >
                      Đóng cửa sổ
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {errorMessage && (
                    <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                      {errorMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${idPrefix}-name`} className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                        Họ Tên Dâu & Rể <span className="text-luxury-600">*</span>
                      </label>
                      <input
                        id={`${idPrefix}-name`}
                        name="customerName"
                        type="text"
                        required
                        aria-label="Họ Tên Dâu & Rể"
                        value={formData.customerName}
                        onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
                      />
                    </div>

                    <div>
                      <label htmlFor={`${idPrefix}-phone`} className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                        Số Điện Thoại <span className="text-luxury-600">*</span>
                      </label>
                      <input
                        id={`${idPrefix}-phone`}
                        name="customerPhone"
                        type="tel"
                        required
                        aria-label="Số Điện Thoại"
                        value={formData.customerPhone}
                        onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${idPrefix}-email`} className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                        Email Nhận Bản Tư Vấn
                      </label>
                      <input
                        id={`${idPrefix}-email`}
                        name="customerEmail"
                        type="email"
                        aria-label="Email Nhận Bản Tư Vấn"
                        value={formData.customerEmail}
                        onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-mono"
                      />
                    </div>

                    <div>
                      <label htmlFor={`${idPrefix}-weddingDate`} className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                        Ngày Dự Kiến Cưới / Chụp
                      </label>
                      <input
                        id={`${idPrefix}-weddingDate`}
                        name="weddingDate"
                        type="text"
                        aria-label="Ngày Dự Kiến Cưới hoặc Chụp"
                        value={formData.weddingDate}
                        onChange={(e) => setFormData({ ...formData, weddingDate: e.target.value })}
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor={`${idPrefix}-notes`} className="block text-xs uppercase tracking-wider text-charcoal-600 mb-1 font-medium">
                      Ghi Chú Hoặc Mong Muốn Riêng
                    </label>
                    <textarea
                      id={`${idPrefix}-notes`}
                      name="notes"
                      rows={2}
                      aria-label="Ghi Chú Hoặc Mong Muốn Riêng"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      className="w-full px-3.5 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-luxury-400 leading-relaxed"
                    />
                  </div>

                  {/* Honeypot Anti-Spam Fields (Hidden from humans) */}
                  <div className="hidden" aria-hidden="true">
                    <input
                      type="text"
                      name="website_url"
                      tabIndex={-1}
                      autoComplete="off"
                      value={formData.website_url}
                      onChange={(e) => setFormData({ ...formData, website_url: e.target.value })}
                    />
                    <input
                      type="text"
                      name="confirm_hp_field"
                      tabIndex={-1}
                      autoComplete="off"
                      value={formData.confirm_hp_field}
                      onChange={(e) => setFormData({ ...formData, confirm_hp_field: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3.5 px-6 rounded-xl bg-[#2E2824] hover:bg-[#1A1614] active:scale-[0.98] text-white text-xs font-semibold uppercase tracking-wider shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                          <span>Đang Gửi Yêu Cầu Tư Vấn...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 text-amber-300" />
                          <span>GỬI YÊU CẦU TƯ VẤN GÓI NÀY</span>
                          <ArrowRight className="w-4 h-4 text-amber-300" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-center gap-4 pt-1">
                      <a
                        href="https://zalo.me/0901577993"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-stone-700 hover:text-amber-800 font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Zalo tư vấn nhanh: <strong>0901 577 993</strong></span>
                      </a>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </Modal>

      {/* REACT PORTAL FULLSCREEN LIGHTBOX VIEWER (Directly into document.body) */}
      {mounted &&
        isLightboxOpen &&
        currentActiveImage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 select-none animate-fadeIn"
            onClick={() => setIsLightboxOpen(false)}
          >
            {/* Top Bar: Title, Counter & Close Button */}
            <div
              className="w-full flex items-center justify-between text-white/90 z-[100000] px-2 sm:px-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase tracking-wider font-semibold px-2.5 py-1 bg-white/10 rounded-full text-amber-200 font-mono">
                  {activeImageIndex + 1} / {demoImagesList.length}
                </span>
                <p className="font-serif text-sm sm:text-base font-light text-white truncate max-w-[200px] sm:max-w-md">
                  {packageData.name}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-all cursor-pointer flex items-center gap-2 text-xs font-medium border border-white/20"
                aria-label="Đóng xem toàn màn hình (ESC)"
              >
                <span className="hidden sm:inline text-stone-300">Đóng (ESC)</span>
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            {/* Center: Fullscreen High-Res Image with Navigation */}
            <div
              className="relative flex-1 w-full max-w-6xl mx-auto flex items-center justify-center my-auto p-2"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Prev Button */}
              {demoImagesList.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((prev) => (prev > 0 ? prev - 1 : demoImagesList.length - 1));
                  }}
                  className="absolute left-1 sm:left-4 z-[100001] p-3 sm:p-3.5 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 backdrop-blur-sm transition-all hover:scale-110 cursor-pointer shadow-2xl active:scale-95"
                  aria-label="Ảnh trước (Mũi tên trái)"
                >
                  <ChevronLeft className="w-6 h-6 sm:w-7 sm:h-7" />
                </button>
              )}

              {/* Main Image with zero lag */}
              <img
                src={currentActiveImage}
                alt={`${packageData.name} - Full Preview`}
                className="max-w-full max-h-[80vh] object-contain drop-shadow-2xl transition-all duration-150 select-none rounded-md"
                onClick={(e) => e.stopPropagation()}
                loading="eager"
              />

              {/* Next Button */}
              {demoImagesList.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveImageIndex((prev) => (prev < demoImagesList.length - 1 ? prev + 1 : 0));
                  }}
                  className="absolute right-1 sm:right-4 z-[100001] p-3 sm:p-3.5 rounded-full bg-black/60 hover:bg-black/90 text-white border border-white/20 backdrop-blur-sm transition-all hover:scale-110 cursor-pointer shadow-2xl active:scale-95"
                  aria-label="Ảnh tiếp theo (Mũi tên phải)"
                >
                  <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7" />
                </button>
              )}
            </div>

            {/* Bottom Thumbnails Strip */}
            {demoImagesList.length > 1 && (
              <div
                className="w-full max-w-3xl mx-auto flex items-center justify-center gap-2 sm:gap-2.5 overflow-x-auto py-2 z-[100000] px-4 no-scrollbar"
                onClick={(e) => e.stopPropagation()}
              >
                {demoImagesList.map((imgUrl, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveImageIndex(i)}
                    aria-label={`Chuyển đến ảnh phóng to ${i + 1}`}
                    className={`relative w-12 h-12 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                      activeImageIndex === i
                        ? 'border-amber-400 ring-2 ring-amber-300 scale-105 shadow-xl'
                        : 'border-white/20 opacity-50 hover:opacity-100 hover:border-white/60'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`Thumbnail ${i + 1}`}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body
        )}

      {/* CINEMA VIDEO LIGHTBOX MODAL */}
      {cinemaVideoModalOpen && activeMedia?.type === 'video' && mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[100000] bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 md:p-8 animate-fade-in"
            onClick={() => setCinemaVideoModalOpen(false)}
          >
            {/* Header Bar */}
            <div
              className="w-full max-w-5xl flex items-center justify-between pb-3 sm:pb-4 text-white z-[100002]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <span className="w-2 h-2 rounded-full bg-[#E5C585] shadow-[0_0_8px_#E5C585] shrink-0 animate-pulse" />
                <span className="font-serif text-sm sm:text-base text-stone-100 font-medium truncate">
                  {activeMedia.video.title || `${packageData.name} — Thước Phim Kỷ Niệm`}
                </span>
                <span className="hidden sm:inline-block shrink-0 text-[10px] font-mono font-bold text-[#E5C585] bg-[#C5A059]/20 border border-[#C5A059]/40 px-2 py-0.5 rounded-full">
                  HD 1080P Cinema
                </span>
              </div>

              <button
                type="button"
                onClick={() => setCinemaVideoModalOpen(false)}
                className="p-2 sm:p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-stone-300 hover:text-white transition-all cursor-pointer backdrop-blur-md border border-white/20 flex items-center gap-1.5 text-xs select-none shrink-0"
                title="Đóng chế độ rạp chiếu phim (Esc)"
                aria-label="Đóng rạp chiếu phim"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="hidden sm:inline font-mono text-[11px]">Đóng (Esc)</span>
              </button>
            </div>

            {/* Cinema Player Container */}
            <div
              className="w-full max-w-5xl aspect-video rounded-2xl overflow-hidden shadow-2xl border border-stone-800 bg-black relative"
              onClick={(e) => e.stopPropagation()}
            >
              <GoogleDriveVideoPlayer
                video={activeMedia.video}
                autoMountOnScroll={false}
                autoPlay={true}
                coverImage={packageData.coverImage}
                className="w-full h-full rounded-2xl"
              />
            </div>

            {/* Bottom Hint */}
            <p
              className="text-[11px] text-stone-400 mt-3 font-light text-center select-none"
              onClick={(e) => e.stopPropagation()}
            >
              Ở chế độ toàn cảnh, bạn có thể dễ dàng tua video, đổi chất lượng HD và chỉnh âm lượng trên thanh công cụ phía dưới.
            </p>
          </div>,
          document.body
        )}
    </>
  );
}

export default PackageDetailModal;
