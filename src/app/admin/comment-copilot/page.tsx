'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  Sparkles,
  MessageSquarePlus,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  Plus,
  Trash2,
  Globe,
  Send,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Save,
  Bot,
  Link2,
  Search,
} from 'lucide-react';

interface MonitoredSource {
  id: string;
  name: string;
  pageUrl: string;
  pageId: string | null;
  isActive: boolean;
  createdAt: string;
}

interface CommentOpportunity {
  id: string;
  sourceType: 'OWN_PAGE_WEBHOOK' | 'EXTERNAL_PAGE_SCAN' | string;
  sourceName: string;
  postTitle: string | null;
  postUrl: string | null;
  commentId: string | null;
  commenterName: string;
  commentText: string;
  intentCategory: 'PRICING' | 'CONCEPT_LOCATION' | 'AUSPICIOUS_DATE' | 'GENERAL' | string;
  intentScore: number;
  matchedContentTitle: string | null;
  matchedContentUrl: string | null;
  suggestedReply: string;
  privateReplyText: string | null;
  privateReplySent: boolean;
  status: 'PENDING' | 'REPLIED' | 'IGNORED' | string;
  createdAt: string;
}

interface CopilotConfig {
  autoReplyComments: boolean;
  autoPrivateReply: boolean;
  webhookVerifyToken: string;
  fbConnected: boolean;
  fbPageId: string | null;
}

const INTENT_META: Record<string, { label: string; badgeClass: string }> = {
  PRICING: {
    label: 'Hỏi Báo Giá & Gói Chụp',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  CONCEPT_LOCATION: {
    label: 'Tìm Địa Điểm / Concept',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  AUSPICIOUS_DATE: {
    label: 'Hỏi Ngày Đẹp / Lịch Chụp',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  GENERAL: {
    label: 'Quan Tâm Chung',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
  },
};

export default function AdminCommentCopilotPage() {
  const [activeTab, setActiveTab] = useState<'external' | 'own_page'>('external');
  const [loading, setLoading] = useState(true);
  const [sources, setSources] = useState<MonitoredSource[]>([]);
  const [opportunities, setOpportunities] = useState<CommentOpportunity[]>([]);
  const [config, setConfig] = useState<CopilotConfig>({
    autoReplyComments: false,
    autoPrivateReply: false,
    webhookVerifyToken: 'plusmoments_fb_webhook_2026',
    fbConnected: false,
    fbPageId: null,
  });

  // Tab 1: Scan Form
  const [sourceName, setSourceName] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [postContext, setPostContext] = useState('');
  const [rawCommentsText, setRawCommentsText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [resolvingPostUrl, setResolvingPostUrl] = useState(false);
  const [postUrlAutoDetected, setPostUrlAutoDetected] = useState(false);

  // Add Source Form
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [addingSource, setAddingSource] = useState(false);
  const [resolvingNewSourceUrl, setResolvingNewSourceUrl] = useState(false);
  const [newSourceAutoDetected, setNewSourceAutoDetected] = useState(false);

  // Reply drafts & action states
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [altReplyDrafts, setAltReplyDrafts] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyOppId, setBusyOppId] = useState<string | null>(null);
  const [scanningSourceId, setScanningSourceId] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'REPLIED'>('PENDING');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 4000);
  };

  const fetchData = async () => {
    try {
      const res = await fetch('/api/admin/comment-copilot', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setSources(data.sources || []);
        setOpportunities(data.opportunities || []);
        if (data.config) setConfig(data.config);
        const drafts: Record<string, string> = {};
        const altDrafts: Record<string, string> = {};
        (data.opportunities || []).forEach((o: CommentOpportunity) => {
          drafts[o.id] = o.suggestedReply;
          if (o.privateReplyText) altDrafts[o.id] = o.privateReplyText;
        });
        setReplyDrafts(drafts);
        setAltReplyDrafts(altDrafts);
      }
    } catch (err) {
      console.error('Load comment copilot error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const externalOpportunities = useMemo(() => {
    const list = opportunities.filter((o) => o.sourceType === 'EXTERNAL_PAGE_SCAN');
    if (statusFilter === 'ALL') return list;
    return list.filter((o) => o.status === statusFilter);
  }, [opportunities, statusFilter]);

  const ownPageOpportunities = useMemo(
    () => opportunities.filter((o) => o.sourceType === 'OWN_PAGE_WEBHOOK'),
    [opportunities]
  );

  const pendingExternalCount = useMemo(
    () =>
      opportunities.filter((o) => o.sourceType === 'EXTERNAL_PAGE_SCAN' && o.status === 'PENDING')
        .length,
    [opportunities]
  );

  const pendingOwnCount = useMemo(
    () =>
      opportunities.filter((o) => o.sourceType === 'OWN_PAGE_WEBHOOK' && o.status === 'PENDING')
        .length,
    [opportunities]
  );

  const resolveFacebookUrlMetadata = async (
    targetUrl: string,
    mode: 'scan_form' | 'add_source'
  ) => {
    const clean = (targetUrl || '').trim();
    if (!clean || !/facebook\.com|fb\.watch|fb\.com/i.test(clean)) return;

    if (mode === 'scan_form') {
      setResolvingPostUrl(true);
      setPostUrlAutoDetected(false);
    } else {
      setResolvingNewSourceUrl(true);
      setNewSourceAutoDetected(false);
    }

    try {
      const res = await fetch('/api/admin/comment-copilot/resolve-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        if (mode === 'scan_form') {
          if (data.pageName) {
            setSourceName(data.pageName);
            setPostUrlAutoDetected(true);
          }
          if (data.postSummary && !postContext.trim()) {
            setPostContext(data.postSummary);
          }
          if (data.cleanUrl) {
            setPostUrl(data.cleanUrl);
          }
        } else {
          if (data.pageName) {
            setNewSourceName(data.pageName);
            setNewSourceAutoDetected(true);
          }
          if (data.cleanUrl) {
            setNewSourceUrl(data.cleanUrl);
          }
        }
      }
    } catch {
      // Silent fail so user can still type manually
    } finally {
      if (mode === 'scan_form') {
        setResolvingPostUrl(false);
      } else {
        setResolvingNewSourceUrl(false);
      }
    }
  };

  const handleAnalyzePaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!postUrl.trim() && !postContext.trim() && !rawCommentsText.trim()) || analyzing) return;

    setAnalyzing(true);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze_paste',
          sourceName: sourceName.trim() || 'Hội Nhóm Cưới Hỏi Facebook',
          postUrl: postUrl.trim(),
          postContext: postContext.trim(),
          rawCommentsText: rawCommentsText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'AI không thể phân tích bài viết lúc này.');
      }
      showToast(data.message || 'Đã phân tích & soạn câu trả lời thành công!');
      setRawCommentsText('');
      setPostContext('');
      setPostUrl('');
      setPostUrlAutoDetected(false);
      await fetchData();
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi phân tích bài viết.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleScanSavedSources = async (sourceId?: string) => {
    if (scanningSourceId) return;
    setScanningSourceId(sourceId || 'ALL');
    setScanNotice(null);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'scan_sources',
          ...(sourceId ? { sourceId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể quét nhóm lúc này.');
      }
      setScanNotice(data.message || 'Đã hoàn tất quét nhóm.');
      showToast(data.message || 'Đã hoàn tất quét nhóm.');
      if (data.foundLeadsCount > 0) {
        await fetchData();
      }
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi quét nhóm theo dõi.');
    } finally {
      setScanningSourceId(null);
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceUrl.trim() || addingSource) return;
    setAddingSource(true);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_source',
          name: newSourceName.trim(),
          pageUrl: newSourceUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setNewSourceName('');
      setNewSourceUrl('');
      showToast(data.message || 'Đã thêm nguồn theo dõi.');
      await fetchData();
    } catch (err: any) {
      alert(err?.message || 'Lỗi thêm nguồn.');
    } finally {
      setAddingSource(false);
    }
  };

  const handleDeleteSource = async (id: string) => {
    try {
      await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_source', id }),
      });
      setSources((prev) => prev.filter((s) => s.id !== id));
    } catch {}
  };

  const handleCopyAndOpen = async (
    opp: CommentOpportunity,
    overrideText?: string,
    copyKey?: string
  ) => {
    const replyText = (overrideText ?? replyDrafts[opp.id] ?? opp.suggestedReply).trim();
    const effectiveKey = copyKey || opp.id;
    try {
      await navigator.clipboard.writeText(replyText);
      setCopiedId(effectiveKey);
      setTimeout(() => setCopiedId((curr) => (curr === effectiveKey ? null : curr)), 2500);
    } catch {}

    if (opp.postUrl) {
      window.open(opp.postUrl, '_blank', 'noopener,noreferrer');
    }

    // Mark as REPLIED cleanly in DB
    try {
      await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          id: opp.id,
          status: 'REPLIED',
          suggestedReply: replyDrafts[opp.id] ?? opp.suggestedReply,
        }),
      });
      setOpportunities((prev) =>
        prev.map((item) => (item.id === opp.id ? { ...item, status: 'REPLIED' } : item))
      );
      showToast(`Đã copy câu trả lời cho ${opp.commenterName} & đánh dấu Đã Phản Hồi!`);
    } catch {}
  };

  const handleUpdateStatus = async (opp: CommentOpportunity, status: 'REPLIED' | 'IGNORED' | 'PENDING') => {
    setBusyOppId(opp.id);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          id: opp.id,
          status,
          suggestedReply: replyDrafts[opp.id] ?? opp.suggestedReply,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOpportunities((prev) =>
          prev.map((item) => (item.id === opp.id ? { ...item, status } : item))
        );
      }
    } finally {
      setBusyOppId(null);
    }
  };

  const handleSendOwnPageReply = async (opp: CommentOpportunity, sendPrivate: boolean) => {
    setBusyOppId(opp.id);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_own_page_reply',
          id: opp.id,
          sendPrivate,
          suggestedReply: replyDrafts[opp.id] ?? opp.suggestedReply,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể gửi phản hồi lên Facebook.');
      }
      showToast(data.message || 'Đã gửi phản hồi thành công!');
      await fetchData();
    } catch (err: any) {
      alert(err?.message || 'Lỗi gửi phản hồi.');
    } finally {
      setBusyOppId(null);
    }
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_config',
          autoReplyComments: config.autoReplyComments,
          autoPrivateReply: config.autoPrivateReply,
          webhookVerifyToken: config.webhookVerifyToken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      showToast(data.message || 'Đã lưu cấu hình Auto-Reply Fanpage!');
    } catch (err: any) {
      alert(err?.message || 'Lỗi lưu cấu hình.');
    } finally {
      setSavingConfig(false);
    }
  };

  const copyPlainText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 2000);
    } catch {}
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md px-4 py-3 rounded-2xl bg-[#1C1917] text-[#FAF7F2] border border-[#A68256]/40 shadow-xl text-xs sm:text-sm flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[#D4B996] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#A68256]/25 pb-5">
        <div className="space-y-1">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-semibold">
            ✦ AI SOCIAL COMMENT COPILOT
          </p>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#1C1917] font-normal">
            Kéo Khách Từ Comment &amp; Tự Động Tư Vấn Fanpage
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] font-light max-w-2xl">
            AI đọc ngữ cảnh bài viết &amp; bình luận, chấm điểm nhu cầu thật (1–10), tự động khớp bài Cẩm Nang Cưới / Bộ Sưu Tập thật trên <code className="font-mono text-[#8E6D45]">plusmoments.vn</code> và soạn sẵn câu chia sẻ tinh tế không spam.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 bg-[#F3EDE4] p-1 rounded-xl border border-[#A68256]/25 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('external')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'external'
                ? 'bg-[#1C1917] text-[#FAF7F2] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>Quét Bình Luận Các Page</span>
            {pendingExternalCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#A68256] text-white text-[10px] font-mono">
                {pendingExternalCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('own_page')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'own_page'
                ? 'bg-[#1C1917] text-[#FAF7F2] shadow-xs'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Tự Động Trả Lời Fanpage Nhà</span>
            {pendingOwnCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-mono">
                {pendingOwnCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-stone-400 gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#A68256]" />
          <span className="text-xs">Đang tải dữ liệu AI Comment Copilot...</span>
        </div>
      ) : activeTab === 'external' ? (
        /* =====================================================================
           TAB 1: QUÉT & PHÂN TÍCH BÌNH LUẬN TỪ CÁC PAGE (1-CLICK HUMAN-IN-THE-LOOP)
           ===================================================================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: PASTE ANALYZER + MONITORED SOURCES (5 COLS) */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleAnalyzePaste}
              className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg text-[#1C1917] font-medium">
                  Phân Tích Nhanh Bài Tìm Thợ &amp; Bình Luận
                </h2>
                <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                  1-Click An Toàn
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                    Link bài viết tìm thợ (dán 1 hoặc nhiều link/dòng)
                  </label>
                  <textarea
                    rows={2}
                    value={postUrl}
                    onChange={(e) => {
                      setPostUrl(e.target.value);
                      setPostUrlAutoDetected(false);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text');
                      if (pasted && !pasted.trim().includes('\n')) {
                        setTimeout(() => resolveFacebookUrlMetadata(pasted, 'scan_form'), 60);
                      }
                    }}
                    onBlur={() => {
                      if (postUrl.trim() && !postUrl.includes('\n') && !sourceName.trim()) {
                        resolveFacebookUrlMetadata(postUrl, 'scan_form');
                      }
                    }}
                    placeholder="Dán link bài viết Facebook (mỗi dòng 1 link nếu muốn quét hàng loạt)..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256] resize-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="block text-[11px] font-semibold text-stone-700">
                      Tên Fanpage / Nhóm nguồn
                    </label>
                    {resolvingPostUrl ? (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#8E6D45] font-medium">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        <span>Đang nhận diện Page...</span>
                      </span>
                    ) : postUrlAutoDetected ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full font-semibold">
                        ✓ Tự động nhận diện
                      </span>
                    ) : null}
                  </div>
                  <input
                    type="text"
                    value={sourceName}
                    onChange={(e) => {
                      setSourceName(e.target.value);
                      setPostUrlAutoDetected(false);
                    }}
                    placeholder="Tự điền khi dán link (hoặc nhập tay)"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                  Nội dung bài đăng gốc (Ngữ cảnh)
                </label>
                <textarea
                  rows={2}
                  value={postContext}
                  onChange={(e) => setPostContext(e.target.value)}
                  placeholder="Dán tóm tắt hoặc nội dung bài đăng mà khách đang bình luận bên dưới..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256] resize-y"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                  Danh sách bình luận kèm theo (Không bắt buộc — để trống nếu muốn AI trả lời thẳng chủ bài viết tìm thợ)
                </label>
                <textarea
                  rows={4}
                  value={rawCommentsText}
                  onChange={(e) => setRawCommentsText(e.target.value)}
                  placeholder={`(Tùy chọn) Dán bình luận nếu muốn AI phân tích thêm người comment bên dưới:\nNgọc Anh: Bộ ảnh áo dài này chụp ở đâu ở Sài Gòn vậy ạ?`}
                  className="w-full px-3 py-2.5 text-xs leading-relaxed rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256] resize-y font-sans"
                />
              </div>

              <button
                type="submit"
                disabled={analyzing || (!postUrl.trim() && !postContext.trim() && !rawCommentsText.trim())}
                className="w-full min-h-[46px] rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>AI đang đọc bài tìm thợ &amp; đối chiếu Lịch Đỏ–Xanh...</span>
                  </>
                ) : (
                  <span>✦ AI PHÂN TÍCH BÀI TÌM THỢ &amp; GEN CÂU TRẢ LỜI</span>
                )}
              </button>
            </form>

            {/* MONITORED SOURCES LIST */}
            <div className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs uppercase tracking-[0.16em] font-bold text-stone-700 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#A68256]" />
                  <span>Danh Sách Fanpage / Hội Nhóm Theo Dõi ({sources.length})</span>
                </h3>
                {sources.length > 0 && (
                  <button
                    type="button"
                    disabled={Boolean(scanningSourceId)}
                    onClick={() => handleScanSavedSources()}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[10px] font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {scanningSourceId === 'ALL' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Search className="w-3 h-3 text-[#D4B996]" />
                    )}
                    <span>✦ Quét Tất Cả Nhóm</span>
                  </button>
                )}
              </div>

              {scanNotice && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                  {scanNotice}
                </div>
              )}

              <form onSubmit={handleAddSource} className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="url"
                    value={newSourceUrl}
                    onChange={(e) => {
                      setNewSourceUrl(e.target.value);
                      setNewSourceAutoDetected(false);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text');
                      if (pasted) {
                        setTimeout(() => resolveFacebookUrlMetadata(pasted, 'add_source'), 60);
                      }
                    }}
                    onBlur={() => {
                      if (newSourceUrl.trim() && !newSourceName.trim()) {
                        resolveFacebookUrlMetadata(newSourceUrl, 'add_source');
                      }
                    }}
                    placeholder="Dán link Fanpage / Hội nhóm..."
                    className="sm:col-span-5 px-3 py-2 text-xs rounded-lg border border-stone-200 focus:outline-none focus:border-[#A68256]"
                  />
                  <div className="sm:col-span-5 relative">
                    <input
                      type="text"
                      value={newSourceName}
                      onChange={(e) => {
                        setNewSourceName(e.target.value);
                        setNewSourceAutoDetected(false);
                      }}
                      placeholder={
                        resolvingNewSourceUrl ? 'Đang nhận diện...' : 'Tên nhóm / Page (tự điền)'
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                    {resolvingNewSourceUrl && (
                      <Loader2 className="w-3 h-3 animate-spin text-[#A68256] absolute right-2.5 top-1/2 -translate-y-1/2" />
                    )}
                    {!resolvingNewSourceUrl && newSourceAutoDetected && (
                      <span className="text-[10px] text-emerald-700 font-bold absolute right-2.5 top-1/2 -translate-y-1/2">
                        ✓
                      </span>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={addingSource}
                    className="sm:col-span-2 px-3 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Lưu</span>
                  </button>
                </div>
              </form>

              {sources.length === 0 ? (
                <p className="text-xs text-stone-400 italic">
                  Chưa lưu Fanpage/Group theo dõi nào. Thêm link nhóm cưới hỏi để mở nhanh mỗi ngày.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {sources.map((src) => (
                    <div
                      key={src.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-stone-50 border border-stone-200/80"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSourceName(src.name);
                            setPostUrl(src.pageUrl);
                          }}
                          className="text-xs font-semibold text-stone-900 hover:text-[#A68256] truncate block text-left cursor-pointer"
                          title="Chọn làm nguồn đang quét"
                        >
                          {src.name}
                        </button>
                        <a
                          href={src.pageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-blue-600 hover:underline truncate block"
                        >
                          {src.pageUrl}
                        </a>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={Boolean(scanningSourceId)}
                          onClick={() => handleScanSavedSources(src.id)}
                          className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          title="Quét bài tìm thợ công khai từ nhóm/page này"
                        >
                          {scanningSourceId === src.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Search className="w-3 h-3" />
                          )}
                          <span>Quét</span>
                        </button>
                        <a
                          href={src.pageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-200/70"
                          title="Mở Page/Group"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteSource(src.id)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Xóa nguồn"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: OPPORTUNITY QUEUE (7 COLS) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl text-[#1C1917] font-normal">
                Cơ Hội Kéo Khách Tiềm Năng ({externalOpportunities.length})
              </h2>
              <div className="flex items-center gap-1.5 text-xs">
                {(['PENDING', 'REPLIED', 'ALL'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-full border font-medium transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-white text-stone-600 border-stone-200 hover:border-[#A68256]'
                    }`}
                  >
                    {st === 'PENDING' ? 'Chờ Duyệt' : st === 'REPLIED' ? 'Đã Phản Hồi' : 'Tất Cả'}
                  </button>
                ))}
              </div>
            </div>

            {externalOpportunities.length === 0 ? (
              <div className="rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/35 p-10 text-center space-y-2">
                <Sparkles className="w-7 h-7 text-[#A68256] mx-auto" />
                <p className="font-serif text-lg text-[#1C1917]">
                  Chưa có bình luận tiềm năng nào trong mục này
                </p>
                <p className="text-xs text-[#57534E] max-w-md mx-auto">
                  Dán bình luận từ các nhóm cưới hỏi bên trái và bấm nút AI Phân Tích để hệ thống chấm điểm nhu cầu &amp; soạn sẵn câu chia sẻ kèm link bài viết khớp nhất.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {externalOpportunities.map((opp) => {
                  const meta = INTENT_META[opp.intentCategory] || INTENT_META.GENERAL;
                  const draft = replyDrafts[opp.id] ?? opp.suggestedReply;
                  return (
                    <div
                      key={opp.id}
                      className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3.5 shadow-2xs"
                    >
                      {/* Top Row */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[#1C1917]">
                              {opp.commenterName}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#1C1917] text-[#D4B996]">
                              Điểm: {opp.intentScore}/10
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-500">
                            Nguồn: <strong>{opp.sourceName}</strong>
                            {opp.postTitle ? ` • ${opp.postTitle}` : ''}
                          </p>
                        </div>

                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                            opp.status === 'REPLIED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : opp.status === 'IGNORED'
                                ? 'bg-stone-100 text-stone-500'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {opp.status === 'REPLIED'
                            ? 'Đã Phản Hồi'
                            : opp.status === 'IGNORED'
                              ? 'Đã Bỏ Qua'
                              : 'Chờ Phản Hồi'}
                        </span>
                      </div>

                      {/* Original Comment Quote */}
                      <div className="p-3 rounded-xl bg-[#FAF7F2] border-l-2 border-[#A68256] text-xs sm:text-[13px] text-[#1C1917] italic">
                        &ldquo;{opp.commentText}&rdquo;
                      </div>

                      {/* Matched Content */}
                      {opp.matchedContentUrl && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <Link2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span className="text-emerald-900 font-medium truncate">
                              Khớp nhất: {opp.matchedContentTitle || opp.matchedContentUrl}
                            </span>
                          </div>
                          <a
                            href={opp.matchedContentUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-700 hover:underline font-semibold shrink-0 flex items-center gap-1"
                          >
                            <span>Mở link</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}

                      {/* Editable AI Suggested Replies (Option 1 + Option 2 when available) */}
                      {(() => {
                        const altDraft = altReplyDrafts[opp.id] ?? opp.privateReplyText ?? '';
                        const hasSecondOption = Boolean(altDraft && altDraft.trim().length > 10);
                        return (
                          <div className="space-y-3">
                            {/* Option 1 */}
                            <div className="space-y-1.5 p-3 rounded-xl bg-stone-50/80 border border-stone-200/90">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-[11px] font-semibold text-[#1C1917]">
                                  {hasSecondOption
                                    ? 'Phương án 1 — Giọng Studio Tư Vấn Tận Tâm:'
                                    : 'Câu trả lời AI soạn sẵn (có thể tinh chỉnh trước khi copy):'}
                                </label>
                                <button
                                  type="button"
                                  onClick={() => handleCopyAndOpen(opp, draft, `${opp.id}-opt1`)}
                                  className="px-3 py-1.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                  {copiedId === `${opp.id}-opt1` ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-300" />
                                      <span>Đã Copy!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3 text-[#D4B996]" />
                                      <span>
                                        📋 Copy {opp.postUrl ? '& Mở Bài Gốc ↗' : ''}
                                      </span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <textarea
                                rows={3}
                                value={draft}
                                onChange={(e) =>
                                  setReplyDrafts((prev) => ({ ...prev, [opp.id]: e.target.value }))
                                }
                                className="w-full p-2.5 text-xs sm:text-[13px] leading-relaxed rounded-lg bg-white border border-stone-200 focus:outline-none focus:border-[#A68256] resize-y"
                              />
                            </div>

                            {/* Option 2 (Soft Experience Share) */}
                            {hasSecondOption && (
                              <div className="space-y-1.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#A68256]/25">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-[11px] font-semibold text-[#8E6D45]">
                                    Phương án 2 — Giọng Chia Sẻ Kinh Nghiệm Nhẹ Nhàng:
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyAndOpen(opp, altDraft, `${opp.id}-opt2`)}
                                    className="px-3 py-1.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                  >
                                    {copiedId === `${opp.id}-opt2` ? (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>Đã Copy!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>
                                          📋 Copy {opp.postUrl ? '& Mở Bài Gốc ↗' : ''}
                                        </span>
                                      </>
                                    )}
                                  </button>
                                </div>
                                <textarea
                                  rows={3}
                                  value={altDraft}
                                  onChange={(e) =>
                                    setAltReplyDrafts((prev) => ({ ...prev, [opp.id]: e.target.value }))
                                  }
                                  className="w-full p-2.5 text-xs sm:text-[13px] leading-relaxed rounded-lg bg-white border border-[#A68256]/25 focus:outline-none focus:border-[#A68256] resize-y"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Status Actions */}
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {opp.status !== 'REPLIED' && (
                          <button
                            type="button"
                            disabled={busyOppId === opp.id}
                            onClick={() => handleUpdateStatus(opp, 'REPLIED')}
                            className="px-3 py-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Đánh dấu đã đăng</span>
                          </button>
                        )}
                        {opp.status !== 'IGNORED' && (
                          <button
                            type="button"
                            disabled={busyOppId === opp.id}
                            onClick={() => handleUpdateStatus(opp, 'IGNORED')}
                            className="px-3 py-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-red-600 hover:bg-red-50 text-xs font-medium flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Bỏ qua</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* =====================================================================
           TAB 2: TỰ ĐỘNG TRẢ LỜI BÌNH LUẬN & INBOX TRÊN FANPAGE NHÀ
           ===================================================================== */
        <div className="space-y-6">
          {/* Config Card */}
          <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-serif text-xl text-[#1C1917] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#A68256]" />
                  <span>Cấu Hình Tự Động Phản Hồi Fanpage Chính Chủ (Plus Moments)</span>
                </h2>
                <p className="text-xs text-[#57534E]">
                  Trạng thái Page Token:{' '}
                  {config.fbConnected ? (
                    <span className="text-emerald-700 font-semibold">
                      Đã kết nối (Page ID: {config.fbPageId})
                    </span>
                  ) : (
                    <span className="text-amber-700 font-semibold">
                      Chưa cấu hình trong mục Auto-Post Fanpage
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={savingConfig}
                className="px-5 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 self-start"
              >
                {savingConfig ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-[#D4B996]" />
                )}
                <span>Lưu Cấu Hình Auto-Reply</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-start gap-3 p-4 rounded-xl bg-white border border-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoReplyComments}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, autoReplyComments: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 rounded border-stone-300 text-[#A68256] cursor-pointer"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#1C1917]">
                    Bật Tự Động Trả Lời Bình Luận Công Khai (Auto-Reply)
                  </span>
                  <span className="block text-xs text-stone-500 mt-0.5 leading-relaxed">
                    Khi có khách bình luận trên Fanpage nhà với điểm nhu cầu ≥ 6, AI tự động phản hồi tinh tế kèm link bài viết/bảng giá khớp nhất.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-4 rounded-xl bg-white border border-stone-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.autoPrivateReply}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, autoPrivateReply: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 rounded border-stone-300 text-[#A68256] cursor-pointer"
                />
                <div>
                  <span className="block text-sm font-semibold text-[#1C1917]">
                    Bật Gửi Tin Nhắn Riêng (Messenger Private Reply)
                  </span>
                  <span className="block text-xs text-stone-500 mt-0.5 leading-relaxed">
                    Với các bình luận nhu cầu cao (điểm ≥ 7), tự động gửi thêm 1 tin nhắn riêng qua Messenger để chăm sóc 1:1.
                  </span>
                </div>
              </label>
            </div>

            {/* Webhook Setup Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#A68256]/15">
              <div className="p-3.5 rounded-xl bg-white border border-stone-200 space-y-1">
                <span className="text-[10px] uppercase tracking-wider font-bold text-stone-500">
                  Callback URL (Dán vào Meta App Webhooks → Page → feed)
                </span>
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-[#1C1917] truncate">
                    https://plusmoments.vn/api/webhooks/facebook
                  </code>
                  <button
                    type="button"
                    onClick={() =>
                      copyPlainText('wh-url', 'https://plusmoments.vn/api/webhooks/facebook')
                    }
                    className="text-xs font-semibold text-[#8E6D45] hover:underline shrink-0 cursor-pointer"
                  >
                    {copiedId === 'wh-url' ? 'Đã copy' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-stone-200 space-y-1">
                <span className="text-[10px] uppercase tracking-wider font-bold text-stone-500">
                  Webhook Verify Token
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={config.webhookVerifyToken}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, webhookVerifyToken: e.target.value }))
                    }
                    className="flex-1 text-xs font-mono text-[#1C1917] bg-stone-50 px-2.5 py-1 rounded border border-stone-200 focus:outline-none focus:border-[#A68256]"
                  />
                  <button
                    type="button"
                    onClick={() => copyPlainText('wh-token', config.webhookVerifyToken)}
                    className="text-xs font-semibold text-[#8E6D45] hover:underline shrink-0 cursor-pointer"
                  >
                    {copiedId === 'wh-token' ? 'Đã copy' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Own Page Webhook History */}
          <div className="space-y-3">
            <h3 className="font-serif text-xl text-[#1C1917]">
              Lịch Sử Bình Luận &amp; Tư Vấn Tự Động Trên Fanpage Nhà ({ownPageOpportunities.length})
            </h3>

            {ownPageOpportunities.length === 0 ? (
              <div className="rounded-2xl bg-white border border-stone-200 p-10 text-center text-xs text-stone-500">
                Chưa có bình luận nào gửi về từ Meta Webhook (`/api/webhooks/facebook`). Sau khi gắn Callback URL vào Meta Developer App, mọi bình luận mới trên Fanpage PlusMoments sẽ xuất hiện tại đây.
              </div>
            ) : (
              <div className="space-y-3">
                {ownPageOpportunities.map((opp) => {
                  const meta = INTENT_META[opp.intentCategory] || INTENT_META.GENERAL;
                  const draft = replyDrafts[opp.id] ?? opp.suggestedReply;
                  return (
                    <div
                      key={opp.id}
                      className="rounded-2xl bg-white border border-stone-200 p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[#1C1917]">
                            {opp.commenterName}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-[#1C1917] text-[#D4B996]">
                            {opp.intentScore}/10
                          </span>
                          {opp.privateReplySent && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                              ✓ Đã gửi Inbox Messenger
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${
                            opp.status === 'REPLIED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {opp.status === 'REPLIED' ? 'Đã Tư Vấn' : 'Chờ Duyệt Gửi'}
                        </span>
                      </div>

                      <p className="p-3 rounded-xl bg-[#FAF7F2] border-l-2 border-[#A68256] text-xs italic text-[#1C1917]">
                        &ldquo;{opp.commentText}&rdquo;
                      </p>

                      <textarea
                        rows={2}
                        value={draft}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [opp.id]: e.target.value }))
                        }
                        className="w-full p-3 text-xs rounded-xl bg-stone-50 border border-stone-200 focus:bg-white focus:outline-none focus:border-[#A68256]"
                      />

                      {opp.status !== 'REPLIED' && opp.commentId && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busyOppId === opp.id}
                            onClick={() => handleSendOwnPageReply(opp, true)}
                            className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {busyOppId === opp.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            <span>Trả Lời Bình Luận + Gửi Inbox Messenger</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyOppId === opp.id}
                            onClick={() => handleSendOwnPageReply(opp, false)}
                            className="px-3.5 py-2 rounded-full border border-stone-300 text-stone-700 hover:bg-stone-100 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Chỉ Trả Lời Bình Luận
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
