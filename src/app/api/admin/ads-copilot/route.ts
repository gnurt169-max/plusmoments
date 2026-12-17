import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner } from '@/lib/rbac';
import {
  analyzeCampaignPerformanceWithGemini,
  curateAdPhotosFromKnowledgeChunks,
  fetchMetaAdCampaignInsights,
  generateAiAdCampaignPlan,
  normalizeAdAccountId,
  publishDraftToMetaAdsPaused,
  recommendThreePillarTargetingWithAI,
  regenerateCarouselCardsWithAI,
  resolveMetaAdsCredentials,
  sanitizeMetaAccessToken,
  testMetaAdAccountConnection,
  type AdsObjectiveKey,
  type CuratedAdPhoto,
} from '@/lib/meta-ads-copilot';
import {
  buildChunkMatchProofForUrls,
  markMediaFilesUsed,
  releaseMediaFilesUsed,
  type ChunkMatchProofItem,
} from '@/lib/media-usage-guard';

export const dynamic = 'force-dynamic';

async function requireAdsCopilotOwner() {
  const session = await getAdminSession();
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
        { status: 401 }
      ),
    };
  }
  if (!isAdsCopilotOwner(session)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          success: false,
          error: 'Quyền truy cập bị từ chối. Tính năng chỉ dành riêng cho Super Admin.',
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, session };
}

export async function GET() {
  try {
    const guard = await requireAdsCopilotOwner();
    if (!guard.ok) return guard.response;

    const [creds, packages, drafts] = await Promise.all([
      resolveMetaAdsCredentials(),
      prisma.servicePackage.findMany({
        where: { published: true },
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          category: true,
          subtitle: true,
          price: true,
          coverImage: true,
        },
      }),
      prisma.adCampaignDraft.findMany({
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    return NextResponse.json({
      success: true,
      config: {
        metaAdAccountId: creds.adAccountId,
        hasAccessToken: Boolean(creds.accessToken),
        tokenSource: creds.tokenSource,
        metaPixelId: creds.pixelId,
        instagramActorId: creds.instagramActorId,
        fbPageId: creds.fbPageId,
        baseUrl: creds.baseUrl,
      },
      packages: packages.map((p) => ({ ...p, price: Number(p.price || 0) })),
      drafts,
    });
  } catch (error: any) {
    console.error('[ADS_COPILOT_GET_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể tải dữ liệu Meta Ads Copilot.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const guard = await requireAdsCopilotOwner();
    if (!guard.ok) return guard.response;

    const body = await request.json().catch(() => ({}));
    const rawAccountInput = String(body.metaAdAccountId || '').trim();
    const adAccountId = normalizeAdAccountId(rawAccountInput);
    if (rawAccountInput && !adAccountId) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Meta Ad Account ID không hợp lệ (chỉ nhập dãy số tài khoản quảng cáo hoặc định dạng act_123456789).',
        },
        { status: 400 }
      );
    }

    const metaPixelId = typeof body.metaPixelId === 'string' ? body.metaPixelId.trim() : undefined;
    const instagramActorId =
      typeof body.instagramActorId === 'string' ? body.instagramActorId.trim() : undefined;
    const rawTokenInput =
      typeof body.metaAdsAccessToken === 'string' ? body.metaAdsAccessToken.trim() : '';
    const validToken = rawTokenInput ? sanitizeMetaAccessToken(rawTokenInput) : '';
    if (rawTokenInput && !validToken) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Meta Access Token không hợp lệ (có vẻ trình duyệt đã tự điền mật khẩu ngắn thay vì OAuth Token của Meta).',
        },
        { status: 400 }
      );
    }

    await prisma.systemSetting.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        metaAdAccountId: adAccountId,
        ...(metaPixelId !== undefined ? { metaPixelId } : {}),
        ...(instagramActorId !== undefined ? { instagramActorId } : {}),
        ...(validToken ? { metaAdsAccessToken: validToken } : {}),
      },
      update: {
        metaAdAccountId: adAccountId,
        ...(metaPixelId !== undefined ? { metaPixelId } : {}),
        ...(instagramActorId !== undefined ? { instagramActorId } : {}),
        ...(validToken ? { metaAdsAccessToken: validToken } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Đã lưu cấu hình kết nối Meta Ads Account thành công!',
    });
  } catch (error: any) {
    console.error('[ADS_COPILOT_PUT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể lưu cấu hình Meta Ads.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const guard = await requireAdsCopilotOwner();
    if (!guard.ok) return guard.response;

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    if (action === 'test_connection') {
      const res = await testMetaAdAccountConnection({
        adAccountId: body.metaAdAccountId,
        accessToken: body.metaAdsAccessToken,
      });
      if (!res.ok) {
        return NextResponse.json(
          {
            success: false,
            error: res.error,
            missingAdsPermission: res.missingAdsPermission,
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        account: res.account,
        message: `✅ Kết nối thành công tới tài khoản "${res.account?.name}" (${res.account?.id}) — ${res.account?.accountStatusLabel} (${res.account?.currency}).`,
      });
    }

    if (action === 'curate_media') {
      const objective = (body.objective || 'MESSENGER_LEADS') as AdsObjectiveKey;
      const previousIds = Array.isArray(body.excludeMediaIds) ? body.excludeMediaIds.map(String) : [];
      const excludeAlbumKeys = Array.isArray(body.excludeAlbumKeys) ? body.excludeAlbumKeys.map(String) : [];
      const result = await curateAdPhotosFromKnowledgeChunks({
        objective,
        packageId: body.packageId || null,
        selectedPackageName: body.selectedPackageName || null,
        selectedPackageDescription: body.selectedPackageDescription || null,
        targetGender: body.targetGender === 'FEMALE' || body.targetGender === 'MALE' ? body.targetGender : 'ALL',
        targetInterests: Array.isArray(body.targetInterests) ? body.targetInterests.map(String) : [],
        customNote: body.customNote || null,
        excludeMediaIds: previousIds,
        excludeAlbumKeys,
        limit: 12,
      });

      if (!result.ok || result.top4.length < 4) {
        return NextResponse.json(
          {
            success: false,
            waitingQuota: Boolean(result.waitingQuota),
            error:
              result.error ||
              'Chưa đủ 4 ảnh đã Chunk chuẩn 1-1 trong cùng 1 Album cho chủ đề này — vui lòng chọn thủ công từ Kho Media hoặc chạy Re-Chunk.',
            totalChunkedPool: result.totalChunkedPool,
          },
          { status: result.waitingQuota ? 503 : 400 }
        );
      }

      if (previousIds.length > 0) {
        await releaseMediaFilesUsed(previousIds);
      }
      await markMediaFilesUsed(result.top4.map((p) => p.url));

      return NextResponse.json({
        success: true,
        albumKey: result.albumKey,
        albumName: result.albumName,
        contextCategory: result.contextCategory,
        top4: result.top4,
        suggestions: result.suggestions,
        chunkMatchProof: result.chunkMatchProof,
        totalChunkedPool: result.totalChunkedPool,
        model: result.model,
        message: `AI đã khóa đồng bộ 1 Album "${result.albumName}" (${result.contextCategory}) và tuyển chọn ${result.top4.length} ảnh khác vai trò không trùng lặp!`,
      });
    }

    if (action === 'generate_plan') {
      const objective = (body.objective || 'MESSENGER_LEADS') as AdsObjectiveKey;
      const totalBudgetVnd = Math.max(200_000, Math.round(Number(body.totalBudgetVnd) || 1_000_000));
      const durationDays = Math.min(90, Math.max(1, Math.round(Number(body.durationDays) || 7)));
      let imageUrls: string[] = Array.isArray(body.imageUrls)
        ? body.imageUrls.map(String).filter(Boolean).slice(0, 10)
        : [];
      let curatedPhotos: CuratedAdPhoto[] = Array.isArray(body.curatedPhotos)
        ? body.curatedPhotos
        : [];

      let chunkMatchProof: ChunkMatchProofItem[] = [];

      // Auto-curate Top 4 same-album photos from Knowledge Chunks if Admin hasn't picked manually
      if (imageUrls.length === 0) {
        const curated = await curateAdPhotosFromKnowledgeChunks({
          objective,
          packageId: body.packageId || null,
          selectedPackageName: body.selectedPackageName || null,
          selectedPackageDescription: body.selectedPackageDescription || null,
          targetGender: body.targeting?.gender,
          targetInterests: [
            ...(Array.isArray(body.targeting?.demographics) ? body.targeting.demographics : []),
            ...(Array.isArray(body.targeting?.interests) ? body.targeting.interests : []),
          ],
          customNote: body.customNote || null,
          limit: 10,
        });
        if (!curated.ok || curated.top4.length < 4) {
          return NextResponse.json(
            {
              success: false,
              waitingQuota: Boolean(curated.waitingQuota),
              error:
                curated.error ||
                'Chưa đủ 4 ảnh đã Chunk chuẩn 1-1 trong cùng 1 Album — vui lòng chọn thủ công từ Kho Media trước khi tạo chiến dịch.',
            },
            { status: curated.waitingQuota ? 503 : 400 }
          );
        }
        curatedPhotos = curated.top4;
        imageUrls = curated.top4.map((p) => p.url);
        chunkMatchProof = curated.chunkMatchProof;
        await markMediaFilesUsed(imageUrls);
      } else {
        if (curatedPhotos.length === 0) {
          // Hydrate real Knowledge Chunk metadata for manually selected photos so captions still match visuals
          const matchedMedia = await prisma.mediaFile.findMany({
            where: { url: { in: imageUrls } },
            include: { folder: { select: { name: true } } },
          });
          const byUrl = new Map(matchedMedia.map((m) => [m.url, m]));
          curatedPhotos = imageUrls.slice(0, 4).map((url, idx) => {
            const m = byUrl.get(url);
            return {
              id: m?.id || `manual-${idx}`,
              url,
              name: m?.name || `Ảnh #${idx + 1}`,
              folderName: m?.folder?.name || 'Media Library',
              albumKey: m?.folderId || undefined,
              shotRole: m?.shotRole || null,
              contextCategory: m?.contextCategory || null,
              chunkTitle: m?.chunkTitle || m?.folder?.name || 'Ảnh cưới PlusMoments',
              chunkLabel: m?.chunkTitle || m?.folder?.name || 'Ảnh cưới PlusMoments',
              reason: m?.chunkSummary || m?.aiContext || `Ảnh #${idx + 1} do Admin lựa chọn từ Kho Media`,
              role: idx === 0 ? 'HERO' : 'SUPPORT',
              score: Number(m?.aestheticScore || 90),
            };
          });
        }
        chunkMatchProof = await buildChunkMatchProofForUrls({
          urls: imageUrls.slice(0, 4),
          contextTitle: body.selectedPackageName || objective,
          contextBody: body.customNote || '',
          keywords: Array.isArray(body.targeting?.interests) ? body.targeting.interests : [],
        });
      }

      const { plan, model, packageName } = await generateAiAdCampaignPlan({
        objective,
        totalBudgetVnd,
        durationDays,
        packageId: body.packageId || null,
        customNote: body.customNote || null,
        imageCount: imageUrls.length,
        curatedPhotos,
        targetingInput: body.targeting || undefined,
      });

      const dailyBudgetVnd = Math.round(totalBudgetVnd / durationDays);
      const targetingWithCurated = {
        ...plan.targeting,
        curatedPhotos,
      };

      const draft = await prisma.adCampaignDraft.create({
        data: {
          name: plan.campaignName,
          objective,
          totalBudgetVnd,
          durationDays,
          dailyBudgetVnd,
          packageId: body.packageId || null,
          packageName,
          destinationUrl: objective === 'PAGE_FOLLOWS' ? null : body.destinationUrl?.trim() || null,
          imageUrls: objective === 'PAGE_FOLLOWS' ? imageUrls.slice(0, 1) : imageUrls,
          targeting: targetingWithCurated as any,
          variantA: plan.variantA as any,
          variantB: plan.variantB as any,
          icebreakers: plan.icebreakers,
          status: 'DRAFT',
          aiAdvice: plan.budgetAdvice,
        },
      });

      return NextResponse.json({
        success: true,
        draft,
        curatedPhotos,
        chunkMatchProof,
        model,
        message: `AI (${model}) đã khớp ${curatedPhotos.length} ảnh đồng bộ 1 Album, tạo kế hoạch Targeting & 2 biến thể A/B ăn khớp ngữ cảnh!`,
      });
    }

    if (action === 'update_draft') {
      const draftId = String(body.draftId || '').trim();
      if (!draftId) {
        return NextResponse.json({ success: false, error: 'Thiếu draftId.' }, { status: 400 });
      }
      const updated = await prisma.adCampaignDraft.update({
        where: { id: draftId },
        data: {
          ...(body.name ? { name: String(body.name).trim() } : {}),
          ...(body.targeting ? { targeting: body.targeting } : {}),
          ...(body.variantA ? { variantA: body.variantA } : {}),
          ...(body.variantB ? { variantB: body.variantB } : {}),
          ...(Array.isArray(body.icebreakers) ? { icebreakers: body.icebreakers.map(String) } : {}),
          ...(Array.isArray(body.imageUrls) ? { imageUrls: body.imageUrls.map(String) } : {}),
          ...(body.destinationUrl !== undefined ? { destinationUrl: body.destinationUrl || null } : {}),
        },
      });
      return NextResponse.json({
        success: true,
        draft: updated,
        message: 'Đã lưu chỉnh sửa bản nháp chiến dịch.',
      });
    }

    if (action === 'recommend_targeting') {
      const objective: AdsObjectiveKey =
        body.objective === 'WEBSITE_TRAFFIC' ||
        body.objective === 'WEBSITE_LEADS' ||
        body.objective === 'BRAND_AWARENESS'
          ? body.objective
          : 'MESSENGER_LEADS';
      const totalBudgetVnd = Math.max(200_000, Number(body.totalBudgetVnd) || 3_000_000);
      const durationDays = Math.max(1, Math.min(90, Number(body.durationDays) || 7));

      const rec = await recommendThreePillarTargetingWithAI({
        objective,
        totalBudgetVnd,
        durationDays,
        packageId: body.packageId || null,
        locationLabel: body.locationLabel || 'TP.HCM + Bán kính 20km',
        customNote: body.customNote || null,
      });

      return NextResponse.json({
        success: true,
        recommendation: rec,
        message: `AI (${rec.model}) đã đề xuất bộ Nhắm Mục Tiêu 3 Lớp tối ưu gồm ${rec.demographics.length} Nhân khẩu học, ${rec.interests.length} Mối quan tâm & ${rec.behaviors.length} Hành vi!`,
      });
    }

    if (action === 'regenerate_carousel_cards') {
      const objective: AdsObjectiveKey =
        body.objective === 'WEBSITE_TRAFFIC' ||
        body.objective === 'WEBSITE_LEADS' ||
        body.objective === 'BRAND_AWARENESS'
          ? body.objective
          : 'MESSENGER_LEADS';
      const imageUrls = Array.isArray(body.imageUrls)
        ? body.imageUrls.map(String).filter(Boolean).slice(0, 4)
        : [];
      const curatedPhotos: CuratedAdPhoto[] = Array.isArray(body.curatedPhotos)
        ? body.curatedPhotos
        : [];

      const res = await regenerateCarouselCardsWithAI({
        objective,
        campaignName: typeof body.campaignName === 'string' ? body.campaignName : undefined,
        primaryText: typeof body.primaryText === 'string' ? body.primaryText : undefined,
        imageUrls,
        curatedPhotos,
      });

      return NextResponse.json({
        success: true,
        carouselCards: res.carouselCards,
        model: res.model,
        message: `AI (${res.model}) đã viết lại bộ 4 Tiêu đề & Mô tả riêng cho từng thẻ Carousel theo bộ ảnh hiện tại!`,
      });
    }

    if (action === 'publish_paused') {
      const draftId = String(body.draftId || '').trim();
      if (!draftId) {
        return NextResponse.json({ success: false, error: 'Thiếu draftId.' }, { status: 400 });
      }
      const activeVariant = body.activeVariant === 'B' ? 'B' : 'A';
      const publishMode = body.publishMode === 'AB_BOTH' ? 'AB_BOTH' : 'ACTIVE_ONLY';

      const res = await publishDraftToMetaAdsPaused(draftId, {
        activeVariant,
        publishMode,
      });
      if (!res.ok) {
        return NextResponse.json(
          {
            success: false,
            error: res.error,
            missingAdsPermission: res.missingAdsPermission,
          },
          { status: 400 }
        );
      }
      const sum = res.publishSummary;
      const interestsPart =
        sum && Array.isArray(sum.resolvedInterests) && sum.resolvedInterests.length > 0
          ? ` • Sở thích/Nhân khẩu học: ${sum.resolvedInterests.join(', ')}`
          : '';
      return NextResponse.json({
        success: true,
        draft: res.draft,
        metaCampaignId: res.metaCampaignId,
        metaAdSetId: res.metaAdSetId,
        metaAdIds: res.metaAdIds,
        publishSummary: sum,
        resolvedGeoSummary: sum?.resolvedGeoSummary || sum?.geoSummary || '',
        resolvedInterests: sum?.resolvedInterests || [],
        resolvedTargetingBreakdown: sum?.resolvedTargetingBreakdown || null,
        message: sum
          ? `🚀 Đã tạo chiến dịch nháp PAUSED trên Meta Ads (Campaign ID: ${sum.metaCampaignId}) • Khu vực: ${sum.resolvedGeoSummary} • Độ tuổi: ${sum.ageRange} • Vị trí hiển thị: ${sum.placementSummary}${interestsPart} • Định dạng: ${sum.formatLabel} • Đã đẩy: ${sum.publishedVariants.join(' & ')}.`
          : `🚀 Đã tạo chiến dịch nháp ở trạng thái PAUSED trên Meta Ads Manager (Campaign ID: ${res.metaCampaignId})!`,
      });
    }

    if (action === 'fetch_insights') {
      const res = await fetchMetaAdCampaignInsights();
      if (!res.ok) {
        return NextResponse.json(
          {
            success: false,
            campaigns: [],
            error: res.error,
            missingAdsPermission: res.missingAdsPermission,
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        campaigns: res.campaigns,
      });
    }

    if (action === 'analyze_insights') {
      const campaigns = Array.isArray(body.campaigns) ? body.campaigns : [];
      const analysis = await analyzeCampaignPerformanceWithGemini(campaigns);
      return NextResponse.json({
        success: true,
        analysis,
      });
    }

    if (action === 'delete_draft') {
      const draftId = String(body.draftId || '').trim();
      if (!draftId) {
        return NextResponse.json({ success: false, error: 'Thiếu draftId.' }, { status: 400 });
      }
      await prisma.adCampaignDraft.delete({ where: { id: draftId } });
      return NextResponse.json({ success: true, message: 'Đã xóa bản nháp chiến dịch.' });
    }

    return NextResponse.json({ success: false, error: 'Hành động không hợp lệ.' }, { status: 400 });
  } catch (error: any) {
    console.error('[ADS_COPILOT_POST_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý Meta Ads Copilot.' },
      { status: 500 }
    );
  }
}
