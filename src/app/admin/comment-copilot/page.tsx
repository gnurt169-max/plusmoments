'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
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
  XCircle,
  Save,
  Bot,
  Link2,
  Search,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Clock,
  Zap,
  RefreshCw,
  Download,
  Radio,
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
  browserIngestKey?: string;
}

interface RadarStatus {
  lastPingAt: string | null;
  isOnline: boolean;
  lastMode: string | null;
  lastGroupName: string | null;
}

function formatSecondsAgoVi(isoDate: string | null, nowMs: number): string {
  if (!isoDate) return '';
  const diffSec = Math.max(1, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec} giây trước`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  return `${hours} giờ trước`;
}

function buildBookmarkletCode(origin: string, ingestKey: string): string {
  const endpoint = `${origin.replace(/\/$/, '')}/api/admin/comment-copilot/ingest-browser`;
  const script = `(function(){var E=${JSON.stringify(endpoint)},K=${JSON.stringify(ingestKey)};function T(m,ok){var id='pm-ing-toast',el=document.getElementById(id);if(!el){el=document.createElement('div');el.id=id;el.style.cssText='position:fixed;bottom:24px;right:24px;z-index:2147483647;max-width:360px;padding:12px 16px;border-radius:14px;background:#1C1917;color:#FAF7F2;border:1px solid #A68256;font:500 13px/1.45 -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.35);transition:opacity .3s';document.body.appendChild(el)}el.style.borderColor=ok===false?'#e11d48':'#A68256';el.textContent=m;el.style.opacity='1';clearTimeout(window.__pmT);window.__pmT=setTimeout(function(){if(el)el.style.opacity='0'},5500)}if(!/facebook\\.com/i.test(location.hostname)){T('Hãy mở trang Facebook Group rồi bấm nút Bookmarklet này!',false);return}var feed=document.querySelector('div[role="main"] div[role="feed"]')||document.querySelector('div[role="feed"]');if(!feed){T('Không tìm thấy luồng bài viết Group (div[role="feed"]).',false);return}var gEl=document.querySelector('div[role="main"] h1 a,div[role="main"] h1,h1');var gName=(gEl&&gEl.innerText?gEl.innerText:document.title.replace(/\\s*\\|\\s*Facebook.*$/i,'')).trim()||'Facebook Group';var arts=Array.prototype.slice.call(feed.querySelectorAll('[role="article"]'));var seen={},posts=[];arts.forEach(function(a){if(posts.length>=15)return;if(a.parentElement&&a.parentElement.closest('[role="article"]'))return;if(a.closest('[role="dialog"],[data-pagelet="ChatTab"],[role="complementary"]'))return;var aria=(a.getAttribute('aria-label')||'').trim();if(/^(bình luận|comment|phản hồi|reply)/i.test(aria))return;var msg=a.querySelector('[data-ad-preview="message"],[data-ad-comet-preview="message"]');var txt='';if(msg&&msg.closest('[role="article"]')===a){txt=msg.innerText}else{var dirs=Array.prototype.slice.call(a.querySelectorAll('div[dir="auto"]')).filter(function(d){return d.closest('[role="article"]')===a&&!d.closest('[contenteditable="true"],[role="textbox"]')});txt=dirs.map(function(d){return(d.innerText||'').trim()}).filter(function(s){return s.length>=20}).slice(0,4).join(' ')}txt=(txt||'').replace(/\\s+/g,' ').trim();if(txt.length<20||txt.toLowerCase()===gName.toLowerCase())return;var key=txt.slice(0,70).toLowerCase();if(seen[key])return;seen[key]=1;var au=a.querySelector('h2 a,h3 a,strong a');var author=(au&&au.closest('[role="article"]')===a&&au.innerText?au.innerText:'Thành viên Group').trim();var lnks=Array.prototype.slice.call(a.querySelectorAll('a[href]'));var url=location.href.split('?')[0];for(var i=0;i<lnks.length;i++){var h=lnks[i].href||'';if(lnks[i].closest('[role="article"]')===a&&/\\/groups\\/[^/]+\\/(?:posts|permalink)\\/\\d+|story_fbid=/i.test(h)&&!/comment_id=|reply_comment_id=/i.test(h)){url=h.split('?')[0];break}}posts.push({authorName:author,postText:txt.slice(0,1200),postUrl:url,groupName:gName})});if(!posts.length){T('Không thấy bài viết chính nào trên màn hình. Hãy cuộn xuống tải bài rồi bấm lại!',false);return}T('⚡ Đang gửi '+posts.length+' bài viết về PlusMoments AI...');fetch(E,{method:'POST',headers:{'Content-Type':'application/json','x-ingest-key':K},body:JSON.stringify({ingestKey:K,groupName:gName,groupUrl:location.href.split('?')[0],posts:posts})}).then(function(r){return r.json()}).then(function(d){if(d&&d.success){T(d.message||('✓ Đã gửi '+posts.length+' bài viết về PlusMoments AI!'),true)}else{T('Lỗi: '+(d&&d.error?d.error:'Không gửi được dữ liệu'),false)}}).catch(function(){T('Không thể kết nối PlusMoments API. Kiểm tra lại mạng hoặc CORS.',false)})})();`;
  return `javascript:${encodeURIComponent(script)}`;
}

const INTENT_META: Record<string, { label: string; badgeClass: string }> = {
  PRICING: {
    label: 'Hỏi Báo Giá & Gói Chụp',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  CONCEPT_LOCATION: {
    label: 'Tìm Studio / Concept / Địa Điểm',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  AUSPICIOUS_DATE: {
    label: 'Xem Ngày Đẹp / Lịch Chụp',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  GENERAL: {
    label: 'Nhu Cầu Cưới Hỏi',
    badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
  },
};

function formatRelativeTimeVi(isoDate: string): string {
  try {
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const mins = Math.max(1, Math.floor(diffMs / 60000));
    if (mins < 60) return `${mins} phút trước`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    return `${days} ngày trước`;
  } catch {
    return '';
  }
}

export default function AdminCommentCopilotPage() {
  const [activeTab, setActiveTab] = useState<'groups' | 'own_page'>('groups');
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

  // Left Panel: Single Group Link Input + Auto-Detect
  const [groupUrlInput, setGroupUrlInput] = useState('');
  const [detectedGroupName, setDetectedGroupName] = useState('');
  const [resolvingGroupUrl, setResolvingGroupUrl] = useState(false);
  const [groupAutoDetected, setGroupAutoDetected] = useState(false);
  const [addingGroup, setAddingGroup] = useState(false);

  // Scanning state
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  // Optional collapsible private-group quick paste (hidden by default)
  const [showPrivateGroupHelper, setShowPrivateGroupHelper] = useState(false);
  const [privatePostUrl, setPrivatePostUrl] = useState('');
  const [privatePostText, setPrivatePostText] = useState('');
  const [privateGroupName, setPrivateGroupName] = useState('');
  const [analyzingPrivatePost, setAnalyzingPrivatePost] = useState(false);

  // Real-Time Chrome Extension Radar Status & 1-Click Bookmarklet
  const [showRadarPanel, setShowRadarPanel] = useState(false);
  const [radarStatus, setRadarStatus] = useState<RadarStatus>({
    lastPingAt: null,
    isOnline: false,
    lastMode: null,
    lastGroupName: null,
  });
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [regeneratingKey, setRegeneratingKey] = useState(false);
  const [siteOrigin, setSiteOrigin] = useState('https://plusmoments.vn');
  const bookmarkletLinkRef = useRef<HTMLAnchorElement | null>(null);
  const panelBookmarkletLinkRef = useRef<HTMLAnchorElement | null>(null);
  const knownOppIdsRef = useRef<Set<string>>(new Set());

  // Right Panel: Reply Drafts & Actions
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyOppId, setBusyOppId] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'REPLIED' | 'ALL'>('PENDING');

  // Tab 2 Config
  const [savingConfig, setSavingConfig] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 4500);
  };

  const fetchData = async (silent = false) => {
    try {
      const res = await fetch('/api/admin/comment-copilot', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        const nextSources: MonitoredSource[] = data.sources || [];
        const nextOpps: CommentOpportunity[] = data.opportunities || [];

        setSources(nextSources);
        if (data.config) setConfig(data.config);
        if (data.radarStatus) setRadarStatus(data.radarStatus);

        if (silent) {
          const prevKnown = knownOppIdsRef.current;
          const newlyArrived = nextOpps.filter(
            (o) => o.sourceType === 'EXTERNAL_PAGE_SCAN' && !prevKnown.has(o.id)
          );
          if (newlyArrived.length > 0 && prevKnown.size > 0) {
            showToast(
              `✦ Có ${newlyArrived.length} bài đăng mới vừa từ Facebook Group đổ về!`
            );
          }
        }

        knownOppIdsRef.current = new Set(nextOpps.map((o) => o.id));
        setOpportunities(nextOpps);

        // Smart merge drafts: preserve any text Admin is currently typing/editing
        setReplyDrafts((prevDrafts) => {
          const merged = { ...prevDrafts };
          nextOpps.forEach((o) => {
            if (merged[o.id] === undefined) {
              merged[o.id] = o.suggestedReply;
            }
          });
          return merged;
        });
      }
    } catch (err) {
      if (!silent) console.error('Load comment copilot error:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(false);
    if (typeof window !== 'undefined' && window.location?.origin) {
      setSiteOrigin(
        window.location.hostname === 'localhost'
          ? window.location.origin
          : 'https://plusmoments.vn'
      );
    }
  }, []);

  // Real-Time Live Feed: silently sync new posts & Radar status every 3 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTick(Date.now());
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchData(true);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  const bookmarkletCode = useMemo(() => {
    if (!config.browserIngestKey) return '';
    return buildBookmarkletCode(siteOrigin, config.browserIngestKey);
  }, [siteOrigin, config.browserIngestKey]);

  useEffect(() => {
    if (bookmarkletLinkRef.current && bookmarkletCode) {
      bookmarkletLinkRef.current.setAttribute('href', bookmarkletCode);
    }
    if (panelBookmarkletLinkRef.current && bookmarkletCode) {
      panelBookmarkletLinkRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [bookmarkletCode, showRadarPanel]);

  const groupFeedPosts = useMemo(() => {
    const list = opportunities.filter((o) => o.sourceType === 'EXTERNAL_PAGE_SCAN');
    if (statusFilter === 'ALL') return list.filter((o) => o.status !== 'IGNORED');
    return list.filter((o) => o.status === statusFilter);
  }, [opportunities, statusFilter]);

  const ownPageOpportunities = useMemo(
    () => opportunities.filter((o) => o.sourceType === 'OWN_PAGE_WEBHOOK'),
    [opportunities]
  );

  const pendingGroupCount = useMemo(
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

  const resolveGroupUrl = async (rawUrl: string): Promise<{ pageName: string; cleanUrl: string } | null> => {
    const clean = (rawUrl || '').trim();
    if (!clean || !/facebook\.com|fb\.com/i.test(clean)) return null;

    setResolvingGroupUrl(true);
    setGroupAutoDetected(false);
    try {
      const res = await fetch('/api/admin/comment-copilot/resolve-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        const name = data.pageName || 'Group Cưới Hỏi Facebook';
        const resolvedUrl = data.cleanUrl || clean;
        setDetectedGroupName(name);
        setGroupUrlInput(resolvedUrl);
        setGroupAutoDetected(true);
        return { pageName: name, cleanUrl: resolvedUrl };
      }
    } catch {
      // silent fallback
    } finally {
      setResolvingGroupUrl(false);
    }
    return null;
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = groupUrlInput.trim();
    if (!rawUrl || addingGroup) return;

    setAddingGroup(true);
    try {
      let finalName = detectedGroupName.trim();
      let finalUrl = rawUrl;
      if (!finalName) {
        const resolved = await resolveGroupUrl(rawUrl);
        finalName = resolved?.pageName || 'Group Cưới Hỏi Facebook';
        finalUrl = resolved?.cleanUrl || rawUrl;
      }

      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_source',
          name: finalName,
          pageUrl: finalUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể thêm Group.');

      setGroupUrlInput('');
      setDetectedGroupName('');
      setGroupAutoDetected(false);
      showToast(`Đã thêm Group "${finalName}" vào danh sách theo dõi!`);
      await fetchData();
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi thêm Group Facebook.');
    } finally {
      setAddingGroup(false);
    }
  };

  const handleDeleteGroup = async (id: string) => {
    try {
      await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_source', id }),
      });
      setSources((prev) => prev.filter((s) => s.id !== id));
    } catch {}
  };

  const handleScanGroups = async (sourceId?: string) => {
    if (scanningId) return;
    setScanningId(sourceId || 'ALL');
    setScanNotice(null);
    try {
      const res = await fetch('/api/admin/comment-copilot/scan-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sourceId ? { sourceId } : {}),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể quét bài đăng từ Group lúc này.');
      }
      setScanNotice(data.message || 'Đã hoàn tất quét Group.');
      showToast(data.message || 'Đã hoàn tất quét Group.');
      if (data.foundLeadsCount > 0) {
        await fetchData();
      }
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi quét bài đăng từ Group.');
    } finally {
      setScanningId(null);
    }
  };

  const handleAnalyzePrivateGroupPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!privatePostUrl.trim() && !privatePostText.trim()) || analyzingPrivatePost) return;
    setAnalyzingPrivatePost(true);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze_paste',
          sourceName: privateGroupName.trim() || sources[0]?.name || 'Group Kín Facebook',
          postUrl: privatePostUrl.trim(),
          postContext: privatePostText.trim(),
          rawCommentsText: '',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      showToast(data.message || '✦ AI đã phân tích bài trong Group kín và soạn bình luận!');
      setPrivatePostUrl('');
      setPrivatePostText('');
      setShowPrivateGroupHelper(false);
      await fetchData();
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi phân tích bài đăng Group kín.');
    } finally {
      setAnalyzingPrivatePost(false);
    }
  };

  const handleCopyAndOpenPost = async (opp: CommentOpportunity) => {
    const replyText = (replyDrafts[opp.id] ?? opp.suggestedReply).trim();
    try {
      await navigator.clipboard.writeText(replyText);
      setCopiedId(opp.id);
      setTimeout(() => setCopiedId((curr) => (curr === opp.id ? null : curr)), 2500);
    } catch {}

    if (opp.postUrl) {
      window.open(opp.postUrl, '_blank', 'noopener,noreferrer');
    }

    try {
      await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          id: opp.id,
          status: 'REPLIED',
          suggestedReply: replyText,
        }),
      });
      setOpportunities((prev) =>
        prev.map((item) =>
          item.id === opp.id ? { ...item, status: 'REPLIED', suggestedReply: replyText } : item
        )
      );
      showToast('Đã copy bình luận & mở bài Facebook — chuyển trạng thái sang Đã Duyệt!');
    } catch {}
  };

  const handleRegenerateReply = async (opp: CommentOpportunity) => {
    if (regeneratingId) return;
    setRegeneratingId(opp.id);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate_reply', id: opp.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      if (data.opportunity?.suggestedReply) {
        setReplyDrafts((prev) => ({ ...prev, [opp.id]: data.opportunity.suggestedReply }));
        setOpportunities((prev) =>
          prev.map((item) =>
            item.id === opp.id
              ? { ...item, suggestedReply: data.opportunity.suggestedReply }
              : item
          )
        );
      }
      showToast(data.message || '✦ Đã viết lại câu bình luận theo góc tiếp cận mới!');
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi viết lại câu trả lời.');
    } finally {
      setRegeneratingId(null);
    }
  };

  const handleIgnorePost = async (opp: CommentOpportunity) => {
    setBusyOppId(opp.id);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_status', id: opp.id, status: 'IGNORED' }),
      });
      if (res.ok) {
        setOpportunities((prev) =>
          prev.map((item) => (item.id === opp.id ? { ...item, status: 'IGNORED' } : item))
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

  const handleRegenerateIngestKey = async () => {
    if (regeneratingKey) return;
    if (!confirm('Tạo mã khóa Bookmarklet mới? Các Bookmarklet cũ đã lưu trên trình duyệt sẽ cần copy/kéo lại.')) {
      return;
    }
    setRegeneratingKey(true);
    try {
      const res = await fetch('/api/admin/comment-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'regenerate_ingest_key' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);
      setConfig((prev) => ({ ...prev, browserIngestKey: data.browserIngestKey }));
      showToast(data.message || 'Đã tạo mã khóa Bookmarklet mới!');
    } catch (err: any) {
      alert(err?.message || 'Lỗi khi tạo mã khóa mới.');
    } finally {
      setRegeneratingKey(false);
    }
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
            Quét Bài Đăng Group &amp; Kéo Khách Về Website
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] font-light max-w-2xl">
            Dán link các Facebook Group cưới hỏi ở cột trái → hệ thống quét bài đăng của thành viên, Gemini AI phân tích nhu cầu, khớp bài viết <code className="font-mono text-[#8E6D45]">plusmoments.vn</code> và soạn sẵn bình luận để Admin duyệt đăng an toàn (không auto-spam).
          </p>
        </div>

        {/* Right Controls: Chrome Radar Real-Time Status + Tabs */}
        <div className="flex flex-col items-start md:items-end gap-2.5 self-start">
          {/* Live Chrome Extension Radar Status Pill & Setup Button */}
          <div className="flex flex-wrap items-center gap-2">
            {radarStatus.isOnline && radarStatus.lastPingAt ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>
                  Đang hoạt động • Đồng bộ {formatSecondsAgoVi(radarStatus.lastPingAt, nowTick)}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>
                  {radarStatus.lastPingAt
                    ? `Tín hiệu cuối: ${formatSecondsAgoVi(radarStatus.lastPingAt, nowTick)}`
                    : 'Chờ tín hiệu Chrome Radar'}
                </span>
              </span>
            )}

            <a
              href="/api/admin/comment-copilot/download-extension"
              download="plusmoments-chrome-connector.zip"
              className="px-3 py-1.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#D4B996]" />
              <span>⬇ Tải Extension Radar Real-Time (.ZIP)</span>
            </a>

            <button
              type="button"
              onClick={() => setShowRadarPanel((v) => !v)}
              className="px-3 py-1.5 rounded-full bg-[#FDFBF7] hover:bg-[#F3EDE4] text-[#1C1917] border border-[#A68256]/40 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5 text-[#A68256]" />
              <span>📡 Hướng Dẫn Radar</span>
            </button>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-2 bg-[#F3EDE4] p-1 rounded-xl border border-[#A68256]/25">
            <button
              type="button"
              onClick={() => setActiveTab('groups')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'groups'
                  ? 'bg-[#1C1917] text-[#FAF7F2] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Quét Bài Đăng Từ Các Group</span>
              {pendingGroupCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#A68256] text-white text-[10px] font-mono">
                  {pendingGroupCount}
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
      </div>

      {/* Collapsible Chrome Radar Real-Time Setup & Status Card */}
      {showRadarPanel && (
        <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/40 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-serif text-lg text-[#1C1917] font-medium flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#A68256]" />
                <span>📡 Trạng Thái Chrome Radar Real-Time (v2.0)</span>
              </h3>
              <p className="text-xs text-[#57534E] max-w-3xl">
                Toàn bộ việc đọc bài đăng từ Facebook Group diễn ra <strong>trực tiếp trên trình duyệt Chrome của bạn</strong> (dùng chính phiên đăng nhập &amp; IP mạng thật nên không bao giờ bị Meta chặn lệch IP hay hết hạn Cookie) và bắn bài mới real-time về cột phải sau vài giây.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRadarPanel(false)}
              className="text-xs text-stone-500 hover:text-stone-900 cursor-pointer"
            >
              Đóng ✕
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl bg-[#F3EDE4]/75 border border-[#A68256]/30 p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href="/api/admin/comment-copilot/download-extension"
                  download="plusmoments-chrome-connector.zip"
                  className="px-3.5 py-2 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#D4B996]" />
                  <span>⬇ Tải Extension Radar Real-Time (.ZIP)</span>
                </a>

                <button
                  type="button"
                  disabled={!config.browserIngestKey}
                  onClick={() => {
                    if (config.browserIngestKey) {
                      copyPlainText('sync_token', config.browserIngestKey);
                      showToast('✓ Đã copy Mã Đồng Bộ Nhanh!');
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#1C1917] border border-[#A68256]/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {copiedId === 'sync_token' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#A68256]" />
                  )}
                  <span>📋 Copy Mã Đồng Bộ Nhanh</span>
                </button>
              </div>

              <ol className="list-decimal list-inside space-y-1 text-[11px] text-[#57534E] leading-relaxed">
                <li>
                  Tải file <code>plusmoments-chrome-connector.zip</code> &amp; <strong>giải nén</strong> (đã nhúng sẵn Mã Đồng Bộ).
                </li>
                <li>
                  Mở <code className="px-1 py-0.5 bg-white rounded border border-stone-200 text-[#1C1917]">chrome://extensions</code> → bật <strong>Chế độ nhà phát triển</strong> → bấm <strong>&ldquo;Tải tiện ích đã giải nén&rdquo;</strong> chọn thư mục vừa giải nén.
                </li>
                <li>
                  Mở các Facebook Group cưới hỏi trên Chrome: Radar sẽ tự theo dõi real-time (<code>MutationObserver</code>) &amp; quét ngầm định kỳ các Group đã lưu, gửi bài mới tức thì về đây!
                </li>
              </ol>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-white border border-stone-200/90 p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#1C1917]">
                  Tín hiệu kết nối hiện tại
                </p>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  {radarStatus.isOnline && radarStatus.lastPingAt ? (
                    <span className="text-emerald-700 font-medium">
                      ● Chrome Radar đang hoạt động — nhận tín hiệu gần nhất {formatSecondsAgoVi(radarStatus.lastPingAt, nowTick)}
                      {radarStatus.lastGroupName ? ` (${radarStatus.lastGroupName})` : ''}.
                    </span>
                  ) : (
                    <span>
                      Chưa nhận tín hiệu trong 5 phút gần đây. Hãy cài Extension hoặc mở một tab Facebook Group trên Chrome để Radar tự kích hoạt.
                    </span>
                  )}
                </p>
              </div>

              <div className="pt-2.5 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#57534E]">
                  Không cần cài Extension:
                </span>
                <a
                  ref={panelBookmarkletLinkRef}
                  href="#bookmarklet"
                  draggable
                  onClick={(e) => {
                    e.preventDefault();
                    showToast(
                      'Hãy KÉO-THẢ nút "📌 Bookmarklet Bắt Bài Nhanh" lên thanh dấu trang (Bookmarks Bar) của Chrome/Safari!'
                    );
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE4] text-[#8E6D45] border border-[#A68256]/40 text-[11px] font-semibold cursor-grab active:cursor-grabbing select-none"
                  title="Kéo thả lên thanh dấu trang Chrome/Safari"
                >
                  📌 Bookmarklet Bắt Bài Nhanh
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-stone-400 gap-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#A68256]" />
          <span className="text-xs">Đang tải dữ liệu Group &amp; Bài đăng...</span>
        </div>
      ) : activeTab === 'groups' ? (
        /* =====================================================================
           TAB 1: 35:65 GROUP-LINK-DRIVEN FEED DISCOVERY + MANUAL ADMIN APPROVAL
           ===================================================================== */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT PANEL (35% -> 4 COLS): PURELY FOR FACEBOOK GROUP LINKS */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/30 p-5 space-y-4 shadow-xs">
              <div className="space-y-1">
                <h2 className="font-serif text-lg text-[#1C1917] font-medium flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#A68256]" />
                  <span>Nguồn Group Facebook Theo Dõi</span>
                </h2>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Dán link Facebook Group cưới hỏi — hệ thống tự nhận diện tên nhóm và lưu vào danh sách quét.
                </p>
              </div>

              {/* Single Group Link Input */}
              <form onSubmit={handleAddGroup} className="space-y-2.5">
                <div className="space-y-1.5">
                  <input
                    type="url"
                    required
                    value={groupUrlInput}
                    onChange={(e) => {
                      setGroupUrlInput(e.target.value);
                      setGroupAutoDetected(false);
                    }}
                    onPaste={(e) => {
                      const pasted = e.clipboardData.getData('text');
                      if (pasted) {
                        setTimeout(() => resolveGroupUrl(pasted), 60);
                      }
                    }}
                    onBlur={() => {
                      if (groupUrlInput.trim() && !detectedGroupName.trim()) {
                        resolveGroupUrl(groupUrlInput);
                      }
                    }}
                    placeholder="Dán Link Facebook Group (facebook.com/groups/...)"
                    className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256]"
                  />

                  {resolvingGroupUrl && (
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8E6D45] px-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Đang tự động nhận diện tên Group...</span>
                    </div>
                  )}

                  {!resolvingGroupUrl && groupAutoDetected && detectedGroupName && (
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800">
                      <span className="truncate font-medium">✓ {detectedGroupName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const edited = prompt('Sửa tên Group nếu muốn:', detectedGroupName);
                          if (edited && edited.trim()) setDetectedGroupName(edited.trim());
                        }}
                        className="text-[10px] underline shrink-0 cursor-pointer"
                      >
                        Sửa tên
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={addingGroup || !groupUrlInput.trim()}
                  className="w-full min-h-[42px] rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {addingGroup ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-[#D4B996]" />
                  )}
                  <span>+ Thêm Group</span>
                </button>
              </form>

              {/* Master Scan All Groups CTA */}
              {sources.length > 0 && (
                <button
                  type="button"
                  disabled={Boolean(scanningId)}
                  onClick={() => handleScanGroups()}
                  className="w-full min-h-[46px] rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.14em] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {scanningId === 'ALL' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang quét {sources.length} Group...</span>
                    </>
                  ) : (
                    <span>✦ Quét Bài Đăng Mới Từ Tất Cả Group</span>
                  )}
                </button>
              )}

              {scanNotice && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                  {scanNotice}
                </div>
              )}

              {/* Saved Group List */}
              <div className="space-y-2 pt-2 border-t border-[#A68256]/15">
                <p className="text-[10px] uppercase tracking-[0.18em] font-bold text-stone-500">
                  Group Đang Theo Dõi ({sources.length})
                </p>

                {sources.length === 0 ? (
                  <p className="text-xs text-stone-400 italic py-2">
                    Chưa có Group nào. Hãy dán link Facebook Group cưới hỏi ở ô trên để bắt đầu quét.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
                    {sources.map((src) => (
                      <div
                        key={src.id}
                        className="p-3 rounded-xl bg-white border border-stone-200/90 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1C1917] truncate">
                              {src.name}
                            </p>
                            <a
                              href={src.pageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-blue-600 hover:underline truncate block"
                            >
                              {src.pageUrl}
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteGroup(src.id)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 shrink-0 cursor-pointer"
                            title="Xóa Group"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={Boolean(scanningId)}
                            onClick={() => handleScanGroups(src.id)}
                            className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#FAF7F2] hover:bg-[#F3EDE4] text-[#8E6D45] border border-[#A68256]/30 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {scanningId === src.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Search className="w-3 h-3" />
                            )}
                            <span>Quét Bài Mới</span>
                          </button>

                          <a
                            href={src.pageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-1.5 px-2.5 rounded-lg border border-stone-200 text-stone-600 hover:text-stone-900 hover:bg-stone-50 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <span>Mở</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Subtle Collapsible Helper ONLY for Private Groups */}
              <div className="pt-2 border-t border-[#A68256]/15">
                <button
                  type="button"
                  onClick={() => setShowPrivateGroupHelper((v) => !v)}
                  className="w-full flex items-center justify-between text-[11px] font-medium text-[#78716C] hover:text-[#1C1917] py-1 cursor-pointer"
                >
                  <span>+ Dán nhanh nội dung/link 1 bài trong Group kín</span>
                  {showPrivateGroupHelper ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {showPrivateGroupHelper && (
                  <form
                    onSubmit={handleAnalyzePrivateGroupPost}
                    className="mt-2.5 space-y-2.5 p-3 rounded-xl bg-white border border-stone-200"
                  >
                    <input
                      type="text"
                      value={privateGroupName}
                      onChange={(e) => setPrivateGroupName(e.target.value)}
                      placeholder="Tên Group kín (tùy chọn)..."
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                    <input
                      type="url"
                      value={privatePostUrl}
                      onChange={(e) => setPrivatePostUrl(e.target.value)}
                      placeholder="Link bài đăng của user trong Group kín..."
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-stone-200 focus:outline-none focus:border-[#A68256]"
                    />
                    <textarea
                      rows={3}
                      value={privatePostText}
                      onChange={(e) => setPrivatePostText(e.target.value)}
                      placeholder="Dán nội dung bài hỏi tìm thợ của user..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-stone-200 focus:outline-none focus:border-[#A68256] resize-y"
                    />
                    <button
                      type="submit"
                      disabled={
                        analyzingPrivatePost ||
                        (!privatePostUrl.trim() && !privatePostText.trim())
                      }
                      className="w-full py-2 rounded-lg bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {analyzingPrivatePost ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span>✦ Phân Tích Bài Này &amp; Đẩy Sang Phải</span>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>
            {/* 1-Click Browser Bookmarklet Card (Works 100% without Cookie/Token) */}
            <div className="rounded-2xl bg-[#FDFBF7] border border-[#A68256]/35 p-4 space-y-3 shadow-xs">
              <div className="space-y-1">
                <h3 className="font-serif text-base text-[#1C1917] font-medium flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#A68256]" />
                  <span>Bắt Bài Nhanh Khi Đang Lướt Group (Bookmarklet 1-Chạm)</span>
                </h3>
                <p className="text-[11px] text-[#57534E] leading-relaxed">
                  Hoạt động <strong>100% không cần Cookie/Token</strong> trên cả Group kín lẫn Group công khai: kéo nút bên dưới lên thanh dấu trang (Bookmarks Bar), khi lướt Facebook Group chỉ cần bấm 1 chạm để gửi toàn bộ bài trên màn hình về AI phân tích.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  ref={bookmarkletLinkRef}
                  href="#bookmarklet"
                  onClick={(e) => {
                    e.preventDefault();
                    showToast(
                      'Hãy KÉO-THẢ nút này lên thanh dấu trang (Bookmarks Bar) của Chrome/Safari, hoặc bấm "Copy Mã Bookmarklet"!'
                    );
                  }}
                  draggable
                  className="flex-1 min-w-[180px] py-2 px-3 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold text-center inline-flex items-center justify-center gap-1.5 transition-colors cursor-grab active:cursor-grabbing select-none"
                  title="Kéo thả nút này lên thanh Bookmarks Bar của trình duyệt"
                >
                  <Zap className="w-3.5 h-3.5 text-[#D4B996]" />
                  <span>⚡ Gửi Bài Về PlusMoments AI</span>
                </a>

                <button
                  type="button"
                  disabled={!bookmarkletCode}
                  onClick={() => {
                    copyPlainText('bookmarklet_code', bookmarkletCode);
                    showToast(
                      '✓ Đã copy mã Bookmarklet! Tạo dấu trang mới trên trình duyệt và dán vào ô URL.'
                    );
                  }}
                  className="py-2 px-3 rounded-xl bg-white hover:bg-[#F3EDE4] text-[#1C1917] border border-[#A68256]/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {copiedId === 'bookmarklet_code' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#A68256]" />
                  )}
                  <span>Copy Mã</span>
                </button>
              </div>

              <div className="flex items-center justify-between text-[10px] text-stone-500 pt-1 border-t border-[#A68256]/15">
                <span className="truncate">
                  API: <code className="text-[#8E6D45]">/ingest-browser</code>
                </span>
                <button
                  type="button"
                  disabled={regeneratingKey}
                  onClick={handleRegenerateIngestKey}
                  className="inline-flex items-center gap-1 text-stone-500 hover:text-[#1C1917] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${regeneratingKey ? 'animate-spin' : ''}`} />
                  <span>Đổi mã khóa</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL (65% -> 8 COLS): EXTRACTED FACEBOOK USER POSTS FEED FOR ADMIN APPROVAL */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-xl text-[#1C1917] font-normal">
                    Bài Đăng Tiềm Năng Từ Các Group ({groupFeedPosts.length})
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Live Feed • Tự cập nhật 3s</span>
                  </span>
                </div>
                <p className="text-[11px] text-[#78716C]">
                  Kiểm duyệt nội dung &amp; bấm Copy để tự dán bình luận lên Facebook — tuyệt đối không auto-spam.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {(['PENDING', 'REPLIED', 'ALL'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3.5 py-1.5 rounded-full border font-medium transition-colors cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-white text-stone-600 border-stone-200 hover:border-[#A68256]'
                    }`}
                  >
                    {st === 'PENDING' ? 'Chờ Duyệt' : st === 'REPLIED' ? 'Đã Duyệt' : 'Tất Cả'}
                  </button>
                ))}
              </div>
            </div>

            {groupFeedPosts.length === 0 ? (
              <div className="rounded-2xl bg-[#FDFBF7] border border-dashed border-[#A68256]/35 p-12 text-center space-y-2.5">
                <Search className="w-7 h-7 text-[#A68256] mx-auto" />
                <p className="font-serif text-lg text-[#1C1917]">
                  Chưa có bài đăng nào trong mục này
                </p>
                <p className="text-xs text-[#57534E] max-w-md mx-auto leading-relaxed">
                  Thêm link các Facebook Group cưới hỏi ở cột trái rồi bấm{' '}
                  <strong className="text-[#1C1917]">✦ Quét Bài Đăng Mới Từ Tất Cả Group</strong> để hệ thống thu thập bài đăng tìm ekip của dâu rể và soạn sẵn bình luận duyệt tay.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {groupFeedPosts.map((opp) => {
                  const meta = INTENT_META[opp.intentCategory] || INTENT_META.GENERAL;
                  const draft = replyDrafts[opp.id] ?? opp.suggestedReply;
                  const isBrandNew =
                    nowTick - new Date(opp.createdAt).getTime() <= 60 * 1000;
                  return (
                    <div
                      key={opp.id}
                      className={`rounded-2xl bg-white border overflow-hidden shadow-2xs transition-all ${
                        isBrandNew
                          ? 'border-[#A68256] ring-2 ring-[#A68256]/20'
                          : 'border-stone-200'
                      }`}
                    >
                      {/* LAYER 1: FACEBOOK USER ORIGINAL POST */}
                      <div className="p-5 bg-[#FAF7F2]/80 border-b border-stone-200/80 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {isBrandNew && (
                              <span className="px-2 py-0.5 rounded-full bg-[#1C1917] text-[#D4B996] text-[10px] font-bold uppercase tracking-wider animate-pulse">
                                ✦ MỚI VỪA ĐĂNG
                              </span>
                            )}
                            <span className="font-semibold text-sm text-[#1C1917]">
                              {opp.sourceName}
                            </span>
                            <span className="text-[11px] text-stone-400">•</span>
                            <span className="text-[11px] text-stone-500 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatRelativeTimeVi(opp.createdAt)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {opp.postUrl && (
                              <a
                                href={opp.postUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                              >
                                <span>Xem bài gốc trên Facebook</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                            <span
                              className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                                opp.status === 'REPLIED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {opp.status === 'REPLIED' ? 'Đã Duyệt' : 'Chờ Duyệt'}
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-white border-l-2 border-[#A68256] text-xs sm:text-[13.5px] text-[#1C1917] leading-relaxed whitespace-pre-line">
                          {opp.commentText}
                        </div>
                      </div>

                      {/* LAYER 2: AI INTENT ANALYSIS & MATCHED PLUSMOMENTS CONTENT */}
                      <div className="px-5 py-3.5 bg-white border-b border-stone-100 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#1C1917] text-[#D4B996]">
                            Điểm: {opp.intentScore}/10
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {opp.postTitle && (
                            <span className="text-xs text-[#57534E] font-medium">
                              — {opp.postTitle}
                            </span>
                          )}
                        </div>

                        {opp.matchedContentUrl && (
                          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50/75 border border-emerald-200/80 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <Link2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                              <span className="text-emerald-950 font-medium truncate">
                                Bài viết / Album khớp nhất:{' '}
                                <strong>{opp.matchedContentTitle || opp.matchedContentUrl}</strong>
                              </span>
                            </div>
                            <a
                              href={opp.matchedContentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-700 hover:underline font-semibold shrink-0 inline-flex items-center gap-1"
                            >
                              <span>Xem</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>

                      {/* LAYER 3: EDITABLE AI COMMENT & 3 MANUAL APPROVAL ACTIONS */}
                      <div className="p-5 space-y-3 bg-white">
                        <label className="block text-[11px] font-semibold text-stone-600">
                          Bình luận AI đề xuất (chỉnh sửa trực tiếp trước khi copy):
                        </label>
                        <textarea
                          rows={3}
                          value={draft}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({ ...prev, [opp.id]: e.target.value }))
                          }
                          className="w-full p-3 text-xs sm:text-[13px] leading-relaxed rounded-xl bg-stone-50/80 border border-stone-200 focus:bg-white focus:outline-none focus:border-[#A68256] resize-y"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleCopyAndOpenPost(opp)}
                            className="px-4 py-2.5 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            {copiedId === opp.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-300" />
                                <span>Đã Copy Bình Luận!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5 text-[#D4B996]" />
                                <span>📋 Copy Bình Luận &amp; Mở Bài Facebook ↗</span>
                              </>
                            )}
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={regeneratingId === opp.id}
                              onClick={() => handleRegenerateReply(opp)}
                              className="px-3 py-2 rounded-lg border border-[#A68256]/35 bg-[#FAF7F2] hover:bg-[#F3EDE4] text-[#8E6D45] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {regeneratingId === opp.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              <span>↻ Viết Lại</span>
                            </button>

                            <button
                              type="button"
                              disabled={busyOppId === opp.id}
                              onClick={() => handleIgnorePost(opp)}
                              className="px-3 py-2 rounded-lg border border-stone-200 text-stone-500 hover:text-red-600 hover:bg-red-50 text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Bỏ Qua</span>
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
        </div>
      ) : (
        /* =====================================================================
           TAB 2: TỰ ĐỘNG TRẢ LỜI BÌNH LUẬN & INBOX TRÊN FANPAGE NHÀ
           ===================================================================== */
        <div className="space-y-6">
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
