import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner } from '@/lib/rbac';
import {
  analyzeCampaignPerformanceWithGemini,
  fetchMetaAdCampaignInsights,
  generateAiAdCampaignPlan,
  normalizeAdAccountId,
  publishDraftToMetaAdsPaused,
  resolveMetaAdsCredentials,
  sanitizeMetaAccessToken,
  testMetaAdAccountConnection,
  type AdsObjectiveKey,
} from '@/lib/meta-ads-copilot';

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
        ...(validToken ? { metaAdsAccessToken: validToken } : {}),
      },
      update: {
        metaAdAccountId: adAccountId,
        ...(metaPixelId !== undefined ? { metaPixelId } : {}),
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

    if (action === 'generate_plan') {
      const objective = (body.objective || 'MESSENGER_LEADS') as AdsObjectiveKey;
      const totalBudgetVnd = Math.max(200_000, Math.round(Number(body.totalBudgetVnd) || 1_000_000));
      const durationDays = Math.min(90, Math.max(1, Math.round(Number(body.durationDays) || 7)));
      const imageUrls: string[] = Array.isArray(body.imageUrls)
        ? body.imageUrls.map(String).filter(Boolean).slice(0, 10)
        : [];

      const { plan, model, packageName } = await generateAiAdCampaignPlan({
        objective,
        totalBudgetVnd,
        durationDays,
        packageId: body.packageId || null,
        customNote: body.customNote || null,
        imageCount: imageUrls.length,
      });

      const dailyBudgetVnd = Math.round(totalBudgetVnd / durationDays);
      const draft = await prisma.adCampaignDraft.create({
        data: {
          name: plan.campaignName,
          objective,
          totalBudgetVnd,
          durationDays,
          dailyBudgetVnd,
          packageId: body.packageId || null,
          packageName,
          destinationUrl: body.destinationUrl?.trim() || null,
          imageUrls,
          targeting: plan.targeting as any,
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
        model,
        message: `✨ Gemini AI (${model}) đã tạo xong kế hoạch Targeting, 2 biến thể A/B Test và 3 câu hỏi mở đầu Messenger!`,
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

    if (action === 'publish_paused') {
      const draftId = String(body.draftId || '').trim();
      if (!draftId) {
        return NextResponse.json({ success: false, error: 'Thiếu draftId.' }, { status: 400 });
      }
      const res = await publishDraftToMetaAdsPaused(draftId);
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
        draft: res.draft,
        metaCampaignId: res.metaCampaignId,
        metaAdSetId: res.metaAdSetId,
        metaAdIds: res.metaAdIds,
        message: `🚀 Đã tạo chiến dịch nháp ở trạng thái PAUSED trên Meta Ads Manager (Campaign ID: ${res.metaCampaignId})! Hãy mở Ads Manager kiểm tra lại trước khi bật chạy thật.`,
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
