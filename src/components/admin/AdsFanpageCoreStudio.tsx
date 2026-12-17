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
  const [coreAlbumName, setCoreAlbumName] = useState('');
  const [corePhotos, setCorePhotos] = useState<GeneratedCorePhoto[]>([]);
  const [publishedCoreResult, setPublishedCoreResult] = useState<{
    postId: string;
    permalinkUrl: string;
    pinned: boolean;
    pinNote: string;
  } | null>(null);

  // Section 2: Fanpage Live Posts Inspector
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [pagePosts, setPagePosts] = useState<FanpagePostItem[]>([]);
  const [postsError, setPostsError] = useState('');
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

  const handleGenerateCorePost = async () => {
    setGeneratingCore(true);
    setCoreNotice(null);
    setPublishedCoreResult(null);
    try {
      const res = await fetch('/api/admin/ads-copilot/core-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate', direction }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tạo Bài Viết Đinh.');
      }
      setCoreCaption(data.caption || '');
      setCoreAlbumName(data.albumName || '');
      setCorePhotos(data.photos || []);
      setCoreNotice({
        type: 'success',
        text: `PlusMoments AI đã tuyển chọn ${data.photos?.length || 0} ảnh xuất sắc nhất từ bộ "${data.albumName}" và biên tập Bài Viết Đinh sẵn sàng đăng!`,
      });
    } catch (err: any) {
      setCoreNotice({ type: 'error', text: err?.message || 'Lỗi tạo Bài Viết Đinh.' });
    } finally {
      setGeneratingCore(false);
    }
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
                {corePhotos.map((p, idx) => (
                  <div
                    key={p.id}
                    className="relative aspect-square rounded-lg overflow-hidden border border-[#E5DDD0] bg-stone-100"
                  >
                    <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[#E5C99B] text-[9px] font-mono font-bold">
                      #{idx + 1}
                    </span>
                    {p.aestheticScore > 0 && (
                      <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/70 text-white text-[9px] font-mono">
                        {p.aestheticScore}đ
                      </span>
                    )}
                  </div>
                ))}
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
              return (
                <div
                  key={post.postId}
                  className={`p-3.5 rounded-xl border transition-all flex gap-3 ${
                    isSelected
                      ? 'border-[#A68256] bg-[#FAF7F2] ring-1 ring-[#A68256]/40'
                      : 'border-[#E5DDD0] bg-white hover:border-[#A68256]/60'
                  }`}
                >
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
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
