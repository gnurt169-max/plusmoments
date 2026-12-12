import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import {
  getResolvedLegalDocument,
  refreshLegalContentWithGemini,
  type LegalDocType,
} from '@/lib/legal-content';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const [privacy, terms] = await Promise.all([
      getResolvedLegalDocument('privacy'),
      getResolvedLegalDocument('terms'),
    ]);

    return NextResponse.json({
      success: true,
      privacy: {
        content: privacy.content,
        defaultContent: privacy.defaultContent,
        isCustom: privacy.isCustom,
      },
      terms: {
        content: terms.content,
        defaultContent: terms.defaultContent,
        isCustom: terms.isCustom,
      },
      effectiveDate: privacy.effectiveDate,
      baseUrl: privacy.contact.baseUrl,
    });
  } catch (error: any) {
    console.error('[ADMIN_LEGAL_GET_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể tải nội dung pháp lý.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const body = await request.json().catch(() => ({}));
    const privacyContent =
      typeof body.privacyContent === 'string' ? body.privacyContent.trim() : undefined;
    const termsContent =
      typeof body.termsContent === 'string' ? body.termsContent.trim() : undefined;
    const effectiveDate =
      typeof body.effectiveDate === 'string' ? body.effectiveDate.trim() : undefined;

    await prisma.systemSetting.upsert({
      where: { id: 'default' },
      create: {
        id: 'default',
        legalPrivacyPolicyContent: privacyContent || null,
        legalTermsOfServiceContent: termsContent || null,
        legalUpdatedAt: effectiveDate || '',
      },
      update: {
        ...(privacyContent !== undefined
          ? { legalPrivacyPolicyContent: privacyContent || null }
          : {}),
        ...(termsContent !== undefined
          ? { legalTermsOfServiceContent: termsContent || null }
          : {}),
        ...(effectiveDate !== undefined ? { legalUpdatedAt: effectiveDate } : {}),
      },
    });

    revalidatePath('/chinh-sach-bao-mat');
    revalidatePath('/dieu-khoan-dich-vu');
    revalidatePath('/sitemap.xml');

    return NextResponse.json({
      success: true,
      message: 'Đã lưu và xuất bản ngay ra /chinh-sach-bao-mat & /dieu-khoan-dich-vu!',
    });
  } catch (error: any) {
    console.error('[ADMIN_LEGAL_PUT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể lưu nội dung pháp lý.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '').trim();
    const docType: LegalDocType = body.type === 'terms' ? 'terms' : 'privacy';

    if (action === 'ai_refresh') {
      const { content, model } = await refreshLegalContentWithGemini(docType);
      return NextResponse.json({
        success: true,
        content,
        model,
        message: `✦ Gemini AI (${model}) đã tổng hợp lại từ dữ liệu gói dịch vụ, địa chỉ & hotline mới nhất! Bấm "Lưu & Xuất Bản" để áp dụng.`,
      });
    }

    if (action === 'reset_default') {
      await prisma.systemSetting.upsert({
        where: { id: 'default' },
        create: { id: 'default' },
        update:
          docType === 'privacy'
            ? { legalPrivacyPolicyContent: null }
            : { legalTermsOfServiceContent: null },
      });

      revalidatePath('/chinh-sach-bao-mat');
      revalidatePath('/dieu-khoan-dich-vu');

      const fresh = await getResolvedLegalDocument(docType);
      return NextResponse.json({
        success: true,
        content: fresh.defaultContent,
        message: `↺ Đã khôi phục bản chuẩn mặc định cho ${fresh.title}!`,
      });
    }

    return NextResponse.json({ success: false, error: 'Hành động không hợp lệ.' }, { status: 400 });
  } catch (error: any) {
    console.error('[ADMIN_LEGAL_POST_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi xử lý yêu cầu pháp lý.' },
      { status: 500 }
    );
  }
}
