'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Aperture,
  ExternalLink,
  Heart,
  Loader2,
  MessageCircle,
  Pin,
  RefreshCw,
  Send,
  Share2,
  CheckCircle2,
  AlertTriangle,
  Rocket,
  FileText,
  Trash2,
  X,
} from 'lucide-react';

export interface FanpagePostItem {
  postId: string;
  message: string;
  excerpt: string;
  createdTime: string | null;
  fullPicture: string | null;
  permalinkUrl: string;
  isPopular: boolean;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
}

interface GeneratedCorePhoto {
  id: string;
  url: string;
  name: string;
  folderName: string;
  aestheticScore: number;
  isAdWorthy: boolean;
  shotRole: string | null;
}

interface AdsFanpageCoreStudioProps {
  selectedObjectStoryId: string | null;
  onSelectPostForAd: (post: {
    postId: string;
    caption: string;
    imageUrls: string[];
    permalinkUrl?: string;
  }) => void;
}

function formatDateVn(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

export default function AdsFanpageCoreStudio({
  selectedObjectStoryId,
  onSelectPostForAd,
}: AdsFanpageCoreStudioProps) {
  // Section 1: Core Flagship Post Creator
  const [direction, setDirection] = useState('');
  const [generatingCore, setGeneratingCore] = useState(false);
  const [publishingCore, setPublishingCore] = useState(false);
  const [coreCaption, setCoreCaption] = useState('');
  const [coreAlbumKey, setCoreAlbumKey] = useState('');
  const [coreAlbumName, setCoreAlbumName] = useState('');
  const [lastHookStyleId, setLastHookStyleId] = useState('');
  const [corePhotos, setCorePhotos] = useState<GeneratedCorePhoto[]>([]);
  const [rejectedPhotoIds, setRejectedPhotoIds] = useState<string[]>([]);
  const [swappingPhotoId, setSwappingPhotoId] = useState<string | null>(null);
  const [publishedCoreResult, setPublishedCoreResult] = useState<{
    postId: string;
    permalinkUrl: string;
    pinned: boolean;
    pinNote: string;
  } | null>(null);

  // Section 2: Fanpage Live Posts Inspector & Delete State
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [pagePosts, setPagePosts] = useState<FanpagePostItem[]>([]);
  const [postsError, setPostsError] = useState('');
  const [selectedDeleteIds, setSelectedDeleteIds] = useState<string[]>([]);
  const [confirmDeletePosts, setConfirmDeletePosts] = useState<FanpagePostItem[] | null>(null);
  const [deletingPosts, setDeletingPosts] = useState(false);
  const [deleteReport, setDeleteReport] = useState<{
    message: string;
    failedItems: Array<{ postId: string; reason: string; permalinkUrl: string }>;
  } | null>(null);
  const [coreNotice, setCoreNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadFanpagePosts = useCallback(async () => {
    setLoadingPosts(true);
    setPostsError('');
    try {
      const res = await fetch('/api/admin/ads-copilot/page-posts', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tải danh sách bài viết Fanpage.');
      }
      setPagePosts(data.posts || []);
    } catch (err: any) {
      setPostsError(err?.message || 'Lỗi tải danh sách bài viết Fanpage.');
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  useEffect(() => {
    loadFanpagePosts();
  }, [loadFanpagePosts]);

  const toggleDeleteSelection = (postId: string) => {
    setSelectedDeleteIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeletePosts || confirmDeletePosts.length === 0) return;
    setDeletingPosts(true);
    setDeleteReport(null);
    setPostsError('');
    try {
      const permalinkMap: Record<string, string> = {};
      for (const p of confirmDeletePosts) {
        permalinkMap[p.postId] = p.permalinkUrl;
      }
      const res = await fetch('/api/admin/ads-copilot/page-posts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postIds: confirmDeletePosts.map((p) => p.postId),
          permalinkMap,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể xóa bài viết trên Fanpage.');
      }

      const deletedSet = new Set<string>(data.deletedIds || []);
      if (deletedSet.size > 0) {
        setPagePosts((prev) => prev.filter((p) => !deletedSet.has(p.postId)));
        setSelectedDeleteIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      }

      setDeleteReport({
        message: data.message || `Đã xóa ${deletedSet.size} bài viết.`,
        failedItems: Array.isArray(data.failedItems) ? data.failedItems : [],
      });
      setConfirmDeletePosts(null);
    } catch (err: any) {
      setPostsError(err?.message || 'Lỗi khi xóa bài viết Fanpage.');
      setConfirmDeletePosts(null);
    } finally {
      setDeletingPosts(false);
    }
  };

  const handleGenerateCorePost = async () => {
    setGeneratingCore(true);
    setCoreNotice(null);
    setPublishedCoreResult(null);
    try {
      const res = await fetch('/api/admin/ads-copilot/core-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          direction,
          lastHookStyleId: lastHookStyleId || undefined,
          excludeAlbumKeys: coreAlbumKey ? [coreAlbumKey] : [],
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tạo Bài Viết Đinh.');
      }
      setCoreCaption(data.caption || '');
      setCoreAlbumKey(data.albumKey || '');
      setCoreAlbumName(data.albumName || '');
      setLastHookStyleId(data.hookStyleId || '');
      setCorePhotos(data.photos || []);
      setRejectedPhotoIds([]);
      setCoreNotice({
        type: 'success',
        text: `PlusMoments AI đã tuyển chọn ${data.photos?.length || 0} ảnh khác góc từ bộ "${data.albumName}"${data.hookStyleLabel ? ` • Kiểu mở bài: ${data.hookStyleLabel}` : ''}!`,
      });
    } catch (err: any) {
      setCoreNotice({ type: 'error', text: err?.message || 'Lỗi tạo Bài Viết Đinh.' });
    } finally {
      setGeneratingCore(false);
    }
  };

  const handleSwapSinglePhoto = async (photoId: string) => {
    if (!coreAlbumKey || swappingPhotoId) return;
    setSwappingPhotoId(photoId);
    setCoreNotice(null);
    try {
      const keepPhotoIds = corePhotos.filter((p) => p.id !== photoId).map((p) => p.id);
      const nextRejected = Array.from(new Set([...rejectedPhotoIds, photoId]));
      const res = await fetch('/api/admin/ads-copilot/core-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'swap_photo',
          albumKey: coreAlbumKey,
          keepPhotoIds,
          excludePhotoIds: nextRejected,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.photo) {
        throw new Error(data.error || 'Không thể đổi ảnh trong bộ này.');
      }
      setRejectedPhotoIds(nextRejected);
      setCorePhotos((prev) => prev.map((p) => (p.id === photoId ? data.photo : p)));
    } catch (err: any) {
      setCoreNotice({ type: 'error', text: err?.message || 'Lỗi đổi ảnh.' });
    } finally {
      setSwappingPhotoId(null);
    }
  };

  const handleRemoveSinglePhoto = (photoId: string) => {
    setRejectedPhotoIds((prev) => Array.from(new Set([...prev, photoId])));
    setCorePhotos((prev) => prev.filter((p) => p.id !== photoId));
  };

  const handlePublishCorePost = async () => {
    if (!coreCaption.trim() || corePhotos.length === 0) return;
    setPublishingCore(true);
    setCoreNotice(null);
    try {
      const res = await fetch('/api/admin/ads-copilot/core-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish',
          caption: coreCaption,
          imageUrls: corePhotos.map((p) => p.url),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể đăng Bài Viết Đinh lên Fanpage.');
      }
      setPublishedCoreResult({
        postId: data.postId,
        permalinkUrl: data.permalinkUrl,
        pinned: Boolean(data.pinned),
        pinNote: data.pinNote || '',
      });
      setCoreNotice({
        type: 'success',
        text: data.pinned
          ? `Đã đăng & ghim đầu trang Fanpage thành công (ID: ${data.postId})!`
          : data.pinNote,
      });
      // Automatically bind object_story_id into the Ads Builder
      onSelectPostForAd({
        postId: data.postId,
        caption: coreCaption,
        imageUrls: corePhotos.map((p) => p.url),
        permalinkUrl: data.permalinkUrl,
      });
      await loadFanpagePosts();
    } catch (err: any) {
      setCoreNotice({ type: 'error', text: err?.message || 'Lỗi đăng Bài Viết Đinh.' });
    } finally {
      setPublishingCore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* STUDIO 1: FLAGSHIP CORE POST CREATOR & AUTO-PIN */}
      <div className="bg-white rounded-2xl border border-[#E5DDD0] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6D46] font-semibold">
              FLAGSHIP SOCIAL PROOF STUDIO
            </p>
            <h2 className="font-serif text-lg font-bold text-[#161412] flex items-center gap-2">
              <Pin className="w-4 h-4 text-[#A68256]" />
              Tạo &amp; Ghim &ldquo;Bài Viết Đinh&rdquo; (Core Flagship Post)
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Tuyển chọn 5–8 ảnh xuất sắc nhất đạt chuẩn thương mại (isAdWorthy) từ cùng 1 bộ ảnh, biên tập câu chuyện kích thích tương tác, đăng lên Fanpage và ghim đầu trang để chạy quảng cáo cộng dồn Social Proof.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateCorePost}
            disabled={generatingCore}
            className="px-4 py-2.5 rounded-xl bg-[#161412] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {generatingCore ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Aperture className="w-4 h-4 text-[#E5C99B]" />
            )}
            <span>
              {generatingCore ? 'Đang tuyển ảnh & biên tập...' : 'Tạo Bài Viết Đinh Bằng PlusMoments AI'}
            </span>
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-medium uppercase tracking-wider text-[#57534E]">
            Định hướng câu chuyện (Tùy chọn)
          </label>
          <input
            type="text"
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2]/60 text-xs text-[#161412] focus:outline-none focus:border-[#A68256]"
          />
        </div>

        {coreNotice && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              coreNotice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {coreNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <span>{coreNotice.text}</span>
          </div>
        )}

        {(corePhotos.length > 0 || coreCaption) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-[#E5DDD0]">
            {/* Left: Selected 5-8 Cohesive Photos */}
            <div className="lg:col-span-5 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#57534E]">
                <span className="font-semibold text-[#161412]">
                  Bộ ảnh: {coreAlbumName || 'PlusMoments Signature'} ({corePhotos.length} ảnh)
                </span>
                <span className="font-mono text-[10px] text-[#8C6D46]">Chuẩn 1-1</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {corePhotos.map((p, idx) => {
                  const isSwapping = swappingPhotoId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="group relative aspect-square rounded-lg overflow-hidden border border-[#E5DDD0] bg-stone-100"
                    >
                      <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[#E5C99B] text-[9px] font-mono font-bold z-10">
                        #{idx + 1}
                      </span>

                      {/* Hover 1-Click Single-Photo Swap & Remove Actions */}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-1.5 z-20">
                        <button
                          type="button"
                          disabled={Boolean(swappingPhotoId)}
                          onClick={() => handleSwapSinglePhoto(p.id)}
                          title="Đổi sang 1 ảnh khác góc trong cùng Album"
                          className="w-full px-2 py-1 rounded-md bg-[#FAF7F2] hover:bg-[#A68256] text-[#161412] hover:text-white text-[10px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          <RefreshCw className={`w-2.5 h-2.5 ${isSwapping ? 'animate-spin' : ''}`} />
                          <span>{isSwapping ? 'Đang đổi...' : 'Đổi ảnh này'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(swappingPhotoId)}
                          onClick={() => handleRemoveSinglePhoto(p.id)}
                          title="Bỏ ảnh này khỏi bài đăng"
                          className="w-full px-2 py-1 rounded-md bg-black/75 hover:bg-red-600 text-white text-[10px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          <X className="w-2.5 h-2.5" />
                          <span>Bỏ ảnh</span>
                        </button>
                      </div>

                      <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/70 text-white text-[9px] font-mono z-10">
                        {p.aestheticScore > 0 ? `${p.aestheticScore}đ` : 'Chưa chấm điểm'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Editable Caption + Publish & Pin */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium uppercase tracking-wider text-[#57534E]">
                  Nội dung Bài Viết Đinh (Zero-Link — Có thể chỉnh sửa trước khi đăng)
                </label>
                <textarea
                  rows={8}
                  value={coreCaption}
                  onChange={(e) => setCoreCaption(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2]/50 text-xs text-[#161412] leading-relaxed focus:outline-none focus:border-[#A68256]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePublishCorePost}
                  disabled={publishingCore || !coreCaption.trim() || corePhotos.length === 0}
                  className="px-4 py-2.5 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {publishingCore ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {publishingCore
                      ? 'Đang đăng & ghim lên Fanpage...'
                      : 'Đăng Lên Fanpage & Tự Động Ghim'}
                  </span>
                </button>

                {publishedCoreResult && (
                  <>
                    <span
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                        publishedCoreResult.pinned
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-900 border-amber-200'
                      }`}
                    >
                      {publishedCoreResult.pinned
                        ? 'Đã đăng & ghim đầu trang'
                        : 'Đã đăng công khai'}
                    </span>
                    {!publishedCoreResult.pinned && (
                      <a
                        href={publishedCoreResult.permalinkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-[11px] font-medium inline-flex items-center gap-1.5"
                      >
                        <Pin className="w-3 h-3 text-[#E5C99B]" />
                        <span>Mở bài trên Facebook để bấm Ghim (1-click)</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* STUDIO 2: LIVE FANPAGE POSTS INSPECTOR */}
      <div className="bg-white rounded-2xl border border-[#E5DDD0] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6D46] font-semibold">
              FANPAGE POST INSPECTOR
            </p>
            <h2 className="font-serif text-lg font-bold text-[#161412] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#A68256]" />
              Bài Viết Hiện Có Trên Fanpage ({pagePosts.length} bài mới nhất)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedDeleteIds.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedDeleteIds([])}
                  className="px-3 py-2 rounded-xl border border-[#E5DDD0] bg-white hover:bg-stone-50 text-[#57534E] text-xs font-medium cursor-pointer"
                >
                  Bỏ chọn
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targets = pagePosts.filter((p) => selectedDeleteIds.includes(p.postId));
                    if (targets.length > 0) setConfirmDeletePosts(targets);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa {selectedDeleteIds.length} bài đã chọn</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={loadFanpagePosts}
              disabled={loadingPosts}
              className="px-3.5 py-2 rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] hover:bg-[#F3EDE4] text-[#161412] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPosts ? 'animate-spin' : ''}`} />
              <span>Tải lại bài trên Fanpage</span>
            </button>
          </div>
        </div>

        {deleteReport && (
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/40 text-xs space-y-2">
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold text-[#161412]">{deleteReport.message}</span>
              <button
                type="button"
                onClick={() => setDeleteReport(null)}
                className="text-[#8C8275] hover:text-[#161412] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {deleteReport.failedItems.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[#E5DDD0]">
                {deleteReport.failedItems.map((item) => (
                  <div
                    key={item.postId}
                    className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-red-700 bg-red-50/70 px-2.5 py-1.5 rounded-lg border border-red-200/70"
                  >
                    <span className="min-w-0 flex-1">
                      <strong className="font-mono">{item.postId}</strong>: {item.reason}
                    </span>
                    <a
                      href={item.permalinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-0.5 rounded bg-white border border-red-200 text-red-800 font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-red-100"
                    >
                      <span>Mở xóa tay trên Facebook</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {postsError && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {postsError}
          </div>
        )}

        {loadingPosts && pagePosts.length === 0 ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#57534E]">
            <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
            <span>Đang đọc danh sách bài viết thật từ Fanpage Facebook...</span>
          </div>
        ) : pagePosts.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#57534E]">
            Chưa có bài viết nào được tải từ Fanpage. Hãy kiểm tra kết nối Page Token hoặc bấm Tải lại.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pagePosts.map((post) => {
              const isSelected = selectedObjectStoryId === post.postId;
              const isChecked = selectedDeleteIds.includes(post.postId);
              return (
                <div
                  key={post.postId}
                  className={`p-3.5 rounded-xl border transition-all flex gap-3 ${
                    isChecked
                      ? 'border-red-300 bg-red-50/40 ring-1 ring-red-200'
                      : isSelected
                        ? 'border-[#A68256] bg-[#FAF7F2] ring-1 ring-[#A68256]/40'
                        : 'border-[#E5DDD0] bg-white hover:border-[#A68256]/60'
                  }`}
                >
                  <div className="pt-0.5 shrink-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleDeleteSelection(post.postId)}
                      aria-label={`Chọn xóa bài ${post.excerpt}`}
                      className="w-4 h-4 rounded border-stone-300 accent-red-600 cursor-pointer"
                    />
                  </div>
                  {post.fullPicture ? (
                    <img
                      src={post.fullPicture}
                      alt={post.excerpt}
                      className="w-20 h-20 rounded-lg object-cover border border-[#E5DDD0] shrink-0 bg-stone-100"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-lg border border-[#E5DDD0] bg-[#FAF7F2] flex items-center justify-center shrink-0 text-[#8C6D46]">
                      <FileText className="w-6 h-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[10px] text-[#8C8275] font-mono">
                        <span>{formatDateVn(post.createdTime)}</span>
                        <a
                          href={post.permalinkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#8C6D46] hover:underline"
                        >
                          <span>Facebook</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                      <p className="text-xs text-[#161412] font-medium line-clamp-2 mt-1 leading-snug">
                        {post.excerpt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E5DDD0]/70">
                      <div className="flex items-center gap-3 text-[11px] text-[#57534E] font-mono">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3 text-rose-500" />
                          {post.likesCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="w-3 h-3 text-[#A68256]" />
                          {post.commentsCount}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Share2 className="w-3 h-3 text-stone-500" />
                          {post.sharesCount}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePosts([post])}
                          title="Xóa vĩnh viễn bài viết này khỏi Fanpage Facebook"
                          className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectPostForAd({
                              postId: post.postId,
                              caption: post.message || post.excerpt,
                              imageUrls: post.fullPicture ? [post.fullPicture] : [],
                              permalinkUrl: post.permalinkUrl,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-700 text-white'
                              : 'bg-[#161412] hover:bg-[#A68256] text-[#FAF7F2]'
                          }`}
                        >
                          <Rocket className="w-3 h-3" />
                          <span>{isSelected ? 'Đã chọn chạy Ads' : 'Chọn Bài Này Chạy Quảng Cáo'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* CONFIRMATION MODAL FOR PERMANENT FANPAGE POST DELETION */}
      {confirmDeletePosts && confirmDeletePosts.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingPosts) {
              setConfirmDeletePosts(null);
            }
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-red-600 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="font-serif text-base font-bold">
                  Xác Nhận Xóa {confirmDeletePosts.length} Bài Viết Fanpage
                </h3>
              </div>
              <button
                type="button"
                disabled={deletingPosts}
                onClick={() => setConfirmDeletePosts(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                <strong className="text-red-700">
                  Hành động này sẽ xóa vĩnh viễn bài viết khỏi Fanpage Facebook và không thể hoàn tác.
                </strong>{' '}
                Vui lòng kiểm tra kỹ danh sách bài sắp xóa bên dưới:
              </p>

              <div className="max-h-56 overflow-y-auto divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50">
                {confirmDeletePosts.map((p, idx) => (
                  <div key={p.postId} className="p-3 flex items-start gap-2.5 text-xs">
                    <span className="font-mono text-[10px] font-bold text-stone-400 pt-0.5">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-stone-900 font-medium line-clamp-2">{p.excerpt}</p>
                      <p className="text-[10px] font-mono text-stone-400 mt-0.5">
                        {formatDateVn(p.createdTime)} • ID: {p.postId}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deletingPosts}
                  onClick={() => setConfirmDeletePosts(null)}
                  className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="button"
                  disabled={deletingPosts}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {deletingPosts ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang xóa khỏi Fanpage...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xác Nhận Xóa Vĩnh Viễn</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
