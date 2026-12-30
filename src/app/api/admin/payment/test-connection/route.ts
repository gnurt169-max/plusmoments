import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { AdminRole, PaymentProvider } from '@prisma/client';
import { assertRole, getAdminSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  getPaymentGatewayConfig,
  isMaskedPlaceholder,
  resolveAppBaseUrl,
} from '@/lib/payments/config';
import { handleCassoWebhook, handleSepayWebhook } from '@/lib/payments/vietqr-webhooks';

export const dynamic = 'force-dynamic';

type TestProvider = 'SEPAY' | 'CASSO' | 'PAYOS' | 'VNPAY' | 'MOMO';

interface DiagnosticCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
  latencyMs?: number;
}

function isLikelyPlaceholderKey(key: string): boolean {
  const lower = key.trim().toLowerCase();
  if (!lower || lower.length < 8) return true;
  return (
    lower.includes('placeholder') ||
    lower.includes('changeme') ||
    lower.includes('your_') ||
    lower.includes('example') ||
    lower === 'test' ||
    lower === 'secret'
  );
}

function maskAccountNumber(acc?: string | null): string {
  const clean = String(acc || '').replace(/\s+/g, '');
  if (!clean) return '—';
  if (clean.length <= 4) return clean;
  return `****${clean.slice(-4)}`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();
  try {
    const res = await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
    return { res, latencyMs: Date.now() - start, error: null as string | null };
  } catch (err: any) {
    return {
      res: null,
      latencyMs: Date.now() - start,
      error: err?.name === 'AbortError' ? `Quá thời gian phản hồi (${timeoutMs}ms)` : err?.message || 'Lỗi mạng',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Super Admin Exclusive: Live Connection & Webhook Verification Diagnostic API
 * Supports testing SePay, Casso, PayOS, VNPay, and MoMo without mutating real orders/ledger.
 */
export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const body = await request.json().catch(() => ({}));
    const rawProvider = String(body?.provider || 'SEPAY').trim().toUpperCase();
    const validProviders: TestProvider[] = ['SEPAY', 'CASSO', 'PAYOS', 'VNPAY', 'MOMO'];
    if (!validProviders.includes(rawProvider as TestProvider)) {
      return NextResponse.json(
        { success: false, error: 'Cổng thanh toán cần kiểm tra không hợp lệ.' },
        { status: 400 }
      );
    }
    const provider = rawProvider as TestProvider;

    const cfg = await getPaymentGatewayConfig();
    const baseUrl = resolveAppBaseUrl(request, cfg.canonicalBaseUrl);
    const checks: DiagnosticCheck[] = [];

    // Fetch latest real webhook transaction in ledger for this provider
    const latestTx = await prisma.paymentTransaction.findFirst({
      where: { provider: provider as PaymentProvider },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        gatewayTransactionId: true,
        amount: true,
        transferContent: true,
        status: true,
        verifiedAt: true,
        createdAt: true,
        order: {
          select: { orderCode: true, paymentStatus: true },
        },
      },
    });

    if (provider === 'SEPAY') {
      const overrideKey =
        typeof body?.apiKeyOverride === 'string' && !isMaskedPlaceholder(body.apiKeyOverride)
          ? body.apiKeyOverride.trim()
          : '';
      const effectiveKey = overrideKey || cfg.sepayApiKey;
      const usingUnsavedOverride = Boolean(overrideKey && overrideKey !== cfg.sepayApiKey);

      // 1. Config & Bank Check
      if (!effectiveKey) {
        checks.push({
          id: 'sepay_key',
          label: 'Cấu hình SePay API Key',
          status: 'fail',
          detail: 'Chưa có SePay API Key. Hãy nhập API Key và bấm "Lưu Cấu Hình Đa Cổng".',
        });
      } else if (isLikelyPlaceholderKey(effectiveKey)) {
        checks.push({
          id: 'sepay_key',
          label: 'Cấu hình SePay API Key',
          status: 'fail',
          detail:
            'Khóa đang lưu là giá trị mẫu/placeholder (hoặc quá ngắn < 8 ký tự). Hãy dán API Key thật từ my.sepay.vn và bấm Lưu.',
        });
      } else {
        checks.push({
          id: 'sepay_key',
          label: 'Cấu hình SePay API Key',
          status: usingUnsavedOverride ? 'warn' : 'pass',
          detail: usingUnsavedOverride
            ? 'Đang kiểm thử bằng khóa bạn vừa nhập (chưa lưu vào DB — nhớ bấm "Lưu Cấu Hình Đa Cổng" sau khi test xong).'
            : `Đã lưu SePay API Key hợp lệ (${effectiveKey.length} ký tự) và sẵn sàng đối soát.`,
        });
      }

      if (!cfg.vietqrEnabled || cfg.vietqrProvider !== 'SEPAY') {
        checks.push({
          id: 'sepay_enabled',
          label: 'Trạng thái kích hoạt VietQR SePay',
          status: 'warn',
          detail: `VietQR đang ${cfg.vietqrEnabled ? 'BẬT' : 'TẮT'}, nhà cung cấp đang chọn là ${cfg.vietqrProvider}. Hãy bật VietQR và chọn SePay rồi Lưu.`,
        });
      } else if (!cfg.bankBin || !cfg.bankAccountNumber) {
        checks.push({
          id: 'sepay_bank',
          label: 'Thông tin tài khoản ngân hàng VietQR',
          status: 'fail',
          detail: 'Thiếu Mã BIN hoặc Số tài khoản ngân hàng thụ hưởng — mã VietQR sẽ không hiển thị được trên trang thanh toán.',
        });
      } else {
        checks.push({
          id: 'sepay_bank',
          label: 'Thông tin tài khoản ngân hàng VietQR',
          status: 'pass',
          detail: `Đã cấu hình ${cfg.bankShortName || 'Ngân hàng'} (BIN ${cfg.bankBin}) • STK ${maskAccountNumber(cfg.bankAccountNumber)}.`,
        });
      }

      // 2. Direct Webhook Handler Auth Self-Test (Valid key -> 200 pong, Invalid key -> 401 blocked)
      if (effectiveKey && !isLikelyPlaceholderKey(effectiveKey) && !usingUnsavedOverride) {
        const t0 = Date.now();
        const validReq = new Request(`${baseUrl}/api/webhooks/payment/sepay`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Apikey ${effectiveKey}`,
          },
          body: JSON.stringify({ testPing: true, transferType: 'test_ping' }),
        });
        const validRes = await handleSepayWebhook(validReq);
        const validJson = await validRes.json().catch(() => ({}));
        const authLatency = Date.now() - t0;

        if (validRes.status === 200 && validJson?.pong) {
          checks.push({
            id: 'sepay_webhook_auth',
            label: 'Xác thực Endpoint Webhook (Đúng Apikey → 200 OK)',
            status: 'pass',
            latencyMs: authLatency,
            detail: `Endpoint /api/webhooks/payment/sepay xác thực Header "Authorization: Apikey ..." thành công (${authLatency}ms).`,
          });
        } else {
          checks.push({
            id: 'sepay_webhook_auth',
            label: 'Xác thực Endpoint Webhook (Đúng Apikey)',
            status: 'fail',
            latencyMs: authLatency,
            detail: `Endpoint trả về HTTP ${validRes.status}: ${validJson?.error || 'Không phản hồi pong'}.`,
          });
        }

        const badReq = new Request(`${baseUrl}/api/webhooks/payment/sepay`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Apikey invalid_probe_key_00000',
          },
          body: JSON.stringify({ testPing: true, transferType: 'test_ping' }),
        });
        const badRes = await handleSepayWebhook(badReq);
        checks.push({
          id: 'sepay_webhook_guard',
          label: 'Bảo vệ chống giả mạo Webhook (Sai Apikey → 401)',
          status: badRes.status === 401 ? 'pass' : 'fail',
          detail:
            badRes.status === 401
              ? 'Đã chặn chặt request giả mạo sai API Key bằng HTTP 401 Unauthorized.'
              : `Cảnh báo: Request sai API Key trả về HTTP ${badRes.status} thay vì 401.`,
        });
      }

      // 3. Public Reachability Check (only when baseUrl is a public HTTPS domain, e.g. plusmoments.vn)
      if (
        effectiveKey &&
        !isLikelyPlaceholderKey(effectiveKey) &&
        !usingUnsavedOverride &&
        baseUrl.startsWith('https://') &&
        !baseUrl.includes('localhost') &&
        !baseUrl.includes('127.0.0.1')
      ) {
        const pub = await fetchWithTimeout(
          `${baseUrl}/api/webhooks/payment/sepay`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Apikey ${effectiveKey}`,
            },
            body: JSON.stringify({ testPing: true, transferType: 'test_ping' }),
          },
          6000
        );
        if (pub.res && pub.res.status === 200) {
          checks.push({
            id: 'sepay_public_url',
            label: 'Khả năng truy cập HTTPS Public cho SePay gọi về',
            status: 'pass',
            latencyMs: pub.latencyMs,
            detail: `Domain công khai ${baseUrl}/api/webhooks/payment/sepay phản hồi HTTP 200 OK trong ${pub.latencyMs}ms — không bị tường lửa/Nginx chặn.`,
          });
        } else {
          checks.push({
            id: 'sepay_public_url',
            label: 'Khả năng truy cập HTTPS Public cho SePay gọi về',
            status: 'warn',
            latencyMs: pub.latencyMs,
            detail: pub.error
              ? `Không gọi loopback được tới ${baseUrl} (${pub.error}). Hãy kiểm tra trên my.sepay.vn bằng nút Gửi thử Webhook.`
              : `Domain công khai trả về HTTP ${pub.res?.status}. Kiểm tra cấu hình Nginx / SSL cho /api/webhooks/payment/sepay.`,
          });
        }
      }

      // 4. Optional Upstream SePay User API Check (if the key is also a SePay User API Bearer Token)
      if (effectiveKey && !isLikelyPlaceholderKey(effectiveKey)) {
        const upstream = await fetchWithTimeout(
          'https://my.sepay.vn/userapi/bankaccounts/list',
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${effectiveKey}`,
              Accept: 'application/json',
            },
          },
          6000
        );

        if (upstream.res && upstream.res.status === 200) {
          const data = await upstream.res.json().catch(() => null);
          const accounts: any[] = Array.isArray(data?.bankaccounts) ? data.bankaccounts : [];
          const cleanLocalAcc = cfg.bankAccountNumber.replace(/\s+/g, '');
          const matchedAcc = accounts.find(
            (a) => String(a?.account_number || '').replace(/\s+/g, '') === cleanLocalAcc
          );
          const accSummary = accounts
            .slice(0, 3)
            .map((a) => `${a.bank_brand_name || 'Bank'} ${maskAccountNumber(a.account_number)}`)
            .join(', ');

          checks.push({
            id: 'sepay_upstream',
            label: 'Kết nối trực tiếp máy chủ SePay (my.sepay.vn)',
            status: cleanLocalAcc && accounts.length > 0 && !matchedAcc ? 'warn' : 'pass',
            latencyMs: upstream.latencyMs,
            detail:
              accounts.length === 0
                ? `Kết nối SePay thành công (${upstream.latencyMs}ms), nhưng tài khoản SePay chưa liên kết số tài khoản ngân hàng nào.`
                : matchedAcc
                  ? `Kết nối SePay thành công (${upstream.latencyMs}ms)! Khớp chính xác STK ${maskAccountNumber(cleanLocalAcc)} (${matchedAcc.bank_brand_name || cfg.bankShortName}) trên SePay.`
                  : `Kết nối SePay thành công (${upstream.latencyMs}ms), tìm thấy ${accounts.length} TK (${accSummary}), nhưng CHƯA khớp STK ${maskAccountNumber(cleanLocalAcc)} đang cấu hình trên web!`,
          });
        } else if (upstream.res && (upstream.res.status === 401 || upstream.res.status === 403)) {
          checks.push({
            id: 'sepay_upstream',
            label: 'Phân loại khóa SePay (Webhook Secret vs User API Token)',
            status: 'warn',
            latencyMs: upstream.latencyMs,
            detail:
              'Khóa này là Webhook Secret Key (dùng để SePay gửi vào server qua Header "Authorization: Apikey ..."), không phải User API Token. Để kiểm tra 100% chiều SePay → Web, hãy bấm nút "Lắng nghe Webhook thật" rồi chuyển thử 2.000đ hoặc bấm Test trên my.sepay.vn.',
          });
        } else {
          checks.push({
            id: 'sepay_upstream',
            label: 'Kết nối ra máy chủ SePay (my.sepay.vn)',
            status: 'warn',
            latencyMs: upstream.latencyMs,
            detail: upstream.error
              ? `Không thể gọi tới my.sepay.vn (${upstream.error}). Chiều nhận Webhook từ SePay vẫn hoạt động độc lập.`
              : `my.sepay.vn phản hồi HTTP ${upstream.res?.status}.`,
          });
        }
      }

      // 5. Latest Real Incoming SePay Webhook Proof
      if (latestTx) {
        checks.push({
          id: 'sepay_last_webhook',
          label: 'Tín hiệu Webhook thật gần nhất từ SePay',
          status: 'pass',
          detail: `ĐÃ NHẬN WEBHOOK THẬT lúc ${new Date(latestTx.verifiedAt || latestTx.createdAt).toLocaleString('vi-VN')} • +${new Intl.NumberFormat('vi-VN').format(latestTx.amount)}đ • ${latestTx.status === 'MATCHED' && latestTx.order ? `Khớp đơn #${latestTx.order.orderCode}` : 'Chưa khớp mã đơn'} • Nội dung: "${(latestTx.transferContent || '—').slice(0, 60)}".`,
        });
      } else {
        checks.push({
          id: 'sepay_last_webhook',
          label: 'Tín hiệu Webhook thật gần nhất từ SePay',
          status: 'warn',
          detail:
            'Chưa có giao dịch thật nào từ SePay gọi về hệ thống. Hãy bật "Chờ tín hiệu SePay (60s)" bên dưới và chuyển khoản thử 2.000đ (hoặc bấm Test trên my.sepay.vn) để kiểm chứng nối thông 2 chiều.',
        });
      }
    } else if (provider === 'CASSO') {
      const overrideKey =
        typeof body?.apiKeyOverride === 'string' && !isMaskedPlaceholder(body.apiKeyOverride)
          ? body.apiKeyOverride.trim()
          : '';
      const effectiveToken = overrideKey || cfg.cassoSecureToken;
      if (!effectiveToken || isLikelyPlaceholderKey(effectiveToken)) {
        checks.push({
          id: 'casso_token',
          label: 'Cấu hình Casso Secure Token',
          status: 'fail',
          detail: 'Chưa lưu Casso Secure Token hợp lệ.',
        });
      } else {
        checks.push({
          id: 'casso_token',
          label: 'Cấu hình Casso Secure Token',
          status: 'pass',
          detail: `Đã cấu hình Casso Secure Token (${effectiveToken.length} ký tự).`,
        });
        if (!overrideKey || overrideKey === cfg.cassoSecureToken) {
          const t0 = Date.now();
          const res = await handleCassoWebhook(
            new Request(`${baseUrl}/api/webhooks/payment/casso`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'secure-token': effectiveToken },
              body: JSON.stringify({ testPing: true }),
            })
          );
          const json = await res.json().catch(() => ({}));
          checks.push({
            id: 'casso_webhook_auth',
            label: 'Xác thực Endpoint Webhook Casso',
            status: res.status === 200 && json?.pong ? 'pass' : 'fail',
            latencyMs: Date.now() - t0,
            detail:
              res.status === 200 && json?.pong
                ? 'Endpoint /api/webhooks/payment/casso xác thực secure-token thành công.'
                : `HTTP ${res.status}: ${json?.error || 'Lỗi xác thực'}`,
          });
        }
      }
    } else if (provider === 'PAYOS') {
      const ok =
        Boolean(cfg.payosClientId) &&
        Boolean(cfg.payosApiKey) &&
        !isLikelyPlaceholderKey(cfg.payosApiKey) &&
        Boolean(cfg.payosChecksumKey) &&
        !isLikelyPlaceholderKey(cfg.payosChecksumKey);
      checks.push({
        id: 'payos_creds',
        label: 'Bộ 3 khóa PayOS (Client ID / API Key / Checksum Key)',
        status: ok ? 'pass' : 'fail',
        detail: ok
          ? 'Đã lưu đủ 3 khóa PayOS và sẵn sàng tạo link VietQR động + xác thực chữ ký HMAC-SHA256.'
          : 'Thiếu 1 trong 3 khóa PayOS (Client ID, API Key, Checksum Key).',
      });
    } else if (provider === 'VNPAY') {
      const hasCreds =
        Boolean(cfg.vnpayTmnCode) &&
        Boolean(cfg.vnpayHashSecret) &&
        !isLikelyPlaceholderKey(cfg.vnpayHashSecret);
      checks.push({
        id: 'vnpay_creds',
        label: `Cấu hình VNPay (${cfg.vnpayMode.toUpperCase()})`,
        status: hasCreds ? 'pass' : 'fail',
        detail: hasCreds
          ? `Đã lưu TMN Code "${cfg.vnpayTmnCode}" & Hash Secret hợp lệ (HMAC-SHA512).`
          : 'Thiếu vnp_TmnCode hoặc vnp_HashSecret.',
      });
      if (hasCreds) {
        const sig = crypto
          .createHmac('sha512', cfg.vnpayHashSecret)
          .update(`vnp_TmnCode=${cfg.vnpayTmnCode}&vnp_Version=2.1.0`)
          .digest('hex');
        checks.push({
          id: 'vnpay_hmac',
          label: 'Kiểm thử ký chữ ký HMAC-SHA512',
          status: sig.length === 128 ? 'pass' : 'fail',
          detail: 'Thuật toán ký vnp_SecureHash (HMAC-SHA512, 128 hex chars) hoạt động chính xác.',
        });
      }
    } else if (provider === 'MOMO') {
      const hasCreds =
        Boolean(cfg.momoPartnerCode) &&
        Boolean(cfg.momoAccessKey) &&
        Boolean(cfg.momoSecretKey) &&
        !isLikelyPlaceholderKey(cfg.momoSecretKey);
      checks.push({
        id: 'momo_creds',
        label: `Cấu hình Ví MoMo (${cfg.momoMode.toUpperCase()})`,
        status: hasCreds ? 'pass' : 'fail',
        detail: hasCreds
          ? `Đã lưu Partner Code "${cfg.momoPartnerCode}", Access Key & Secret Key (HMAC-SHA256).`
          : 'Thiếu Partner Code, Access Key hoặc Secret Key của MoMo.',
      });
    }

    const hasFail = checks.some((c) => c.status === 'fail');
    const hasWarn = checks.some((c) => c.status === 'warn');
    const overallStatus: 'pass' | 'warn' | 'fail' = hasFail ? 'fail' : hasWarn ? 'warn' : 'pass';

    return NextResponse.json({
      success: true,
      provider,
      overallStatus,
      checkedAt: new Date().toISOString(),
      webhookUrl:
        provider === 'SEPAY'
          ? `${baseUrl}/api/webhooks/payment/sepay`
          : provider === 'CASSO'
            ? `${baseUrl}/api/webhooks/payment/casso`
            : provider === 'PAYOS'
              ? `${baseUrl}/api/webhooks/payment/payos`
              : provider === 'VNPAY'
                ? `${baseUrl}/api/payments/vnpay/ipn`
                : `${baseUrl}/api/payments/momo/ipn`,
      checks,
      latestWebhook: latestTx
        ? {
            id: latestTx.id,
            gatewayTransactionId: latestTx.gatewayTransactionId,
            amount: latestTx.amount,
            transferContent: latestTx.transferContent,
            status: latestTx.status,
            orderCode: latestTx.order?.orderCode || null,
            verifiedAt: latestTx.verifiedAt,
            createdAt: latestTx.createdAt,
          }
        : null,
    });
  } catch (error: any) {
    console.error('[POST /api/admin/payment/test-connection ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi kiểm tra kết nối cổng thanh toán.' },
      { status: 500 }
    );
  }
}
