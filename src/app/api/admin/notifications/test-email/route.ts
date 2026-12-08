import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import {
  resolveEmailRuntimeConfig,
  getEmailDiagnosticStatus,
  sendAdminLeadAlertEmail,
  isValidEmailAddress,
} from '@/lib/mail';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const cfg = await resolveEmailRuntimeConfig();
    const targetEmail = String(body?.email || cfg.adminNotifyEmail || '').trim();

    if (!isValidEmailAddress(targetEmail)) {
      return NextResponse.json(
        {
          success: false,
          error: `Địa chỉ email nhận kiểm tra không hợp lệ: "${targetEmail || '(trống)'}".`,
          diagnostics: await getEmailDiagnosticStatus(),
        },
        { status: 400 }
      );
    }

    if (!cfg.smtpEnabled) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Dịch vụ gửi email đang ở trạng thái TẮT trong Cài đặt Email (smtpEnabled = false). Vui lòng bật lại trước khi gửi thử.',
          diagnostics: await getEmailDiagnosticStatus(),
        },
        { status: 400 }
      );
    }

    if (cfg.provider === 'NONE') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Chưa cấu hình nhà cung cấp Email nào (thiếu SMTP_HOST / SMTP_USER / SMTP_PASS trong Cài đặt hoặc .env, và không có RESEND_API_KEY).',
          diagnostics: await getEmailDiagnosticStatus(),
        },
        { status: 400 }
      );
    }

    const result = await sendAdminLeadAlertEmail({
      to: targetEmail,
      lead: {
        id: `test_${Date.now()}`,
        fullName: 'Dâu Ngọc Hân & Rể Quốc Bảo (Email Kiểm Tra)',
        phone: '0901 577 993',
        zalo: '0901 577 993',
        customerEmail: targetEmail,
        packageInterested: 'Gói Luxury — Kiểm Tra Hệ Thống Email',
        weddingDate: 'Tháng 12, 2026',
        estimatedBudget: 'Từ 25 - 40 triệu',
        notes:
          'Đây là email kiểm tra chẩn đoán thực tế được gửi từ trang Quản Trị Thông Báo (/admin/notifications) của PlusMoments.',
        sourceUrl: `${cfg.siteUrl}/admin/notifications`,
        utmSource: 'admin_diagnostic_test',
        createdAt: new Date(),
      },
    });

    const diagnostics = await getEmailDiagnosticStatus();

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || 'Gửi email kiểm tra thất bại (không rõ nguyên nhân).',
          provider: result.provider || cfg.provider,
          recipient: targetEmail,
          diagnostics,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Đã gửi email kiểm tra thành công tới ${targetEmail} qua ${result.provider || cfg.provider}${
        result.messageId ? ` (Message ID: ${result.messageId})` : ''
      }. Vui lòng kiểm tra hộp thư đến hoặc thư mục Spam.`,
      provider: result.provider || cfg.provider,
      messageId: result.messageId,
      recipient: targetEmail,
      diagnostics,
    });
  } catch (error: any) {
    console.error('[ADMIN TEST EMAIL API ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.response || error?.message || 'Lỗi không xác định khi gửi email kiểm tra.',
      },
      { status: 500 }
    );
  }
}
