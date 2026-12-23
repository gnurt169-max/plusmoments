import React from 'react';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { render } from '@react-email/render';
import OrderConfirmationEmail from '@/components/emails/OrderConfirmationEmail';
import AdminBookingAlertEmail from '@/components/emails/AdminBookingAlertEmail';
import LeadCustomerConfirmationEmail from '@/components/emails/LeadCustomerConfirmationEmail';
import AdminNewLeadAlertEmail from '@/components/emails/AdminNewLeadAlertEmail';
import {
  DEFAULT_PHONE_DISPLAY,
  DEFAULT_STUDIO_ADDRESS,
  DEFAULT_ZALO_URL,
  buildZaloUrl,
} from '@/lib/constants/contact';
import { prisma } from './prisma';

export interface SmtpConfigParams {
  host?: string | null;
  port?: number | string | null;
  secure?: boolean | null;
  user?: string | null;
  pass?: string | null;
}

export interface EmailRuntimeConfig {
  provider: 'SMTP' | 'RESEND' | 'NONE';
  smtpEnabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  senderEmail: string;
  resendApiKey: string;
  adminNotifyEmail: string;
  hotlineDisplay: string;
  studioAddress: string;
  zaloUrl: string;
  siteUrl: string;
}

export interface EmailDiagnosticStatus {
  provider: 'SMTP' | 'RESEND' | 'NONE';
  smtpEnabled: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  senderEmail: string;
  smtpFrom: string;
  adminNotifyEmail: string;
  hasSmtpPassword: boolean;
  hasResendKey: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmailAddress(email?: string | null): boolean {
  if (!email || typeof email !== 'string') return false;
  return EMAIL_REGEX.test(email.trim());
}

function extractRawEmailAddress(fromOrEmail: string): string {
  const match = fromOrEmail.match(/<([^>]+)>/);
  return (match?.[1] || fromOrEmail).trim();
}

/**
 * Hợp nhất cấu hình Email từ Database (SystemSetting + NotificationSetting) và Fallback biến môi trường (.env).
 * Bảo đảm luôn có thông số SMTP/Resend và địa chỉ Admin hợp lệ ngay cả khi DB chưa khởi tạo đủ.
 */
export async function resolveEmailRuntimeConfig(
  customConfig?: SmtpConfigParams
): Promise<EmailRuntimeConfig> {
  const [settings, notifSettings] = await Promise.all([
    prisma.systemSetting.findFirst().catch(() => null),
    prisma.notificationSetting.findUnique({ where: { id: 'default' } }).catch(() => null),
  ]);

  const smtpHost = (
    customConfig?.host ||
    settings?.smtpHost ||
    process.env.SMTP_HOST ||
    ''
  ).trim();

  const rawPort =
    customConfig?.port !== undefined && customConfig?.port !== null && customConfig?.port !== ''
      ? Number(customConfig.port)
      : Number(settings?.smtpPort || process.env.SMTP_PORT || 465);
  const smtpPort = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;

  const smtpSecure =
    customConfig?.secure !== undefined && customConfig?.secure !== null
      ? Boolean(customConfig.secure)
      : settings?.smtpSecure ?? (process.env.SMTP_SECURE === 'true' || smtpPort === 465);

  const smtpUser = (
    customConfig?.user ||
    settings?.smtpUser ||
    process.env.SMTP_USER ||
    ''
  ).trim();

  const smtpPass = (
    customConfig?.pass ||
    settings?.smtpPass ||
    process.env.SMTP_PASS ||
    ''
  ).trim();

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const smtpEnabled = settings ? settings.smtpEnabled !== false : true;

  const rawFrom = (
    settings?.emailFrom ||
    process.env.SMTP_FROM ||
    ''
  ).trim();

  const senderEmail = (
    smtpUser ||
    (rawFrom ? extractRawEmailAddress(rawFrom) : '') ||
    'booking@plusmoments.vn'
  ).trim();

  const smtpFrom = rawFrom.includes('<')
    ? rawFrom
    : `"PlusMoments Wedding Studio" <${senderEmail}>`;

  const adminNotifyEmail = (
    settings?.adminNotifyEmail?.trim() ||
    notifSettings?.adminReceiverEmail?.trim() ||
    process.env.ADMIN_NOTIFY_EMAIL?.trim() ||
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    smtpUser ||
    settings?.email?.trim() ||
    'director.wedding@plusmoments.vn'
  ).trim();

  const hasSmtp = Boolean(smtpHost && smtpUser && smtpPass);
  const provider: 'SMTP' | 'RESEND' | 'NONE' = hasSmtp
    ? 'SMTP'
    : resendApiKey
      ? 'RESEND'
      : 'NONE';

  return {
    provider,
    smtpEnabled,
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    senderEmail,
    resendApiKey,
    adminNotifyEmail,
    hotlineDisplay: settings?.hotlineDisplay || DEFAULT_PHONE_DISPLAY,
    studioAddress:
      settings?.studioAddress ||
      settings?.address ||
      DEFAULT_STUDIO_ADDRESS,
    zaloUrl: buildZaloUrl(settings?.zaloUrl, settings?.zaloNumber || settings?.hotline) || DEFAULT_ZALO_URL,
    siteUrl: (settings?.canonicalBaseUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://plusmoments.vn').replace(/\/+$/, ''),
  };
}

/**
 * Trả về trạng thái cấu hình Email an toàn cho giao diện Admin (tuyệt đối không lộ mật khẩu / API key)
 */
export async function getEmailDiagnosticStatus(): Promise<EmailDiagnosticStatus> {
  const cfg = await resolveEmailRuntimeConfig();
  return {
    provider: cfg.provider,
    smtpEnabled: cfg.smtpEnabled,
    smtpHost: cfg.smtpHost,
    smtpPort: cfg.smtpPort,
    smtpSecure: cfg.smtpSecure,
    senderEmail: cfg.senderEmail,
    smtpFrom: cfg.smtpFrom,
    adminNotifyEmail: cfg.adminNotifyEmail,
    hasSmtpPassword: Boolean(cfg.smtpPass),
    hasResendKey: Boolean(cfg.resendApiKey),
  };
}

/**
 * Hàm biên dịch template email thay thế linh hoạt các thẻ biến số {key}
 */
export function compileTemplate(template: string, data: Record<string, string>): string {
  if (!template) return '';
  let result = template;
  for (const [key, val] of Object.entries(data)) {
    result = result.replace(new RegExp(`{${key}}`, 'g'), val !== undefined && val !== null ? String(val) : '');
  }
  return result;
}

/**
 * Bọc nội dung email động vào khung giao diện Luxury Minimalist chuẩn phong cách PlusMoments
 */
export function wrapLuxuryEmailHtml(
  bodyText: string,
  footerHotline?: string,
  footerAddress?: string
): string {
  const formattedContent = bodyText.includes('<p>') || bodyText.includes('<div>')
    ? bodyText
    : bodyText
        .split('\n\n')
        .map((p) => `<p style="margin: 0 0 16px 0; line-height: 1.6; font-size: 14px; color: #44403C;">${p.replace(/\n/g, '<br />')}</p>`)
        .join('');

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #FAF8F5; border: 1px solid #E8E2D9; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #2E2824; padding: 24px; text-align: center;">
        <h1 style="color: #FFFFFF; font-size: 20px; letter-spacing: 2px; margin: 0; font-weight: 300;">PLUSMOMENTS</h1>
        <p style="color: #D6D0C7; font-size: 11px; margin: 4px 0 0 0; letter-spacing: 1px;">LUXURY WEDDING STUDIO</p>
      </div>
      <div style="padding: 32px 24px; color: #1C1917;">
        ${formattedContent}
      </div>
      <div style="background-color: #F5F2EB; padding: 16px 24px; text-align: center; border-top: 1px solid #E8E2D9; font-size: 12px; color: #78716C;">
        <p style="margin: 0;">Hotline: <strong>${footerHotline || DEFAULT_PHONE_DISPLAY}</strong> | Địa chỉ: ${footerAddress || DEFAULT_STUDIO_ADDRESS}</p>
        <p style="margin: 4px 0 0 0; font-size: 11px; color: #A8A29E;">© ${new Date().getFullYear()} PlusMoments Wedding Studio. All rights reserved.</p>
      </div>
    </div>
  `;
}

/**
 * Creates a Nodemailer SMTP transporter using Database settings (SystemSetting) with fallback to .env
 */
export async function getSmtpTransporter(customConfig?: SmtpConfigParams): Promise<Transporter | null> {
  let host = customConfig?.host;
  let port = customConfig?.port !== undefined && customConfig?.port !== null ? Number(customConfig.port) : undefined;
  let secure = customConfig?.secure;
  let user = customConfig?.user;
  let pass = customConfig?.pass;

  // If customConfig is incomplete or omitted, read from Database first, fallback to .env
  if (!host || !user || !pass) {
    const settings = await prisma.systemSetting.findFirst().catch(() => null);
    host = host || settings?.smtpHost || process.env.SMTP_HOST || 'mail.plusmoments.vn';
    port = port || settings?.smtpPort || Number(process.env.SMTP_PORT) || 465;
    secure = secure !== undefined && secure !== null
      ? secure
      : (settings?.smtpSecure ?? (process.env.SMTP_SECURE === 'true' || port === 465));
    user = user || settings?.smtpUser || process.env.SMTP_USER || '';
    pass = pass || settings?.smtpPass || process.env.SMTP_PASS || '';
  }

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host: host.trim(),
    port: Number(port) || 465,
    secure: Boolean(secure),
    auth: {
      user: user.trim(),
      pass: pass.trim(),
    },
    tls: {
      rejectUnauthorized: false, // Ensures compatibility with custom domain SSL/TLS certificates
    },
    connectionTimeout: 10000, // 10 giây tối đa để kết nối, tránh treo request
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

/**
 * Verifies live connection to the configured SMTP server
 */
export async function verifySmtpConnection(customConfig?: SmtpConfigParams): Promise<{ success: boolean; message: string; code?: string }> {
  try {
    const transporter = await getSmtpTransporter(customConfig);
    if (!transporter) {
      return {
        success: false,
        message: 'Chưa cấu hình đầy đủ thông tin SMTP (Máy chủ, Tài khoản, Mật khẩu).',
      };
    }

    await transporter.verify();
    return {
      success: true,
      message: 'Kết nối máy chủ SMTP thành công!',
    };
  } catch (err: any) {
    console.error('>>> [SMTP VERIFY FAILED FULL ERROR]:', err);
    const errorDetail = err.response || err.code || err.message || 'Lỗi kết nối máy chủ SMTP';
    return {
      success: false,
      message: `Kết nối máy chủ mail thất bại: ${errorDetail}`,
      code: err.code,
    };
  }
}

export interface CustomerOrderEmailData {
  customerEmail: string;
  customerName: string;
  phone: string;
  orderId: string;
  packageName?: string;
  packagePrice?: string;
  bookingDate?: string;
  notes?: string;
}

export interface AdminBookingEmailData {
  orderId: string;
  customerName: string;
  phone: string;
  zalo?: string | null;
  customerEmail?: string | null;
  packageName?: string | null;
  weddingDate?: string | null;
  estimatedBudget?: string | null;
  notes?: string | null;
  sourceUrl?: string | null;
  utmSource?: string | null;
  createdAt?: string;
}

/**
 * Gửi email xác nhận đặt lịch sang trọng cho khách hàng qua SMTP (Nodemailer)
 */
export async function sendOrderConfirmationEmail(orderData: CustomerOrderEmailData) {
  try {
    if (!orderData.customerEmail || !orderData.customerEmail.includes('@')) {
      return { success: false, error: 'Địa chỉ email khách hàng không hợp lệ' };
    }

    const settings = await prisma.systemSetting.findFirst().catch(() => null);
    if (settings && settings.smtpEnabled === false) {
      console.log('[MAIL SKIP] Dịch vụ email đang ở trạng thái Tắt trong Cài đặt.');
      return { success: false, error: 'Dịch vụ email đang tắt trong Cài đặt' };
    }

    const transporter = await getSmtpTransporter();

    // Chuẩn hóa triệt để: senderEmail BẮT BUỘC trùng 100% với tài khoản SMTP đã đăng nhập
    const senderEmail = (settings?.smtpUser || process.env.SMTP_USER || 'booking@plusmoments.vn').trim();
    const studioBrandName = 'PlusMoments Wedding Studio';
    const formattedFrom = `"${studioBrandName}" <${senderEmail}>`;
    const recipientEmail = orderData.customerEmail.trim();

    const formattedOrderId = orderData.orderId.startsWith('PM')
      ? orderData.orderId
      : `PM-${orderData.orderId.slice(-6).toUpperCase()}`;

    // Compile dynamic email template with customer & order data
    const templateData: Record<string, string> = {
      customerName: orderData.customerName || 'Quý Khách',
      customerPhone: orderData.phone || '',
      packageName: orderData.packageName || 'Gói Chụp Cưới PlusMoments',
      packagePrice: orderData.packagePrice || 'Liên hệ báo giá',
      orderCode: formattedOrderId,
      bookingDate: orderData.bookingDate || 'Đang cập nhật',
    };

    const defaultOrderSubject = `[PlusMoments] Xác nhận đăng ký gói dịch vụ & Hướng dẫn thanh toán - Mã đơn #{orderCode}`;
    const defaultOrderBody = `Kính gửi {customerName},\n\nPlusMoments xin chân thành cảm ơn bạn đã tin tưởng lựa chọn dịch vụ chụp ảnh cưới của chúng tôi. Đơn đặt gói của bạn đã được khởi tạo thành công trên hệ thống.\n\nTHÔNG TIN ĐƠN HÀNG:\n• Mã đơn hàng: #{orderCode}\n• Gói dịch vụ: {packageName}\n• Số tiền thanh toán: {packagePrice}\n• Số điện thoại: {customerPhone}\n\nHƯỚNG DẪN THANH TOÁN VIETQR:\nQuý khách vui lòng hoàn tất thanh toán cọc bằng cách quét mã VietQR tự động trên hệ thống hoặc chuyển khoản chính xác với nội dung chuyển khoản là mã đơn hàng: {orderCode}.\n\nHệ thống sẽ tự động xác nhận ngay khi nhận được thanh toán. Chuyên viên PlusMoments sẽ liên hệ để xếp lịch thử váy cưới và chốt kịch bản chụp.\n\nHotline hỗ trợ 24/7: ${settings?.hotlineDisplay || DEFAULT_PHONE_DISPLAY}`;

    const rawSubject = (settings as any)?.packageOrderEmailSubject || defaultOrderSubject;
    const rawBody = (settings as any)?.packageOrderEmailBody || defaultOrderBody;

    const compiledSubject = compileTemplate(rawSubject, templateData);
    const compiledBody = compileTemplate(rawBody, templateData);

    const html = wrapLuxuryEmailHtml(
      compiledBody,
      settings?.hotlineDisplay || DEFAULT_PHONE_DISPLAY,
      settings?.studioAddress || DEFAULT_STUDIO_ADDRESS
    );
    const textContent = compiledBody;

    // 1. Primary: Send via Nodemailer SMTP kèm envelope tường minh
    if (transporter) {
      const info = await transporter.sendMail({
        from: formattedFrom,
        to: recipientEmail,
        envelope: {
          from: senderEmail,
          to: recipientEmail,
        },
        replyTo: senderEmail,
        subject: compiledSubject,
        text: textContent,
        html,
      });

      console.log(`[SMTP SUCCESS] Đã gửi email xác nhận đặt lịch #${formattedOrderId} tới ${orderData.customerEmail} (MessageID: ${info.messageId})`);
      return { success: true, messageId: info.messageId };
    }

    // 2. Legacy Fallback: Try Resend if configured
    if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
      try {
        const { Resend } = await import('resend');
        const resend = new Resend(process.env.RESEND_API_KEY.trim());
        const { data, error } = await resend.emails.send({
          from: formattedFrom,
          to: [recipientEmail],
          subject: compiledSubject,
          text: textContent,
          html,
        });

        if (error) {
          console.error('[RESEND FALLBACK ERROR]:', error);
          return { success: false, error: error.message || error };
        }

        console.log(`[RESEND SUCCESS] Đã gửi email xác nhận đặt lịch #${formattedOrderId} tới ${orderData.customerEmail}`);
        return { success: true, data };
      } catch (resendErr: any) {
        console.error('[RESEND FALLBACK EXCEPTION]:', resendErr);
        return { success: false, error: resendErr?.message || resendErr };
      }
    }

    console.warn('[MAIL WARN] Chưa cấu hình SMTP_HOST hoặc RESEND_API_KEY trong Cài đặt hoặc .env.');
    return { success: false, error: 'Chưa cấu hình dịch vụ email SMTP' };
  } catch (err: any) {
    console.error('[ORDER CONFIRMATION EMAIL EXCEPTION]:', err);
    return { success: false, error: err?.message || err };
  }
}

/**
 * Gửi email thông báo đơn đặt lịch mới tới Ban Quản Trị Studio qua SMTP (Nodemailer)
 */
export async function sendAdminBookingNotificationEmail(bookingData: AdminBookingEmailData) {
  try {
    const settings = await prisma.systemSetting.findFirst().catch(() => null);
    if (settings && settings.smtpEnabled === false) {
      console.log('[MAIL SKIP] Dịch vụ email đang ở trạng thái Tắt trong Cài đặt.');
      return { success: false, error: 'Dịch vụ email đang tắt trong Cài đặt' };
    }

    const transporter = await getSmtpTransporter();

    const adminEmail =
      settings?.adminNotifyEmail ||
      process.env.ADMIN_NOTIFICATION_EMAIL ||
      settings?.email ||
      'director.wedding@plusmoments.vn';

    const senderEmail = (settings?.smtpUser || process.env.SMTP_USER || 'booking@plusmoments.vn').trim();
    const studioBrandName = 'PlusMoments Wedding Studio';
    const formattedFrom = `"${studioBrandName}" <${senderEmail}>`;
    const recipientEmail = adminEmail.trim();

    const formattedOrderId = bookingData.orderId.startsWith('PM')
      ? bookingData.orderId
      : `PM-${bookingData.orderId.slice(-6).toUpperCase()}`;

    const emailElement = React.createElement(AdminBookingAlertEmail, {
      orderId: formattedOrderId,
      customerName: bookingData.customerName,
      phone: bookingData.phone,
      zalo: bookingData.zalo,
      customerEmail: bookingData.customerEmail,
      packageName: bookingData.packageName,
      weddingDate: bookingData.weddingDate,
      estimatedBudget: bookingData.estimatedBudget,
      notes: bookingData.notes,
      sourceUrl: bookingData.sourceUrl,
      utmSource: bookingData.utmSource,
      createdAt: bookingData.createdAt || new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }),
      adminDashboardUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://plusmoments.vn'}/admin/leads`,
    });

    const html = await render(emailElement);
    const textContent = `Thông báo đơn mới: #${formattedOrderId}\nKhách hàng: ${bookingData.customerName}\nSĐT: ${bookingData.phone}\nGói: ${bookingData.packageName || 'Tư Vấn'}\nChi tiết: ${process.env.NEXT_PUBLIC_SITE_URL || 'https://plusmoments.vn'}/admin/leads`;

    // 1. Primary: Send via Nodemailer SMTP kèm envelope tường minh
    if (transporter) {
      const info = await transporter.sendMail({
        from: formattedFrom,
        to: recipientEmail,
        envelope: {
          from: senderEmail,
          to: recipientEmail,
        },
        replyTo: senderEmail,
        subject: `🔔 [PlusMoments Đơn Mới] ${bookingData.customerName} (${bookingData.phone}) - ${bookingData.packageName || 'Đăng Ký Tư Vấn'}`,
        text: textContent,
        html,
      });

      console.log(`[SMTP SUCCESS] Đã gửi thông báo đơn mới #${formattedOrderId} tới quản trị viên (${adminEmail}) (MessageID: ${info.messageId})`);
      return { success: true, messageId: info.messageId };
    }

    // 2. Legacy Fallback: Try Resend if configured
    if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
      try {
        const { Resend } = await import('resend');
        const resend = new Resend(process.env.RESEND_API_KEY.trim());
        const { data, error } = await resend.emails.send({
          from: formattedFrom,
          to: [recipientEmail],
          subject: `🔔 [PlusMoments Đơn Mới] ${bookingData.customerName} (${bookingData.phone}) - ${bookingData.packageName || 'Đăng Ký Tư Vấn'}`,
          text: textContent,
          react: emailElement,
        });

        if (error) {
          console.error('[RESEND ADMIN ALERT ERROR]:', error);
          return { success: false, error: error.message || error };
        }

        console.log(`[RESEND SUCCESS] Đã gửi thông báo đơn mới #${formattedOrderId} tới quản trị viên (${adminEmail})`);
        return { success: true, data };
      } catch (resendErr: any) {
        console.error('[RESEND ADMIN ALERT EXCEPTION]:', resendErr);
        return { success: false, error: resendErr?.message || resendErr };
      }
    }

    console.warn('[MAIL WARN] Chưa cấu hình SMTP_HOST hoặc RESEND_API_KEY trong Cài đặt hoặc .env.');
    return { success: false, error: 'Chưa cấu hình dịch vụ email SMTP' };
  } catch (err: any) {
    console.error('[ADMIN BOOKING EMAIL EXCEPTION]:', err);
    return { success: false, error: err?.message || err };
  }
}

export interface CustomerLeadEmailParams {
  to: string;
  customerName?: string;
  phone?: string;
  zalo?: string | null;
  concept?: string;
  weddingDate?: string | null;
  estimatedBudget?: string | null;
  notes?: string | null;
  lead?: {
    id?: string;
    fullName?: string;
    customerName?: string;
    phone?: string;
    customerPhone?: string;
    zalo?: string | null;
    customerEmail?: string | null;
    email?: string | null;
    packageInterested?: string | null;
    expectedPackage?: string | null;
    weddingDate?: string | null;
    estimatedBudget?: string | null;
    notes?: string | null;
  };
}

export interface EmailSendResult {
  success: boolean;
  provider?: 'SMTP' | 'RESEND';
  messageId?: string;
  recipient?: string;
  error?: string;
}

/**
 * Loại bỏ hoàn toàn mọi chuỗi kỹ thuật quảng cáo ([FBCLID:...], [GCLID:...], [UTM:...]) khỏi ghi chú khách hàng
 */
export function sanitizeCustomerNotes(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\|?\s*\[(?:FBCLID|GCLID|UTM)[^\]]*\]/gi, '')
    .replace(/^\s*\|\s*|\s*\|\s*$/g, '')
    .trim();
}

/**
 * Xây dựng template HTML chuẩn Bespoke Wedding Atelier (#FAF7F2, #A68256) gửi xác nhận cho Khách hàng
 * Tuyệt đối không chứa nội dung giảm giá / voucher tiền mặt hay chuỗi tracking kỹ thuật.
 */
function buildHauteCoutureCustomerConfirmationHtml(params: {
  clientName: string;
  clientPhone: string;
  clientZalo: string;
  clientConcept: string;
  clientWeddingDate: string;
  clientBudget: string;
  clientNotes: string;
  zaloUrl: string;
  siteUrl: string;
  hotlineDisplay: string;
  studioAddress: string;
}): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const cleanNotes = sanitizeCustomerNotes(params.clientNotes);

  const rows: Array<[string, string]> = [
    ['Họ tên Dâu & Rể', params.clientName],
    ['Số điện thoại', params.clientPhone],
    ['Zalo nhận Catalog', params.clientZalo || params.clientPhone],
    ['Ngày dự kiến cưới / chụp', params.clientWeddingDate || 'Đang trao đổi'],
    ['Gói dịch vụ / Concept quan tâm', params.clientConcept || 'Tư vấn thiết kế Concept riêng (Bespoke)'],
    ['Ngân sách dự kiến', params.clientBudget || 'Tư vấn theo nhu cầu'],
    ['Ghi chú riêng', cleanNotes || 'Không có ghi chú thêm'],
  ];

  const rowsHtml = rows
    .map(
      ([label, val], idx) => `
        <tr>
          <td style="padding: 11px 16px; ${idx < rows.length - 1 ? 'border-bottom: 1px solid #EFE7DB;' : ''} font-size: 11px; color: #8C8275; text-transform: uppercase; letter-spacing: 0.1em; width: 42%; vertical-align: top;">
            ${esc(label)}
          </td>
          <td style="padding: 11px 16px; ${idx < rows.length - 1 ? 'border-bottom: 1px solid #EFE7DB;' : ''} font-size: 13px; color: ${label === 'Ghi chú riêng' && !cleanNotes ? '#8C8275' : '#1C1917'}; font-style: ${label === 'Ghi chú riêng' && !cleanNotes ? 'italic' : 'normal'}; font-weight: ${label === 'Ghi chú riêng' && !cleanNotes ? '400' : '500'}; vertical-align: top;">
            ${esc(val)}
          </td>
        </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Xác nhận yêu cầu tư vấn riêng — PlusMoments</title>
</head>
<body style="margin: 0; padding: 28px 12px; background-color: #FAF7F2; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1C1917;">
  <div style="max-width: 600px; margin: 0 auto; background-color: #FDFBF7; border: 1px solid #A68256; border-radius: 14px; overflow: hidden; box-shadow: 0 12px 34px rgba(28, 25, 23, 0.06);">
    <!-- Minimalist Bespoke Atelier Header -->
    <div style="background-color: #1C1917; padding: 32px 24px; text-align: center; border-bottom: 2px solid #A68256;">
      <p style="margin: 0 0 8px 0; font-size: 10px; letter-spacing: 0.28em; text-transform: uppercase; color: #D4B996;">
        BESPOKE WEDDING ATELIER
      </p>
      <h1 style="margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 26px; font-weight: 400; letter-spacing: 0.18em; color: #FAF7F2;">
        PLUSMOMENTS
      </h1>
      <p style="margin: 8px 0 0 0; font-size: 11px; letter-spacing: 0.2em; color: #D6D3D1; text-transform: uppercase;">
        WEDDING PICTURES &amp; FILMS
      </p>
    </div>

    <!-- Editorial Body -->
    <div style="padding: 34px 28px 28px 28px;">
      <p style="margin: 0 0 14px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 21px; font-weight: 400; color: #1C1917;">
        Kính gửi ${esc(params.clientName)},
      </p>
      <p style="margin: 0 0 22px 0; font-size: 14px; line-height: 1.8; color: #57534E;">
        Cảm ơn hai bạn đã tin tưởng gửi yêu cầu <strong>Đặt Lịch Tư Vấn Concept Riêng</strong> đến <strong>PlusMoments</strong>.
        Chuyên viên tư vấn của Atelier đã tiếp nhận hồ sơ và sẽ liên hệ trực tiếp qua <strong>Zalo / điện thoại trong vòng 30 phút (giờ hành chính)</strong> để gửi trọn bộ Catalog độc quyền cùng lịch trình gợi ý dành riêng cho ngày trọng đại.
      </p>

      <!-- Clean Registration Summary -->
      <p style="margin: 0 0 10px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.22em; color: #A68256; font-weight: 600;">
        Thông Tin Đăng Ký Tư Vấn
      </p>
      <table style="width: 100%; border-collapse: collapse; background-color: #FAF7F2; border: 1px solid #E5D9C5; border-radius: 10px; overflow: hidden; margin-bottom: 28px;">
        ${rowsHtml}
      </table>

      <!-- Dual Action Buttons -->
      <div style="text-align: center; margin-bottom: 8px;">
        <a href="${esc(params.zaloUrl)}" target="_blank" style="display: inline-block; padding: 13px 24px; margin: 6px; background-color: #A68256; color: #FAF7F2; text-decoration: none; border-radius: 999px; font-size: 11px; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase;">
          NHẮN ZALO NHANH
        </a>
        <a href="${esc(params.siteUrl)}/bo-suu-tap" target="_blank" style="display: inline-block; padding: 12px 24px; margin: 6px; background-color: #1C1917; color: #FAF7F2; text-decoration: none; border-radius: 999px; font-size: 11px; font-weight: 500; letter-spacing: 0.16em; text-transform: uppercase;">
          XEM BỘ SƯU TẬP
        </a>
      </div>
    </div>

    <!-- Atelier Footer -->
    <div style="background-color: #F3EDE4; padding: 20px 24px; text-align: center; border-top: 1px solid #E5D9C5; font-size: 12px; color: #57534E; line-height: 1.7;">
      <p style="margin: 0; font-weight: 500; color: #1C1917;">
        PlusMoments — Wedding Pictures &amp; Films
      </p>
      <p style="margin: 4px 0 0 0; font-size: 11px; color: #57534E;">
        ${esc(params.studioAddress)} &bull; Hotline / Zalo: <strong>${esc(params.hotlineDisplay)}</strong>
      </p>
      <p style="margin: 4px 0 0 0; font-size: 11px; color: #8C8275;">
        <a href="${esc(params.siteUrl)}" style="color: #8C6D46; text-decoration: none;">plusmoments.vn</a>
      </p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Gửi email xác nhận yêu cầu tư vấn riêng chuẩn Bespoke Wedding Atelier cho khách hàng.
 * Hỗ trợ đầy đủ SMTP (Nodemailer) + Resend Fallback.
 */
export async function sendCustomerLeadConfirmationEmail({
  to,
  customerName,
  phone,
  zalo,
  concept,
  weddingDate,
  estimatedBudget,
  notes,
  lead,
}: CustomerLeadEmailParams): Promise<EmailSendResult> {
  const recipient = (to || '').trim();
  if (!isValidEmailAddress(recipient)) {
    return {
      success: false,
      recipient,
      error: `Địa chỉ email khách hàng không hợp lệ: "${to}"`,
    };
  }

  try {
    const cfg = await resolveEmailRuntimeConfig();
    if (!cfg.smtpEnabled) {
      console.log('[MAIL SKIP] Dịch vụ email đang ở trạng thái Tắt trong SystemSetting.');
      return { success: false, recipient, error: 'Dịch vụ email đang tắt trong Cài đặt' };
    }

    const clientName = (customerName || lead?.fullName || lead?.customerName || 'Quý Khách').trim();
    const clientPhone = (phone || lead?.phone || lead?.customerPhone || '').trim();
    const clientZalo = (zalo || lead?.zalo || clientPhone).trim();
    const clientConcept = (
      concept ||
      lead?.packageInterested ||
      lead?.expectedPackage ||
      'Tư vấn thiết kế Concept riêng (Bespoke)'
    ).trim();
    const clientWeddingDate = (weddingDate || lead?.weddingDate || 'Đang trao đổi').trim();
    const clientBudget = (estimatedBudget || lead?.estimatedBudget || 'Tư vấn theo nhu cầu').trim();
    const clientNotes = sanitizeCustomerNotes(notes || lead?.notes || '');

    const compiledSubject = `[PlusMoments] Xác nhận yêu cầu tư vấn riêng — ${clientName}`;
    const textContent = [
      `Kính gửi ${clientName},`,
      '',
      'Cảm ơn hai bạn đã gửi yêu cầu Đặt Lịch Tư Vấn Concept Riêng đến PlusMoments.',
      'Chuyên viên Atelier sẽ liên hệ qua Zalo / điện thoại trong vòng 30 phút (giờ hành chính) để gửi trọn bộ Catalog độc quyền.',
      '',
      'THÔNG TIN ĐĂNG KÝ TƯ VẤN:',
      `• Số điện thoại: ${clientPhone}`,
      `• Zalo nhận Catalog: ${clientZalo}`,
      `• Ngày dự kiến cưới / chụp: ${clientWeddingDate}`,
      `• Gói dịch vụ / Concept: ${clientConcept}`,
      `• Ngân sách dự kiến: ${clientBudget}`,
      `• Ghi chú riêng: ${clientNotes || 'Không có ghi chú thêm'}`,
      '',
      `Nhắn Zalo nhanh: ${cfg.zaloUrl} (0901 577 993)`,
      `Xem Bộ Sưu Tập: ${cfg.siteUrl}/bo-suu-tap`,
      `Địa chỉ Studio: ${cfg.studioAddress}`,
    ].join('\n');

    const html = buildHauteCoutureCustomerConfirmationHtml({
      clientName,
      clientPhone,
      clientZalo,
      clientConcept,
      clientWeddingDate,
      clientBudget,
      clientNotes,
      zaloUrl: cfg.zaloUrl,
      siteUrl: cfg.siteUrl,
      hotlineDisplay: cfg.hotlineDisplay,
      studioAddress: cfg.studioAddress,
    });

    // 1. Primary: Nodemailer SMTP
    if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: cfg.smtpHost,
          port: cfg.smtpPort,
          secure: cfg.smtpSecure,
          auth: {
            user: cfg.smtpUser,
            pass: cfg.smtpPass,
          },
          tls: { rejectUnauthorized: false },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
        });

        console.log(`>>> [SMTP SENDING CUSTOMER] Tới: ${recipient}`);
        const result = await transporter.sendMail({
          from: cfg.smtpFrom,
          to: recipient,
          envelope: {
            from: cfg.senderEmail,
            to: recipient,
          },
          replyTo: cfg.senderEmail,
          subject: compiledSubject,
          text: textContent,
          html,
        });

        console.log(`>>> [SMTP CUSTOMER SUCCESS] MessageId: ${result.messageId}`);
        return {
          success: true,
          provider: 'SMTP',
          messageId: result.messageId,
          recipient,
        };
      } catch (smtpErr: any) {
        console.error('>>> [SMTP CUSTOMER ERROR]:', smtpErr?.message || smtpErr);
        if (!cfg.resendApiKey) {
          return {
            success: false,
            provider: 'SMTP',
            recipient,
            error: smtpErr?.response || smtpErr?.message || String(smtpErr),
          };
        }
      }
    }

    // 2. Fallback: Resend API
    if (cfg.resendApiKey) {
      const { Resend } = await import('resend');
      const resend = new Resend(cfg.resendApiKey);
      const { data, error } = await resend.emails.send({
        from: cfg.smtpFrom,
        to: [recipient],
        subject: compiledSubject,
        text: textContent,
        html,
      });

      if (error) {
        console.error('>>> [RESEND CUSTOMER ERROR]:', error);
        return {
          success: false,
          provider: 'RESEND',
          recipient,
          error: error.message || String(error),
        };
      }

      console.log(`>>> [RESEND CUSTOMER SUCCESS] Tới: ${recipient} (ID: ${data?.id})`);
      return {
        success: true,
        provider: 'RESEND',
        messageId: data?.id,
        recipient,
      };
    }

    return {
      success: false,
      recipient,
      error: 'Chưa cấu hình máy chủ SMTP hoặc RESEND_API_KEY trong Cài đặt / .env',
    };
  } catch (err: any) {
    console.error('>>> [CUSTOMER CONFIRMATION EMAIL EXCEPTION]:', err);
    return {
      success: false,
      recipient,
      error: err?.message || String(err),
    };
  }
}

export interface AdminLeadAlertEmailParams {
  to?: string;
  lead: {
    id: string;
    fullName: string;
    phone: string;
    zalo?: string | null;
    customerEmail?: string | null;
    email?: string | null;
    packageInterested?: string | null;
    expectedPackage?: string | null;
    weddingDate?: string | null;
    estimatedBudget?: string | null;
    notes?: string | null;
    sourceUrl?: string | null;
    utmSource?: string | null;
    utmCampaign?: string | null;
    gclid?: string | null;
    fbclid?: string | null;
    createdAt?: Date | string;
  };
}

/**
 * Gửi email cảnh báo Lead mới tức thì cho Ban Quản Trị Studio kèm đầy đủ thông tin & nút mở /admin/leads
 */
export async function sendAdminLeadAlertEmail(
  params: AdminLeadAlertEmailParams
): Promise<EmailSendResult> {
  try {
    const cfg = await resolveEmailRuntimeConfig();
    if (!cfg.smtpEnabled) {
      console.log('[MAIL SKIP] Dịch vụ email đang ở trạng thái Tắt trong SystemSetting.');
      return { success: false, error: 'Dịch vụ email đang tắt trong Cài đặt' };
    }

    const recipientEmail = (params.to || cfg.adminNotifyEmail || '').trim();
    if (!isValidEmailAddress(recipientEmail)) {
      return {
        success: false,
        recipient: recipientEmail,
        error: `Địa chỉ email quản trị không hợp lệ: "${recipientEmail}"`,
      };
    }

    const pkgOrBudget =
      params.lead.packageInterested ||
      params.lead.expectedPackage ||
      params.lead.estimatedBudget ||
      'Tư Vấn Concept Riêng';

    const subject = `[Lead Mới PlusMoments] ${params.lead.fullName} — ${params.lead.phone} (${pkgOrBudget})`;
    const customerEmailClean = (params.lead.customerEmail || params.lead.email || '').trim();
    const adminDashboardUrl = `${cfg.siteUrl}/admin/leads`;

    const campaignParts = [
      params.lead.utmSource ? `Nguồn: ${params.lead.utmSource}` : '',
      params.lead.utmCampaign ? `Campaign: ${params.lead.utmCampaign}` : '',
      params.lead.gclid ? `GCLID: ${params.lead.gclid}` : '',
      params.lead.fbclid ? `FBCLID: ${params.lead.fbclid}` : '',
    ].filter(Boolean);
    const adminCampaignMeta = campaignParts.length > 0 ? campaignParts.join(' | ') : undefined;

    const emailElement = React.createElement(AdminNewLeadAlertEmail, {
      leadId: params.lead.id,
      customerName: params.lead.fullName,
      customerPhone: params.lead.phone,
      zaloPhone: params.lead.zalo || params.lead.phone,
      customerEmail: customerEmailClean || null,
      conceptOfInterest: params.lead.packageInterested || params.lead.expectedPackage,
      eventDate: params.lead.weddingDate,
      budgetRange: params.lead.estimatedBudget,
      notes: sanitizeCustomerNotes(params.lead.notes) || null,
      sourceUrl: params.lead.sourceUrl,
      utmSource: adminCampaignMeta || params.lead.utmSource,
      createdAt:
        params.lead.createdAt instanceof Date
          ? params.lead.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
          : String(
              params.lead.createdAt ||
                new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
            ),
      adminDashboardUrl,
    });

    const html = await render(emailElement);
    const textContent = [
      `[LEAD MỚI PLUSMOMENTS] Có khách hàng vừa đặt lịch tư vấn!`,
      `• Họ tên dâu & rể: ${params.lead.fullName}`,
      `• Số điện thoại: ${params.lead.phone}`,
      `• Zalo: ${params.lead.zalo || params.lead.phone}`,
      `• Email: ${customerEmailClean || 'Không cung cấp'}`,
      `• Ngày dự kiến cưới / chụp: ${params.lead.weddingDate || 'Chưa xác định'}`,
      `• Gói dịch vụ / Concept: ${params.lead.packageInterested || params.lead.expectedPackage || 'Chưa chọn'}`,
      `• Ngân sách dự kiến: ${params.lead.estimatedBudget || 'Chưa chọn'}`,
      `• Ghi chú: ${sanitizeCustomerNotes(params.lead.notes) || 'Không có'}`,
      `• Nguồn trang: ${params.lead.sourceUrl || 'Website'}`,
      ...(adminCampaignMeta ? [`• Thông tin chiến dịch nội bộ: ${adminCampaignMeta}`] : []),
      `• Mở quản trị Lead: ${adminDashboardUrl}`,
    ].join('\n');

    // 1. Primary: Nodemailer SMTP
    if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
      try {
        const transporter = nodemailer.createTransport({
          host: cfg.smtpHost,
          port: cfg.smtpPort,
          secure: cfg.smtpSecure,
          auth: {
            user: cfg.smtpUser,
            pass: cfg.smtpPass,
          },
          tls: { rejectUnauthorized: false },
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          socketTimeout: 15000,
        });

        const info = await transporter.sendMail({
          from: cfg.smtpFrom,
          to: recipientEmail,
          replyTo: isValidEmailAddress(customerEmailClean) ? customerEmailClean : cfg.senderEmail,
          envelope: {
            from: cfg.senderEmail,
            to: recipientEmail,
          },
          subject,
          text: textContent,
          html,
        });

        console.log(
          `[SMTP ADMIN ALERT SUCCESS] Đã gửi thông báo Lead mới tới ${recipientEmail} (ID: ${info.messageId})`
        );
        return {
          success: true,
          provider: 'SMTP',
          messageId: info.messageId,
          recipient: recipientEmail,
        };
      } catch (smtpErr: any) {
        console.error('[SMTP ADMIN ALERT ERROR]:', smtpErr?.message || smtpErr);
        if (!cfg.resendApiKey) {
          return {
            success: false,
            provider: 'SMTP',
            recipient: recipientEmail,
            error: smtpErr?.response || smtpErr?.message || String(smtpErr),
          };
        }
      }
    }

    // 2. Fallback: Resend API
    if (cfg.resendApiKey) {
      const { Resend } = await import('resend');
      const resend = new Resend(cfg.resendApiKey);
      const { data, error } = await resend.emails.send({
        from: cfg.smtpFrom,
        to: [recipientEmail],
        subject,
        text: textContent,
        html,
      });

      if (error) {
        console.error('[RESEND ADMIN ALERT ERROR]:', error);
        return {
          success: false,
          provider: 'RESEND',
          recipient: recipientEmail,
          error: error.message || String(error),
        };
      }

      console.log(
        `[RESEND ADMIN ALERT SUCCESS] Đã gửi thông báo Lead mới tới ${recipientEmail} (ID: ${data?.id})`
      );
      return {
        success: true,
        provider: 'RESEND',
        messageId: data?.id,
        recipient: recipientEmail,
      };
    }

    return {
      success: false,
      recipient: recipientEmail,
      error: 'Chưa cấu hình máy chủ SMTP hoặc RESEND_API_KEY trong Cài đặt / .env',
    };
  } catch (err: any) {
    console.error('[ADMIN LEAD ALERT EXCEPTION]:', err);
    return {
      success: false,
      error: err?.message || String(err),
    };
  }
}

/**
 * Gửi email kiểm tra kết nối SMTP trực tiếp (hỗ trợ kiểm tra cấu hình tức thì từ form)
 */
export async function sendSmtpTestEmail(
  recipientEmail: string,
  customConfig?: SmtpConfigParams
): Promise<{ success: boolean; message: string; messageId?: string }> {
  try {
    const transporter = await getSmtpTransporter(customConfig);
    if (!transporter) {
      return {
        success: false,
        message: 'Chưa cấu hình đầy đủ thông số SMTP (Máy chủ, Tài khoản, Mật khẩu) trên giao diện hoặc file .env.',
      };
    }

    const settings = await prisma.systemSetting.findFirst().catch(() => null);
    const senderEmail = (customConfig?.user || settings?.smtpUser || process.env.SMTP_USER || 'booking@plusmoments.vn').trim();
    const studioBrandName = 'PlusMoments Wedding Studio';
    const formattedFrom = `"${studioBrandName}" <${senderEmail}>`;
    const targetRecipient = recipientEmail.trim();

    const timeStr = new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const host = customConfig?.host || settings?.smtpHost || process.env.SMTP_HOST || 'Chưa đặt';
    const port = customConfig?.port || settings?.smtpPort || process.env.SMTP_PORT || '465';
    const isSecure = customConfig?.secure !== undefined
      ? customConfig.secure
      : (settings?.smtpSecure ?? (process.env.SMTP_SECURE === 'true' || Number(port) === 465));

    const testSubject = `[PlusMoments] Kiểm tra kết nối Email Pro SMTP thành công - ${timeStr}`;
    const testHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #FAF8F5; margin: 0; padding: 24px; color: #1C1917; }
          .card { max-width: 560px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; border: 1px solid #E8E2D9; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
          .header { background: #1C1917; color: #D4AF37; padding: 28px 24px; text-align: center; }
          .body { padding: 28px; line-height: 1.6; font-size: 14px; }
          .badge { display: inline-block; background: #10B981; color: white; padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 600; text-transform: uppercase; margin-bottom: 12px; }
          .config-table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
          .config-table td { padding: 8px 12px; border-bottom: 1px solid #F3F0EB; }
          .footer { background: #FAF8F5; padding: 16px; text-align: center; font-size: 11px; color: #78716C; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="header">
            <span class="badge">SMTP Verified</span>
            <h1 style="margin: 0; font-size: 20px; font-weight: 300; letter-spacing: 2px;">PLUSMOMENTS STUDIO</h1>
            <p style="margin: 6px 0 0; color: #A8A29E; font-size: 12px;">Email Pro Domain Notification System</p>
          </div>
          <div class="body">
            <h3 style="margin-top: 0; color: #1C1917;">Xin chào Quản Trị Viên!</h3>
            <p>Hệ thống gửi thư điện tử qua giao thức <strong>SMTP (Nodemailer)</strong> của bạn đã được kết nối và hoạt động chính xác.</p>
            <p>Toàn bộ thư xác nhận đặt cọc của khách hàng và thông báo lead mới sẽ được gửi trực tiếp qua gói <strong>Email Pro</strong> theo tên miền của bạn.</p>
            <table class="config-table">
              <tr><td><strong>SMTP Host:</strong></td><td>${host}</td></tr>
              <tr><td><strong>SMTP Port:</strong></td><td>${port} (Secure: ${isSecure ? 'SSL (465)' : 'TLS (587)'})</td></tr>
              <tr><td><strong>Tài khoản gửi:</strong></td><td>${senderEmail}</td></tr>
              <tr><td><strong>Người nhận test:</strong></td><td>${targetRecipient}</td></tr>
              <tr><td><strong>Thời gian kiểm tra:</strong></td><td>${timeStr}</td></tr>
            </table>
          </div>
          <div class="footer">
            Thư gửi tự động từ PlusMoments Wedding Studio Management System.
          </div>
        </div>
      </body>
      </html>
    `;

    const info = await transporter.sendMail({
      from: formattedFrom,
      to: targetRecipient,
      envelope: {
        from: senderEmail,
        to: targetRecipient,
      },
      replyTo: senderEmail,
      subject: testSubject,
      text: `Xin chào,\n\nĐây là email kiểm tra kết nối SMTP từ hệ thống PlusMoments Studio.\nTrạng thái: Máy chủ SMTP kết nối và phát thư thành công!\nNgười gửi: ${senderEmail}\nNgười nhận: ${targetRecipient}\nThời gian kiểm tra: ${timeStr}`,
      html: testHtml,
    });

    console.log(`[SMTP TEST SUCCESS] Đã gửi email test thành công tới ${recipientEmail} (ID: ${info.messageId})`);
    return {
      success: true,
      message: `Đã gửi email thử nghiệm SMTP thành công tới ${recipientEmail}!`,
      messageId: info.messageId,
    };
  } catch (err: any) {
    console.error('[SMTP TEST EMAIL ERROR]:', err);
    return {
      success: false,
      message: `Gửi email thử nghiệm thất bại: ${err.message || err}`,
    };
  }
}
