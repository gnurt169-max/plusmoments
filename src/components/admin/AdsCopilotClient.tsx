'use client';

import React, { useCallback, useEffect, useState } from 'react';
import ChunkMatchInspector from '@/components/admin/ChunkMatchInspector';
import AdsFanpageCoreStudio from '@/components/admin/AdsFanpageCoreStudio';
import type { ChunkMatchProofItem } from '@/lib/media-usage-guard';
import {
  Megaphone,
  Aperture,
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
  Search,
  Plus,
  Smartphone,
  Newspaper,
  Type,
  Heart,
  Share2,
  MoreHorizontal,
  ThumbsUp,
} from 'lucide-react';
import {
  MediaLibraryPickerModal,
  type AiCuratedMediaItem,
} from '@/components/admin/MediaLibraryPickerModal';

type AdsObjectiveKey =
  | 'MESSENGER_LEADS'
  | 'WEBSITE_TRAFFIC'
  | 'WEBSITE_LEADS'
  | 'BRAND_AWARENESS'
  | 'PAGE_FOLLOWS'
  | 'CORE_POST_ENGAGEMENT';

interface ServicePackageLite {
  id: string;
  name: string;
  slug: string;
  category: string;
  subtitle: string | null;
  price: number;
  coverImage: string;
}

type TargetingPillar = 'DEMOGRAPHICS' | 'INTERESTS' | 'BEHAVIORS';

interface CustomMetaTargetingItem {
  id: string;
  name: string;
  category: TargetingPillar;
  metaType: 'interests' | 'life_events' | 'behaviors' | 'relationship_statuses' | 'education_statuses';
  audienceSize?: number | null;
}

type AdFormatMode = 'REELS_PUBLIC_POST' | 'CAROUSEL_DARK_POST';
type HeroOverlayTemplate = 'OFFER_PRICE' | 'EDITORIAL_CONCEPT' | 'PURE_PHOTO';

interface HeroOverlayConfig {
  template: HeroOverlayTemplate;
  topEyebrow: string;
  mainHeadline: string;
  subLine: string;
  priceBadge: string;
}

const DEFAULT_HERO_OVERLAY: HeroOverlayConfig = {
  template: 'OFFER_PRICE',
  topEyebrow: 'PLUS MOMENTS • HAUTE COUTURE',
  mainHeadline: 'PHÓNG SỰ CƯỚI ĐIỆN ẢNH',
  subLine: 'TỰ NHIÊN KHÔNG DIỄN XUẤT • MÀU PHIM THỦ CÔNG',
  priceBadge: 'BÁO GIÁ THIẾT KẾ RIÊNG',
};

interface AdsTargeting {
  ageMin: number;
  ageMax: number;
  location: string;
  locationKey?: string;
  radiusKm: number;
  gender?: 'ALL' | 'FEMALE' | 'MALE';
  demographics?: string[];
  interests: string[];
  behaviors?: string[];
  customMetaItems?: CustomMetaTargetingItem[];
  targetingRationale?: string;
  placements: string[];
  excludedPlacements?: string[];
  enableInstagram?: boolean;
  advantageAudience?: boolean;
  adFormatMode?: AdFormatMode;
  heroOverlay?: HeroOverlayConfig;
  publishedStoryId?: string | null;
  targetingSummary?: string;
  curatedPhotos?: AiCuratedMediaItem[];
}

const LOCATION_PRESETS = [
  { key: 'hcm_20km', label: 'TP.HCM + Bán kính 20km', radiusKm: 20 },
  { key: 'hcm_all', label: 'Toàn bộ TP.HCM', radiusKm: 40 },
  { key: 'dalat', label: 'Đà Lạt / Lâm Đồng', radiusKm: 25 },
  { key: 'vungtau', label: 'Vũng Tàu / Bà Rịa', radiusKm: 25 },
  { key: 'bd_dn', label: 'Bình Dương & Đồng Nai', radiusKm: 50 },
  { key: 'vietnam', label: 'Toàn quốc', radiusKm: 0 },
] as const;

const DEMOGRAPHICS_CHIPS = [
  { id: 'newly_engaged_1y', icon: '💍', label: 'Mới đính hôn (1 năm)' },
  { id: 'newly_engaged_6m', icon: '💍', label: 'Mới đính hôn (6 tháng)' },
  { id: 'newly_engaged_3m', icon: '💍', label: 'Mới đính hôn (3 tháng)' },
  { id: 'in_relationship', icon: '❤️', label: 'Đang hẹn hò (In a relationship)' },
  { id: 'college_grad', icon: '🎓', label: 'Tốt nghiệp Đại học' },
] as const;

const INTERESTS_CHIPS = [
  { id: 'weddings', icon: '🎊', label: 'Weddings (Đám cưới)' },
  { id: 'wedding_photography', icon: '📸', label: 'Ảnh cưới (Wedding photography)' },
  { id: 'wedding_dress', icon: '👰', label: 'Váy cưới (Wedding dress)' },
  { id: 'bride', icon: '💐', label: 'Cô dâu (Bride)' },
  { id: 'wedding_ring', icon: '💎', label: 'Nhẫn cưới (Wedding ring)' },
  { id: 'wedding_reception', icon: '🏛️', label: 'Tiệc cưới & Nhà hàng (Wedding reception)' },
  { id: 'honeymoon', icon: '✈️', label: 'Trăng mật (Honeymoon)' },
] as const;

const BEHAVIORS_CHIPS = [
  { id: 'engaged_shoppers', icon: '⚡', label: 'Người mua sắm tương tác (Engaged Shoppers)' },
  { id: 'ios_flagship', icon: '📱', label: 'Người dùng iOS / Thiết bị cao cấp' },
  { id: 'frequent_travelers', icon: '🧳', label: 'Người thường xuyên du lịch (Frequent Travelers)' },
] as const;

interface CarouselCardCopy {
  cardIndex: number;
  headline: string;
  description: string;
}

const DEFAULT_CAROUSEL_CARDS: CarouselCardCopy[] = [
  {
    cardIndex: 1,
    headline: 'Không diễn xuất, chỉ giữ cảm xúc thật',
    description: 'Phóng sự cưới tự nhiên chuẩn điện ảnh',
  },
  {
    cardIndex: 2,
    headline: 'Màu phim điện ảnh, 10 năm vẫn sang',
    description: 'Hậu kỳ thủ công từng khung hình',
  },
  {
    cardIndex: 3,
    headline: 'Nhận Full Bảng Giá & Album Gốc',
    description: 'Báo giá rõ ràng • Không phát sinh',
  },
  {
    cardIndex: 4,
    headline: 'Check lịch trống ngày cưới của bạn',
    description: 'Giới hạn 2 ekip/ngày • Nhắn ngay',
  },
];

interface AdVariant {
  label: string;
  primaryText: string;
  headline: string;
  description: string;
  cta: string;
  carouselCards?: CarouselCardCopy[];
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

export function AdsCopilotClient() {
  const [activeTab, setActiveTab] = useState<'builder' | 'fanpage' | 'insights'>('builder');
  const [targetObjectStoryId, setTargetObjectStoryId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
    missingPermission?: boolean;
  } | null>(null);

  // Collapsed by default to keep 2-column studio immediately above the fold
  const [configOpen, setConfigOpen] = useState(false);
  const [metaAdAccountId, setMetaAdAccountId] = useState('');
  const [metaAdsAccessToken, setMetaAdsAccessToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [metaPixelId, setMetaPixelId] = useState('');
  const [instagramActorId, setInstagramActorId] = useState('');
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
  const [targetLocationKey, setTargetLocationKey] = useState<string>('hcm_20km');
  const [targetAgeMin, setTargetAgeMin] = useState<number>(24);
  const [targetAgeMax, setTargetAgeMax] = useState<number>(34);
  const [targetGender, setTargetGender] = useState<'ALL' | 'FEMALE' | 'MALE'>('ALL');
  const [activeTargetingPillar, setActiveTargetingPillar] = useState<TargetingPillar>('DEMOGRAPHICS');
  const [targetDemographics, setTargetDemographics] = useState<string[]>([
    'Mới đính hôn (6 tháng)',
    'Mới đính hôn (1 năm)',
  ]);
  const [targetInterests, setTargetInterests] = useState<string[]>([
    'Ảnh cưới (Wedding photography)',
    'Váy cưới (Wedding dress)',
    'Tiệc cưới & Nhà hàng (Wedding reception)',
  ]);
  const [targetBehaviors, setTargetBehaviors] = useState<string[]>([
    'Người mua sắm tương tác (Engaged Shoppers)',
  ]);
  const [customMetaItems, setCustomMetaItems] = useState<CustomMetaTargetingItem[]>([]);
  const [targetingRationale, setTargetingRationale] = useState<string>('');
  const [recommendingTargeting, setRecommendingTargeting] = useState(false);
  const [metaSearchQuery, setMetaSearchQuery] = useState('');
  const [metaSearchResults, setMetaSearchResults] = useState<CustomMetaTargetingItem[]>([]);
  const [metaSearchLoading, setMetaSearchLoading] = useState(false);
  const [metaSearchError, setMetaSearchError] = useState('');
  const [enableInstagram, setEnableInstagram] = useState<boolean>(false);
  const [advantageAudience, setAdvantageAudience] = useState<boolean>(true);
  const [adFormatMode, setAdFormatMode] = useState<AdFormatMode>('REELS_PUBLIC_POST');
  const [heroOverlay, setHeroOverlay] = useState<HeroOverlayConfig>(DEFAULT_HERO_OVERLAY);
  const [previewSurface, setPreviewSurface] = useState<'REELS' | 'FEED'>('REELS');
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [curatingMedia, setCuratingMedia] = useState(false);
  const [aiCuratedSuggestions, setAiCuratedSuggestions] = useState<AiCuratedMediaItem[]>([]);
  const [activeCuratedPhotos, setActiveCuratedPhotos] = useState<AiCuratedMediaItem[]>([]);
  const [chunkMatchProof, setChunkMatchProof] = useState<ChunkMatchProofItem[]>([]);
  const [generatingPlan, setGeneratingPlan] = useState(false);

  // Builder Step 2 & 3 state
  const [activeDraft, setActiveDraft] = useState<AdCampaignDraft | null>(null);
  const [previewVariant, setPreviewVariant] = useState<'A' | 'B'>('A');
  const [publishMode, setPublishMode] = useState<'ACTIVE_ONLY' | 'AB_BOTH'>('ACTIVE_ONLY');
  const [lastPublishSummary, setLastPublishSummary] = useState<{
    metaCampaignId: string;
    metaAdSetId: string;
    geoSummary: string;
    resolvedGeoSummary?: string;
    resolvedInterests?: string[];
    resolvedTargetingBreakdown?: {
      demographics: string[];
      interests: string[];
      behaviors: string[];
    } | null;
    placementSummary?: string;
    enableInstagram?: boolean;
    ageRange: string;
    formatLabel: string;
    publishedVariants: string[];
    publishedCarouselCards?: CarouselCardCopy[];
  } | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishingPaused, setPublishingPaused] = useState(false);
  const [regeneratingCards, setRegeneratingCards] = useState(false);
  const [copiedKit, setCopiedKit] = useState(false);

  // Tab 2: Insights & AI Analyzer
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insights, setInsights] = useState<MetaCampaignInsightRow[]>([]);
  const [insightsError, setInsightsError] = useState('');
  const [analyzingInsights, setAnalyzingInsights] = useState(false);
  const [analysis, setAnalysis] = useState<PerformanceAnalysis | null>(null);

  const dailyBudget = Math.round(totalBudgetVnd / Math.max(1, durationDays));

  const fetchInitial = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/ads-copilot', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tải dữ liệu Trợ Thủ Quảng Cáo.');
      }
      setMetaAdAccountId(data.config?.metaAdAccountId || '');
      setMetaPixelId(data.config?.metaPixelId || '');
      setInstagramActorId(data.config?.instagramActorId || '');
      setHasAccessToken(Boolean(data.config?.hasAccessToken));
      setTokenSource(data.config?.tokenSource || 'none');
      if (data.config?.baseUrl) {
        setBaseUrl(data.config.baseUrl);
        setDestinationUrl(`${data.config.baseUrl}/bang-gia`);
      }
      setPackages(data.packages || []);
      setDrafts(data.drafts || []);
      // Always start on a clean new campaign builder by default (never auto-load published drafts on F5)
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi tải dữ liệu.' });
    }
  }, []);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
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
          instagramActorId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi lưu cấu hình.');
      setBanner({ type: 'success', text: data.message });
      setMetaAdsAccessToken('');
      setConfigOpen(false);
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

  const handleCurateMedia = async (): Promise<string[] | void> => {
    setCuratingMedia(true);
    setBanner({
      type: 'info',
      text: 'PlusMoments AI đang đọc Knowledge Chunks & phân tích bối cảnh chiến dịch để chọn 4 khung hình đa dạng góc máy...',
    });
    try {
      const selectedPkg = packages.find((p) => p.id === selectedPackageId) || null;
      const excludeMediaIds = [
        ...activeCuratedPhotos.map((c) => c.id),
        ...selectedImages,
      ].filter(Boolean);
      const excludeAlbumKeys = Array.from(
        new Set(
          activeCuratedPhotos
            .map((c: any) => String(c.albumKey || c.folderName || '').trim())
            .filter(Boolean)
        )
      );

      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'curate_media',
          objective,
          packageId: selectedPackageId || null,
          selectedPackageName: selectedPkg?.name || null,
          selectedPackageDescription: selectedPkg?.subtitle || null,
          targetGender,
          targetInterests: [...targetDemographics, ...targetInterests, ...targetBehaviors],
          customNote,
          excludeMediaIds,
          excludeAlbumKeys,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tuyển chọn ảnh từ Knowledge Chunks.');
      }
      const suggestions: AiCuratedMediaItem[] = data.suggestions || [];
      const top4: AiCuratedMediaItem[] = data.top4 || [];
      const top4Urls = top4.map((p) => p.url);

      setAiCuratedSuggestions(suggestions);
      setActiveCuratedPhotos(top4);
      if (Array.isArray(data.chunkMatchProof)) {
        setChunkMatchProof(data.chunkMatchProof);
      }
      setSelectedImages(top4Urls);
      if (activeDraft && top4Urls.length > 0) {
        let updatedVariantA = activeDraft.variantA;
        let updatedVariantB = activeDraft.variantB;
        try {
          const regenRes = await fetch('/api/admin/ads-copilot', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'regenerate_carousel_cards',
              objective: activeDraft.objective,
              campaignName: activeDraft.name,
              primaryText:
                previewVariant === 'A'
                  ? activeDraft.variantA.primaryText
                  : activeDraft.variantB.primaryText,
              imageUrls: top4Urls,
              curatedPhotos: top4,
            }),
          });
          const regenData = await regenRes.json();
          if (regenRes.ok && regenData.success && Array.isArray(regenData.carouselCards)) {
            if (previewVariant === 'A') {
              updatedVariantA = { ...updatedVariantA, carouselCards: regenData.carouselCards };
            } else {
              updatedVariantB = { ...updatedVariantB, carouselCards: regenData.carouselCards };
            }
          }
        } catch {
          // non-fatal
        }

        setActiveDraft({
          ...activeDraft,
          imageUrls: top4Urls,
          variantA: updatedVariantA,
          variantB: updatedVariantB,
          targeting: {
            ...activeDraft.targeting,
            curatedPhotos: top4,
          },
        });
      }
      setBanner({ type: 'success', text: data.message });
      return top4Urls;
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi AI tuyển chọn ảnh.' });
    } finally {
      setCuratingMedia(false);
    }
  };

  const handleRecommendTargeting = async () => {
    setRecommendingTargeting(true);
    setBanner(null);
    try {
      const locPreset =
        LOCATION_PRESETS.find((l) => l.key === targetLocationKey) || LOCATION_PRESETS[0];
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'recommend_targeting',
          objective,
          totalBudgetVnd,
          durationDays,
          packageId: selectedPackageId || null,
          locationLabel: locPreset.label,
          customNote,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.recommendation) {
        throw new Error(data.error || 'Không thể đề xuất bộ Nhắm Mục Tiêu 3 Lớp.');
      }
      const rec = data.recommendation;
      setTargetDemographics(rec.demographics || []);
      setTargetInterests(rec.interests || []);
      setTargetBehaviors(rec.behaviors || []);
      if (rec.ageMin) setTargetAgeMin(rec.ageMin);
      if (rec.ageMax) setTargetAgeMax(rec.ageMax);
      if (rec.gender) setTargetGender(rec.gender);
      setTargetingRationale(rec.rationale || '');
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi AI đề xuất Nhắm Mục Tiêu 3 Lớp.' });
    } finally {
      setRecommendingTargeting(false);
    }
  };

  useEffect(() => {
    const q = metaSearchQuery.trim();
    if (q.length < 2) {
      setMetaSearchResults([]);
      setMetaSearchError('');
      setMetaSearchLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setMetaSearchLoading(true);
      setMetaSearchError('');
      try {
        const res = await fetch(
          `/api/admin/ads-copilot/targeting-search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal, cache: 'no-store' }
        );
        const data = await res.json();
        if (!res.ok || !data.success) {
          setMetaSearchError(data.error || 'Không tìm thấy từ khóa trên Meta.');
          setMetaSearchResults([]);
        } else {
          setMetaSearchResults(data.results || []);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setMetaSearchError('Lỗi kết nối Meta Targeting Search.');
        }
      } finally {
        setMetaSearchLoading(false);
      }
    }, 380);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [metaSearchQuery]);

  const handleGeneratePlan = async () => {
    setGeneratingPlan(true);
    setBanner(null);
    try {
      const locPreset =
        LOCATION_PRESETS.find((l) => l.key === targetLocationKey) || LOCATION_PRESETS[0];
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
          curatedPhotos: activeCuratedPhotos,
          targeting: {
            locationKey: locPreset.key,
            location: locPreset.label,
            radiusKm: locPreset.radiusKm,
            ageMin: targetAgeMin,
            ageMax: targetAgeMax,
            gender: targetGender,
            demographics: targetDemographics,
            interests: targetInterests,
            behaviors: targetBehaviors,
            customMetaItems,
            targetingRationale,
            enableInstagram,
            advantageAudience,
            adFormatMode,
            heroOverlay,
            targetObjectStoryId,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi sinh kế hoạch AI.');
      setActiveDraft(data.draft);
      if (data.draft?.targeting?.targetingRationale) {
        setTargetingRationale(data.draft.targeting.targetingRationale);
      }
      if (data.draft?.targeting?.heroOverlay) {
        setHeroOverlay(data.draft.targeting.heroOverlay);
      }
      if (Array.isArray(data.draft?.imageUrls) && data.draft.imageUrls.length > 0) {
        setSelectedImages(data.draft.imageUrls);
      }
      if (Array.isArray(data.curatedPhotos) && data.curatedPhotos.length > 0) {
        setActiveCuratedPhotos(data.curatedPhotos);
      }
      if (Array.isArray(data.chunkMatchProof)) {
        setChunkMatchProof(data.chunkMatchProof);
      }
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

  const handleResetNewCampaign = (keepBanner = false) => {
    setActiveTab('builder');
    setActiveDraft(null);
    setObjective('MESSENGER_LEADS');
    setTotalBudgetVnd(1_000_000);
    setDurationDays(7);
    setSelectedPackageId('');
    setDestinationUrl(`${baseUrl}/bang-gia`);
    setCustomNote('');
    setSelectedImages([]);
    setActiveCuratedPhotos([]);
    setHeroOverlay(DEFAULT_HERO_OVERLAY);
    setLastPublishSummary(null);
    setPreviewVariant('A');
    if (!keepBanner) {
      setBanner(null);
    }
  };

  const handlePublishPaused = async () => {
    if (!activeDraft) return;
    setPublishingPaused(true);
    setBanner(null);
    try {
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
          activeVariant: previewVariant,
          publishMode,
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
      setDrafts((prev) => [data.draft, ...prev.filter((d) => d.id !== data.draft.id)]);
      if (data.publishSummary) {
        setLastPublishSummary(data.publishSummary);
      }
      // Reset builder cleanly so the next campaign starts fresh without overwriting the published record
      setActiveDraft(null);
      setSelectedImages([]);
      setActiveCuratedPhotos([]);
      setCustomNote('');
      setHeroOverlay(DEFAULT_HERO_OVERLAY);
      setBanner({
        type: 'success',
        text: data.message,
      });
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
• Khu vực: ${t.location}${t.radiusKm ? ` (+${t.radiusKm}km)` : ''}
• Độ tuổi: ${t.ageMin} - ${t.ageMax} tuổi
• Giới tính: ${t.gender === 'FEMALE' ? 'Chỉ Nữ (Cô dâu)' : t.gender === 'MALE' ? 'Chỉ Nam (Chú rể)' : 'Tất cả (Nam & Nữ)'}
• Sở thích & Nhân khẩu học: ${(t.interests || []).join(', ')}
• Advantage+ Audience: ${t.advantageAudience !== false ? 'Bật' : 'Tắt'}
• Vị trí hiển thị: ${t.enableInstagram ? 'Facebook & Instagram (Feed, Reels, Story)' : 'Chỉ Facebook (Feed, Reels, Story)'} (Loại bỏ Audience Network)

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
      text: 'Đã sao chép trọn bộ Targeting, 2 Biến thể A/B & 3 Câu hỏi Messenger để dán vào Meta Ads Manager.',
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

  const getResolvedCarouselCards = (variant: AdVariant | null): CarouselCardCopy[] => {
    const curated =
      activeCuratedPhotos.length > 0
        ? activeCuratedPhotos
        : activeDraft?.targeting?.curatedPhotos || [];
    return [0, 1, 2, 3].map((idx) => {
      const existing = variant?.carouselCards?.[idx];
      if (existing) {
        return {
          cardIndex: idx + 1,
          headline: existing.headline,
          description: existing.description,
        };
      }
      return {
        cardIndex: idx + 1,
        headline:
          DEFAULT_CAROUSEL_CARDS[idx].headline ||
          curated[idx]?.chunkLabel ||
          variant?.headline ||
          `PlusMoments — Phóng Sự Cưới #${idx + 1}`,
        description:
          DEFAULT_CAROUSEL_CARDS[idx].description ||
          variant?.description ||
          'Phóng sự cưới tự nhiên chuẩn điện ảnh',
      };
    });
  };

  const updateCarouselCard = (
    cardIdx: number,
    field: 'headline' | 'description',
    value: string
  ) => {
    if (!activeDraft) return;
    const targetVariant = previewVariant === 'A' ? activeDraft.variantA : activeDraft.variantB;
    const nextCards = getResolvedCarouselCards(targetVariant).map((c, idx) =>
      idx === cardIdx ? { ...c, [field]: value } : c
    );
    if (previewVariant === 'A') {
      setActiveDraft({
        ...activeDraft,
        variantA: { ...activeDraft.variantA, carouselCards: nextCards },
      });
    } else {
      setActiveDraft({
        ...activeDraft,
        variantB: { ...activeDraft.variantB, carouselCards: nextCards },
      });
    }
  };

  const handleRegenerateCarouselCards = async () => {
    if (!activeDraft) return;
    setRegeneratingCards(true);
    setBanner(null);
    try {
      const targetVariant = previewVariant === 'A' ? activeDraft.variantA : activeDraft.variantB;
      const urls = (activeDraft.imageUrls?.length ? activeDraft.imageUrls : selectedImages).slice(0, 4);
      const curated =
        activeCuratedPhotos.length > 0
          ? activeCuratedPhotos
          : activeDraft.targeting?.curatedPhotos || [];
      const res = await fetch('/api/admin/ads-copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'regenerate_carousel_cards',
          objective: activeDraft.objective,
          campaignName: activeDraft.name,
          primaryText: targetVariant.primaryText,
          imageUrls: urls,
          curatedPhotos: curated,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.carouselCards)) {
        throw new Error(data.error || 'Không thể viết lại tiêu đề 4 thẻ Carousel.');
      }
      if (previewVariant === 'A') {
        setActiveDraft({
          ...activeDraft,
          variantA: { ...activeDraft.variantA, carouselCards: data.carouselCards },
        });
      } else {
        setActiveDraft({
          ...activeDraft,
          variantB: { ...activeDraft.variantB, carouselCards: data.carouselCards },
        });
      }
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi AI viết lại tiêu đề 4 thẻ.' });
    } finally {
      setRegeneratingCards(false);
    }
  };

  const previewPhotos = activeDraft?.imageUrls?.length
    ? activeDraft.imageUrls
    : selectedImages;
  const resolvedPreviewCards = getResolvedCarouselCards(currentVariantCopy);

  return (
    <div className="min-h-screen bg-[#FAF7F2] -m-4 sm:-m-6 p-4 sm:p-6 space-y-5 pb-16 text-[#161412]">
      {/* COMPACT HAUTE COUTURE TOP BAR */}
      <div className="bg-[#161412] text-[#FAF7F2] rounded-2xl px-5 py-4 border border-[#A68256]/30 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#A68256]/20 border border-[#A68256]/50 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-[#D4B996]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-lg sm:text-xl font-normal tracking-wide text-[#FAF7F2]">
                  Trợ Thủ Quảng Cáo Meta Ads
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-[#A68256]/20 text-[#E5C99B] border border-[#A68256]/40">
                  SUPER ADMIN • PAUSED MODE
                </span>
              </div>
              <p className="text-[11px] text-stone-400 mt-0.5">
                {metaAdAccountId && hasAccessToken
                  ? `Tài khoản quảng cáo: ${metaAdAccountId}${connectedAccount ? ` • ${connectedAccount.name}` : ''}`
                  : 'Chưa liên kết Meta Ad Account — bấm Cấu Hình Meta Ads để nhập hoặc dùng chế độ Copy Kit'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleResetNewCampaign(false)}
              className="px-3.5 py-2 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Tạo Chiến Dịch Mới</span>
            </button>

            <div className="inline-flex rounded-xl bg-white/5 p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('builder')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'builder'
                    ? 'bg-[#A68256] text-white'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                Thiết Kế Chiến Dịch
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('fanpage')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'fanpage'
                    ? 'bg-[#A68256] text-white'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                Bài Viết Fanpage &amp; Bài Đinh
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('insights');
                  if (insights.length === 0) handleFetchInsights();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  activeTab === 'insights'
                    ? 'bg-[#A68256] text-white'
                    : 'text-stone-300 hover:text-white'
                }`}
              >
                Hiệu Quả &amp; Danh Sách Chiến Dịch
              </button>
            </div>

            <button
              type="button"
              onClick={() => setConfigOpen((o) => !o)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors cursor-pointer ${
                configOpen
                  ? 'bg-[#FAF7F2] text-[#161412] border-[#FAF7F2]'
                  : 'bg-white/10 hover:bg-white/15 text-[#FAF7F2] border-white/15'
              }`}
            >
              <Settings className="w-3.5 h-3.5 text-[#D4B996]" />
              <span>Cấu Hình Meta Ads</span>
              {configOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {banner && (
        <div
          className={`p-4 rounded-xl border text-xs sm:text-sm space-y-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50/90 border-emerald-200 text-emerald-950'
              : 'bg-red-50/90 border-red-200 text-red-950'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
          {banner.type === 'success' && lastPublishSummary && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('insights');
                  handleFetchInsights();
                }}
                className="px-3 py-1.5 rounded-lg bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-xs font-medium cursor-pointer transition-colors"
              >
                Xem Danh Sách Chiến Dịch Đã Tạo
              </button>
              <button
                type="button"
                onClick={() => handleResetNewCampaign(false)}
                className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FAF7F2] text-[#161412] border border-emerald-300 text-xs font-medium cursor-pointer transition-colors"
              >
                + Tạo Chiến Dịch Mới Khác
              </button>
            </div>
          )}
          {banner.missingPermission && (
            <div className="p-3 rounded-lg bg-white/85 border border-red-200 text-xs text-stone-700 space-y-1">
              <p className="font-semibold text-[#161412]">
                Hướng dẫn cấp quyền Meta Marketing API (ads_management &amp; ads_read):
              </p>
              <p>
                1. Vào <strong>Meta Business Settings → System Users</strong> và tạo Access Token mới có quyền <code className="px-1 bg-stone-100 rounded">ads_management</code> &amp; <code className="px-1 bg-stone-100 rounded">ads_read</code> cho Ad Account <code className="px-1 bg-stone-100 rounded">{metaAdAccountId || 'act_...'}</code>.
              </p>
              <p>
                2. Trong lúc chờ cấp quyền, bạn có thể bấm <strong>Copy Trọn Bộ Chạy Tay</strong> bên phải để dán thẳng vào Ads Manager.
              </p>
            </div>
          )}
        </div>
      )}

      {/* COLLAPSIBLE META ADS ACCOUNT CONFIG (ANTI-AUTOFILL & ZERO PLACEHOLDER) */}
      {configOpen && (
        <form
          onSubmit={handleSaveConfig}
          autoComplete="off"
          className="bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-base font-medium text-[#161412]">
                Cấu Hình Kết Nối Tài Khoản Quảng Cáo Meta Ads
              </h2>
              <p className="text-[11px] text-[#78716C] mt-0.5">
                Nhập dãy số Ad Account ID (tự thêm tiền tố act_) và OAuth Token có quyền ads_management &amp; ads_read.
              </p>
            </div>
            {connectedAccount && (
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                {connectedAccount.name} • {connectedAccount.accountStatusLabel}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label
                htmlFor="meta_ad_account_identifier"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5"
              >
                Meta Ad Account ID (act_xxxxxxxxx)
              </label>
              <input
                id="meta_ad_account_identifier"
                name="meta_ad_account_identifier"
                type="text"
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                spellCheck={false}
                value={metaAdAccountId}
                onChange={(e) => setMetaAdAccountId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>

            <div>
              <label
                htmlFor="meta_marketing_api_token"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5"
              >
                Meta Ads Access Token {hasAccessToken && <span className="text-emerald-700 normal-case">(Đã lưu: {tokenSource})</span>}
              </label>
              <div className="relative">
                <input
                  id="meta_marketing_api_token"
                  name="meta_marketing_api_token"
                  type={showToken ? 'text' : 'password'}
                  autoComplete="new-password"
                  data-lpignore="true"
                  data-1p-ignore="true"
                  spellCheck={false}
                  value={metaAdsAccessToken}
                  onChange={(e) => setMetaAdsAccessToken(e.target.value)}
                  className="w-full px-3.5 py-2.5 pr-9 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8275] hover:text-[#161412] cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="meta_pixel_identifier"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5"
              >
                Meta Pixel ID (Tùy chọn)
              </label>
              <input
                id="meta_pixel_identifier"
                name="meta_pixel_identifier"
                type="text"
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                spellCheck={false}
                value={metaPixelId}
                onChange={(e) => setMetaPixelId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>

            <div>
              <label
                htmlFor="meta_instagram_actor_id"
                className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5"
              >
                INSTAGRAM_ACTOR_ID (Tùy chọn)
              </label>
              <input
                id="meta_instagram_actor_id"
                name="meta_instagram_actor_id"
                type="text"
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                spellCheck={false}
                value={instagramActorId}
                onChange={(e) => setInstagramActorId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={savingConfig}
              className="px-4 py-2 rounded-xl bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              {savingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Lưu Cấu Hình</span>
            </button>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConn}
              className="px-4 py-2 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              {testingConn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plug className="w-3.5 h-3.5" />}
              <span>Kiểm Tra Kết Nối Tài Khoản Quảng Cáo</span>
            </button>
          </div>
        </form>
      )}

      {/* =====================================================================
          TAB 1: 2-COLUMN HAUTE COUTURE SPLIT-SCREEN CAMPAIGN STUDIO
      ===================================================================== */}
      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (5 COLS): BẢNG ĐIỀU KHIỂN CHIẾN DỊCH */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-3">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#A68256]">
                    CAMPAIGN ARCHITECT
                  </p>
                  <h2 className="font-serif text-lg font-normal text-[#161412]">
                    Bảng Điều Khiển Chiến Dịch
                  </h2>
                </div>
              </div>

              {/* Objective Selector Cards */}
              <div className="space-y-2">
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E]">
                  Mục tiêu chiến dịch
                </label>
                <div className="space-y-2">
                  {[
                    {
                      key: 'MESSENGER_LEADS' as AdsObjectiveKey,
                      title: 'Nhắn Tin Tư Vấn (Messenger Leads)',
                      desc: 'Khuyên dùng cho ngân sách 1–3 triệu để tối ưu hội thoại hỏi bảng giá.',
                      icon: MessageCircle,
                      badge: 'KHUYÊN DÙNG',
                    },
                    {
                      key: 'WEBSITE_TRAFFIC' as AdsObjectiveKey,
                      title: 'Lưu Lượng Truy Cập Web',
                      desc: 'Dẫn cặp đôi vào xem bộ sưu tập ảnh cưới & bảng giá chi tiết.',
                      icon: Globe,
                    },
                    {
                      key: 'WEBSITE_LEADS' as AdsObjectiveKey,
                      title: 'Chuyển Đổi Đặt Lịch (Website Leads)',
                      desc: 'Tối ưu lượt đăng ký tư vấn trên website (kết hợp Meta Pixel).',
                      icon: CalendarHeart,
                    },
                    {
                      key: 'BRAND_AWARENESS' as AdsObjectiveKey,
                      title: 'Mức Độ Nhận Biết & Phủ Thương Hiệu (Awareness)',
                      desc: 'Tối ưu số người tiếp cận (REACH) với CPM thấp nhất để phủ thương hiệu PlusMoments tại TP.HCM.',
                      icon: Megaphone,
                      badge: 'PHỦ THƯƠNG HIỆU',
                    },
                    {
                      key: 'PAGE_FOLLOWS' as AdsObjectiveKey,
                      title: 'Tăng Lượt Theo Dõi Trang (Page Follows)',
                      desc: 'Xây dựng nền tảng uy tín Fanpage (PAGE_LIKES) đúng tệp cặp đôi 22–35 tuổi tại TP.HCM (tạo ở chế độ PAUSED).',
                      icon: Heart,
                      badge: 'SOCIAL PROOF',
                    },
                    {
                      key: 'CORE_POST_ENGAGEMENT' as AdsObjectiveKey,
                      title: 'Tăng Tương Tác Bài Viết Đinh (Post Engagement)',
                      desc: 'Cộng dồn trực tiếp Like, Tim, Bình luận & Chia sẻ vào chính Bài Viết Đinh đã ghim trên Fanpage (tạo ở chế độ PAUSED).',
                      icon: TrendingUp,
                      badge: 'BÀI ĐINH',
                    },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = objective === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          setObjective(opt.key);
                          if (
                            opt.key === 'BRAND_AWARENESS' &&
                            (!destinationUrl || destinationUrl.endsWith('/bang-gia'))
                          ) {
                            setDestinationUrl(`${baseUrl}/bo-suu-tap`);
                          }
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                          active
                            ? 'bg-[#FAF7F2] border-[#A68256] ring-1 ring-[#A68256]/30'
                            : 'bg-white border-[#E5DDD0] hover:border-[#A68256]/50'
                        }`}
                      >
                        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#A68256]' : 'text-[#8C8275]'}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#161412]">{opt.title}</span>
                            {opt.badge && (
                              <span className="px-1.5 py-0.5 rounded bg-[#A68256]/15 text-[#8C6D46] text-[9px] font-semibold tracking-wider">
                                {opt.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#78716C] mt-0.5">{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Budget & Days */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                    Tổng ngân sách (VNĐ)
                  </label>
                  <input
                    type="number"
                    min={200000}
                    step={100000}
                    value={totalBudgetVnd}
                    onChange={(e) => setTotalBudgetVnd(Math.max(200000, Number(e.target.value) || 0))}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                    Số ngày chạy
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                    className="w-full px-3.5 py-2.5 text-xs font-semibold bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
              </div>

              {/* Daily Budget Strip */}
              <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#57534E]">Phân bổ mỗi ngày (1 Ad Set • 2 A/B)</span>
                <span className="font-mono font-bold text-[#8C6D46]">~{formatVnd(dailyBudget)}/ngày</span>
              </div>

              {/* Service Package Selector */}
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                  Gói dịch vụ trọng tâm
                </label>
                <select
                  value={selectedPackageId}
                  onChange={(e) => {
                    const pkgId = e.target.value;
                    setSelectedPackageId(pkgId);
                    const matched = packages.find((p) => p.id === pkgId);
                    if (matched) {
                      const nextOverlay: HeroOverlayConfig = {
                        ...heroOverlay,
                        mainHeadline: `GÓI ${matched.name.toUpperCase()}`,
                        subLine: matched.subtitle
                          ? matched.subtitle.toUpperCase()
                          : DEFAULT_HERO_OVERLAY.subLine,
                        priceBadge:
                          matched.price > 0
                            ? `TRỌN GÓI ${Math.round(matched.price / 1000).toLocaleString('vi-VN')}K`
                            : 'THIẾT KẾ RIÊNG (BESPOKE)',
                      };
                      setHeroOverlay(nextOverlay);
                    } else {
                      setHeroOverlay((prev) => ({
                        ...prev,
                        mainHeadline: DEFAULT_HERO_OVERLAY.mainHeadline,
                        subLine: DEFAULT_HERO_OVERLAY.subLine,
                        priceBadge: DEFAULT_HERO_OVERLAY.priceBadge,
                      }));
                    }
                  }}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256] cursor-pointer"
                >
                  <option value="">Tất cả Concept Phóng Sự Cưới &amp; Pre-Wedding</option>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category}) {p.price > 0 ? `— ${formatVnd(p.price)}` : '— Bespoke'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Destination URL — hidden for PAGE_FOLLOWS (PAGE_LIKES does not link outside Facebook) */}
              {objective !== 'PAGE_FOLLOWS' && (
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                    Đường dẫn đích trên website
                  </label>
                  <input
                    type="url"
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                  />
                </div>
              )}

              {/* DEMOGRAPHICS & AUDIENCE TARGETING PANEL */}
              <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3.5">
                <div className="flex items-center justify-between border-b border-[#E5DDD0] pb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8C6D46]">
                    Đối Tượng &amp; Nhân Khẩu Học
                  </span>
                  <span className="text-[10px] font-mono text-[#78716C]">
                    {targetAgeMin}–{targetAgeMax} tuổi
                  </span>
                </div>

                {/* 1. Location & Radius */}
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1">
                    Khu Vực Địa Lý &amp; Bán Kính
                  </label>
                  <select
                    value={targetLocationKey}
                    onChange={(e) => setTargetLocationKey(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256] cursor-pointer"
                  >
                    {LOCATION_PRESETS.map((loc) => (
                      <option key={loc.key} value={loc.key}>
                        {loc.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Target Age Range */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1">
                      Từ tuổi
                    </label>
                    <input
                      type="number"
                      min={18}
                      max={65}
                      value={targetAgeMin}
                      onChange={(e) => {
                        const v = Math.max(18, Math.min(65, Number(e.target.value) || 18));
                        setTargetAgeMin(v);
                        if (v > targetAgeMax) setTargetAgeMax(v);
                      }}
                      className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1">
                      Đến tuổi
                    </label>
                    <input
                      type="number"
                      min={18}
                      max={65}
                      value={targetAgeMax}
                      onChange={(e) => {
                        const v = Math.max(targetAgeMin, Math.min(65, Number(e.target.value) || 34));
                        setTargetAgeMax(v);
                      }}
                      className="w-full px-3 py-2 text-xs font-semibold bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                    />
                  </div>
                </div>

                {/* 3. Gender Segmented Pills */}
                <div>
                  <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                    Giới Tính
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { key: 'ALL' as const, label: 'Tất cả (Nam & Nữ)' },
                      { key: 'FEMALE' as const, label: 'Chỉ Nữ (Cô dâu)' },
                      { key: 'MALE' as const, label: 'Chỉ Nam (Chú rể)' },
                    ].map((g) => (
                      <button
                        key={g.key}
                        type="button"
                        onClick={() => setTargetGender(g.key)}
                        className={`py-2 px-2 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer text-center ${
                          targetGender === g.key
                            ? 'bg-[#161412] text-[#FAF7F2] border-[#161412]'
                            : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]/60'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. 3-Pillar Meta Detailed Targeting Builder + Live Meta Search + AI 3-Pillar Recommender */}
                <div className="space-y-2.5 pt-2 border-t border-[#E5DDD0]/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[#161412]">
                      Nhắm Mục Tiêu Chi Tiết (3 Lớp Meta)
                    </label>
                    <button
                      type="button"
                      onClick={handleRecommendTargeting}
                      disabled={recommendingTargeting}
                      className="px-2.5 py-1 rounded-lg bg-[#A68256] hover:bg-[#8E6D45] text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {recommendingTargeting ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Aperture className="w-3 h-3" />
                      )}
                      <span>AI Đề Xuất 3 Lớp</span>
                    </button>
                  </div>

                  {/* AI Strategic Rationale */}
                  {targetingRationale && (
                    <div className="p-2.5 rounded-xl bg-white border border-[#A68256]/35 text-[11px] text-[#3F3A36] leading-relaxed">
                      <span className="font-semibold text-[#8C6D46]">Chiến lược AI: </span>
                      {targetingRationale}
                    </div>
                  )}

                  {/* Live Meta Graph API Targeting Search */}
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-medium uppercase tracking-wider text-[#57534E]">
                      Tìm kiếm trực tiếp từ Meta Graph API (VD: cô dâu, studio, nhẫn cưới, iphone)
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#A68256] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoComplete="off"
                        value={metaSearchQuery}
                        onChange={(e) => setMetaSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                      />
                      {metaSearchLoading ? (
                        <Loader2 className="w-3.5 h-3.5 text-[#A68256] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                      ) : metaSearchQuery ? (
                        <button
                          type="button"
                          onClick={() => {
                            setMetaSearchQuery('');
                            setMetaSearchResults([]);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#161412] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                    </div>
                    {metaSearchError && (
                      <p className="text-[11px] text-rose-700">{metaSearchError}</p>
                    )}
                    {metaSearchResults.length > 0 && (
                      <div className="max-h-44 overflow-y-auto rounded-xl border border-[#E5DDD0] bg-white divide-y divide-[#F3EDE4] shadow-xs">
                        {metaSearchResults.map((item) => {
                          const exists = customMetaItems.some(
                            (c) => c.id === item.id && c.metaType === item.metaType
                          );
                          const pillarLabel =
                            item.category === 'DEMOGRAPHICS'
                              ? 'Nhân khẩu học'
                              : item.category === 'BEHAVIORS'
                              ? 'Hành vi'
                              : 'Mối quan tâm';
                          return (
                            <button
                              key={`${item.metaType}:${item.id}`}
                              type="button"
                              onClick={() => {
                                if (!exists) {
                                  setCustomMetaItems((prev) => [...prev, item]);
                                }
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-[#FAF7F2] flex items-center justify-between gap-2 text-[11px] cursor-pointer transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-[#161412] truncate">{item.name}</p>
                                <p className="text-[10px] text-[#78716C]">
                                  {pillarLabel} • ID: <code className="font-mono">{item.id}</code>
                                  {item.audienceSize
                                    ? ` • ~${new Intl.NumberFormat('vi-VN').format(item.audienceSize)}`
                                    : ''}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                  exists
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-[#161412] text-[#FAF7F2]'
                                }`}
                              >
                                {exists ? '✓ Đã thêm' : '+ Thêm'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 3 Pillar Tabs */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      {
                        key: 'DEMOGRAPHICS' as const,
                        label: '👤 Nhân khẩu học',
                        count:
                          targetDemographics.length +
                          customMetaItems.filter((i) => i.category === 'DEMOGRAPHICS').length,
                      },
                      {
                        key: 'INTERESTS' as const,
                        label: '💎 Mối quan tâm',
                        count:
                          targetInterests.length +
                          customMetaItems.filter((i) => i.category === 'INTERESTS').length,
                      },
                      {
                        key: 'BEHAVIORS' as const,
                        label: '⚡ Hành vi',
                        count:
                          targetBehaviors.length +
                          customMetaItems.filter((i) => i.category === 'BEHAVIORS').length,
                      },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTargetingPillar(tab.key)}
                        className={`py-1.5 px-2 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                          activeTargetingPillar === tab.key
                            ? 'bg-[#161412] text-[#FAF7F2] border-[#161412]'
                            : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]/60'
                        }`}
                      >
                        <span className="truncate">{tab.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                            activeTargetingPillar === tab.key
                              ? 'bg-[#A68256] text-white'
                              : 'bg-[#FAF7F2] text-[#57534E]'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Active Pillar Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {activeTargetingPillar === 'DEMOGRAPHICS' &&
                      DEMOGRAPHICS_CHIPS.map((chip) => {
                        const active = targetDemographics.includes(chip.label);
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() =>
                              setTargetDemographics((prev) =>
                                prev.includes(chip.label)
                                  ? prev.filter((item) => item !== chip.label)
                                  : [...prev, chip.label]
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-full text-[11px] border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                              active
                                ? 'bg-[#A68256] text-white border-[#A68256] font-medium'
                                : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]/60'
                            }`}
                          >
                            <span>{chip.icon}</span>
                            <span>{chip.label}</span>
                          </button>
                        );
                      })}

                    {activeTargetingPillar === 'INTERESTS' &&
                      INTERESTS_CHIPS.map((chip) => {
                        const active = targetInterests.includes(chip.label);
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() =>
                              setTargetInterests((prev) =>
                                prev.includes(chip.label)
                                  ? prev.filter((item) => item !== chip.label)
                                  : [...prev, chip.label]
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-full text-[11px] border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                              active
                                ? 'bg-[#A68256] text-white border-[#A68256] font-medium'
                                : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]/60'
                            }`}
                          >
                            <span>{chip.icon}</span>
                            <span>{chip.label}</span>
                          </button>
                        );
                      })}

                    {activeTargetingPillar === 'BEHAVIORS' &&
                      BEHAVIORS_CHIPS.map((chip) => {
                        const active = targetBehaviors.includes(chip.label);
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() =>
                              setTargetBehaviors((prev) =>
                                prev.includes(chip.label)
                                  ? prev.filter((item) => item !== chip.label)
                                  : [...prev, chip.label]
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-full text-[11px] border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                              active
                                ? 'bg-[#A68256] text-white border-[#A68256] font-medium'
                                : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]/60'
                            }`}
                          >
                            <span>{chip.icon}</span>
                            <span>{chip.label}</span>
                          </button>
                        );
                      })}
                  </div>

                  {/* Selected Custom Meta Graph Items */}
                  {customMetaItems.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D46]">
                        Từ khóa Meta ID đã thêm từ tìm kiếm ({customMetaItems.length}):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {customMetaItems.map((item) => (
                          <span
                            key={`${item.metaType}:${item.id}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#161412] text-[#FAF7F2] text-[10px]"
                          >
                            <Plus className="w-2.5 h-2.5 text-[#D4B996]" />
                            <span>{item.name}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setCustomMetaItems((prev) =>
                                  prev.filter((c) => !(c.id === item.id && c.metaType === item.metaType))
                                )
                              }
                              className="ml-0.5 text-[#D4B996] hover:text-white cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Placement Channels Toggle (Facebook Only vs Facebook + Instagram) */}
                <div className="space-y-2 pt-2 border-t border-[#E5DDD0]/80">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#161412]">
                    Kênh Hiển Thị Quảng Cáo (Placement Channels)
                  </label>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#E5DDD0]">
                      <div className="text-[11px]">
                        <p className="font-semibold text-[#161412]">📘 Facebook Feed &amp; Reels</p>
                        <p className="text-[10px] text-[#78716C]">
                          Feed, Facebook Reels &amp; Story (Luôn bật)
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                        Đang Bật
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white border border-[#E5DDD0]">
                      <div className="text-[11px]">
                        <p className="font-semibold text-[#161412]">📸 Instagram Feed &amp; Reels</p>
                        <p className="text-[10px] text-[#78716C]">
                          Chỉ bật khi Fanpage đã liên kết tài khoản Instagram Business
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enableInstagram}
                        onClick={() => {
                          const nextVal = !enableInstagram;
                          setEnableInstagram(nextVal);
                          if (activeDraft) {
                            setActiveDraft({
                              ...activeDraft,
                              targeting: {
                                ...activeDraft.targeting,
                                enableInstagram: nextVal,
                                placements: nextVal
                                  ? [
                                      'Facebook Feed',
                                      'Facebook Reels',
                                      'Facebook Story',
                                      'Instagram Feed',
                                      'Instagram Reels',
                                      'Instagram Story',
                                    ]
                                  : ['Facebook Feed', 'Facebook Reels', 'Facebook Story'],
                              },
                            });
                          }
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          enableInstagram ? 'bg-[#A68256]' : 'bg-stone-300'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                            enableInstagram ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 6. Advantage+ Audience Toggle */}
                <label className="flex items-start gap-2.5 pt-2 border-t border-[#E5DDD0]/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={advantageAudience}
                    onChange={(e) => setAdvantageAudience(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#A68256] cursor-pointer"
                  />
                  <div className="text-[11px] leading-relaxed">
                    <span className="font-semibold text-[#161412]">
                      Mở Rộng Đối Tượng (Advantage+ Audience)
                    </span>
                    <p className="text-[#78716C]">
                      Cho phép Meta tự mở rộng tới các cặp đôi tương tự nếu mang lại chi phí tin nhắn rẻ hơn.
                    </p>
                  </div>
                </label>
              </div>

              {/* Media Library Picker + AI Knowledge Chunk Curator */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-medium uppercase tracking-wider text-[#57534E]">
                      Bộ ảnh quảng cáo ({selectedImages.length}/4 ảnh)
                    </label>
                    {(activeCuratedPhotos.length > 0 || (activeDraft?.targeting?.curatedPhotos?.length ?? 0) > 0) && (
                      <span className="px-2 py-0.5 rounded-full bg-[#A68256]/15 text-[#8C6D46] border border-[#A68256]/35 text-[10px] font-semibold">
                        Đã khớp {Math.min(4, (activeCuratedPhotos.length || activeDraft?.targeting?.curatedPhotos?.length || 0))} Knowledge Chunks
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCurateMedia}
                      disabled={curatingMedia}
                      className="px-2.5 py-1.5 rounded-lg bg-[#A68256] hover:bg-[#8E6D45] text-white text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {curatingMedia ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Aperture className="w-3.5 h-3.5" />
                      )}
                      <span>AI Tự Chọn 4 Ảnh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaPickerOpen(true)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Images className="w-3.5 h-3.5 text-[#D4B996]" />
                      <span>Kho Media</span>
                    </button>
                  </div>
                </div>

                {selectedImages.length > 0 ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-2">
                      {selectedImages.slice(0, 4).map((url, idx) => {
                        const curatedInfo = (activeCuratedPhotos.length > 0 ? activeCuratedPhotos : activeDraft?.targeting?.curatedPhotos || []).find((c) => c.url === url);
                        return (
                          <div
                            key={url}
                            title={curatedInfo ? `${curatedInfo.chunkLabel}: ${curatedInfo.reason}` : `Ảnh #${idx + 1}`}
                            className="relative aspect-square rounded-lg overflow-hidden border border-[#E5DDD0] group"
                          >
                            <img src={url} alt={`Creative ${idx + 1}`} className="w-full h-full object-cover object-[50%_18%]" />
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#161412]/80 text-[#E5C99B] text-[9px] font-mono">
                              {idx === 0 ? 'HERO' : `#${idx + 1}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedImages((prev) => prev.filter((u) => u !== url));
                                setActiveCuratedPhotos((prev) => prev.filter((c) => c.url !== url));
                                if (activeDraft) {
                                  setActiveDraft({
                                    ...activeDraft,
                                    imageUrls: activeDraft.imageUrls.filter((u) => u !== url),
                                  });
                                }
                              }}
                              className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#161412]/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    {(activeCuratedPhotos.length > 0 || (activeDraft?.targeting?.curatedPhotos?.length ?? 0) > 0) && (
                      <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-1 text-[11px] text-[#57534E]">
                        {(activeCuratedPhotos.length > 0 ? activeCuratedPhotos : activeDraft?.targeting?.curatedPhotos || []).slice(0, 4).map((c, idx) => {
                          const roleLabels = ['#1 HERO', '#2 CẢM XÚC', '#3 CẬN CẢNH', '#4 KHÔNG GIAN'];
                          const labelClean = String(c.chunkLabel || '').trim();
                          const reasonClean = String(c.reason || '').trim();
                          const isDuplicateLabel =
                            !reasonClean ||
                            reasonClean.toLowerCase() === labelClean.toLowerCase() ||
                            reasonClean.toLowerCase().includes(labelClean.toLowerCase());
                          return (
                            <p key={c.id || idx} className="leading-snug">
                              <span className="font-mono text-[10px] font-semibold text-[#A68256]">
                                {roleLabels[idx] || `#${idx + 1}`}:
                              </span>{' '}
                              {isDuplicateLabel ? (
                                <span className="text-[#161412]">{reasonClean || labelClean}</span>
                              ) : (
                                <>
                                  <strong className="text-[#161412]">{labelClean}</strong> — {reasonClean}
                                </>
                              )}
                            </p>
                          );
                        })}
                      </div>
                    )}
                    <ChunkMatchInspector proofs={chunkMatchProof} compact />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleCurateMedia}
                    disabled={curatingMedia}
                    className="w-full py-4 rounded-xl border border-dashed border-[#A68256]/60 bg-[#FAF7F2]/60 hover:bg-[#FAF7F2] text-[11px] text-[#57534E] cursor-pointer transition-colors"
                  >
                    {curatingMedia
                      ? 'AI đang đọc Knowledge Chunks để chọn 4 ảnh đắt giá nhất...'
                      : 'Bấm AI Tự Chọn 4 Ảnh để AI tự lọc từ Knowledge Chunks (hoặc để trống, AI sẽ tự chọn khi thiết kế chiến dịch)'}
                  </button>
                )}
              </div>

              {/* MODULE: HERO COVER DESIGNER (EDITORIAL OFFER OVERLAY) */}
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-[#A68256]" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#161412]">
                      Thiết Kế Ảnh Bìa #1 (Editorial Offer Overlay)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { key: 'OFFER_PRICE' as const, label: 'Mẫu 1: Giá & Ưu Đãi' },
                    { key: 'EDITORIAL_CONCEPT' as const, label: 'Mẫu 2: Editorial' },
                    { key: 'PURE_PHOTO' as const, label: 'Mẫu 3: Ảnh Gốc' },
                  ].map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => {
                        const nextOverlay = { ...heroOverlay, template: tpl.key };
                        setHeroOverlay(nextOverlay);
                        if (activeDraft) {
                          setActiveDraft({
                            ...activeDraft,
                            targeting: { ...activeDraft.targeting, heroOverlay: nextOverlay },
                          });
                        }
                      }}
                      className={`py-1.5 px-2 rounded-lg text-[10px] font-medium border transition-colors cursor-pointer ${
                        heroOverlay.template === tpl.key
                          ? 'bg-[#161412] text-[#FAF7F2] border-[#161412]'
                          : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                {heroOverlay.template !== 'PURE_PHOTO' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-medium text-[#57534E] mb-1">
                        Nhãn thương hiệu (Trên)
                      </label>
                      <input
                        type="text"
                        value={heroOverlay.topEyebrow}
                        onChange={(e) => {
                          const nextOverlay = { ...heroOverlay, topEyebrow: e.target.value };
                          setHeroOverlay(nextOverlay);
                          if (activeDraft) {
                            setActiveDraft({
                              ...activeDraft,
                              targeting: { ...activeDraft.targeting, heroOverlay: nextOverlay },
                            });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-[#E5DDD0] rounded-lg text-[#161412] focus:outline-none focus:border-[#A68256]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-[#57534E] mb-1">
                        Thẻ giá góc dưới trái (Tránh nút Reels)
                      </label>
                      <input
                        type="text"
                        value={heroOverlay.priceBadge}
                        onChange={(e) => {
                          const nextOverlay = { ...heroOverlay, priceBadge: e.target.value };
                          setHeroOverlay(nextOverlay);
                          if (activeDraft) {
                            setActiveDraft({
                              ...activeDraft,
                              targeting: { ...activeDraft.targeting, heroOverlay: nextOverlay },
                            });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-[#E5DDD0] rounded-lg text-[#161412] focus:outline-none focus:border-[#A68256]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-medium text-[#57534E] mb-1">
                        Tiêu đề chính trên ảnh Hero
                      </label>
                      <input
                        type="text"
                        value={heroOverlay.mainHeadline}
                        onChange={(e) => {
                          const nextOverlay = { ...heroOverlay, mainHeadline: e.target.value };
                          setHeroOverlay(nextOverlay);
                          if (activeDraft) {
                            setActiveDraft({
                              ...activeDraft,
                              targeting: { ...activeDraft.targeting, heroOverlay: nextOverlay },
                            });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-[11px] font-semibold bg-white border border-[#E5DDD0] rounded-lg text-[#161412] focus:outline-none focus:border-[#A68256]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-medium text-[#57534E] mb-1">
                        Dòng cam kết phụ
                      </label>
                      <input
                        type="text"
                        value={heroOverlay.subLine}
                        onChange={(e) => {
                          const nextOverlay = { ...heroOverlay, subLine: e.target.value };
                          setHeroOverlay(nextOverlay);
                          if (activeDraft) {
                            setActiveDraft({
                              ...activeDraft,
                              targeting: { ...activeDraft.targeting, heroOverlay: nextOverlay },
                            });
                          }
                        }}
                        className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-[#E5DDD0] rounded-lg text-[#57534E] focus:outline-none focus:border-[#A68256]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* AD FORMAT MODE SELECTOR: REELS PUBLIC POST (OBJECT_STORY_ID) VS CAROUSEL DARK POST */}
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#161412]">
                  Định Dạng Xuất Bản Quảng Cáo Meta
                </label>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAdFormatMode('REELS_PUBLIC_POST');
                      if (activeDraft) {
                        setActiveDraft({
                          ...activeDraft,
                          targeting: { ...activeDraft.targeting, adFormatMode: 'REELS_PUBLIC_POST' },
                        });
                      }
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      adFormatMode === 'REELS_PUBLIC_POST'
                        ? 'bg-white border-[#A68256] ring-1 ring-[#A68256]/30'
                        : 'bg-white/60 border-[#E5DDD0] hover:border-[#A68256]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#161412]">
                        🎬 Bài Viết Công Khai 4 Ảnh (Full-Screen Reels + Messenger CTA)
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-semibold">
                        KHUYÊN DÙNG
                      </span>
                    </div>
                    <p className="text-[10px] text-[#78716C] mt-0.5">
                      Bung tràn màn hình dọc 9:16 trên Reels, giữ 4 ảnh nhỏ bên dưới, nút Gửi tin nhắn 100% chiều ngang &amp; lưu toàn bộ Like/Comment lên Fanpage.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAdFormatMode('CAROUSEL_DARK_POST');
                      if (activeDraft) {
                        setActiveDraft({
                          ...activeDraft,
                          targeting: { ...activeDraft.targeting, adFormatMode: 'CAROUSEL_DARK_POST' },
                        });
                      }
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      adFormatMode === 'CAROUSEL_DARK_POST'
                        ? 'bg-white border-[#A68256] ring-1 ring-[#A68256]/30'
                        : 'bg-white/60 border-[#E5DDD0] hover:border-[#A68256]/50'
                    }`}
                  >
                    <span className="text-[11px] font-semibold text-[#161412]">
                      🃏 Carousel 4 Thẻ Quay Vòng (Dark Post)
                    </span>
                    <p className="text-[10px] text-[#78716C] mt-0.5">
                      Chạy ẩn không đăng lên tường Fanpage, mỗi thẻ có tiêu đề &amp; mô tả riêng.
                    </p>
                  </button>
                </div>
              </div>

              {/* AI Guidance Note (ZERO placeholder) */}
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                  Ghi chú định hướng cho AI (Tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
                />
              </div>

              <button
                type="button"
                onClick={handleGeneratePlan}
                disabled={generatingPlan}
                className="w-full py-3 px-4 rounded-xl bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-xs sm:text-sm font-medium tracking-wide flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {generatingPlan ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D4B996]" />
                    <span>PlusMoments AI đang thiết kế chiến dịch...</span>
                  </>
                ) : (
                  <>
                    <Aperture className="w-4 h-4 text-[#D4B996]" />
                    <span>Thiết Kế Chiến Dịch &amp; 2 Biến Thể A/B</span>
                  </>
                )}
              </button>
            </div>

            {/* Saved Drafts History */}
            {drafts.length > 0 && (
              <div className="bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-4 space-y-2.5">
                <h3 className="text-[11px] font-medium uppercase tracking-wider text-[#57534E]">
                  Bản Nháp Chiến Dịch ({drafts.length})
                </h3>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {drafts.map((d) => (
                    <div
                      key={d.id}
                      onClick={() => {
                        setActiveDraft(d);
                        if (d.targeting?.adFormatMode) {
                          setAdFormatMode(d.targeting.adFormatMode);
                        }
                        if (d.targeting?.heroOverlay) {
                          setHeroOverlay(d.targeting.heroOverlay);
                        }
                      }}
                      className={`p-3 rounded-xl border cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                        activeDraft?.id === d.id
                          ? 'bg-[#FAF7F2] border-[#A68256]'
                          : 'bg-white border-[#E5DDD0] hover:border-[#A68256]/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#161412] truncate">{d.name}</p>
                        <p className="text-[11px] text-[#78716C]">
                          {formatVnd(d.totalBudgetVnd)} / {d.durationDays} ngày •{' '}
                          <span
                            className={
                              d.status === 'PUSHED_PAUSED'
                                ? 'text-emerald-700 font-medium'
                                : d.status === 'FAILED'
                                ? 'text-red-700 font-medium'
                                : 'text-[#8C6D46] font-medium'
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
                        className="p-1.5 text-stone-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (7 COLS): STUDIO XEM TRƯỚC BÀI QUẢNG CÁO FACEBOOK / INSTAGRAM */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DDD0] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#A68256]">
                      LIVE AD STUDIO PREVIEW
                    </p>
                    {activeDraft && (activeDraft.targeting?.curatedPhotos?.length || activeCuratedPhotos.length) > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                        Đã khớp {Math.min(4, activeDraft.targeting?.curatedPhotos?.length || activeCuratedPhotos.length)} Knowledge Chunks
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-lg font-normal text-[#161412]">
                    {(activeDraft ? Boolean(activeDraft.targeting.enableInstagram) : enableInstagram)
                      ? 'Xem Trước Bài Quảng Cáo Facebook & Instagram'
                      : 'Xem Trước Bài Quảng Cáo Facebook'}
                  </h2>
                </div>

                {activeDraft && (
                  <div className="flex flex-wrap items-center gap-2">
                    {activeDraft.objective === 'PAGE_FOLLOWS' ? (
                      <span className="px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#A68256]/40 text-[11px] font-semibold text-[#8C6D46] inline-flex items-center gap-1.5">
                        <ThumbsUp className="w-3.5 h-3.5 text-[#A68256]" />
                        <span>Single Image • PAGE_LIKES</span>
                      </span>
                    ) : (
                      <div className="inline-flex rounded-xl bg-[#FAF7F2] p-1 border border-[#E5DDD0]">
                        <button
                          type="button"
                          onClick={() => setPreviewSurface('REELS')}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                            previewSurface === 'REELS'
                              ? 'bg-[#A68256] text-white'
                              : 'text-[#57534E] hover:text-[#161412]'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Reels 9:16</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewSurface('FEED')}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                            previewSurface === 'FEED'
                              ? 'bg-[#A68256] text-white'
                              : 'text-[#57534E] hover:text-[#161412]'
                          }`}
                        >
                          <Newspaper className="w-3.5 h-3.5" />
                          <span>Bảng Tin Feed</span>
                        </button>
                      </div>
                    )}

                    <div className="inline-flex rounded-xl bg-[#FAF7F2] p-1 border border-[#E5DDD0]">
                      <button
                        type="button"
                        onClick={() => setPreviewVariant('A')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          previewVariant === 'A'
                            ? 'bg-[#161412] text-[#FAF7F2]'
                            : 'text-[#57534E] hover:text-[#161412]'
                        }`}
                      >
                        Biến thể A
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewVariant('B')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                          previewVariant === 'B'
                            ? 'bg-[#161412] text-[#FAF7F2]'
                            : 'text-[#57534E] hover:text-[#161412]'
                        }`}
                      >
                        Biến thể B
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleSaveDraft}
                      disabled={savingDraft}
                      className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#161412] border border-[#E5DDD0] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-[#A68256]" />}
                      <span>Lưu</span>
                    </button>
                  </div>
                )}
              </div>

              {!activeDraft ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#FAF7F2] border border-[#E5DDD0] flex items-center justify-center mx-auto">
                    <Aperture className="w-5 h-5 text-[#A68256]" />
                  </div>
                  <h3 className="font-serif text-lg text-[#161412]">
                    Studio Xem Trước Bài Quảng Cáo Plus Moments
                  </h3>
                  <p className="text-xs text-[#78716C] max-w-md mx-auto leading-relaxed">
                    Chọn mục tiêu, ngân sách và bộ ảnh cưới ở bảng điều khiển bên trái, sau đó bấm <strong>Thiết Kế Chiến Dịch &amp; 2 Biến Thể A/B</strong> để xem bài quảng cáo Sponsored hoàn chỉnh ngay tại đây.
                  </p>
                </div>
              ) : (
                <>
                  {/* LIVE REELS 9:16 SIMULATION OR FACEBOOK FEED PREVIEW */}
                  {currentVariantCopy && previewSurface === 'REELS' && activeDraft.objective !== 'PAGE_FOLLOWS' && (
                    <div className="space-y-4">
                      <div className="mx-auto w-full max-w-[340px] aspect-[9/16] rounded-[28px] overflow-hidden relative bg-[#0B0A0A] border-4 border-[#161412] shadow-xl flex flex-col justify-between">
                        {/* Full-bleed Hero #1 Photo */}
                        {previewPhotos[0] ? (
                          <img
                            src={previewPhotos[0]}
                            alt="Reels Hero Preview"
                            className="absolute inset-0 w-full h-full object-cover object-[50%_20%]"
                          />
                        ) : (
                          <div className="absolute inset-0 bg-stone-900 flex items-center justify-center text-xs text-stone-400">
                            Chọn ảnh Hero #1 để xem trước Reels 9:16
                          </div>
                        )}

                        {/* Top & Bottom Scrims */}
                        <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-black/75 via-black/30 to-transparent pointer-events-none" />
                        <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/90 via-black/55 to-transparent pointer-events-none" />

                        {/* Live Editorial Offer Overlay Typography */}
                        {heroOverlay.template !== 'PURE_PHOTO' && (
                          <div
                            className={`relative z-10 px-5 pt-6 ${
                              heroOverlay.template === 'EDITORIAL_CONCEPT' ? 'text-center' : 'text-left'
                            }`}
                          >
                            <p className="text-[9px] font-sans font-semibold uppercase tracking-[0.26em] text-[#E5C99B]">
                              {heroOverlay.topEyebrow}
                            </p>
                            <p className="mt-1.5 font-serif text-xl leading-tight font-semibold tracking-wide text-[#FAF7F2] uppercase drop-shadow">
                              {heroOverlay.mainHeadline}
                            </p>
                            {heroOverlay.template === 'OFFER_PRICE' && (
                              <div className="mt-2 w-12 h-[1px] bg-[#A68256]" />
                            )}
                            {heroOverlay.subLine && (
                              <p className="mt-1.5 text-[9px] font-medium uppercase tracking-[0.18em] text-[#FAF7F2]/90">
                                {heroOverlay.subLine}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Bottom Reels Overlay (Price Badge Bottom-Left + 4-Photo Strip + 1-Line Hook + Full-Width Blue CTA + Right-Side Reels Icons) */}
                        <div className="relative z-10 mt-auto p-3.5 space-y-2.5">
                          {heroOverlay.template !== 'PURE_PHOTO' && heroOverlay.priceBadge && (
                            <div className="pr-12">
                              <span
                                className={`inline-block px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                  heroOverlay.template === 'EDITORIAL_CONCEPT'
                                    ? 'bg-[#FAF7F2]/95 text-[#161412] border-[#A68256]'
                                    : 'bg-[#161412]/90 text-[#E5C99B] border-[#A68256]'
                                }`}
                              >
                                {heroOverlay.priceBadge}
                              </span>
                            </div>
                          )}

                          <div className="flex items-end justify-between gap-2">
                            {/* Bottom-Left: Page Identity + 1-Line Hook + 4-Photo Strip */}
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full bg-[#161412] text-[#E5C99B] font-serif font-semibold text-[10px] flex items-center justify-center border border-[#A68256]/50 shrink-0">
                                  PM
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[11px] font-semibold text-white truncate">
                                    Plus Moments - Phóng Sự Cưới
                                  </p>
                                  <p className="text-[9px] text-white/75">Được tài trợ</p>
                                </div>
                              </div>

                              <p className="text-[11px] font-semibold text-white line-clamp-2 leading-snug">
                                {currentVariantCopy.primaryText.split('\n')[0] || currentVariantCopy.headline}
                              </p>

                              {previewPhotos.length > 1 && (
                                <div className="flex items-center gap-1.5">
                                  {previewPhotos.slice(0, 4).map((url, idx) => (
                                    <div
                                      key={idx}
                                      className={`w-10 h-10 rounded-md overflow-hidden border ${
                                        idx === 0 ? 'border-[#E5C99B] ring-1 ring-[#E5C99B]' : 'border-white/40'
                                      }`}
                                    >
                                      <img
                                        src={url}
                                        alt={`Reels thumb ${idx + 1}`}
                                        className="w-full h-full object-cover object-[50%_18%]"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Right-Side Reels Engagement Icons (Kept clear of Price Badge) */}
                            <div className="flex flex-col items-center gap-3 text-white/90 pb-1 shrink-0">
                              <div className="flex flex-col items-center gap-0.5">
                                <Heart className="w-5 h-5" />
                                <span className="text-[9px]">1,2K</span>
                              </div>
                              <div className="flex flex-col items-center gap-0.5">
                                <MessageCircle className="w-5 h-5" />
                                <span className="text-[9px]">86</span>
                              </div>
                              <div className="flex flex-col items-center gap-0.5">
                                <Share2 className="w-5 h-5" />
                                <span className="text-[9px]">Chia sẻ</span>
                              </div>
                              <MoreHorizontal className="w-4 h-4 opacity-80" />
                            </div>
                          </div>

                          {/* Full-Width 100% Facebook Blue Messenger CTA Button */}
                          <div className="w-full py-2.5 px-3 rounded-lg bg-[#1877F2] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm">
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>
                              {activeDraft.objective === 'MESSENGER_LEADS'
                                ? 'Gửi tin nhắn'
                                : currentVariantCopy.cta || 'Tìm hiểu thêm'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Inline Editable Reels Caption */}
                      <div className="max-w-xl mx-auto p-3.5 rounded-2xl border border-[#E5DDD0] bg-white space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8C6D46]">
                          <span>Caption 1-Line Reels Hook (Dòng 1: ≤ 48 ký tự IN HOA)</span>
                          <span>{(currentVariantCopy.primaryText.split('\n')[0] || '').length} ký tự dòng 1</span>
                        </div>
                        <textarea
                          rows={6}
                          value={currentVariantCopy.primaryText}
                          onChange={(e) => updateActiveVariant('primaryText', e.target.value)}
                          className="w-full text-xs sm:text-[13px] text-[#1C1917] leading-relaxed bg-[#FAF7F2]/40 hover:bg-[#FAF7F2] focus:bg-white border border-transparent hover:border-[#E5DDD0] focus:border-[#A68256] rounded-xl p-2.5 focus:outline-none transition-colors resize-y"
                        />
                      </div>
                    </div>
                  )}

                  {/* LIVE SPONSORED POST CARD (FEED MODE — INLINE EDITABLE; FORCED SINGLE IMAGE FOR PAGE_FOLLOWS) */}
                  {currentVariantCopy && (previewSurface === 'FEED' || activeDraft.objective === 'PAGE_FOLLOWS') && (
                    <div className="max-w-xl mx-auto rounded-2xl border border-[#E5DDD0] bg-white overflow-hidden shadow-xs">
                      {/* Fanpage Header */}
                      <div className="px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-full bg-[#161412] text-[#E5C99B] font-serif font-semibold text-xs flex items-center justify-center border border-[#A68256]/40">
                            PM
                          </div>
                          <div>
                            <p className="text-xs sm:text-sm font-semibold text-[#161412]">
                              Plus Moments - Phóng Sự Cưới
                            </p>
                            <p className="text-[11px] text-[#78716C]">Được tài trợ • TP. Hồ Chí Minh</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FAF7F2] text-[#8C6D46] border border-[#E5DDD0]">
                          {currentVariantCopy.label}
                        </span>
                      </div>

                      {/* Inline Editable Caption */}
                      <div className="px-4 pb-3">
                        <textarea
                          rows={6}
                          value={currentVariantCopy.primaryText}
                          onChange={(e) => updateActiveVariant('primaryText', e.target.value)}
                          className="w-full text-xs sm:text-[13px] text-[#1C1917] leading-relaxed bg-[#FAF7F2]/40 hover:bg-[#FAF7F2] focus:bg-white border border-transparent hover:border-[#E5DDD0] focus:border-[#A68256] rounded-xl p-2.5 focus:outline-none transition-colors resize-y"
                        />
                      </div>

                      {/* 100% SYNCED AD FORMAT: PAGE_FOLLOWS (STRICT SINGLE HERO + LIKE_PAGE BAR) | CAROUSEL (>=2 PHOTOS) | SINGLE HERO */}
                      {activeDraft.objective === 'PAGE_FOLLOWS' ? (
                        previewPhotos[0] ? (
                          <>
                            <div className="relative aspect-[4/3] overflow-hidden bg-[#FAF7F2]">
                              <img
                                src={previewPhotos[0]}
                                alt="Page Likes Hero Ad"
                                className="w-full h-full object-cover object-[50%_18%]"
                              />
                              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#161412]/80 text-[#E5C99B] text-[10px] font-mono">
                                #1 HERO • Single Image (PAGE_LIKES)
                              </span>
                            </div>
                            <div className="px-4 py-3 bg-[#FAF7F2] border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-sm font-semibold text-[#161412] truncate">
                                  Plus Moments - Phóng Sự Cưới
                                </p>
                                <p className="text-[11px] text-[#78716C] truncate">
                                  Nhiếp ảnh cưới • TP. Hồ Chí Minh
                                </p>
                              </div>
                              <span className="px-3.5 py-2 rounded-lg bg-[#E7F3FF] text-[#1877F2] border border-[#1877F2]/25 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
                                <ThumbsUp className="w-3.5 h-3.5" />
                                <span>Thích Trang</span>
                              </span>
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setMediaPickerOpen(true)}
                            className="w-full aspect-[16/9] bg-[#FAF7F2] hover:bg-[#F3EDE4] flex flex-col items-center justify-center gap-1.5 text-xs text-[#78716C] cursor-pointer transition-colors"
                          >
                            <Images className="w-5 h-5 text-[#A68256]" />
                            <span>Bấm để chọn 1 ảnh #1 HERO cho quảng cáo Thích Trang</span>
                          </button>
                        )
                      ) : previewPhotos.length >= 2 ? (
                        <div className="px-3 pb-3 space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8C6D46] px-1">
                            <span>Carousel {Math.min(4, previewPhotos.length)} Thẻ Ảnh • Khóa Thứ Tự Thẻ 1 → {Math.min(4, previewPhotos.length)}</span>
                            <span>Thẻ 1/{Math.min(4, previewPhotos.length)} đầu tiên</span>
                          </div>
                          <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1.5">
                            {previewPhotos.slice(0, 4).map((url, idx) => {
                              const cardCopy = resolvedPreviewCards[idx] || DEFAULT_CAROUSEL_CARDS[idx];
                              return (
                                <div
                                  key={idx}
                                  className="w-[230px] shrink-0 snap-start rounded-xl border border-[#E5DDD0] bg-[#FAF7F2] overflow-hidden flex flex-col"
                                >
                                  <div className="relative aspect-square bg-stone-100 overflow-hidden">
                                    <img
                                      src={url}
                                      alt={`Carousel card ${idx + 1}`}
                                      className="w-full h-full object-cover object-[50%_18%]"
                                    />
                                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#161412]/75 text-[#E5C99B] text-[9px] font-mono">
                                      Thẻ {idx + 1}/{Math.min(4, previewPhotos.length)}
                                    </span>
                                  </div>
                                  <div className="p-2.5 flex items-center justify-between gap-2 bg-[#FAF7F2] border-t border-[#E5DDD0]">
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-semibold text-[#161412] truncate">
                                        {cardCopy.headline || 'Chưa có tiêu đề thẻ'}
                                      </p>
                                      <p className="text-[10px] text-[#78716C] truncate">
                                        {cardCopy.description ||
                                          (activeDraft.objective === 'MESSENGER_LEADS'
                                            ? 'Chat trong Messenger'
                                            : currentVariantCopy.description)}
                                      </p>
                                    </div>
                                    <span className="px-2.5 py-1.5 rounded-lg bg-[#161412] text-[#FAF7F2] text-[10px] font-medium shrink-0">
                                      {activeDraft.objective === 'MESSENGER_LEADS'
                                        ? '💬 Gửi tin nhắn'
                                        : currentVariantCopy.cta}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* PER-CARD INLINE EDITOR (THẺ #1 - THẺ #4 — KHỚP 1-1 META ADS MANAGER) */}
                          <div className="pt-2 border-t border-[#E5DDD0] space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D46] font-semibold">
                                Tiêu Đề &amp; Mô Tả Từng Thẻ Quay Vòng ({Math.min(4, previewPhotos.length)} Thẻ)
                              </p>
                              <button
                                type="button"
                                onClick={handleRegenerateCarouselCards}
                                disabled={regeneratingCards}
                                className="px-2.5 py-1 rounded-lg bg-[#A68256] hover:bg-[#8E6D45] text-white text-[10px] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                              >
                                {regeneratingCards ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Aperture className="w-3 h-3" />
                                )}
                                <span>AI Viết Lại Tiêu Đề 4 Thẻ Theo Ảnh Mới</span>
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {previewPhotos.slice(0, 4).map((url, idx) => {
                                const cardCopy = resolvedPreviewCards[idx] || DEFAULT_CAROUSEL_CARDS[idx];
                                const headlineLen = (cardCopy.headline || '').trim().length;
                                const descLen = (cardCopy.description || '').trim().length;
                                return (
                                  <div
                                    key={idx}
                                    className={`p-2.5 rounded-xl border bg-[#FAF7F2]/70 space-y-2 ${
                                      headlineLen === 0 ? 'border-red-400 bg-red-50/40' : 'border-[#E5DDD0]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <img
                                        src={url}
                                        alt={`Thumb ${idx + 1}`}
                                        className="w-8 h-8 rounded-lg object-cover object-[50%_18%] border border-[#E5DDD0] shrink-0"
                                      />
                                      <span className="text-[11px] font-semibold text-[#161412]">
                                        Thẻ #{idx + 1}
                                      </span>
                                      {headlineLen === 0 && (
                                        <span className="text-[10px] text-red-700 font-medium">
                                          (Bắt buộc có tiêu đề)
                                        </span>
                                      )}
                                    </div>

                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between text-[10px]">
                                        <label className="font-medium text-[#57534E]">
                                          Tiêu đề thẻ (Headline) *
                                        </label>
                                        <span
                                          className={
                                            headlineLen > 40
                                              ? 'text-amber-700 font-semibold'
                                              : headlineLen === 0
                                              ? 'text-red-700 font-semibold'
                                              : 'text-[#8C8275]'
                                          }
                                        >
                                          {headlineLen} / 40
                                        </span>
                                      </div>
                                      <input
                                        type="text"
                                        maxLength={60}
                                        value={cardCopy.headline}
                                        onChange={(e) =>
                                          updateCarouselCard(idx, 'headline', e.target.value)
                                        }
                                        className="w-full px-2.5 py-1.5 text-[11px] font-semibold text-[#161412] bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#A68256]"
                                      />
                                    </div>

                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between text-[10px]">
                                        <label className="font-medium text-[#57534E]">
                                          Mô tả thẻ (Description)
                                        </label>
                                        <span
                                          className={
                                            descLen > 35 ? 'text-amber-700 font-semibold' : 'text-[#8C8275]'
                                          }
                                        >
                                          {descLen} / 35
                                        </span>
                                      </div>
                                      <input
                                        type="text"
                                        maxLength={80}
                                        value={cardCopy.description}
                                        onChange={(e) =>
                                          updateCarouselCard(idx, 'description', e.target.value)
                                        }
                                        className="w-full px-2.5 py-1.5 text-[11px] text-[#57534E] bg-white border border-[#E5DDD0] rounded-lg focus:outline-none focus:border-[#A68256]"
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ) : previewPhotos.length === 1 ? (
                        <>
                          <div className="aspect-square overflow-hidden bg-[#FAF7F2]">
                            <img
                              src={previewPhotos[0]}
                              alt="Single Hero Ad"
                              className="w-full h-full object-cover object-[50%_18%]"
                            />
                          </div>
                          <div className="px-4 py-3 bg-[#FAF7F2] border-t border-[#E5DDD0] flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D46]">
                                {activeDraft.objective === 'MESSENGER_LEADS'
                                  ? 'CHAT TRONG MESSENGER'
                                  : 'PLUSMOMENTS.VN'}
                              </p>
                              <input
                                type="text"
                                value={currentVariantCopy.headline}
                                onChange={(e) => updateActiveVariant('headline', e.target.value)}
                                className="w-full text-xs sm:text-sm font-semibold text-[#161412] bg-transparent border-b border-transparent hover:border-[#D4B996] focus:border-[#A68256] focus:outline-none"
                              />
                              <input
                                type="text"
                                value={currentVariantCopy.description}
                                onChange={(e) => updateActiveVariant('description', e.target.value)}
                                className="w-full text-[11px] text-[#78716C] bg-transparent border-b border-transparent hover:border-[#D4B996] focus:border-[#A68256] focus:outline-none"
                              />
                            </div>
                            <span className="px-3.5 py-2 rounded-lg bg-[#161412] text-[#FAF7F2] text-xs font-medium shrink-0">
                              {activeDraft.objective === 'MESSENGER_LEADS'
                                ? '💬 Gửi tin nhắn'
                                : currentVariantCopy.cta}
                            </span>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setMediaPickerOpen(true)}
                          className="w-full aspect-[16/9] bg-[#FAF7F2] hover:bg-[#F3EDE4] flex flex-col items-center justify-center gap-1.5 text-xs text-[#78716C] cursor-pointer transition-colors"
                        >
                          <Images className="w-5 h-5 text-[#A68256]" />
                          <span>Bấm để chọn bộ 4 ảnh cưới hiển thị Carousel quảng cáo</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* TARGETING & 3 MESSENGER ICEBREAKERS */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2 text-xs">
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#A68256] font-semibold">
                        Cấu Hình Targeting &amp; Nhân Khẩu Học
                      </p>
                      <p className="font-semibold text-[#161412]">
                        {activeDraft.targeting.location} • {activeDraft.targeting.ageMin}–{activeDraft.targeting.ageMax} tuổi •{' '}
                        {activeDraft.targeting.gender === 'FEMALE'
                          ? 'Chỉ Nữ (Cô dâu)'
                          : activeDraft.targeting.gender === 'MALE'
                          ? 'Chỉ Nam (Chú rể)'
                          : 'Nam & Nữ'}
                      </p>
                      <p className="text-[11px] text-[#57534E] leading-relaxed">
                        <strong>Nhân khẩu học &gt;</strong>{' '}
                        {(activeDraft.targeting.demographics || []).join(', ') || 'Mới đính hôn'}
                      </p>
                      <p className="text-[11px] text-[#57534E] leading-relaxed">
                        <strong>Mối quan tâm &gt;</strong>{' '}
                        {(activeDraft.targeting.interests || []).join(', ')}
                      </p>
                      {(activeDraft.targeting.behaviors || []).length > 0 && (
                        <p className="text-[11px] text-[#57534E] leading-relaxed">
                          <strong>Hành vi &gt;</strong>{' '}
                          {(activeDraft.targeting.behaviors || []).join(', ')}
                        </p>
                      )}
                      {activeDraft.targeting.targetingRationale && (
                        <p className="text-[11px] italic text-[#8C6D46] leading-relaxed">
                          {activeDraft.targeting.targetingRationale}
                        </p>
                      )}
                      <p className="text-[11px] text-emerald-800">
                        ✓ {(activeDraft.targeting.placements || []).join(' • ')} • Advantage+ Audience:{' '}
                        {activeDraft.targeting.advantageAudience !== false ? 'Bật' : 'Tắt'}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-2 text-xs">
                      <p className="text-[10px] font-mono uppercase tracking-wider text-[#A68256] font-semibold">
                        3 Câu Hỏi Mở Đầu Messenger (Icebreakers)
                      </p>
                      <div className="space-y-1.5">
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
                            className="w-full px-2.5 py-1.5 text-[11px] bg-white border border-[#E5DDD0] rounded-lg text-[#161412] focus:outline-none focus:ring-1 focus:ring-[#A68256]"
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* SAFE PAUSED PUBLISH MODE SELECTOR & CONFIRMATION SUMMARY */}
                  {(lastPublishSummary || activeDraft.metaCampaignId) && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                      <p className="font-semibold">
                        ✓ Đã đẩy thành công ở trạng thái <strong>PAUSED</strong> — Campaign ID:{' '}
                        <code className="font-mono">{lastPublishSummary?.metaCampaignId || activeDraft.metaCampaignId}</code>
                      </p>
                      {lastPublishSummary && (
                        <div className="space-y-1 text-[11px] text-emerald-800 leading-relaxed">
                          <p>
                            Khu vực Meta: <strong>{lastPublishSummary.resolvedGeoSummary || lastPublishSummary.geoSummary}</strong> • Độ tuổi:{' '}
                            <strong>{lastPublishSummary.ageRange}</strong> • Vị trí hiển thị:{' '}
                            <strong>
                              {lastPublishSummary.placementSummary ||
                                (lastPublishSummary.enableInstagram
                                  ? 'Facebook & Instagram (Feed, Reels, Story)'
                                  : 'Chỉ Facebook (Feed, Reels, Story)')}
                            </strong>{' '}
                            • Định dạng: <strong>{lastPublishSummary.formatLabel}</strong> • Biến thể:{' '}
                            <strong>{lastPublishSummary.publishedVariants.join(' & ')}</strong>
                          </p>
                          {lastPublishSummary.resolvedTargetingBreakdown ? (
                            <div className="space-y-0.5 pt-0.5">
                              {lastPublishSummary.resolvedTargetingBreakdown.demographics.length > 0 && (
                                <p>
                                  <strong>Nhân khẩu học &gt;</strong>{' '}
                                  {lastPublishSummary.resolvedTargetingBreakdown.demographics.join(', ')}
                                </p>
                              )}
                              {lastPublishSummary.resolvedTargetingBreakdown.interests.length > 0 && (
                                <p>
                                  <strong>Mối quan tâm &gt;</strong>{' '}
                                  {lastPublishSummary.resolvedTargetingBreakdown.interests.join(', ')}
                                </p>
                              )}
                              {lastPublishSummary.resolvedTargetingBreakdown.behaviors.length > 0 && (
                                <p>
                                  <strong>Hành vi &gt;</strong>{' '}
                                  {lastPublishSummary.resolvedTargetingBreakdown.behaviors.join(', ')}
                                </p>
                              )}
                            </div>
                          ) : Array.isArray(lastPublishSummary.resolvedInterests) &&
                            lastPublishSummary.resolvedInterests.length > 0 ? (
                            <p>
                              Nhắm mục tiêu chi tiết đã gắn lên AdSet:{' '}
                              <strong>{lastPublishSummary.resolvedInterests.join(' • ')}</strong>
                            </p>
                          ) : null}
                          {Array.isArray(lastPublishSummary.publishedCarouselCards) &&
                            lastPublishSummary.publishedCarouselCards.length > 0 && (
                              <div className="pt-1.5 mt-1.5 border-t border-emerald-200/80 space-y-1">
                                <p className="font-semibold text-emerald-950">
                                  Thứ tự 4 thẻ Carousel đã gửi lên Meta (Khóa cố định Thẻ 1 → Thẻ {lastPublishSummary.publishedCarouselCards.length}):
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {lastPublishSummary.publishedCarouselCards.map((c) => (
                                    <div
                                      key={c.cardIndex}
                                      className="px-2 py-1 rounded-lg bg-white/80 border border-emerald-200/70"
                                    >
                                      <p className="font-semibold text-emerald-950 truncate">
                                        Thẻ {c.cardIndex}/{lastPublishSummary.publishedCarouselCards?.length}: {c.headline}
                                      </p>
                                      <p className="text-[10px] text-emerald-800 truncate">
                                        {c.description}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-3 pt-2 border-t border-[#E5DDD0]">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#57534E]">
                        Chế độ đẩy:
                      </span>
                      <button
                        type="button"
                        onClick={() => setPublishMode('ACTIVE_ONLY')}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                          publishMode === 'ACTIVE_ONLY'
                            ? 'bg-[#161412] text-[#FAF7F2] border-[#161412]'
                            : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]'
                        }`}
                      >
                        Chỉ đẩy Biến thể {previewVariant} đang xem
                      </button>
                      <button
                        type="button"
                        onClick={() => setPublishMode('AB_BOTH')}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                          publishMode === 'AB_BOTH'
                            ? 'bg-[#161412] text-[#FAF7F2] border-[#161412]'
                            : 'bg-white text-[#57534E] border-[#E5DDD0] hover:border-[#A68256]'
                        }`}
                      >
                        Đẩy cả 2 Biến thể (A/B Test)
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="button"
                        onClick={handlePublishPaused}
                        disabled={publishingPaused}
                        className="flex-1 py-3 px-4 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        {publishingPaused ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Đang đẩy {publishMode === 'ACTIVE_ONLY' ? `Biến thể ${previewVariant}` : 'A/B Test'} (PAUSED)...</span>
                          </>
                        ) : (
                          <>
                            <Rocket className="w-4 h-4" />
                            <span>
                              🚀 Đẩy {publishMode === 'ACTIVE_ONLY' ? `Biến Thể ${previewVariant}` : 'Cả 2 Biến Thể A/B'} (PAUSED)
                            </span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyManualKit}
                        className="py-3 px-4 rounded-xl bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-xs font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        {copiedKit ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-[#D4B996]" />}
                        <span>{copiedKit ? 'Đã Copy Bộ Kit!' : '📋 Copy Trọn Bộ Chạy Tay'}</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: CAMPAIGN INSIGHTS & 48H AI PERFORMANCE OPTIMIZER
      ===================================================================== */}
      {activeTab === 'fanpage' && (
        <AdsFanpageCoreStudio
          selectedObjectStoryId={targetObjectStoryId}
          onSelectPostForAd={(post) => {
            setTargetObjectStoryId(post.postId);
            setObjective('CORE_POST_ENGAGEMENT');
            if (post.imageUrls.length > 0) {
              setSelectedImages(post.imageUrls.slice(0, 4));
            }
            setActiveTab('builder');
            setBanner({
              type: 'success',
              text: `Đã nạp bài viết Fanpage (ID: ${post.postId}) vào mục tiêu Tăng Tương Tác Bài Viết Đinh (chế độ PAUSED). Bấm Tạo Kế Hoạch & Xuất Bản PAUSED để hoàn tất!`,
            });
          }}
        />
      )}

      {activeTab === 'insights' && (
        <div className="space-y-5">
          {/* DISTINCT PUBLISHED CAMPAIGNS CREATED FROM STUDIO */}
          <div className="bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-normal text-[#161412]">
                  Danh Sách Chiến Dịch Đã Xuất Bản Từ Studio ({drafts.filter((d) => d.status === 'PUSHED_PAUSED').length})
                </h2>
                <p className="text-xs text-[#78716C]">
                  Mỗi lần đẩy chiến dịch lên Meta Ads được lưu thành một bản ghi độc lập hoàn toàn.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleResetNewCampaign(false)}
                className="px-3.5 py-2 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Tạo Chiến Dịch Mới</span>
              </button>
            </div>

            {drafts.filter((d) => d.status === 'PUSHED_PAUSED').length === 0 ? (
              <p className="text-xs text-[#78716C] py-3">
                Chưa có chiến dịch nào được đẩy lên Meta Ads từ Studio.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5DDD0] text-[11px] uppercase text-[#78716C]">
                      <th className="py-2 pr-3">Tên chiến dịch</th>
                      <th className="py-2 px-2">Mục tiêu</th>
                      <th className="py-2 px-2">Ngân sách</th>
                      <th className="py-2 px-2">Meta IDs</th>
                      <th className="py-2 px-2">Ngày tạo</th>
                      <th className="py-2 pl-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DDD0]/60">
                    {drafts
                      .filter((d) => d.status === 'PUSHED_PAUSED')
                      .map((d) => (
                        <tr key={d.id} className="hover:bg-[#FAF7F2]">
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-[#161412]">{d.name}</p>
                            {d.targeting?.targetingSummary && (
                              <p className="text-[10px] text-[#78716C]">{d.targeting.targetingSummary}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-[11px]">{d.objective}</td>
                          <td className="py-2.5 px-2 font-mono">
                            {formatVnd(d.totalBudgetVnd)} / {d.durationDays} ngày
                          </td>
                          <td className="py-2.5 px-2 font-mono text-[10px] text-[#57534E]">
                            <div>Camp: {d.metaCampaignId || '—'}</div>
                            <div>AdSet: {d.metaAdSetId || '—'}</div>
                            {d.targeting?.publishedStoryId && (
                              <div>Post: {d.targeting.publishedStoryId}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-[11px] text-[#78716C]">
                            {new Date(d.createdAt).toLocaleString('vi-VN')}
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveDraft(d);
                                if (d.imageUrls?.length) setSelectedImages(d.imageUrls);
                                if (d.targeting?.heroOverlay) setHeroOverlay(d.targeting.heroOverlay);
                                if (d.targeting?.adFormatMode) setAdFormatMode(d.targeting.adFormatMode);
                                setActiveTab('builder');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#E5DDD0] hover:border-[#A68256] text-[11px] font-medium text-[#161412] cursor-pointer"
                            >
                              Mở Xem / Nhân Bản
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-normal text-[#161412]">
                  Hiệu Quả Chiến Dịch Thực Tế (Meta Insights 30 Ngày)
                </h2>
                <p className="text-xs text-[#78716C] mt-0.5">
                  Tự động đọc tin nhắn bắt đầu hội thoại &amp; Leads; cảnh báo đỏ nếu vượt 60.000đ/tin nhắn.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFetchInsights}
                  disabled={insightsLoading}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#161412] border border-[#E5DDD0] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#A68256] ${insightsLoading ? 'animate-spin' : ''}`} />
                  <span>Làm Mới Số Liệu</span>
                </button>
                <button
                  type="button"
                  onClick={handleAnalyzeInsights}
                  disabled={analyzingInsights}
                  className="px-4 py-2 rounded-xl bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {analyzingInsights ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4B996]" /> : <TrendingUp className="w-3.5 h-3.5 text-[#D4B996]" />}
                  <span>AI Phân Tích &amp; Đề Xuất Tối Ưu</span>
                </button>
              </div>
            </div>

            {insightsError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
                {insightsError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5DDD0] text-[11px] uppercase text-[#78716C]">
                    <th className="py-2.5 pr-3">Chiến dịch</th>
                    <th className="py-2.5 px-2">Trạng thái</th>
                    <th className="py-2.5 px-2 text-right">Chi tiêu</th>
                    <th className="py-2.5 px-2 text-right">Hiển thị</th>
                    <th className="py-2.5 px-2 text-right">Clicks / CTR</th>
                    <th className="py-2.5 px-2 text-right">Tin nhắn / Leads</th>
                    <th className="py-2.5 pl-2 text-right">Chi phí / Kết quả</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD0]/60">
                  {insights.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#78716C]">
                        {insightsLoading
                          ? 'Đang tải số liệu từ Meta Marketing API...'
                          : 'Chưa có dữ liệu chiến dịch. Hãy cấu hình Meta Ad Account ID & Token rồi bấm Làm Mới Số Liệu.'}
                      </td>
                    </tr>
                  ) : (
                    insights.map((row) => {
                      const isOverThreshold = row.costPerResult !== null && row.costPerResult > 60_000;
                      return (
                        <tr key={row.id} className="hover:bg-[#FAF7F2]">
                          <td className="py-3 pr-3 font-semibold text-[#161412]">{row.name}</td>
                          <td className="py-3 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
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
                          <td className="py-3 px-2 text-right font-semibold text-[#161412]">
                            {row.messages} TN / {row.leads} Leads
                          </td>
                          <td
                            className={`py-3 pl-2 text-right font-mono font-semibold ${
                              isOverThreshold ? 'text-red-700' : 'text-emerald-700'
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

          {analysis && (
            <div className="bg-[#FDFBF7] rounded-2xl border border-[#A68256]/40 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-base font-medium text-[#161412]">
                  Nhận Xét &amp; Đề Xuất Tối Ưu Từ PlusMoments AI
                </h3>
                <span className="text-[10px] font-mono text-[#8C6D46]">{analysis.model}</span>
              </div>
              <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed">{analysis.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                  <p className="font-semibold text-emerald-900">✓ Mẫu Đang Hiệu Quả</p>
                  <ul className="space-y-1 text-emerald-800">
                    {analysis.winners.map((w, i) => (
                      <li key={i}>• {w}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 space-y-1.5">
                  <p className="font-semibold text-red-900">✕ Vượt Ngưỡng Cần Tắt</p>
                  <ul className="space-y-1 text-red-800">
                    {analysis.pauseRecommendations.map((p, i) => (
                      <li key={i}>• {p}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E5DDD0] space-y-1.5">
                  <p className="font-semibold text-[#161412]">Đề Xuất Creative / Ảnh Bìa</p>
                  <ul className="space-y-1 text-[#57534E]">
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

      {/* MEDIA LIBRARY PICKER MODAL (NO SELECT-ALL-FOLDER + AI KNOWLEDGE CHUNK CURATOR) */}
      <MediaLibraryPickerModal
        isOpen={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        multiple={true}
        hideSelectAllFolder={true}
        maxSelection={4}
        title="Chọn Bộ Ảnh Quảng Cáo Từ Kho Media"
        subtitle="Chọn tối đa 4 ảnh cảm xúc hoặc dùng AI tự tuyển chọn trực tiếp từ Knowledge Chunks."
        aiCurator={{
          loading: curatingMedia,
          items: aiCuratedSuggestions,
          onRunCurator: handleCurateMedia,
        }}
        onSelect={(picked) => {
          const urls = (Array.isArray(picked) ? picked : picked ? [picked] : []).slice(0, 4);
          setSelectedImages(urls);
          const matchedCurated = aiCuratedSuggestions.filter((item) => urls.includes(item.url));
          if (matchedCurated.length > 0) {
            setActiveCuratedPhotos(matchedCurated);
          }
          if (activeDraft) {
            setActiveDraft({
              ...activeDraft,
              imageUrls: urls,
              targeting: {
                ...activeDraft.targeting,
                ...(matchedCurated.length > 0 ? { curatedPhotos: matchedCurated } : {}),
              },
            });
          }
          setMediaPickerOpen(false);
        }}
      />
    </div>
  );
}
