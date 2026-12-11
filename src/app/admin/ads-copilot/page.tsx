'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Megaphone,
  Sparkles,
  Settings,
  Plug,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Images,
  Copy,
  Check,
  Rocket,
  BarChart3,
  RefreshCw,
  Trash2,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  Globe,
  CalendarHeart,
  ShieldCheck,
  Eye,
  EyeOff,
  X,
  TrendingUp,
} from 'lucide-react';
import { MediaLibraryPickerModal } from '@/components/admin/MediaLibraryPickerModal';

type AdsObjectiveKey = 'MESSENGER_LEADS' | 'WEBSITE_TRAFFIC' | 'WEBSITE_LEADS';

interface ServicePackageLite {
  id: string;
  name: string;
  slug: string;
  category: string;
  subtitle: string | null;
  price: number;
  coverImage: string;
}

interface AdsTargeting {
  ageMin: number;
  ageMax: number;
  location: string;
  radiusKm: number;
  interests: string[];
  placements: string[];
  excludedPlacements?: string[];
}

interface AdVariant {
  label: string;
  primaryText: string;
  headline: string;
  description: string;
  cta: string;
}

interface AdCampaignDraft {
  id: string;
  name: string;
  objective: AdsObjectiveKey;
  totalBudgetVnd: number;
  durationDays: number;
  dailyBudgetVnd: number;
  packageId: string | null;
  packageName: string | null;
  destinationUrl: string | null;
  imageUrls: string[];
  targeting: AdsTargeting;
  variantA: AdVariant;
  variantB: AdVariant;
  icebreakers: string[];
  status: 'DRAFT' | 'PUSHED_PAUSED' | 'FAILED';
  metaCampaignId: string | null;
  metaAdSetId: string | null;
  metaAdIds: string[];
  metaError: string | null;
  aiAdvice: string | null;
  createdAt: string;
}

interface MetaCampaignInsightRow {
  id: string;
  name: string;
  status: string;
  objective: string;
  dailyBudget: number;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  messages: number;
  leads: number;
  results: number;
  costPerResult: number | null;
}

interface PerformanceAnalysis {
  summary: string;
  winners: string[];
  pauseRecommendations: string[];
  creativeActions: string[];
  model: string;
}

function formatVnd(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n || 0))}đ`;
}

export default function AdminAdsCopilotPage() {
  const [activeTab, setActiveTab] = useState<'builder' | 'insights'>('builder');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    missingPermission?: boolean;
  } | null>(null);

  // Config state
  const [configOpen, setConfigOpen] = useState(false);
  const [metaAdAccountId, setMetaAdAccountId] = useState('');
  const [metaAdsAccessToken, setMetaAdsAccessToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [metaPixelId, setMetaPixelId] = useState('');
  const [hasAccessToken, setHasAccessToken] = useState(false);
  const [tokenSource, setTokenSource] = useState('none');
  const [baseUrl, setBaseUrl] = useState('https://plusmoments.vn');
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connectedAccount, setConnectedAccount] = useState<{
    id: string;
    name: string;
    accountStatusLabel: string;
    currency: string;
    amountSpent: number;
  } | null>(null);

  // Builder Step 1 state
  const [packages, setPackages] = useState<ServicePackageLite[]>([]);
  const [drafts, setDrafts] = useState<AdCampaignDraft[]>([]);
  const [objective, setObjective] = useState<AdsObjectiveKey>('MESSENGER_LEADS');
  const [totalBudgetVnd, setTotalBudgetVnd] = useState<number>(1_000_000);
  const [durationDays, setDurationDays] = useState<number>(7);
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [destinationUrl, setDestinationUrl] = useState<string>('https://plusmoments.vn/bang-gia');
  const [customNote, setCustomNote] = useState<string>('');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);

  // Builder Step 2 & 3 state (Active Draft)
  const [activeDraft, setActiveDraft] = useState<AdCampaignDraft | null>(null);
  const [previewVariant, setPreviewVariant] = useState<'A' | 'B'>('A');
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishingPaused, setPublishingPaused] = useState(false);
  const [copiedKit, setCopiedKit] = useState(false);

  // Tab 2: Insights & AI Analyzer
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insights, setInsights] = useState<MetaCampaignInsightRow[]>([]);
  const [insightsError, setInsightsError] = useState('');
  const [analyzingInsights, setAnalyzingInsights] = useState(false);
  const [analysis, setAnalysis] = useState<PerformanceAnalysis | null>(null);

  const dailyBudget = Math.round(totalBudgetVnd / Math.max(1, durationDays));

  const fetchInitial = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/ads-copilot', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tải dữ liệu Trợ Thủ Quảng Cáo.');
      }
      setMetaAdAccountId(data.config?.metaAdAccountId || '');
      setMetaPixelId(data.config?.metaPixelId || '');
      setHasAccessToken(Boolean(data.config?.hasAccessToken));
      setTokenSource(data.config?.tokenSource || 'none');
      if (data.config?.baseUrl) {
        setBaseUrl(data.config.baseUrl);
        setDestinationUrl(`${data.config.baseUrl}/bang-gia`);
      }
      setPackages(data.packages || []);
      setDrafts(data.drafts || []);
      if (data.drafts?.length > 0 && !activeDraft) {
        setActiveDraft(data.drafts[0]);
      }
      if (!data.config?.metaAdAccountId) {
        setConfigOpen(true);
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi tải dữ liệu.' });
    } finally {
      setLoading(false);
    }
  }, [activeDraft]);

  useEffect(() => {
    fetchInitial();
  }, []);

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metaAdAccountId,
          metaAdsAccessToken,
          metaPixelId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi lưu cấu hình.');
      setBanner({ type: 'success', text: data.message });
      setMetaAdsAccessToken('');
      await fetchInitial();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Không thể lưu cấu hình.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_connection',
          metaAdAccountId,
          metaAdsAccessToken: metaAdsAccessToken || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setConnectedAccount(null);
        setBanner({
          type: 'error',
          text: data.error || 'Kiểm tra kết nối thất bại.',
          missingPermission: Boolean(data.missingAdsPermission),
        });
        return;
      }
      setConnectedAccount(data.account);
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi kiểm tra kết nối.' });
    } finally {
      setTestingConn(false);
    }
  };

  const handleGeneratePlan = async () => {
    setGeneratingPlan(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_plan',
          objective,
          totalBudgetVnd,
          durationDays,
          packageId: selectedPackageId || null,
          destinationUrl,
          customNote,
          imageUrls: selectedImages,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi sinh kế hoạch AI.');
      setActiveDraft(data.draft);
      setDrafts((prev) => [data.draft, ...prev.filter((d) => d.id !== data.draft.id)]);
      setPreviewVariant('A');
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Không thể tạo kế hoạch quảng cáo.' });
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!activeDraft) return;
    setSavingDraft(true);
    try {
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_draft',
          draftId: activeDraft.id,
          name: activeDraft.name,
          targeting: activeDraft.targeting,
          variantA: activeDraft.variantA,
          variantB: activeDraft.variantB,
          icebreakers: activeDraft.icebreakers,
          imageUrls: activeDraft.imageUrls,
          destinationUrl: activeDraft.destinationUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi lưu nháp.');
      setActiveDraft(data.draft);
      setDrafts((prev) => prev.map((d) => (d.id === data.draft.id ? data.draft : d)));
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi lưu bản nháp.' });
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublishPaused = async () => {
    if (!activeDraft) return;
    setPublishingPaused(true);
    setBanner(null);
    try {
      // Save latest edits first
      await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_draft',
          draftId: activeDraft.id,
          name: activeDraft.name,
          targeting: activeDraft.targeting,
          variantA: activeDraft.variantA,
          variantB: activeDraft.variantB,
          icebreakers: activeDraft.icebreakers,
          imageUrls: activeDraft.imageUrls,
          destinationUrl: activeDraft.destinationUrl,
        }),
      });

      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'publish_paused',
          draftId: activeDraft.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBanner({
          type: 'error',
          text: data.error || 'Không thể đẩy chiến dịch lên Meta Ads.',
          missingPermission: Boolean(data.missingAdsPermission),
        });
        return;
      }
      setActiveDraft(data.draft);
      setDrafts((prev) => prev.map((d) => (d.id === data.draft.id ? data.draft : d)));
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi đẩy chiến dịch.' });
    } finally {
      setPublishingPaused(false);
    }
  };

  const handleCopyManualKit = async () => {
    if (!activeDraft) return;
    const t = activeDraft.targeting;
    const text = `=== BỘ KIT CHẠY QUẢNG CÁO META ADS — PLUSMOMENTS ===
Tên chiến dịch: ${activeDraft.name}
Mục tiêu: ${activeDraft.objective}
Ngân sách: ${formatVnd(activeDraft.totalBudgetVnd)} / ${activeDraft.durationDays} ngày (~${formatVnd(activeDraft.dailyBudgetVnd)}/ngày)
URL Đích: ${activeDraft.destinationUrl || `${baseUrl}/bang-gia`}

--- 1. TARGETING ---
• Độ tuổi: ${t.ageMin} - ${t.ageMax}
• Khu vực: ${t.location} (+${t.radiusKm}km)
• Sở thích: ${(t.interests || []).join(', ')}
• Vị trí hiển thị: ${(t.placements || []).join(', ')} (Loại bỏ Audience Network)

--- 2. BIẾN THỂ A (${activeDraft.variantA.label}) ---
• Primary Text:
${activeDraft.variantA.primaryText}
• Headline: ${activeDraft.variantA.headline}
• Description: ${activeDraft.variantA.description}
• CTA: ${activeDraft.variantA.cta}

--- 3. BIẾN THỂ B (${activeDraft.variantB.label}) ---
• Primary Text:
${activeDraft.variantB.primaryText}
• Headline: ${activeDraft.variantB.headline}
• Description: ${activeDraft.variantB.description}
• CTA: ${activeDraft.variantB.cta}

--- 4. CÂU HỎI MỞ ĐẦU MESSENGER (ICEBREAKERS) ---
${(activeDraft.icebreakers || []).map((q, i) => `${i + 1}. ${q}`).join('\n')}`;

    await navigator.clipboard.writeText(text);
    setCopiedKit(true);
    setTimeout(() => setCopiedKit(false), 2500);
    setBanner({
      type: 'success',
      text: '📋 Đã copy trọn bộ Targeting, 2 Biến thể A/B & 3 Icebreakers! Bạn có thể dán thẳng vào Meta Ads Manager.',
    });
  };

  const handleDeleteDraft = async (id: string) => {
    if (!confirm('Xóa bản nháp chiến dịch này?')) return;
    const res = await fetch('/api/admin/ads-copilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_draft', draftId: id }),
    });
    if (res.ok) {
      setDrafts((prev) => prev.filter((d) => d.id !== id));
      if (activeDraft?.id === id) setActiveDraft(null);
    }
  };

  const handleFetchInsights = async () => {
    setInsightsLoading(true);
    setInsightsError('');
    try {
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'fetch_insights' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setInsightsError(data.error || 'Không thể tải Meta Insights.');
        setInsights([]);
        return;
      }
      setInsights(data.campaigns || []);
    } catch (err: any) {
      setInsightsError(err?.message || 'Lỗi tải số liệu.');
    } finally {
      setInsightsLoading(false);
    }
  };

  const handleAnalyzeInsights = async () => {
    setAnalyzingInsights(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'analyze_insights', campaigns: insights }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi phân tích AI.');
      setAnalysis(data.analysis);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Không thể phân tích hiệu quả.' });
    } finally {
      setAnalyzingInsights(false);
    }
  };

  const currentVariantCopy =
    activeDraft ? (previewVariant === 'A' ? activeDraft.variantA : activeDraft.variantB) : null;

  const updateActiveVariant = (field: keyof AdVariant, value: string) => {
    if (!activeDraft) return;
    if (previewVariant === 'A') {
      setActiveDraft({ ...activeDraft, variantA: { ...activeDraft.variantA, [field]: value } });
    } else {
      setActiveDraft({ ...activeDraft, variantB: { ...activeDraft.variantB, [field]: value } });
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* HEADER BAR */}
      <div className="bg-gradient-to-br from-[#1C1917] via-[#26211E] to-[#1C1917] rounded-2xl p-6 text-white shadow-lg border border-stone-800">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                <Megaphone className="w-3.5 h-3.5" />
                META ADS COPILOT • SAFE PAUSED MODE
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                  metaAdAccountId && hasAccessToken
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-stone-800 text-stone-400 border-stone-700'
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                {metaAdAccountId && hasAccessToken
                  ? `Ad Account: ${metaAdAccountId}`
                  : 'Chưa cấu hình Meta Ad Account'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-serif font-bold tracking-wide text-white">
              Trợ Thủ Quảng Cáo Facebook &amp; Instagram AI
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 max-w-3xl leading-relaxed">
              Thiết kế kế hoạch target chuẩn cặp đôi TP.HCM, sinh 2 biến thể quảng cáo A/B Test chuẩn Haute Couture, đẩy chiến dịch nháp an toàn ở trạng thái <strong className="text-amber-300">PAUSED</strong> và dùng Gemini AI tối ưu chi phí sau 48 giờ.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfigOpen((o) => !o)}
              className="px-3.5 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium flex items-center gap-1.5 border border-stone-700 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span>Cấu Hình Meta Ads</span>
              {configOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* TABS */}
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-stone-800">
          <button
            type="button"
            onClick={() => setActiveTab('builder')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'builder'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-800/80 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Trình Tạo Chiến Dịch AI (3 Bước)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('insights');
              if (insights.length === 0) handleFetchInsights();
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
              activeTab === 'insights'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-stone-800/80 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Theo Dõi Hiệu Quả &amp; AI Tối Ưu 48h</span>
          </button>
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {banner && (
        <div
          className={`p-4 rounded-xl border text-xs sm:text-sm space-y-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : banner.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
            >
              Đóng
            </button>
          </div>
          {banner.missingPermission && (
            <div className="p-3 rounded-lg bg-white/80 border border-red-200 text-xs text-stone-700 space-y-1">
              <p className="font-semibold text-stone-900">
                Hướng dẫn cấp quyền Meta Marketing API (ads_management &amp; ads_read):
              </p>
              <p>
                1. Truy cập <strong>Meta Business Settings → System Users</strong> (hoặc Graph API Explorer), tạo Access Token có tick đủ 2 quyền <code className="px-1 bg-stone-100 rounded">ads_management</code> và <code className="px-1 bg-stone-100 rounded">ads_read</code> cho Ad Account <code className="px-1 bg-stone-100 rounded">{metaAdAccountId || 'act_...'}</code>.
              </p>
              <p>
                2. Nếu chưa kịp cấp quyền, bạn vẫn có thể bấm nút <strong>Copy Trọn Bộ Targeting &amp; Nội Dung</strong> ngay bên dưới để dán trực tiếp vào Meta Ads Manager trong 30 giây.
              </p>
            </div>
          )}
        </div>
      )}

      {/* COLLAPSIBLE META ADS ACCOUNT CONFIG */}
      {configOpen && (
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-base font-bold text-stone-900">
                1. Cấu Hình Kết Nối Tài Khoản Quảng Cáo Meta Ads
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Lưu an toàn vào SystemSetting (tự động fallback từ biến môi trường .env &amp; token Meta hiện có).
              </p>
            </div>
            {connectedAccount && (
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                ✓ {connectedAccount.name} • {connectedAccount.accountStatusLabel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                Meta Ad Account ID
              </label>
              <input
                type="text"
                value={metaAdAccountId}
                onChange={(e) => setMetaAdAccountId(e.target.value)}
                placeholder="act_123456789012345"
                className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                Meta Ads Access Token {hasAccessToken && <span className="text-emerald-600 normal-case">(Đã có: {tokenSource})</span>}
              </label>
              <div className="relative">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={metaAdsAccessToken}
                  onChange={(e) => setMetaAdsAccessToken(e.target.value)}
                  placeholder="Để trống để giữ token cũ hoặc nhập token mới..."
                  className="w-full px-3.5 py-2.5 pr-9 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                Meta Pixel ID (Tùy chọn)
              </label>
              <input
                type="text"
                value={metaPixelId}
                onChange={(e) => setMetaPixelId(e.target.value)}
                placeholder="123456789012345"
                className="w-full px-3.5 py-2.5 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={savingConfig}
              className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Lưu Cấu Hình</span>
            </button>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConn}
              className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {testingConn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plug className="w-3.5 h-3.5" />}
              <span>Kiểm Tra Kết Nối Tài Khoản Quảng Cáo</span>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 1: 3-STEP AI CAMPAIGN ARCHITECT
      ===================================================================== */}
      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* LEFT COLUMN (5 COLS): STEP 1 INPUTS */}
          <div className="xl:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#1C1917] text-[#E5C99B] text-xs font-bold flex items-center justify-center">
                  1
                </span>
                <h2 className="font-serif text-base font-bold text-stone-900">
                  Mục Tiêu, Ngân Sách &amp; Bộ Ảnh Creative
                </h2>
              </div>

              {/* Objective Picker */}
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                  Mục tiêu chiến dịch
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    {
                      key: 'MESSENGER_LEADS' as AdsObjectiveKey,
                      title: 'Nhắn Tin Tư Vấn (Messenger Leads)',
                      desc: 'Khuyên dùng cho ngân sách 1–3 triệu — tối ưu tin nhắn hỏi bảng giá.',
                      icon: MessageCircle,
                      badge: 'KHUYÊN DÙNG',
                    },
                    {
                      key: 'WEBSITE_TRAFFIC' as AdsObjectiveKey,
                      title: 'Lưu Lượng Truy Cập Web (/bo-suu-tap, /bang-gia)',
                      desc: 'Đưa cặp đôi vào xem bộ sưu tập ảnh gốc & bảng giá chi tiết.',
                      icon: Globe,
                    },
                    {
                      key: 'WEBSITE_LEADS' as AdsObjectiveKey,
                      title: 'Chuyển Đổi Đặt Lịch (Website Leads)',
                      desc: 'Tối ưu lượt điền form đặt lịch tư vấn (dùng kèm Meta Pixel).',
                      icon: CalendarHeart,
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = objective === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setObjective(opt.key)}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                          active
                            ? 'bg-[#FAF7F2] border-[#A68256] ring-1 ring-[#A68256]/40'
                            : 'bg-white border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#A68256]' : 'text-stone-400'}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-stone-900">{opt.title}</span>
                            {opt.badge && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5">{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Budget & Duration */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                    Tổng ngân sách (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={200000}
                    step={100000}
                    value={totalBudgetVnd}
                    onChange={(e) => setTotalBudgetVnd(Math.max(200000, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-xs font-semibold bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                    Số ngày chạy
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                    className="w-full px-3 py-2 text-xs font-semibold bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Smart Daily Budget Advice Strip */}
              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-950 space-y-1">
                <p className="font-semibold">
                  Ngân sách mỗi ngày: <span className="text-amber-700 font-bold">~{formatVnd(dailyBudget)}/ngày</span>
                </p>
                <p className="text-[11px] text-amber-900/90 leading-relaxed">
                  {totalBudgetVnd <= 3_000_000
                    ? '💡 Gợi ý tối ưu ngân sách nhỏ: Gom toàn bộ vào 1 Ad Set duy nhất với 2 biến thể A/B Test để thuật toán Meta học nhanh hơn thay vì chia nhỏ nhiều nhóm quảng cáo.'
                    : '💡 Ngân sách đủ lớn để tách A/B Test rõ nét trên Facebook Feed & Instagram Reels trong 48–72 giờ đầu.'}
                </p>
              </div>

              {/* Service Package Selector */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                  Gói dịch vụ / Concept trọng tâm (từ Database)
                </label>
                <select
                  value={selectedPackageId}
                  onChange={(e) => setSelectedPackageId(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
                >
                  <option value="">Tất cả Concept Phóng Sự Cưới &amp; Pre-Wedding</option>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category}) {p.price > 0 ? `— ${formatVnd(p.price)}` : '— Bespoke'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Destination URL */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                  Đường dẫn đích trên website
                </label>
                <input
                  type="url"
                  value={destinationUrl}
                  onChange={(e) => setDestinationUrl(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              {/* Media Library Creative Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                    Bộ ảnh quảng cáo ({selectedImages.length} ảnh đã chọn)
                  </label>
                  <button
                    type="button"
                    onClick={() => setMediaPickerOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Images className="w-3.5 h-3.5 text-amber-400" />
                    <span>Chọn Ảnh Từ Kho Media</span>
                  </button>
                </div>

                {selectedImages.length > 0 ? (
                  <div className="grid grid-cols-4 gap-2">
                    {selectedImages.map((url, idx) => (
                      <div key={url} className="relative aspect-square rounded-lg overflow-hidden border border-stone-200 group">
                        <img src={url} alt={`Creative ${idx + 1}`} className="w-full h-full object-cover object-[50%_18%]" />
                        <button
                          type="button"
                          onClick={() => setSelectedImages((prev) => prev.filter((u) => u !== url))}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl border border-dashed border-stone-300 text-center text-[11px] text-stone-400">
                    Nên chọn 4 ảnh cảm xúc đẹp nhất từ Kho Media để hiển thị lưới album Facebook.
                  </div>
                )}
              </div>

              {/* Optional Custom Note */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-600 mb-1">
                  Ghi chú thêm cho AI (tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="VD: Nhấn mạnh ánh sáng tự nhiên lễ gia tiên buổi sáng, mùa cưới tháng 11-12..."
                  className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <button
                type="button"
                onClick={handleGeneratePlan}
                disabled={generatingPlan}
                className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60"
              >
                {generatingPlan ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Gemini AI đang lập kế hoạch &amp; viết A/B Test...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>✦ Gemini AI Tạo Kế Hoạch Target &amp; 2 Biến Thể A/B</span>
                  </>
                )}
              </button>
            </div>

            {/* Saved Drafts History */}
            {drafts.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-600">
                  Bản Nháp Chiến Dịch Gần Đây ({drafts.length})
                </h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {drafts.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => setActiveDraft(d)}
                      className={`p-3 rounded-xl border cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                        activeDraft?.id === d.id
                          ? 'bg-[#FAF7F2] border-[#A68256]'
                          : 'bg-stone-50/60 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-stone-900 truncate">{d.name}</p>
                        <p className="text-[11px] text-stone-500">
                          {formatVnd(d.totalBudgetVnd)} / {d.durationDays} ngày •{' '}
                          <span
                            className={
                              d.status === 'PUSHED_PAUSED'
                                ? 'text-emerald-700 font-semibold'
                                : d.status === 'FAILED'
                                ? 'text-red-600 font-semibold'
                                : 'text-amber-700 font-semibold'
                            }
                          >
                            {d.status === 'PUSHED_PAUSED'
                              ? 'Đã đẩy PAUSED'
                              : d.status === 'FAILED'
                              ? 'Lỗi đẩy Meta'
                              : 'Bản nháp'}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteDraft(d.id);
                        }}
                        className="p-1.5 text-stone-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (7 COLS): STEP 2 LIVE PREVIEW + STEP 3 PUBLISH PAUSED */}
          <div className="xl:col-span-7 space-y-5">
            {!activeDraft ? (
              <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center space-y-3">
                <Sparkles className="w-10 h-10 text-amber-500 mx-auto" />
                <h3 className="font-serif text-lg font-bold text-stone-900">
                  Sẵn sàng thiết kế chiến dịch quảng cáo cưới chuẩn Haute Couture
                </h3>
                <p className="text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
                  Điền mục tiêu, ngân sách và chọn ảnh ở Bước 1 bên trái, sau đó bấm <strong>Gemini AI Tạo Kế Hoạch</strong> để xem trước bài quảng cáo Facebook thực tế cùng 2 biến thể A/B Test.
                </p>
              </div>
            ) : (
              <>
                {/* STEP 2: TARGETING & A/B COPY EDITOR + LIVE FACEBOOK AD PREVIEW */}
                <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-[#1C1917] text-[#E5C99B] text-xs font-bold flex items-center justify-center">
                        2
                      </span>
                      <h2 className="font-serif text-base font-bold text-stone-900">
                        Kế Hoạch Targeting &amp; Xem Trước Quảng Cáo (A/B Test)
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      disabled={savingDraft}
                      className="px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Lưu Chỉnh Sửa</span>
                    </button>
                  </div>

                  {/* Targeting Summary Card */}
                  <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#A68256]/30 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[10px] font-mono uppercase text-[#8C6D46] font-semibold">
                        Đối Tượng &amp; Vị Trí
                      </p>
                      <p className="font-semibold text-stone-900 mt-0.5">
                        Độ tuổi {activeDraft.targeting.ageMin}–{activeDraft.targeting.ageMax} • {activeDraft.targeting.location} (+{activeDraft.targeting.radiusKm}km)
                      </p>
                      <p className="text-[11px] text-stone-600 mt-1">
                        <strong>Sở thích:</strong> {(activeDraft.targeting.interests || []).join(', ')}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-mono uppercase text-[#8C6D46] font-semibold">
                        Vị Trí Hiển Thị Tối Ưu (Zero Spam)
                      </p>
                      <p className="font-semibold text-emerald-800 mt-0.5">
                        ✓ {(activeDraft.targeting.placements || []).join(' • ')}
                      </p>
                      <p className="text-[11px] text-red-700 mt-1">
                        ✕ Loại bỏ Audience Network rác
                      </p>
                    </div>
                  </div>

                  {/* Variant Switcher */}
                  <div className="flex items-center gap-2 border-b border-stone-200 pb-3">
                    <button
                      type="button"
                      onClick={() => setPreviewVariant('A')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        previewVariant === 'A'
                          ? 'bg-[#1C1917] text-[#FAF7F2]'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      Biến thể A — Album Cảm Xúc
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewVariant('B')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        previewVariant === 'B'
                          ? 'bg-[#1C1917] text-[#FAF7F2]'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      Biến thể B — Storytelling
                    </button>
                  </div>

                  {/* Split: Copy Editor + Live Facebook Ad Preview */}
                  {currentVariantCopy && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Copy Editor (6 cols) */}
                      <div className="lg:col-span-6 space-y-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Primary Text (Nội dung chính)
                          </label>
                          <textarea
                            rows={7}
                            value={currentVariantCopy.primaryText}
                            onChange={(e) => updateActiveVariant('primaryText', e.target.value)}
                            className="w-full p-3 text-xs leading-relaxed bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                            Headline (Tiêu đề đậm)
                          </label>
                          <input
                            type="text"
                            value={currentVariantCopy.headline}
                            onChange={(e) => updateActiveVariant('headline', e.target.value)}
                            className="w-full px-3 py-2 text-xs font-semibold bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                              Description
                            </label>
                            <input
                              type="text"
                              value={currentVariantCopy.description}
                              onChange={(e) => updateActiveVariant('description', e.target.value)}
                              className="w-full px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                              Nút CTA
                            </label>
                            <input
                              type="text"
                              value={currentVariantCopy.cta}
                              onChange={(e) => updateActiveVariant('cta', e.target.value)}
                              className="w-full px-3 py-2 text-xs font-semibold bg-stone-50 border border-stone-300 rounded-xl"
                            />
                          </div>
                        </div>
                      </div>

                      {/* LIVE FACEBOOK AD PREVIEW (6 cols) */}
                      <div className="lg:col-span-6">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-stone-500 mb-2">
                          LIVE FACEBOOK FEED PREVIEW
                        </p>
                        <div className="rounded-xl border border-stone-300 bg-white overflow-hidden shadow-sm">
                          <div className="p-3 flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-full bg-[#1C1917] text-[#E5C99B] font-serif font-bold text-xs flex items-center justify-center">
                              PM
                            </div>
                            <div>
                              <p className="text-xs font-bold text-stone-900">
                                PlusMoments — Wedding Pictures &amp; Films
                              </p>
                              <p className="text-[10px] text-stone-500">Được tài trợ • 🌐</p>
                            </div>
                          </div>
                          <div className="px-3 pb-2.5 text-xs text-stone-800 whitespace-pre-line line-clamp-5 leading-relaxed">
                            {currentVariantCopy.primaryText}
                          </div>

                          {/* Ad Image Grid */}
                          {activeDraft.imageUrls.length > 0 ? (
                            <div
                              className={`grid gap-0.5 bg-stone-200 ${
                                activeDraft.imageUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                              }`}
                            >
                              {activeDraft.imageUrls.slice(0, 4).map((url, idx) => (
                                <div key={idx} className="aspect-square overflow-hidden bg-stone-100">
                                  <img
                                    src={url}
                                    alt={`Ad preview ${idx + 1}`}
                                    className="w-full h-full object-cover object-[50%_18%]"
                                  />
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="aspect-video bg-stone-100 flex items-center justify-center text-xs text-stone-400">
                              Chọn ảnh từ Kho Media để xem trước
                            </div>
                          )}

                          {/* Bottom CTA Strip */}
                          <div className="p-3 bg-stone-50 border-t border-stone-200 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[10px] uppercase text-stone-500">MESSENGER / PLUSMOMENTS.VN</p>
                              <p className="text-xs font-bold text-stone-900 truncate">
                                {currentVariantCopy.headline}
                              </p>
                              <p className="text-[11px] text-stone-500 truncate">
                                {currentVariantCopy.description}
                              </p>
                            </div>
                            <span className="px-3 py-1.5 rounded-lg bg-stone-200 text-stone-900 text-[11px] font-bold shrink-0">
                              {currentVariantCopy.cta}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Messenger Icebreakers */}
                  <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-700">
                      Bộ 3 Câu Hỏi Mở Đầu Messenger Tự Động (Icebreakers)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(activeDraft.icebreakers || []).map((q, idx) => (
                        <input
                          key={idx}
                          type="text"
                          value={q}
                          onChange={(e) => {
                            const next = [...activeDraft.icebreakers];
                            next[idx] = e.target.value;
                            setActiveDraft({ ...activeDraft, icebreakers: next });
                          }}
                          className="px-3 py-2 text-xs bg-white border border-stone-300 rounded-xl"
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* STEP 3: SAFE PAUSED PUBLISHER & MANUAL KIT */}
                <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#1C1917] text-[#E5C99B] text-xs font-bold flex items-center justify-center">
                      3
                    </span>
                    <h2 className="font-serif text-base font-bold text-stone-900">
                      Đẩy Lên Meta Ads Manager (An Toàn Trạng Thái PAUSED)
                    </h2>
                  </div>

                  {activeDraft.metaCampaignId && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      ✅ Đã đẩy thành công ở chế độ <strong>PAUSED</strong> — Campaign ID:{' '}
                      <code className="font-mono font-bold">{activeDraft.metaCampaignId}</code>
                      {activeDraft.metaAdSetId && (
                        <> • AdSet ID: <code className="font-mono font-bold">{activeDraft.metaAdSetId}</code></>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={handlePublishPaused}
                      disabled={publishingPaused}
                      className="flex-1 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      {publishingPaused ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Đang đẩy Campaign &amp; A/B Ads (PAUSED)...</span>
                        </>
                      ) : (
                        <>
                          <Rocket className="w-4 h-4" />
                          <span>🚀 Tạo Chiến Dịch Nháp Trên Meta Ads (Trạng Thái Tạm Dừng)</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyManualKit}
                      className="py-3 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copiedKit ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-amber-400" />}
                      <span>{copiedKit ? 'Đã Copy Bộ Kit!' : '📋 Copy Trọn Bộ Targeting & Nội Dung'}</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: CAMPAIGN INSIGHTS & 48H AI PERFORMANCE OPTIMIZER
      ===================================================================== */}
      {activeTab === 'insights' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-base font-bold text-stone-900">
                  Hiệu Quả Chiến Dịch Thực Tế (Meta Insights 30 Ngày)
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Tự động lọc tin nhắn bắt đầu hội thoại (`messaging_conversation_started_7d`) &amp; Leads; cảnh báo đỏ nếu vượt 60.000đ/tin nhắn.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFetchInsights}
                  disabled={insightsLoading}
                  className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${insightsLoading ? 'animate-spin' : ''}`} />
                  <span>Làm Mới Số Liệu</span>
                </button>
                <button
                  type="button"
                  onClick={handleAnalyzeInsights}
                  disabled={analyzingInsights}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {analyzingInsights ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <TrendingUp className="w-3.5 h-3.5" />}
                  <span>✦ AI Phân Tích &amp; Đề Xuất Tối Ưu</span>
                </button>
              </div>
            </div>

            {insightsError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
                {insightsError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 text-[11px] uppercase text-stone-500">
                    <th className="py-2.5 pr-3">Chiến dịch</th>
                    <th className="py-2.5 px-2">Trạng thái</th>
                    <th className="py-2.5 px-2 text-right">Chi tiêu</th>
                    <th className="py-2.5 px-2 text-right">Hiển thị</th>
                    <th className="py-2.5 px-2 text-right">Clicks / CTR</th>
                    <th className="py-2.5 px-2 text-right">Tin nhắn / Leads</th>
                    <th className="py-2.5 pl-2 text-right">Chi phí / Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {insights.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-stone-400">
                        {insightsLoading
                          ? 'Đang tải số liệu từ Meta Marketing API...'
                          : 'Chưa có dữ liệu chiến dịch. Hãy cấu hình Meta Ad Account ID & Token rồi bấm Làm Mới Số Liệu.'}
                      </td>
                    </tr>
                  ) : (
                    insights.map((row) => {
                      const isOverThreshold = row.costPerResult !== null && row.costPerResult > 60_000;
                      return (
                        <tr key={row.id} className="hover:bg-stone-50">
                          <td className="py-3 pr-3 font-semibold text-stone-900">{row.name}</td>
                          <td className="py-3 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                row.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-stone-200 text-stone-700'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-right font-mono">{formatVnd(row.spend)}</td>
                          <td className="py-3 px-2 text-right font-mono">{row.impressions.toLocaleString('vi-VN')}</td>
                          <td className="py-3 px-2 text-right font-mono">
                            {row.clicks} ({row.ctr.toFixed(2)}%)
                          </td>
                          <td className="py-3 px-2 text-right font-bold text-stone-900">
                            {row.messages} TN / {row.leads} Leads
                          </td>
                          <td
                            className={`py-3 pl-2 text-right font-mono font-bold ${
                              isOverThreshold ? 'text-red-600' : 'text-emerald-700'
                            }`}
                          >
                            {row.costPerResult !== null ? formatVnd(row.costPerResult) : '—'}
                            {isOverThreshold && ' ⚠️'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* AI Optimization Recommendations */}
          {analysis && (
            <div className="bg-[#FAF7F2] rounded-2xl border border-[#A68256]/40 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-bold text-[#1C1917]">
                  ✦ Nhận Xét &amp; Đề Xuất Tối Ưu Từ Gemini AI
                </h3>
                <span className="text-[10px] font-mono text-[#8C6D46]">{analysis.model}</span>
              </div>
              <p className="text-xs sm:text-sm text-stone-800 leading-relaxed">{analysis.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                  <p className="font-bold text-emerald-900">✓ Mẫu Đang Hiệu Quả</p>
                  <ul className="space-y-1 text-emerald-800">
                    {analysis.winners.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-1.5">
                  <p className="font-bold text-red-900">✕ Vượt Ngưỡng Cần Tắt</p>
                  <ul className="space-y-1 text-red-800">
                    {analysis.pauseRecommendations.map((p, i) => (
                      <li key={i}>• {p}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-white border border-[#A68256]/30 space-y-1.5">
                  <p className="font-bold text-[#1C1917]">✦ Đề Xuất Creative / Ảnh Bìa</p>
                  <ul className="space-y-1 text-stone-700">
                    {analysis.creativeActions.map((c, i) => (
                      <li key={i}>• {c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MEDIA LIBRARY PICKER MODAL */}
      <MediaLibraryPickerModal
        isOpen={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        multiple={true}
        title="Chọn Bộ Ảnh Quảng Cáo Từ Kho Media"
        subtitle="Chọn 1–4 ảnh cảm xúc đẹp nhất để hiển thị trên Facebook & Instagram Feed."
        onSelect={(picked) => {
          const urls = Array.isArray(picked) ? picked : picked ? [picked] : [];
          setSelectedImages((prev) => Array.from(new Set([...prev, ...urls])).slice(0, 10));
          if (activeDraft) {
            setActiveDraft({
              ...activeDraft,
              imageUrls: Array.from(new Set([...activeDraft.imageUrls, ...urls])).slice(0, 10),
            });
          }
          setMediaPickerOpen(false);
        }}
      />
    </div>
  );
}
