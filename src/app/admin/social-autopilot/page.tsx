'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ChunkMatchInspector from '@/components/admin/ChunkMatchInspector';
import type { ChunkMatchProofItem } from '@/lib/media-usage-guard';
import type { ActiveQuotaWaitInfo } from '@/lib/ai-job-queue';
import {
  Aperture,
  ArrowLeft,
  CalendarDays,
  Clock,
  Send,
  RefreshCw,
  Download,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Eye,
  EyeOff,
  Save,
  Trash2,
  ExternalLink,
  CalendarClock,
  Terminal,
  Images,
  BookOpen,
  Plug,
  Shuffle,
  Facebook,
  Settings,
  ChevronDown,
  ChevronUp,
  Search,
  History,
  Calendar,
  Bot,
  MousePointerClick,
  FileText,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Pencil,
  Megaphone,
  Tag,
} from 'lucide-react';

interface SocialAutoConfig {
  id: string;
  isEnabled: boolean;
  postsPerDay: number;
  scheduleTimes: string[];
  autoPublishToFb: boolean;
  fbPageId: string | null;
  fbAccessToken: string | null;
}

interface ScheduledSocialPost {
  id: string;
  albumId: string | null;
  albumTitle: string | null;
  albumSlug: string | null;
  slotIndex: number;
  scheduledFor: string;
  caption: string;
  firstComment?: string | null;
  imageUrls: string[];
  chunksUsed: string[];
  chunkMatchProof?: ChunkMatchProofItem[] | null;
  styleLabel: string | null;
  status: 'READY' | 'PUBLISHED' | 'FAILED' | string;
  fbPostId: string | null;
  publishedAt?: string | null;
  triggerSource?: 'CRON' | 'MANUAL' | string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt?: string;
}

interface HistoryPayload {
  items: ScheduledSocialPost[];
  total: number;
  totalAll: number;
  counts: {
    all: number;
    published: number;
    failed: number;
  };
  page: number;
  limit: number;
  totalPages: number;
}

interface AutopilotResponse {
  success: boolean;
  vietnamDate: string;
  config: SocialAutoConfig;
  todayPosts: ScheduledSocialPost[];
  recentHistory: ScheduledSocialPost[];
  history?: HistoryPayload;
  quotaWait?: ActiveQuotaWaitInfo | null;
  fbConnectionReady: boolean;
  fbCredsSource: 'config' | 'db' | 'env' | 'none';
  effectiveFbPageId?: string;
  cronCommand: string;
  cronEndpointUrl: string;
  error?: string;
}

const DEFAULT_SLOT_TIMES = ['08:30', '13:30', '20:00', '10:30', '16:30', '21:15'];

function formatVietnamTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return '--:--';
  }
}

function formatVietnamDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

interface CalendarCampaignContext {
  month: string;
  season: string;
  promoDays: string[];
  voucherCode: string;
  albumId: string;
  albumTitle: string;
  albumSlug: string;
  concept: string;
  location: string;
}

function formatCampaignDdMm(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[2]}/${parts[1]}`;
}

function getSlotLabel(slotIndex: number): string {
  if (slotIndex === 1) return 'Khung Sáng • Cảm Hứng & Ánh Sáng';
  if (slotIndex === 2) return 'Khung Trưa • Câu Chuyện & Khoảnh Khắc';
  if (slotIndex === 3) return 'Khung Tối • Dấu Ấn Thương Hiệu & Tư Vấn';
  return `Khung Giờ #${slotIndex}`;
}

function AdminSocialAutopilotPageContent() {
  const searchParams = useSearchParams();
  const prefillAppliedRef = useRef(false);
  const [campaignContext, setCampaignContext] = useState<CalendarCampaignContext | null>(null);

  const [loading, setLoading] = useState(true);
  const [vietnamDate, setVietnamDate] = useState('');
  const [todayPosts, setTodayPosts] = useState<ScheduledSocialPost[]>([]);
  const [fbConnectionReady, setFbConnectionReady] = useState(false);
  const [fbCredsSource, setFbCredsSource] = useState<'config' | 'db' | 'env' | 'none'>('none');
  const [effectiveFbPageId, setEffectiveFbPageId] = useState('');
  const [cronCommand, setCronCommand] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Active Tab & History/Logs State
  const [activeTab, setActiveTab] = useState<'queue' | 'history'>('queue');
  const [historyItems, setHistoryItems] = useState<ScheduledSocialPost[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyTotalAll, setHistoryTotalAll] = useState(0);
  const [historyCounts, setHistoryCounts] = useState({ all: 0, published: 0, failed: 0 });
  const [historyStatus, setHistoryStatus] = useState<'ALL' | 'PUBLISHED' | 'FAILED'>('ALL');
  const [historySearchInput, setHistorySearchInput] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [viewingPost, setViewingPost] = useState<ScheduledSocialPost | null>(null);
  const HISTORY_LIMIT = 20;

  // Editable Config State
  const [isEnabled, setIsEnabled] = useState(true);
  const [postsPerDay, setPostsPerDay] = useState(3);
  const [scheduleTimes, setScheduleTimes] = useState<string[]>(['08:30', '13:30', '20:00']);
  const [autoPublishToFb, setAutoPublishToFb] = useState(false);
  const [fbPageId, setFbPageId] = useState('');
  const [fbAccessToken, setFbAccessToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  // Caption & First Comment draft states keyed by postId
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});
  const [firstCommentDrafts, setFirstCommentDrafts] = useState<Record<string, string>>({});

  // Action states
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingFb, setTestingFb] = useState(false);
  const [generatingToday, setGeneratingToday] = useState(false);
  const [rebalancingToday, setRebalancingToday] = useState(false);
  const [rewritingPending, setRewritingPending] = useState(false);
  const [rewritingToday, setRewritingToday] = useState(false);
  const [busyPostAction, setBusyPostAction] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [quotaWait, setQuotaWait] = useState<ActiveQuotaWaitInfo | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const showBanner = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    setBanner({ type, text });
  }, []);

  const syncDrafts = useCallback((posts: ScheduledSocialPost[]) => {
    setCaptionDrafts((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const p of posts) {
        next[p.id] = p.caption;
      }
      return next;
    });
    setFirstCommentDrafts((prev) => {
      const next: Record<string, string> = { ...prev };
      for (const p of posts) {
        if (typeof p.firstComment === 'string' && p.firstComment.trim()) {
          next[p.id] = p.firstComment;
        }
      }
      return next;
    });
  }, []);

  const applyHistoryPayload = useCallback((h?: HistoryPayload) => {
    if (!h) return;
    setHistoryItems(h.items || []);
    setHistoryTotal(h.total || 0);
    setHistoryTotalAll(h.totalAll ?? h.total ?? 0);
    if (h.counts) setHistoryCounts(h.counts);
    setHistoryPage(h.page || 1);
    setHistoryTotalPages(h.totalPages || 1);
  }, []);

  const fetchHistory = useCallback(
    async (opts?: {
      status?: 'ALL' | 'PUBLISHED' | 'FAILED';
      search?: string;
      page?: number;
    }) => {
      const targetStatus = opts?.status ?? historyStatus;
      const targetSearch = opts?.search ?? historySearch;
      const targetPage = opts?.page ?? historyPage;

      setHistoryLoading(true);
      try {
        const params = new URLSearchParams({
          view: 'history',
          status: targetStatus,
          page: String(targetPage),
          limit: String(HISTORY_LIMIT),
        });
        if (targetSearch.trim()) {
          params.set('search', targetSearch.trim());
        }
        const res = await fetch(`/api/admin/social/autopilot?${params.toString()}`, {
          cache: 'no-store',
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Không thể tải lịch sử đăng bài.');
        }
        applyHistoryPayload(data.history);
      } catch (err: any) {
        showBanner('error', err?.message || 'Lỗi tải lịch sử đăng bài.');
      } finally {
        setHistoryLoading(false);
      }
    },
    [applyHistoryPayload, historyPage, historySearch, historyStatus, showBanner]
  );

  const fetchData = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/social/autopilot', { cache: 'no-store' });
      const data: AutopilotResponse = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tải dữ liệu Auto-Post.');
      }

      setVietnamDate(data.vietnamDate || '');
      setTodayPosts(data.todayPosts || []);
      if (data.history) {
        applyHistoryPayload(data.history);
      } else if (data.recentHistory) {
        setHistoryItems(data.recentHistory);
        setHistoryTotalAll(data.recentHistory.length);
      }
      setFbConnectionReady(Boolean(data.fbConnectionReady));
      setFbCredsSource(data.fbCredsSource || 'none');
      setEffectiveFbPageId(data.effectiveFbPageId || data.config?.fbPageId || '');
      setCronCommand(data.cronCommand || '');

      if (data.config) {
        setIsEnabled(Boolean(data.config.isEnabled));
        const count = Math.min(6, Math.max(1, Number(data.config.postsPerDay) || 3));
        setPostsPerDay(count);
        const times =
          Array.isArray(data.config.scheduleTimes) && data.config.scheduleTimes.length > 0
            ? data.config.scheduleTimes
            : ['08:30', '13:30', '20:00'];
        const normalizedTimes = Array.from({ length: count }, (_, idx) => times[idx] || DEFAULT_SLOT_TIMES[idx] || '20:00');
        setScheduleTimes(normalizedTimes);
        setAutoPublishToFb(Boolean(data.config.autoPublishToFb));
        setFbPageId(data.config.fbPageId || '');
        setFbAccessToken(data.config.fbAccessToken || '');
      }

      setQuotaWait(data.quotaWait || null);
      syncDrafts(data.todayPosts || []);
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi tải dữ liệu.');
    } finally {
      setLoading(false);
    }
  }, [applyHistoryPayload, showBanner, syncDrafts]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // One-time prefill of campaign context when navigated from /admin/calendar Actionable Insights
  useEffect(() => {
    if (prefillAppliedRef.current) return;
    if (
      searchParams.get('prefill') !== '1' ||
      searchParams.get('source') !== 'calendar-analytics'
    ) {
      return;
    }

    prefillAppliedRef.current = true;
    const rawPromoDays = (searchParams.get('promoDays') || '')
      .split(',')
      .map((item) => item.trim())
      .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item))
      .slice(0, 10);

    setCampaignContext({
      month: (searchParams.get('month') || '').trim(),
      season: (searchParams.get('season') || '').trim(),
      promoDays: rawPromoDays,
      voucherCode: (searchParams.get('voucherCode') || '')
        .trim()
        .toUpperCase()
        .slice(0, 32),
      albumId: (searchParams.get('albumId') || '').trim(),
      albumTitle: (searchParams.get('albumTitle') || '').trim(),
      albumSlug: (searchParams.get('albumSlug') || '').trim(),
      concept: (searchParams.get('concept') || '').trim(),
      location: (searchParams.get('location') || '').trim(),
    });
  }, [searchParams]);

  // Debounce history search input
  useEffect(() => {
    const timer = setTimeout(() => {
      if (historySearchInput !== historySearch) {
        setHistorySearch(historySearchInput);
        setHistoryPage(1);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [historySearchInput, historySearch]);

  // Fetch filtered/paginated history when tab or filters change
  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistory({ status: historyStatus, search: historySearch, page: historyPage });
    }
  }, [activeTab, historyStatus, historySearch, historyPage, fetchHistory]);

  const handlePostsPerDayChange = (newCount: number) => {
    const clamped = Math.min(6, Math.max(1, newCount));
    setPostsPerDay(clamped);
    setScheduleTimes((prev) =>
      Array.from({ length: clamped }, (_, idx) => prev[idx] || DEFAULT_SLOT_TIMES[idx] || '20:00')
    );
  };

  const handleTimeChange = (index: number, value: string) => {
    setScheduleTimes((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isEnabled,
          postsPerDay,
          scheduleTimes: scheduleTimes.slice(0, postsPerDay),
          autoPublishToFb,
          fbPageId,
          fbAccessToken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể lưu cấu hình.');
      }
      showBanner('success', data.message || 'Đã lưu cấu hình Auto-Post Fanpage!');
      await fetchData();
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi lưu cấu hình.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingFb(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_connection',
          fbPageId,
          fbAccessToken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Kết nối Facebook Graph API thất bại.');
      }
      showBanner('success', data.message || 'Kết nối Facebook thành công!');
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi kiểm tra kết nối Facebook.');
    } finally {
      setTestingFb(false);
    }
  };

  const handleGenerateToday = async () => {
    setGeneratingToday(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_today' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tạo bài đăng hôm nay.');
      }
      showBanner('success', data.message || 'Đã tạo xong bài đăng cho hôm nay!');
      await fetchData();
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi khi AI tạo bài hôm nay.');
    } finally {
      setGeneratingToday(false);
    }
  };

  const handleRebalanceToday = async () => {
    setRebalancingToday(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rebalance_today' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể đồng bộ lại lịch hôm nay.');
      }
      showBanner('success', data.message || 'Đã đồng bộ lại lịch đăng hôm nay!');
      await fetchData();
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi khi đồng bộ lại lịch hôm nay.');
    } finally {
      setRebalancingToday(false);
    }
  };

  const handleRewritePendingPosts = async () => {
    setRewritingPending(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rewrite_pending_posts' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể viết lại các bài chờ đăng.');
      }
      showBanner('success', data.message || 'Đã viết lại toàn bộ bài chờ đăng!');
      await fetchData();
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi khi AI viết lại các bài chờ đăng.');
    } finally {
      setRewritingPending(false);
    }
  };

  const handleRewriteTodayPosts = async () => {
    setRewritingToday(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rewrite_today_posts' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể viết lại các bài hôm nay.');
      }
      showBanner('success', data.message || 'Đã viết lại cả 3 bài hôm nay!');
      await fetchData();
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi khi AI viết lại các bài hôm nay.');
    } finally {
      setRewritingToday(false);
    }
  };

  const handleSaveCaption = async (post: ScheduledSocialPost) => {
    const draft = captionDrafts[post.id] ?? post.caption;
    setBusyPostAction((prev) => ({ ...prev, [post.id]: 'saving' }));
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_post',
          postId: post.id,
          caption: draft,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lưu nội dung thất bại.');
      }
      setTodayPosts((prev) => prev.map((p) => (p.id === post.id ? data.post : p)));
      showBanner('success', `Đã lưu chỉnh sửa nội dung Bài #${post.slotIndex}.`);
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi lưu nội dung.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handleSaveFirstComment = async (post: ScheduledSocialPost) => {
    const fcDraft = (firstCommentDrafts[post.id] ?? post.firstComment ?? '').trim();
    if (!fcDraft) return;
    setBusyPostAction((prev) => ({ ...prev, [post.id]: 'saving_fc' }));
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_post',
          postId: post.id,
          firstComment: fcDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Lưu bình luận đầu tiên thất bại.');
      }
      setTodayPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, ...data.post } : p)));
      showBanner('success', `Đã lưu chỉnh sửa Bình luận đầu tiên của Bài #${post.slotIndex}.`);
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi lưu bình luận đầu tiên.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handleRegenerateFirstComment = async (post: ScheduledSocialPost) => {
    const currentCaption = captionDrafts[post.id] ?? post.caption;
    setBusyPostAction((prev) => ({ ...prev, [post.id]: 'regen_fc' }));
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'regenerate_first_comment',
          postId: post.id,
          caption: currentCaption,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể viết lại bình luận đầu tiên.');
      }
      if (data.post) {
        setTodayPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, ...data.post } : p)));
        if (typeof data.post.firstComment === 'string') {
          setFirstCommentDrafts((prev) => ({ ...prev, [post.id]: data.post.firstComment }));
        }
      }
      showBanner(
        'success',
        data.message || `AI đã viết lại bình luận đầu tiên khớp ngữ cảnh cho Bài #${post.slotIndex}!`
      );
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi gọi AI viết lại bình luận đầu tiên.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handlePublishNow = async (post: ScheduledSocialPost) => {
    // Save unsaved caption or firstComment changes first if modified
    const draft = captionDrafts[post.id];
    const fcDraft = firstCommentDrafts[post.id];
    const hasUnsavedCaption = typeof draft === 'string' && draft !== post.caption;
    const hasUnsavedFc = typeof fcDraft === 'string' && fcDraft.trim() !== (post.firstComment || '').trim();

    setBusyPostAction((prev) => ({ ...prev, [post.id]: 'publishing' }));
    setBanner(null);
    try {
      if (hasUnsavedCaption || hasUnsavedFc) {
        await fetch('/api/admin/social/autopilot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_post',
            postId: post.id,
            ...(hasUnsavedCaption ? { caption: draft } : {}),
            ...(hasUnsavedFc ? { firstComment: fcDraft } : {}),
          }),
        });
      }

      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish_post',
          postId: post.id,
        }),
      });
      const data = await res.json();
      if (data.post) {
        setTodayPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, ...data.post } : p)));
        setHistoryItems((prev) => prev.map((p) => (p.id === post.id ? { ...p, ...data.post } : p)));
      }
      // Refresh history counts & logs silently so Tab 2 reflects the latest execution status
      fetchHistory().catch(() => {});
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Đăng bài lên Facebook thất bại.');
      }
      showBanner('success', data.message || `Đã đăng Bài #${post.slotIndex} lên Fanpage Facebook!`);
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi đăng bài lên Facebook.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handleUpdateFbCaption = async (post: ScheduledSocialPost) => {
    if (!post.fbPostId) return;
    const draft = captionDrafts[post.id] ?? post.caption;
    setBusyPostAction((prev) => ({ ...prev, [post.id]: 'updating_fb' }));
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_fb_caption',
          postId: post.id,
          caption: draft,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể cập nhật caption trên Facebook.');
      }
      if (data.post) {
        setTodayPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, ...data.post } : p)));
        setHistoryItems((prev) => prev.map((p) => (p.id === post.id ? { ...p, ...data.post } : p)));
        setCaptionDrafts((prev) => ({ ...prev, [post.id]: data.post.caption }));
      }
      showBanner(
        'success',
        data.message || '✏️ Đã cập nhật trực tiếp caption sạch lên bài viết Facebook!'
      );
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi cập nhật caption trên Facebook.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handleRewritePost = async (post: ScheduledSocialPost, refreshPhotos: boolean) => {
    setBusyPostAction((prev) => ({
      ...prev,
      [post.id]: refreshPhotos ? 'refreshing' : 'rewriting',
    }));
    setBanner(null);
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'rewrite_post',
          postId: post.id,
          refreshPhotos,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'AI viết lại thất bại.');
      }
      if (data.post) {
        setTodayPosts((prev) => prev.map((p) => (p.id === post.id ? data.post : p)));
        setCaptionDrafts((prev) => ({ ...prev, [post.id]: data.post.caption }));
        if (typeof data.post.firstComment === 'string') {
          setFirstCommentDrafts((prev) => ({ ...prev, [post.id]: data.post.firstComment }));
        }
      }
      showBanner('success', data.message || `AI đã làm mới Bài #${post.slotIndex}!`);
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi khi gọi AI viết lại.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handleDownloadZip = async (post: ScheduledSocialPost) => {
    if (!post.imageUrls || post.imageUrls.length === 0) return;
    setBusyPostAction((prev) => ({ ...prev, [post.id]: 'downloading' }));
    try {
      const safeSlug = `${post.albumSlug || 'plusmoments'}-bai-${post.slotIndex}`;
      const res = await fetch('/api/admin/media/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: post.imageUrls,
          asZip: true,
          orderedFacebookMode: true,
          slug: safeSlug,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Không thể đóng gói file ZIP.');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PlusMoments-${vietnamDate || 'today'}-Bai${post.slotIndex}-${post.imageUrls.length}anh.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showBanner(
        'success',
        `Đã tải gói ${post.imageUrls.length} ảnh Bài #${post.slotIndex} (đã đánh số 01–0${post.imageUrls.length} chuẩn lưới Facebook)!`
      );
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi tải gói ảnh ZIP.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      showBanner('error', 'Trình duyệt không cho phép sao chép tự động.');
    }
  };

  const handleDeletePost = async (post: ScheduledSocialPost) => {
    if (!confirm(`Xóa Bài #${post.slotIndex} khỏi hàng đợi hôm nay? Bạn có thể bấm "Tạo Ngay 3 Bài" để AI tạo lại slot trống.`)) {
      return;
    }
    setBusyPostAction((prev) => ({ ...prev, [post.id]: 'deleting' }));
    try {
      const res = await fetch('/api/admin/social/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_post', postId: post.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể xóa bài.');
      }
      setTodayPosts((prev) => prev.filter((p) => p.id !== post.id));
      showBanner('info', `Đã xóa Bài #${post.slotIndex} khỏi hàng đợi hôm nay.`);
    } catch (err: any) {
      showBanner('error', err?.message || 'Lỗi xóa bài.');
    } finally {
      setBusyPostAction((prev) => {
        const next = { ...prev };
        delete next[post.id];
        return next;
      });
    }
  };

  const handleInsertCampaignPromoToReadyDraft = () => {
    if (!campaignContext) return;
    const targetPost = todayPosts.find((p) => p.status === 'READY');
    if (!targetPost) {
      showBanner(
        'info',
        'Hiện chưa có bài chờ đăng (READY) trong hàng đợi hôm nay. Hãy sao chép gợi ý chiến dịch hoặc tạo bài trước khi chèn.'
      );
      return;
    }

    const formattedDays = campaignContext.promoDays.map(formatCampaignDdMm).join(', ');
    const snippetParts = [
      campaignContext.voucherCode
        ? `Ưu đãi Lịch Xanh tháng ${campaignContext.month || 'này'}: nhập mã ${campaignContext.voucherCode}`
        : `Ưu đãi Lịch Xanh tháng ${campaignContext.month || 'này'}`,
      formattedDays ? `áp dụng cho các ngày thoáng ekip (${formattedDays})` : '',
      campaignContext.albumTitle ? `— Gợi ý concept: ${campaignContext.albumTitle}` : '',
    ].filter(Boolean);

    const promoLine = snippetParts.join(' ');
    const currentFc = (
      firstCommentDrafts[targetPost.id] ??
      targetPost.firstComment ??
      ''
    ).trim();

    const nextFc = currentFc
      ? currentFc.includes(campaignContext.voucherCode || promoLine)
        ? currentFc
        : `${currentFc}\n${promoLine}`
      : promoLine;

    setFirstCommentDrafts((prev) => ({ ...prev, [targetPost.id]: nextFc }));
    showBanner(
      'info',
      `Đã chèn gợi ý chiến dịch vào bản nháp Bình luận đầu tiên của Bài #${targetPost.slotIndex}. Vui lòng rà soát và bấm Lưu thủ công (chưa tự động đăng Facebook).`
    );
  };

  const publishedCount = todayPosts.filter((p) => p.status === 'PUBLISHED').length;
  const readyCount = todayPosts.filter((p) => p.status === 'READY').length;
  const failedCount = todayPosts.filter((p) => p.status === 'FAILED').length;

  const campaignBriefText = campaignContext
    ? [
        `CHIẾN DỊCH KÍCH CẦU LỊCH XANH (${campaignContext.month || 'Tháng mục tiêu'})`,
        campaignContext.season ? `- Mùa thời tiết: ${campaignContext.season}` : '',
        campaignContext.promoDays.length > 0
          ? `- Ngày Lịch Xanh trống tiêu biểu: ${campaignContext.promoDays.map(formatCampaignDdMm).join(', ')}`
          : '',
        campaignContext.albumTitle
          ? `- Bộ ảnh gợi ý: ${campaignContext.albumTitle}${
              [campaignContext.concept, campaignContext.location].filter(Boolean).length > 0
                ? ` (${[campaignContext.concept, campaignContext.location].filter(Boolean).join(' • ')})`
                : ''
            }`
          : '',
        campaignContext.voucherCode
          ? `- Mã ưu đãi đề xuất: ${campaignContext.voucherCode}`
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  return (
    <div className="space-y-6 pb-16 overflow-x-clip">
      {/* HEADER BAR */}
      <div className="bg-gradient-to-br from-[#1C1917] via-[#26211E] to-[#1C1917] rounded-2xl p-6 text-white shadow-lg border border-stone-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <CalendarClock className="w-3.5 h-3.5" />
                AUTO-POST FANPAGE • {postsPerDay} BÀI / NGÀY
              </span>
              {vietnamDate && (
                <span className="text-xs text-stone-400 font-mono">
                  Ngày VN: {vietnamDate}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  fbConnectionReady
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-stone-800 text-stone-400 border-stone-700'
                }`}
              >
                <Facebook className="w-3 h-3" />
                {fbConnectionReady
                  ? `Graph API Sẵn Sàng (${fbCredsSource === 'env' ? 'Biến .env' : 'Cấu hình CMS'})`
                  : 'Chưa kết nối FB Graph API (Chế độ Duyệt & Tải ZIP)'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold tracking-wide text-white">
              Trợ Lý Tự Động Đăng Bài Fanpage PlusMoments
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 max-w-3xl leading-relaxed">
              Mỗi ngày AI tự động chọn ngẫu nhiên Album, lọc 5–8 ảnh chưa trùng trong 30 ngày (xếp chuẩn lưới 5 ảnh Facebook), đọc 3–5 Knowledge Chunks và dùng Multimodal Vision biên tập bài viết tự nhiên theo 3 khung giờ vàng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              className="px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium flex items-center gap-1.5 border border-stone-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Làm Mới</span>
            </button>
            <button
              type="button"
              onClick={handleRebalanceToday}
              disabled={rebalancingToday || loading}
              title="Khớp lại giờ đăng theo cấu hình & dời các bài vượt hạn mức sang ngày tiếp theo"
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50 ${
                readyCount + publishedCount > postsPerDay
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/50'
                  : 'bg-stone-800/90 hover:bg-stone-700 text-stone-200 border-stone-700'
              }`}
            >
              {rebalancingToday ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CalendarClock className="w-3.5 h-3.5" />
              )}
              <span>Đồng Bộ Lại Lịch Hôm Nay</span>
            </button>
            <button
              type="button"
              onClick={handleRewritePendingPosts}
              disabled={rewritingPending || loading}
              title="Dùng PlusMoments AI viết lại toàn bộ bài đang chờ đăng (READY / SCHEDULED / DRAFT) theo 5 góc độ biên tập mới, loại bỏ hoàn toàn câu văn lặp lại"
              className="px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-amber-500/40 bg-stone-900/90 hover:bg-stone-800 text-amber-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              {rewritingPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang viết lại...</span>
                </>
              ) : (
                <span>AI Viết Lại Toàn Bộ Bài Chờ Đăng</span>
              )}
            </button>
            <button
              type="button"
              onClick={handleGenerateToday}
              disabled={generatingToday}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-60"
            >
              {generatingToday ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>AI đang chọn ảnh & biên tập...</span>
                </>
              ) : (
                <>
                  <Aperture className="w-4 h-4" />
                  <span>Tạo Ngay {postsPerDay} Bài Cho Hôm Nay</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* SUMMARY METRICS STRIP */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-stone-800/90">
          <div className="bg-stone-900/70 rounded-xl px-3.5 py-2.5 border border-stone-800">
            <p className="text-[11px] text-stone-400">Hàng đợi hôm nay</p>
            <p className="text-lg font-bold text-white mt-0.5">
              {todayPosts.length} <span className="text-xs font-normal text-stone-400">/ {postsPerDay} bài</span>
            </p>
          </div>
          <div className="bg-stone-900/70 rounded-xl px-3.5 py-2.5 border border-stone-800">
            <p className="text-[11px] text-stone-400">Sẵn sàng đăng</p>
            <p className="text-lg font-bold text-amber-400 mt-0.5">{readyCount}</p>
          </div>
          <div className="bg-stone-900/70 rounded-xl px-3.5 py-2.5 border border-stone-800">
            <p className="text-[11px] text-stone-400">Đã lên Fanpage FB</p>
            <p className="text-lg font-bold text-emerald-400 mt-0.5">{publishedCount}</p>
          </div>
          <div className="bg-stone-900/70 rounded-xl px-3.5 py-2.5 border border-stone-800">
            <p className="text-[11px] text-stone-400">Cần xử lý lỗi</p>
            <p className={`text-lg font-bold mt-0.5 ${failedCount > 0 ? 'text-red-400' : 'text-stone-500'}`}>
              {failedCount}
            </p>
          </div>
        </div>
      </div>

      {/* CALENDAR ANALYTICS CAMPAIGN CONTEXT CARD (PRE-FILLED ONLY, NO AUTO-PUBLISH) */}
      {campaignContext && (
        <div className="rounded-2xl bg-[#FDFBF7] border border-[#2F6F5E]/30 p-4 sm:p-5 space-y-3.5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] font-semibold text-[#2F6F5E]">
                <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ngữ Cảnh Chiến Dịch Từ Lịch Đỏ – Lịch Xanh</span>
              </div>
              <p className="text-xs sm:text-sm text-[#1C1917] font-medium">
                Tháng mục tiêu:{' '}
                <span className="font-mono font-semibold">
                  {campaignContext.month || 'Chưa xác định'}
                </span>
                {campaignContext.season ? ` • ${campaignContext.season}` : ''}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/admin/calendar"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-stone-200 hover:border-[#A68256] text-xs font-medium text-[#1C1917] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-[#8C6D46]" aria-hidden="true" />
                <span>Quay lại Lịch Cưới</span>
              </Link>
              <button
                type="button"
                onClick={() => setCampaignContext(null)}
                aria-label="Đóng thẻ ngữ cảnh chiến dịch"
                className="p-1.5 rounded-lg hover:bg-stone-200/70 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {/* Promo Days */}
            <div className="rounded-xl bg-white border border-stone-200/80 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-[#2F6F5E]">
                <CalendarDays className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ngày Lịch Xanh Trống</span>
              </div>
              {campaignContext.promoDays.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {campaignContext.promoDays.map((dateKey) => (
                    <span
                      key={dateKey}
                      className="px-2 py-0.5 rounded-full bg-[#F2F7F5] border border-[#2F6F5E]/25 font-mono font-semibold text-[#1E4D40]"
                    >
                      {formatCampaignDdMm(dateKey)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-stone-500">Không có ngày đính kèm.</p>
              )}
            </div>

            {/* Recommended Album */}
            <div className="rounded-xl bg-white border border-stone-200/80 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-[#8C6D46]">
                <Images className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Bộ Ảnh Gợi Ý Đúng Mùa</span>
              </div>
              {campaignContext.albumTitle ? (
                <div className="space-y-0.5">
                  <p className="font-medium text-[#1C1917] line-clamp-1">
                    {campaignContext.albumTitle}
                  </p>
                  {(campaignContext.concept || campaignContext.location) && (
                    <p className="text-[11px] text-stone-500 line-clamp-1">
                      {[campaignContext.concept, campaignContext.location]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  )}
                  {campaignContext.albumSlug && (
                    <Link
                      href={`/bo-suu-tap/${campaignContext.albumSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8C6D46] hover:underline pt-0.5"
                    >
                      <span>Mở bộ ảnh</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              ) : (
                <p className="text-stone-500">Chưa có bộ ảnh đính kèm.</p>
              )}
            </div>

            {/* Suggested Voucher */}
            <div className="rounded-xl bg-white border border-stone-200/80 p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider font-semibold text-[#1C1917]">
                <Tag className="w-3.5 h-3.5 text-[#A68256] shrink-0" aria-hidden="true" />
                <span>Mã Ưu Đãi Đề Xuất</span>
              </div>
              {campaignContext.voucherCode ? (
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#A68256]/35 font-mono font-bold text-[#1C1917]">
                    {campaignContext.voucherCode}
                  </span>
                </div>
              ) : (
                <p className="text-stone-500">Chưa có mã ưu đãi.</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <p className="text-[11px] text-[#57534E]">
              Chỉ nạp sẵn ngữ cảnh để biên tập — hệ thống không tự động đăng bài lên Facebook khi chưa có thao tác xác nhận.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopyText('calendar-campaign-brief', campaignBriefText)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedId === 'calendar-campaign-brief' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                    <span>Đã sao chép gợi ý chiến dịch</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sao chép gợi ý chiến dịch</span>
                  </>
                )}
              </button>
              {readyCount > 0 && (
                <button
                  type="button"
                  onClick={handleInsertCampaignPromoToReadyDraft}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#F2F7F5] border border-[#2F6F5E]/35 text-[#1E4D40] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Chèn vào bản nháp bài chờ đăng</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUOTA WAIT STATUS BANNER (WAITING_QUOTA) */}
      {quotaWait?.isWaiting && (
        <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/95 text-amber-950 text-xs sm:text-sm flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-medium leading-relaxed">
              ⏳ Đang chờ hồi hạn mức PlusMoments AI (tự chạy lại lúc{' '}
              <strong className="font-mono">{quotaWait.nextRetryTimeVn || '--:--'}</strong>)
              {quotaWait.label ? ` — ${quotaWait.label}` : ''}. Hệ thống tuyệt đối không sinh bài bằng văn mẫu tĩnh.
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-md bg-amber-200/80 text-amber-900 font-mono text-[10px] font-bold shrink-0">
            WAITING_QUOTA
          </span>
        </div>
      )}

      {/* FEEDBACK BANNER */}
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : banner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  banner.type === 'error' ? 'text-red-600' : 'text-amber-600'
                }`}
              />
            )}
            <span className="leading-relaxed">{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs opacity-60 hover:opacity-100 font-semibold cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {/* COMPACT 1-LINE STATUS BAR FOR CONFIG & CRON JOB (COLLAPSED BY DEFAULT) */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-stone-700">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  isEnabled ? 'bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.2)]' : 'bg-stone-400'
                }`}
              />
              <span>Lịch tự động: {isEnabled ? 'Đang bật' : 'Đang tắt'}</span>
            </span>
            <span className="text-stone-500">
              ({postsPerDay} bài/ngày:{' '}
              <span className="font-mono font-semibold text-stone-800">
                {scheduleTimes.join(' • ')}
              </span>
              )
            </span>
            <span className="text-stone-300 hidden sm:inline">•</span>
            <span className="inline-flex items-center gap-1 text-stone-600">
              <span>Fanpage ID:</span>
              <span className="font-mono font-semibold text-stone-900">
                {effectiveFbPageId || fbPageId || 'Chưa kết nối'}
              </span>
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                autoPublishToFb
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-stone-100 text-stone-600 border-stone-200'
              }`}
            >
              {autoPublishToFb ? 'Auto-Publish FB: Bật' : 'Chế độ duyệt thủ công'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsSettingsOpen((prev) => !prev)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer shrink-0 ${
              isSettingsOpen
                ? 'bg-stone-900 text-white border-stone-900 hover:bg-stone-800'
                : 'bg-stone-50 text-stone-800 border-stone-200 hover:bg-stone-100 hover:border-stone-300'
            }`}
          >
            <Settings className={`w-3.5 h-3.5 ${isSettingsOpen ? 'text-amber-400' : 'text-stone-600'}`} />
            <span>Cấu Hình &amp; Cron Job</span>
            {isSettingsOpen ? (
              <ChevronUp className="w-3.5 h-3.5 opacity-80" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            )}
          </button>
        </div>

        {/* EXPANDABLE QUICK CONFIGURATION + CRON PANEL */}
        {isSettingsOpen && (
          <div className="p-5 pt-4 border-t border-stone-200 bg-stone-50/50 grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* CONFIG FORM (7 COLS) */}
            <div className="xl:col-span-7 bg-white rounded-2xl border border-stone-200 shadow-xs p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3.5">
                <div>
                  <h2 className="font-serif font-bold text-stone-900 text-base">
                    Cấu Hình Lịch Tự Động & Kết Nối Fanpage
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Hỗ trợ 2 chế độ: Tự động soạn sẵn để duyệt / tải ZIP, hoặc Tự động đăng thẳng qua Facebook Graph API v24.0.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={savingConfig}
                  className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-amber-400" />}
                  <span>Lưu Cấu Hình</span>
                </button>
              </div>

              {/* TOGGLES */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-stone-200 bg-stone-50/70 cursor-pointer hover:border-stone-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={isEnabled}
                    onChange={(e) => setIsEnabled(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-stone-900">
                      Bật Tự Động Soạn Bài Hằng Ngày
                    </span>
                    <span className="block text-[11px] text-stone-500 mt-0.5">
                      Cron job mỗi ngày sẽ tự động sinh đủ {postsPerDay} bài theo khung giờ vàng.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3.5 rounded-xl border border-stone-200 bg-stone-50/70 cursor-pointer hover:border-stone-300 transition-colors">
                  <input
                    type="checkbox"
                    checked={autoPublishToFb}
                    onChange={(e) => setAutoPublishToFb(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-stone-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-stone-900">
                      Tự Động Đăng Thẳng Lên Facebook
                    </span>
                    <span className="block text-[11px] text-stone-500 mt-0.5">
                      Đến giờ hẹn, Cron sẽ tự đẩy ảnh & caption qua Graph API. Tắt nếu muốn duyệt thủ công.
                    </span>
                  </div>
                </label>
              </div>

              {/* SCHEDULE TIMES */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Khung Giờ Vàng Đăng Bài (Giờ Việt Nam • UTC+7)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-stone-500">Số bài/ngày:</span>
                    <select
                      value={postsPerDay}
                      onChange={(e) => handlePostsPerDayChange(Number(e.target.value))}
                      className="text-xs font-semibold border border-stone-200 rounded-lg px-2 py-1 bg-white text-stone-900 focus:outline-none focus:border-amber-500"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n} bài/ngày
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {scheduleTimes.map((timeVal, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-stone-200 bg-white"
                    >
                      <span className="text-xs font-semibold text-stone-600">Bài #{idx + 1}</span>
                      <input
                        type="time"
                        value={timeVal}
                        onChange={(e) => handleTimeChange(idx, e.target.value)}
                        className="text-xs font-mono font-bold text-stone-900 focus:outline-none cursor-pointer"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* FACEBOOK PAGE CREDENTIALS */}
              <div className="pt-3 border-t border-stone-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                    <Facebook className="w-3.5 h-3.5 text-blue-600" />
                    <span>Kết Nối Facebook Graph API (Page ID & Page Access Token)</span>
                  </h3>
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingFb}
                    className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {testingFb ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plug className="w-3 h-3" />}
                    <span>Test Kết Nối FB</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Facebook Page ID
                    </label>
                    <input
                      type="text"
                      value={fbPageId}
                      onChange={(e) => setFbPageId(e.target.value)}
                      placeholder="VD: 688979630957776 (hoặc để trống nếu dùng .env)"
                      className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-stone-200 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-stone-600 mb-1">
                      Page Access Token (Quyền pages_manage_posts)
                    </label>
                    <div className="relative">
                      <input
                        type={showToken ? 'text' : 'password'}
                        value={fbAccessToken}
                        onChange={(e) => setFbAccessToken(e.target.value)}
                        placeholder="EAAG... (Long-lived Page Access Token)"
                        className="w-full pl-3 pr-9 py-2 text-xs font-mono rounded-xl border border-stone-200 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowToken((v) => !v)}
                        aria-label={showToken ? 'Ẩn token' : 'Hiện token'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                      >
                        {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* CRON JOB PANEL (5 COLS) */}
            <div className="xl:col-span-5 bg-white rounded-2xl border border-stone-200 shadow-xs p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-stone-100 pb-3.5">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-stone-900 text-amber-400">
                      <Terminal className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-serif font-bold text-stone-900 text-base">
                        Cài Đặt Cron Job trên aaPanel
                      </h2>
                      <p className="text-[11px] text-stone-500">
                        Chạy tự động mỗi 15 phút để tạo bài & canh đúng giờ vàng VN
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-stone-600 uppercase tracking-wider">
                      Lệnh Cron Job (Copy 1-Click)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText('cron-cmd', cronCommand)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      {copiedId === 'cron-cmd' ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700">Đã Copy!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Lệnh</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3 rounded-xl bg-stone-950 text-amber-300 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all leading-relaxed border border-stone-800">
                    {cronCommand || '*/15 * * * * curl -s "https://plusmoments.vn/api/cron/social-autopost?secret=..."'}
                  </pre>
                </div>

                <ol className="text-xs text-stone-600 space-y-1.5 list-decimal pl-4 leading-relaxed">
                  <li>
                    Vào <strong>aaPanel → Cron → Add Task</strong>, chọn Type: <code className="px-1 py-0.5 bg-stone-100 rounded text-[11px]">Shell Script</code>.
                  </li>
                  <li>
                    Chọn chu kỳ <strong>Every 15 Minutes</strong> và dán lệnh <code className="px-1 py-0.5 bg-stone-100 rounded text-[11px]">curl -s &quot;...&quot;</code> vào Script Content.
                  </li>
                  <li>
                    Đảm bảo đặt biến <code className="px-1 py-0.5 bg-stone-100 rounded text-[11px]">CRON_SECRET</code> trong <code className="px-1 py-0.5 bg-stone-100 rounded text-[11px]">.env</code> trên VPS để bảo mật tuyệt đối.
                  </li>
                </ol>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-900 leading-relaxed">
                <strong>Cơ chế chống trùng ảnh 30 ngày:</strong> Mỗi lần chọn ảnh, hệ thống tự động loại trừ toàn bộ ảnh đã nằm trong <code className="font-mono bg-white px-1 rounded">ScheduledSocialPost</code> của 30 ngày gần nhất và chỉ gom ảnh cùng bối cảnh ngữ nghĩa.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2-TAB SWITCHER: TODAY'S QUEUE vs PUBLISHING HISTORY & EXECUTION LOGS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`relative px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl flex items-center gap-2 transition-colors cursor-pointer border border-b-0 ${
              activeTab === 'queue'
                ? 'bg-white text-stone-950 border-stone-200 -mb-px shadow-2xs'
                : 'bg-stone-100/70 text-stone-500 border-transparent hover:text-stone-800 hover:bg-stone-100'
            }`}
          >
            <Calendar className={`w-4 h-4 ${activeTab === 'queue' ? 'text-amber-600' : 'text-stone-400'}`} />
            <span>Hàng Đợi Hôm Nay</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                activeTab === 'queue'
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-stone-200/80 text-stone-600'
              }`}
            >
              {todayPosts.length} bài
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`relative px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl flex items-center gap-2 transition-colors cursor-pointer border border-b-0 ${
              activeTab === 'history'
                ? 'bg-white text-stone-950 border-stone-200 -mb-px shadow-2xs'
                : 'bg-stone-100/70 text-stone-500 border-transparent hover:text-stone-800 hover:bg-stone-100'
            }`}
          >
            <History className={`w-4 h-4 ${activeTab === 'history' ? 'text-amber-600' : 'text-stone-400'}`} />
            <span>Lịch Sử &amp; Log Đã Đăng</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                activeTab === 'history'
                  ? 'bg-stone-900 text-amber-300'
                  : 'bg-stone-200/80 text-stone-600'
              }`}
            >
              {historyTotalAll}
            </span>
          </button>
        </div>

        {activeTab === 'history' && (
          <button
            type="button"
            onClick={() => fetchHistory()}
            disabled={historyLoading}
            className="mb-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
            <span>Tải lại log</span>
          </button>
        )}
      </div>

      {/* TAB 1: TODAY'S QUEUE CARDS */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-serif font-bold text-lg text-stone-900">
                Hàng Đợi Bài Đăng Hôm Nay ({todayPosts.length} bài)
              </h2>
              <p className="text-xs text-stone-500">
                Xem trước bố cục lưới 5 ảnh Facebook, chỉnh sửa nội dung, tải gói ZIP chuẩn thứ tự 01–08 hoặc đăng trực tiếp lên Fanpage.
              </p>
            </div>
            {todayPosts.length > 0 && (
              <button
                type="button"
                onClick={handleRewriteTodayPosts}
                disabled={rewritingToday || loading}
                className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-200 border border-amber-500/40 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {rewritingToday ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang viết lại cả {todayPosts.length} bài...</span>
                  </>
                ) : (
                  <span>Viết Lại Cả {todayPosts.length === 3 ? '3' : todayPosts.length} Bài Hôm Nay</span>
                )}
              </button>
            )}
          </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-12 flex flex-col items-center justify-center text-stone-500 gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
            <span className="text-xs font-medium">Đang tải hàng đợi Auto-Post hôm nay...</span>
          </div>
        ) : todayPosts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
              <Aperture className="w-6 h-6" />
            </div>
            <h3 className="font-serif font-bold text-stone-900 text-base">
              Chưa có bài đăng nào trong hàng đợi hôm nay
            </h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
              Nhấn nút bên dưới để AI tự động chọn ngẫu nhiên Album, nhặt 5–8 ảnh chưa từng đăng gần đây, phân tích Vision và soạn sẵn {postsPerDay} bài hoàn chỉnh cho 3 khung giờ vàng hôm nay.
            </p>
            <button
              type="button"
              onClick={handleGenerateToday}
              disabled={generatingToday}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              {generatingToday ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>AI đang tạo {postsPerDay} bài...</span>
                </>
              ) : (
                <>
                  <Aperture className="w-4 h-4 text-amber-400" />
                  <span>Tạo Ngay {postsPerDay} Bài Cho Hôm Nay</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5">
            {todayPosts.map((post) => {
              const busy = busyPostAction[post.id];
              const draftCaption = captionDrafts[post.id] ?? post.caption;
              const isCaptionDirty = draftCaption !== post.caption;
              const topTwo = post.imageUrls.slice(0, 2);
              const nextThree = post.imageUrls.slice(2, 5);
              const extraCount = Math.max(0, post.imageUrls.length - 5);

              return (
                <div
                  key={post.id}
                  className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden"
                >
                  {/* CARD HEADER */}
                  <div className="px-5 py-3.5 bg-stone-50/90 border-b border-stone-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-900 text-amber-300 text-xs font-bold font-mono">
                        <Clock className="w-3.5 h-3.5" />
                        BÀI #{post.slotIndex} • {formatVietnamTime(post.scheduledFor)}
                      </span>

                      <span className="text-xs font-semibold text-stone-700">
                        {getSlotLabel(post.slotIndex)}
                      </span>

                      {/* STATUS BADGE */}
                      {post.status === 'PUBLISHED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Đã đăng FB
                        </span>
                      ) : post.status === 'FAILED' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 text-[11px] font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          Đăng thất bại
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-semibold">
                          <Aperture className="w-3 h-3" />
                          Sẵn sàng đăng
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {post.albumTitle && (
                        <a
                          href={post.albumSlug ? `/bo-suu-tap/${post.albumSlug}` : '/bo-suu-tap'}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Mở trang bộ sưu tập công khai trên website"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-medium text-stone-700 hover:border-amber-400 hover:text-stone-950 transition-colors"
                        >
                          <Images className="w-3 h-3 text-amber-600 shrink-0" />
                          <span className="truncate max-w-[200px]">{post.albumTitle}</span>
                          <ExternalLink className="w-3 h-3 text-stone-400 shrink-0" />
                        </a>
                      )}

                      {post.fbPostId && (
                        <a
                          href={`https://www.facebook.com/${post.fbPostId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold hover:bg-blue-100 transition-colors"
                        >
                          <span>Xem bài trên FB</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeletePost(post)}
                        disabled={Boolean(busy)}
                        title="Xóa bài này khỏi hàng đợi hôm nay"
                        className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* ERROR MESSAGE BAR IF FAILED */}
                  {post.status === 'FAILED' && post.errorMessage && (
                    <div className="px-5 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>
                        <strong>Chi tiết lỗi Graph API:</strong> {post.errorMessage}
                      </span>
                    </div>
                  )}

                  {/* CARD BODY: LEFT PHOTO GRID PREVIEW + RIGHT CAPTION EDITOR */}
                  <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* FACEBOOK 5-PHOTO GRID PREVIEW (5 COLS) */}
                    <div className="lg:col-span-5 space-y-3">
                      <div className="flex items-center justify-between text-[11px] text-stone-500">
                        <span className="font-semibold text-stone-700">
                          Lưới 5 ảnh đầu Facebook ({post.imageUrls.length} ảnh đã chọn theo Chunks)
                        </span>
                        <span className="font-mono text-[10px] text-stone-400">
                          #1–#2 Bìa chính • #3–#5 Lưới dưới
                        </span>
                      </div>

                      {/* 2 TOP + 3 BOTTOM FACEBOOK LAYOUT */}
                      <div className="space-y-1.5 rounded-xl overflow-hidden bg-stone-100 p-1.5 border border-stone-200">
                        <div className="grid grid-cols-2 gap-1.5">
                          {topTwo.map((url, idx) => (
                            <button
                              key={`${post.id}-top-${idx}`}
                              type="button"
                              onClick={() => setLightboxUrl(url)}
                              className="relative aspect-[4/3] rounded-lg overflow-hidden bg-stone-200 group cursor-pointer"
                            >
                              <img
                                src={url}
                                alt={`Ảnh #${idx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-amber-300 text-[10px] font-mono font-bold">
                                #{idx + 1}
                              </span>
                            </button>
                          ))}
                        </div>

                        {nextThree.length > 0 && (
                          <div className="grid grid-cols-3 gap-1.5">
                            {nextThree.map((url, idx) => {
                              const photoNum = idx + 3;
                              const isLastVisibleWithExtra = idx === 2 && extraCount > 0;
                              return (
                                <button
                                  key={`${post.id}-bot-${idx}`}
                                  type="button"
                                  onClick={() => setLightboxUrl(url)}
                                  className="relative aspect-square rounded-lg overflow-hidden bg-stone-200 group cursor-pointer"
                                >
                                  <img
                                    src={url}
                                    alt={`Ảnh #${photoNum}`}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  />
                                  <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-mono font-semibold">
                                    #{photoNum}
                                  </span>
                                  {isLastVisibleWithExtra && (
                                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
                                      <span className="text-white font-bold text-lg">+{extraCount}</span>
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* EXTRA PHOTOS STRIP IF > 5 */}
                      {post.imageUrls.length > 5 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                          {post.imageUrls.slice(5).map((url, idx) => (
                            <button
                              key={`${post.id}-extra-${idx}`}
                              type="button"
                              onClick={() => setLightboxUrl(url)}
                              className="relative w-14 h-14 rounded-lg overflow-hidden border border-stone-200 shrink-0 cursor-pointer hover:border-amber-500 transition-colors"
                            >
                              <img src={url} alt={`Ảnh #${idx + 6}`} className="w-full h-full object-cover" />
                              <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/70 text-white text-[9px] font-mono">
                                #{idx + 6}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* METADATA CHIPS */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 text-[11px] font-medium border border-stone-200">
                          <BookOpen className="w-3 h-3 text-amber-600" />
                          Bộ:{' '}
                          {(post.chunksUsed || [])
                            .find((c) => c.startsWith('__ALBUM_SOURCE__:'))
                            ?.replace('__ALBUM_SOURCE__:', '') ||
                            post.albumTitle?.replace(/^\[Blog SEO\]\s*/i, '') ||
                            'PlusMoments Editorial'}{' '}
                          • Khớp {post.imageUrls.length} ảnh theo ngữ cảnh
                        </span>
                        {post.styleLabel && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 text-[11px] font-medium border border-amber-200">
                            <Aperture className="w-3 h-3 text-amber-600" />
                            {post.styleLabel}
                          </span>
                        )}
                      </div>
                      <ChunkMatchInspector proofs={post.chunkMatchProof} />
                    </div>

                    {/* CAPTION EDITOR & ACTIONS (7 COLS) */}
                    <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
                      <div className="space-y-2 flex-1 flex flex-col">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <label className="text-xs font-semibold text-stone-800">
                              Caption Facebook (Zero-Link • Tối ưu Reach)
                            </label>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              3s Hook
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-stone-400 font-mono">
                              {draftCaption.length} ký tự
                            </span>
                            {isCaptionDirty && (
                              <button
                                type="button"
                                onClick={() => handleSaveCaption(post)}
                                disabled={Boolean(busy)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {busy === 'saving' ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Save className="w-3 h-3" />
                                )}
                                <span>Lưu Chỉnh Sửa</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <textarea
                          rows={10}
                          value={draftCaption}
                          onChange={(e) =>
                            setCaptionDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          className="w-full flex-1 p-3.5 text-xs sm:text-[13px] leading-relaxed text-stone-800 bg-stone-50/50 rounded-xl border border-stone-200 focus:bg-white focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 resize-y"
                        />

                        {/* AUTO FIRST-COMMENT CONTEXT-AWARE EDITOR */}
                        {(() => {
                          const targetUrl = post.albumSlug
                            ? `https://plusmoments.vn/bo-suu-tap/${post.albumSlug}`
                            : 'https://plusmoments.vn/bo-suu-tap';
                          const savedFc = (post.firstComment || '').trim();
                          const draftFc =
                            firstCommentDrafts[post.id] ??
                            (savedFc ||
                              `Mời hai bạn xem trọn bộ ảnh chất lượng cao tại ${targetUrl}, hoặc nhắn Zalo 0901 577 993 để PlusMoments tư vấn concept riêng nhé.`);
                          const isFcModified = draftFc.trim() !== savedFc && draftFc.trim().length > 0;
                          const isRegenFc = busy === 'regen_fc';
                          const isSavingFc = busy === 'saving_fc';
                          return (
                            <div className="mt-2 p-3 rounded-xl bg-[#F0F2F5] border border-stone-200/90 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] uppercase tracking-wider font-bold text-blue-700 flex items-center gap-1.5">
                                  <span className="w-2 h-2 rounded-full bg-blue-600 inline-block" />
                                  Bình luận đầu tiên tự động (Auto First Comment)
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                  {isFcModified && (
                                    <button
                                      type="button"
                                      disabled={Boolean(busy)}
                                      onClick={() => handleSaveFirstComment(post)}
                                      className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    >
                                      {isSavingFc ? (
                                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                      ) : (
                                        <Save className="w-2.5 h-2.5" />
                                      )}
                                      <span>Lưu Comment</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={Boolean(busy)}
                                    onClick={() => handleRegenerateFirstComment(post)}
                                    className="px-2.5 py-0.5 rounded-md bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    {isRegenFc ? (
                                      <Loader2 className="w-2.5 h-2.5 animate-spin" />
                                    ) : (
                                      <Aperture className="w-2.5 h-2.5 text-[#D4B996]" />
                                    )}
                                    <span>
                                      {isRegenFc ? 'Đang viết...' : 'Viết Lại Comment Theo Ngữ Cảnh'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(`fc-${post.id}`, draftFc)}
                                    className="text-[10px] font-semibold text-stone-600 hover:text-stone-900 underline underline-offset-2 cursor-pointer"
                                  >
                                    {copiedId === `fc-${post.id}` ? 'Đã copy' : 'Copy bình luận'}
                                  </button>
                                </div>
                              </div>
                              <div className="flex items-start gap-2.5">
                                <div className="w-7 h-7 rounded-full bg-[#1C1917] text-[#D4B996] text-[10px] font-serif font-bold flex items-center justify-center shrink-0 mt-0.5">
                                  PM
                                </div>
                                <div className="flex-1 min-w-0 bg-white rounded-2xl px-3.5 py-2.5 border border-stone-200/80 shadow-2xs space-y-1.5">
                                  <p className="font-semibold text-[11px] text-stone-900">
                                    PlusMoments — Wedding Pictures &amp; Films
                                  </p>
                                  <textarea
                                    rows={4}
                                    value={draftFc}
                                    onChange={(e) => {
                                      setFirstCommentDrafts((prev) => ({
                                        ...prev,
                                        [post.id]: e.target.value,
                                      }));
                                      e.currentTarget.style.height = 'auto';
                                      e.currentTarget.style.height = `${Math.max(108, e.currentTarget.scrollHeight)}px`;
                                    }}
                                    onBlur={() => {
                                      if (isFcModified && !busy) {
                                        handleSaveFirstComment(post);
                                      }
                                    }}
                                    placeholder="Bình luận đầu tiên khớp ngữ cảnh bài đăng..."
                                    className="w-full min-h-[108px] text-xs sm:text-[13px] text-stone-800 leading-relaxed whitespace-pre-wrap break-words bg-transparent border border-transparent hover:border-stone-200 focus:border-amber-500 focus:bg-stone-50/40 rounded-lg p-1.5 -m-1 focus:outline-none resize-y"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      {/* ACTION BUTTONS */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-100">
                        <button
                          type="button"
                          onClick={() => handlePublishNow(post)}
                          disabled={Boolean(busy)}
                          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {busy === 'publishing' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>{post.status === 'PUBLISHED' ? 'Đăng Lại Lên FB' : 'Đăng Lên FB Ngay'}</span>
                        </button>

                        {post.status === 'PUBLISHED' && post.fbPostId && (
                          <button
                            type="button"
                            onClick={() => handleUpdateFbCaption(post)}
                            disabled={Boolean(busy)}
                            title="Cập nhật trực tiếp nội dung caption sạch lên bài viết Facebook hiện tại mà không mất ảnh hay tương tác"
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {busy === 'updating_fb' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Pencil className="w-3.5 h-3.5" />
                            )}
                            <span>Cập Nhật Lại Caption Trên FB</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRewritePost(post, false)}
                          disabled={Boolean(busy)}
                          className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {busy === 'rewriting' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                          ) : (
                            <Aperture className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          <span>AI Viết Lại Bài Này</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRewritePost(post, true)}
                          disabled={Boolean(busy)}
                          className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {busy === 'refreshing' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Shuffle className="w-3.5 h-3.5" />
                          )}
                          <span>Đổi Bộ Ảnh Mới</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadZip(post)}
                          disabled={Boolean(busy)}
                          className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {busy === 'downloading' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                          ) : (
                            <Download className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>Tải Gói {post.imageUrls.length} Ảnh (.ZIP)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyText(`post-${post.id}`, draftCaption)}
                          className="px-3 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ml-auto"
                        >
                          {copiedId === `post-${post.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-700">Đã Copy</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Nội Dung</span>
                            </>
                          )}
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
      )}

      {/* TAB 2: PUBLISHING HISTORY & CRON EXECUTION LOGS */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {/* FILTER & SEARCH TOOLBAR */}
          <div className="bg-white rounded-2xl border border-stone-200 shadow-xs p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* STATUS FILTER PILLS */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setHistoryStatus('ALL');
                  setHistoryPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  historyStatus === 'ALL'
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                <span>Tất cả</span>
                <span className="font-mono text-[11px] opacity-80">({historyCounts.all})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHistoryStatus('PUBLISHED');
                  setHistoryPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  historyStatus === 'PUBLISHED'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã đăng FB</span>
                <span className="font-mono text-[11px] opacity-85">({historyCounts.published})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setHistoryStatus('FAILED');
                  setHistoryPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  historyStatus === 'FAILED'
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-red-50/70 text-red-800 border-red-200 hover:bg-red-100'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Lỗi đăng bài</span>
                <span className="font-mono text-[11px] opacity-85">({historyCounts.failed})</span>
              </button>
            </div>

            {/* SEARCH BOX */}
            <div className="relative w-full lg:w-96">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearchInput}
                onChange={(e) => setHistorySearchInput(e.target.value)}
                placeholder="Tìm theo tên Album, nội dung bài viết hoặc mã lỗi..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-stone-200 bg-stone-50/60 focus:bg-white focus:outline-none focus:border-amber-500 transition-colors"
              />
              {historySearchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setHistorySearchInput('');
                    setHistorySearch('');
                    setHistoryPage(1);
                  }}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* HISTORY EXECUTION LOG LIST */}
          {historyLoading ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-12 flex flex-col items-center justify-center text-stone-500 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
              <span className="text-xs font-medium">Đang tải lịch sử &amp; log thực thi...</span>
            </div>
          ) : historyItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-12 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto">
                <History className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-stone-900 text-base">
                Chưa có bản ghi lịch sử nào phù hợp
              </h3>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Khi Cron tự động chạy hoặc Admin bấm đăng bài lên Facebook, toàn bộ thời gian thực thi, liên kết bài viết Facebook và mã lỗi (nếu có) sẽ được lưu tại đây.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {historyItems.map((item) => {
                const busy = busyPostAction[item.id];
                const execTimeIso = item.publishedAt || item.scheduledFor;
                const isManual = item.triggerSource === 'MANUAL';
                const previewThumbs = (item.imageUrls || []).slice(0, 5);
                const extraPhotos = Math.max(0, (item.imageUrls || []).length - 5);

                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden hover:border-stone-300 transition-colors"
                  >
                    <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-start gap-4">
                      {/* LEFT: EXECUTION TIME + TRIGGER SOURCE + THUMBNAIL STRIP */}
                      <div className="lg:w-72 shrink-0 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-stone-900 text-amber-300 text-[11px] font-mono font-bold">
                            <Clock className="w-3 h-3" />
                            {formatVietnamDateTime(execTimeIso)}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-600 text-[10px] font-mono font-semibold border border-stone-200">
                            Bài #{item.slotIndex}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {isManual ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                              <MousePointerClick className="w-3 h-3" />
                              Đăng Thủ Công
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-semibold">
                              <Bot className="w-3 h-3" />
                              Cron Tự Động
                            </span>
                          )}

                          {item.publishedAt && (
                            <span className="text-[10px] text-stone-400">
                              Lịch hẹn: {formatVietnamTime(item.scheduledFor)}
                            </span>
                          )}
                        </div>

                        {/* 5-PHOTO MINI THUMBNAIL STRIP */}
                        {previewThumbs.length > 0 && (
                          <div className="flex items-center gap-1.5 pt-0.5">
                            {previewThumbs.map((url, idx) => (
                              <button
                                key={`${item.id}-thumb-${idx}`}
                                type="button"
                                onClick={() => setLightboxUrl(url)}
                                className="relative w-12 h-12 rounded-lg overflow-hidden border border-stone-200 bg-stone-100 shrink-0 cursor-pointer hover:border-amber-500 transition-colors"
                              >
                                <img
                                  src={url}
                                  alt={`Ảnh #${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                                {idx === 4 && extraPhotos > 0 && (
                                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                    <span className="text-white text-[11px] font-bold">
                                      +{extraPhotos}
                                    </span>
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* CENTER: ALBUM LINK + 2-LINE CAPTION PREVIEW + ERROR DETAILS */}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={item.albumSlug ? `/bo-suu-tap/${item.albumSlug}` : '/bo-suu-tap'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-800 hover:border-amber-400 hover:text-stone-950 transition-colors max-w-full"
                          >
                            <Images className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span className="truncate">
                              {item.albumTitle || 'Bộ sưu tập PlusMoments'}
                            </span>
                            <ExternalLink className="w-3 h-3 text-stone-400 shrink-0" />
                          </a>

                          <span className="text-[11px] text-stone-400 font-mono">
                            {item.imageUrls?.length || 0} ảnh
                          </span>

                          {item.styleLabel && (
                            <span className="text-[11px] text-stone-500 bg-stone-100 px-2 py-0.5 rounded-md truncate max-w-[200px]">
                              {item.styleLabel}
                            </span>
                          )}
                        </div>

                        {/* 2-LINE CAPTION SUMMARY + VIEW FULL BUTTON */}
                        <div className="space-y-1.5">
                          <p className="text-xs text-stone-700 leading-relaxed line-clamp-2 whitespace-pre-line">
                            {item.caption}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setViewingPost(item)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:text-amber-900 hover:underline cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Xem toàn văn</span>
                            </button>
                            <span className="text-stone-300">•</span>
                            <button
                              type="button"
                              onClick={() => handleCopyText(`hist-copy-${item.id}`, item.caption)}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
                            >
                              {copiedId === `hist-copy-${item.id}` ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span className="text-emerald-700">Đã copy caption</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy caption</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* ERROR LOG BOX IF FAILED */}
                        {item.status === 'FAILED' && item.errorMessage && (
                          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800 flex items-start gap-2">
                            <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                            <span className="break-words leading-relaxed">
                              <strong>Log lỗi Graph API:</strong> {item.errorMessage}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* RIGHT: STATUS BADGE & DIRECT ACTION */}
                      <div className="lg:w-48 shrink-0 flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-stone-100">
                        {item.status === 'PUBLISHED' ? (
                          <>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Đã đăng FB
                            </span>
                            {item.fbPostId && (
                              <>
                                <a
                                  href={`https://www.facebook.com/${item.fbPostId}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
                                >
                                  <span>Xem bài trên FB</span>
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleUpdateFbCaption(item)}
                                  disabled={Boolean(busy)}
                                  title="Làm sạch và cập nhật trực tiếp caption lên bài viết Facebook hiện tại"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {busy === 'updating_fb' ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Pencil className="w-3.5 h-3.5" />
                                  )}
                                  <span>Cập Nhật Caption FB</span>
                                </button>
                              </>
                            )}
                          </>
                        ) : item.status === 'FAILED' ? (
                          <>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 text-red-800 border border-red-200 text-xs font-semibold">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Lỗi
                            </span>
                            <button
                              type="button"
                              onClick={() => handlePublishNow(item)}
                              disabled={Boolean(busy)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {busy === 'publishing' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                              )}
                              <span>Thử Đăng Lại</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold">
                              <Clock className="w-3.5 h-3.5" />
                              Chưa đăng
                            </span>
                            <button
                              type="button"
                              onClick={() => handlePublishNow(item)}
                              disabled={Boolean(busy)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {busy === 'publishing' ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>Đăng Lên FB</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* PAGINATION BAR */}
              <div className="bg-white rounded-2xl border border-stone-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-stone-500">
                  Hiển thị{' '}
                  <strong className="text-stone-800">
                    {(historyPage - 1) * HISTORY_LIMIT + 1} –{' '}
                    {Math.min(historyPage * HISTORY_LIMIT, historyTotal)}
                  </strong>{' '}
                  trong tổng số <strong className="text-stone-800">{historyTotal}</strong> bản ghi
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={historyPage <= 1 || historyLoading}
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Trang trước</span>
                  </button>

                  <span className="px-2.5 py-1 rounded-lg bg-stone-100 text-xs font-mono font-semibold text-stone-700">
                    {historyPage} / {historyTotalPages}
                  </span>

                  <button
                    type="button"
                    disabled={historyPage >= historyTotalPages || historyLoading}
                    onClick={() => setHistoryPage((p) => Math.min(historyTotalPages, p + 1))}
                    className="px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>Trang sau</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* FULL CAPTION MODAL FOR HISTORY LOG ITEMS */}
      {viewingPost && (
        <div
          onClick={() => setViewingPost(null)}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 bg-stone-900 text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[11px] font-mono font-bold">
                    {formatVietnamDateTime(viewingPost.publishedAt || viewingPost.scheduledFor)}
                  </span>
                  <span className="text-[11px] text-stone-300">
                    {viewingPost.triggerSource === 'MANUAL' ? '👆 Đăng Thủ Công' : '🤖 Cron Tự Động'}
                  </span>
                </div>
                <h3 className="font-serif font-bold text-sm sm:text-base text-white truncate mt-1">
                  {viewingPost.albumTitle || 'Chi Tiết Bài Đăng Fanpage'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingPost(null)}
                aria-label="Đóng"
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {viewingPost.imageUrls && viewingPost.imageUrls.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {viewingPost.imageUrls.map((url, idx) => (
                    <button
                      key={`${viewingPost.id}-modal-img-${idx}`}
                      type="button"
                      onClick={() => setLightboxUrl(url)}
                      className="relative w-20 h-20 rounded-xl overflow-hidden border border-stone-200 shrink-0 cursor-pointer hover:border-amber-500"
                    >
                      <img src={url} alt={`Ảnh #${idx + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute top-1 left-1 px-1 rounded bg-black/70 text-white text-[10px] font-mono">
                        #{idx + 1}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {viewingPost.errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                  <strong>Chi tiết lỗi Graph API:</strong> {viewingPost.errorMessage}
                </div>
              )}

              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-xs sm:text-[13px] text-stone-800 leading-relaxed whitespace-pre-wrap">
                {viewingPost.caption}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyText(`modal-copy-${viewingPost.id}`, viewingPost.caption)}
                  className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === `modal-copy-${viewingPost.id}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Đã Copy Nội Dung</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-400" />
                      <span>Copy Toàn Bộ Nội Dung</span>
                    </>
                  )}
                </button>

                {viewingPost.imageUrls?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleDownloadZip(viewingPost)}
                    disabled={Boolean(busyPostAction[viewingPost.id])}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tải Gói Ảnh (.ZIP)</span>
                  </button>
                )}

                {viewingPost.fbPostId && (
                  <a
                    href={`https://www.facebook.com/${viewingPost.fbPostId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Xem bài trên FB</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <button
                type="button"
                onClick={() => setViewingPost(null)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIMPLE LIGHTBOX MODAL */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={lightboxUrl}
            alt="Xem ảnh phóng to"
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}

export default function AdminSocialAutopilotPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-stone-400 text-xs flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Đang tải Trợ Lý Auto-Post Fanpage...</span>
        </div>
      }
    >
      <AdminSocialAutopilotPageContent />
    </Suspense>
  );
}
