import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getNotificationSettings } from '@/lib/notifications';
import { getEmailDiagnosticStatus } from '@/lib/mail';
import { syncNotificationEmailToSeeds } from '@/lib/seed-sync';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const [settings, emailDiagnostics] = await Promise.all([
      getNotificationSettings(),
      getEmailDiagnosticStatus(),
    ]);
    return NextResponse.json({ success: true, settings, emailDiagnostics });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const csrf = verifySameOrigin(request);
    if (!csrf.ok) return csrf.response;

    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const body = await request.json();
    const {
      telegramEnabled,
      telegramBotToken,
      telegramChatId,
      emailNotificationEnabled,
      adminReceiverEmail,
      zaloWebhookUrl,
    } = body;

    const updated = await prisma.notificationSetting.upsert({
      where: { id: 'default' },
      update: {
        telegramEnabled: Boolean(telegramEnabled),
        telegramBotToken: telegramBotToken ? telegramBotToken.trim() : '',
        telegramChatId: telegramChatId ? telegramChatId.trim() : '',
        emailNotificationEnabled: Boolean(emailNotificationEnabled),
        adminReceiverEmail: adminReceiverEmail ? adminReceiverEmail.trim() : 'contact@plusmoments.vn',
        zaloWebhookUrl: zaloWebhookUrl ? zaloWebhookUrl.trim() : '',
      },
      create: {
        id: 'default',
        telegramEnabled: Boolean(telegramEnabled),
        telegramBotToken: telegramBotToken ? telegramBotToken.trim() : '',
        telegramChatId: telegramChatId ? telegramChatId.trim() : '',
        emailNotificationEnabled: Boolean(emailNotificationEnabled),
        adminReceiverEmail: adminReceiverEmail ? adminReceiverEmail.trim() : 'contact@plusmoments.vn',
        zaloWebhookUrl: zaloWebhookUrl ? zaloWebhookUrl.trim() : '',
      },
    });

    // Synchronize admin receiver email directly to permanent seed snapshot
    if (adminReceiverEmail) {
      try {
        await syncNotificationEmailToSeeds(adminReceiverEmail);
      } catch (seedErr) {
        console.warn('Seed sync warning for notification email:', seedErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Cập nhật cấu hình thông báo và đồng bộ thành công vào dữ liệu gốc (Seed Mockup)!',
      settings: updated,
    });
  } catch (error: any) {
    console.error('Update notification settings error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

