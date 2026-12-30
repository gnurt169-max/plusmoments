import { PaymentProvider, PaymentTxStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { sendAdminBookingNotificationEmail, sendOrderConfirmationEmail } from '@/lib/mail';

export type OrderPaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERPAID' | 'REFUNDED';

export const WEBHOOK_VERIFIED_PROVIDERS: PaymentProvider[] = [
  PaymentProvider.SEPAY,
  PaymentProvider.CASSO,
  PaymentProvider.PAYOS,
  PaymentProvider.VNPAY,
  PaymentProvider.MOMO,
];

export interface WebhookVerifiedPaymentSummary {
  isWebhookPaid: boolean;
  webhookPaidAmount: number;
  remainingAmount: number;
  webhookPaymentStatus: OrderPaymentStatus;
  verifiedProvider: PaymentProvider | null;
  verifiedTransactionId: string | null;
  verifiedAt: Date | null;
  verifiedCount: number;
}

/**
 * Checks whether a PaymentTransaction was verified directly by an external payment Webhook/IPN API
 * (strictly excluding manual Admin overrides or manual reconciliation).
 */
export function isWebhookAutoVerifiedTransaction(tx: {
  provider: PaymentProvider;
  status: PaymentTxStatus;
  rawPayload?: unknown;
}): boolean {
  if (tx.status !== PaymentTxStatus.MATCHED) return false;
  if (!WEBHOOK_VERIFIED_PROVIDERS.includes(tx.provider)) return false;
  if (tx.rawPayload && typeof tx.rawPayload === 'object' && !Array.isArray(tx.rawPayload)) {
    const payload = tx.rawPayload as Record<string, unknown>;
    if (payload._reconciledByAdmin === true || payload._manualAdmin === true) {
      return false;
    }
  }
  return true;
}

/**
 * Single source of truth for the final customer payment screen (/thanh-toan/[orderCode]).
 * Payment is ONLY considered successful when verified directly by a real payment Webhook/IPN API
 * with matched transaction amount >= requiredAmount (zero reliance on manual Admin status checks).
 */
export async function getWebhookVerifiedOrderPayment(
  orderId: string,
  requiredAmount: number
): Promise<WebhookVerifiedPaymentSummary> {
  const safeRequired = Math.max(0, Math.floor(requiredAmount || 0));

  const matchedTxs = await prisma.paymentTransaction.findMany({
    where: {
      orderId,
      status: PaymentTxStatus.MATCHED,
      provider: { in: WEBHOOK_VERIFIED_PROVIDERS },
    },
    orderBy: { verifiedAt: 'desc' },
    select: {
      provider: true,
      gatewayTransactionId: true,
      amount: true,
      status: true,
      rawPayload: true,
      verifiedAt: true,
    },
  });

  const webhookTxs = matchedTxs.filter(isWebhookAutoVerifiedTransaction);
  const webhookPaidAmount = webhookTxs.reduce(
    (sum, tx) => sum + Math.max(0, Math.floor(tx.amount || 0)),
    0
  );
  const remainingAmount = Math.max(0, safeRequired - webhookPaidAmount);
  const webhookPaymentStatus = computePaymentStatus(webhookPaidAmount, safeRequired);
  const isWebhookPaid =
    webhookTxs.length > 0 && (safeRequired > 0 ? webhookPaidAmount >= safeRequired : true);

  const latest = webhookTxs[0] || null;

  return {
    isWebhookPaid,
    webhookPaidAmount,
    remainingAmount,
    webhookPaymentStatus,
    verifiedProvider: latest ? latest.provider : null,
    verifiedTransactionId: latest ? latest.gatewayTransactionId : null,
    verifiedAt: latest ? latest.verifiedAt : null,
    verifiedCount: webhookTxs.length,
  };
}

export interface RecordVerifiedPaymentInput {
  provider: PaymentProvider;
  gatewayTransactionId: string;
  amount: number;
  orderCodeOrId?: string | null;
  transferContent?: string | null;
  rawPayload: unknown;
  paymentMethodOverride?: string;
}

export interface RecordVerifiedPaymentResult {
  success: boolean;
  alreadyProcessed: boolean;
  matched: boolean;
  transactionId: string;
  orderId?: string | null;
  orderCode?: string | null;
  paymentCode?: string | null;
  paymentStatus?: OrderPaymentStatus;
  paidAmount?: number;
  requiredAmount?: number;
}

/**
 * Extracts PlusMoments payment code (PM + 5..8 digits, case-insensitive) from transfer content.
 * Supports both new 6-digit codes (PM839201) and legacy 5-digit codes (PM10234).
 */
export function extractPaymentCodeFromText(text?: string | null): string | null {
  if (!text) return null;
  const normalized = String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
  const match = normalized.match(/\bPM\s*[-]?\s*(\d{5,8})\b/i) || normalized.match(/PM(\d{5,8})/i);
  if (!match) return null;
  return `PM${match[1]}`;
}

export function computePaymentStatus(paidAmount: number, requiredAmount: number): OrderPaymentStatus {
  const safePaid = Math.max(0, Math.floor(paidAmount));
  const safeReq = Math.max(0, Math.floor(requiredAmount));

  if (safePaid <= 0) return 'UNPAID';
  if (safeReq > 0 && safePaid < safeReq) return 'PARTIAL';
  if (safeReq > 0 && safePaid > safeReq) return 'OVERPAID';
  return 'PAID';
}

export function mapProviderToPaymentMethod(provider: PaymentProvider): string {
  switch (provider) {
    case 'SEPAY':
      return 'VIETQR_SEPAY';
    case 'CASSO':
      return 'VIETQR_CASSO';
    case 'PAYOS':
      return 'PAYOS';
    case 'VNPAY':
      return 'VNPAY';
    case 'MOMO':
      return 'MOMO';
    default:
      return 'MANUAL';
  }
}

async function resolveOrderForPayment(
  tx: Prisma.TransactionClient,
  orderCodeOrId?: string | null,
  transferContent?: string | null
) {
  const candidates: string[] = [];

  if (orderCodeOrId && String(orderCodeOrId).trim()) {
    const cleaned = String(orderCodeOrId).trim();
    candidates.push(cleaned);
    const extractedFromId = extractPaymentCodeFromText(cleaned);
    if (extractedFromId && !candidates.includes(extractedFromId)) {
      candidates.push(extractedFromId);
    }
    // PayOS numeric orderCode mapping (e.g. 839201 or 839201123 -> try PM839201)
    if (/^\d{5,12}$/.test(cleaned)) {
      const sixDigit = cleaned.slice(0, 6);
      const fiveDigit = cleaned.slice(0, 5);
      candidates.push(`PM${sixDigit}`, `PM${fiveDigit}`);
    }
  }

  const extractedFromContent = extractPaymentCodeFromText(transferContent);
  if (extractedFromContent && !candidates.includes(extractedFromContent)) {
    candidates.push(extractedFromContent);
  }

  for (const cand of candidates) {
    const upper = cand.toUpperCase();
    const order = await tx.order.findFirst({
      where: {
        OR: [
          { id: cand },
          { paymentCode: upper },
          { orderCode: upper },
        ],
      },
    });
    if (order) return order;
  }

  return null;
}

/**
 * Atomic & Idempotent Payment Ledger Engine.
 * - Guarantees zero double-crediting via unique gatewayTransactionId inside prisma.$transaction.
 * - Accumulates Order.paidAmount and recomputes paymentStatus (PARTIAL / PAID / OVERPAID).
 * - Stores UNMATCHED incoming funds safely so Super Admin can reconcile manually in 1 click.
 */
export async function recordVerifiedPayment(
  input: RecordVerifiedPaymentInput
): Promise<RecordVerifiedPaymentResult> {
  const gatewayTransactionId = String(input.gatewayTransactionId || '').trim();
  if (!gatewayTransactionId) {
    throw new Error('Thiếu mã giao dịch cổng thanh toán (gatewayTransactionId).');
  }

  const amount = Math.max(0, Math.round(Number(input.amount) || 0));
  if (amount <= 0) {
    throw new Error('Số tiền giao dịch phải lớn hơn 0.');
  }

  const transferContent = input.transferContent ? String(input.transferContent).trim().slice(0, 1000) : null;
  const safePayload = (input.rawPayload ?? {}) as Prisma.InputJsonValue;

  type PostCommitNotify = {
    orderCode: string;
    paymentCode: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    packageName: string;
    amountJustPaid: number;
    totalPaidAmount: number;
    requiredAmount: number;
    paymentStatus: OrderPaymentStatus;
    provider: PaymentProvider;
    gatewayTransactionId: string;
    reachedFullDeposit: boolean;
  };

  let postCommitNotify: PostCommitNotify | null = null;

  try {
    const result = await prisma.$transaction(async (tx) => {
      // 1. Idempotency Guard: check existing gatewayTransactionId
      const existing = await tx.paymentTransaction.findUnique({
        where: { gatewayTransactionId },
        include: { order: true },
      });

      if (existing) {
        const reqAmt = existing.order
          ? existing.order.amount > 0
            ? existing.order.amount
            : existing.order.totalEstimatedPrice || 0
          : 0;
        return {
          success: true,
          alreadyProcessed: true,
          matched: Boolean(existing.orderId),
          transactionId: existing.id,
          orderId: existing.orderId,
          orderCode: existing.order?.orderCode || null,
          paymentCode: existing.order?.paymentCode || existing.order?.orderCode || null,
          paymentStatus: (existing.order?.paymentStatus as OrderPaymentStatus) || undefined,
          paidAmount: existing.order?.paidAmount ?? undefined,
          requiredAmount: reqAmt || undefined,
        };
      }

      // 2. Locate matching order by explicit ID/code or regex from transferContent
      const order = await resolveOrderForPayment(tx, input.orderCodeOrId, transferContent);

      // 3. Unmatched transfer: record safely for 1-click Admin manual reconciliation
      if (!order) {
        const createdUnmatched = await tx.paymentTransaction.create({
          data: {
            orderId: null,
            provider: input.provider,
            gatewayTransactionId,
            amount,
            transferContent,
            status: PaymentTxStatus.UNMATCHED,
            rawPayload: safePayload,
            verifiedAt: new Date(),
          },
        });

        return {
          success: true,
          alreadyProcessed: false,
          matched: false,
          transactionId: createdUnmatched.id,
          orderId: null,
          orderCode: null,
          paymentCode: null,
        };
      }

      // 4. Matched transfer: create ledger record + atomically accumulate Order.paidAmount
      const createdTx = await tx.paymentTransaction.create({
        data: {
          orderId: order.id,
          provider: input.provider,
          gatewayTransactionId,
          amount,
          transferContent,
          status: PaymentTxStatus.MATCHED,
          rawPayload: safePayload,
          verifiedAt: new Date(),
        },
      });

      const prevPaid = Math.max(0, order.paidAmount || 0);
      const nextPaidAmount = prevPaid + amount;
      const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
      const nextPaymentStatus = computePaymentStatus(nextPaidAmount, requiredAmount);

      const isNowPaidEnough = nextPaymentStatus === 'PAID' || nextPaymentStatus === 'OVERPAID';
      const wasAlreadyPaidEnough =
        order.paymentStatus === 'PAID' || order.paymentStatus === 'OVERPAID';

      const nextOrderStatus =
        isNowPaidEnough && (order.status === 'PENDING' || order.status === 'FAILED')
          ? 'PAID'
          : order.status;

      const nextPaymentMethod =
        input.paymentMethodOverride || mapProviderToPaymentMethod(input.provider);

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          paidAmount: nextPaidAmount,
          paymentStatus: nextPaymentStatus,
          status: nextOrderStatus,
          paymentMethod: nextPaymentMethod,
          transactionId: gatewayTransactionId,
          paidAt: isNowPaidEnough ? order.paidAt || new Date() : order.paidAt,
        },
      });

      postCommitNotify = {
        orderCode: updatedOrder.orderCode,
        paymentCode: updatedOrder.paymentCode || updatedOrder.orderCode,
        customerName: updatedOrder.customerName,
        customerEmail: updatedOrder.customerEmail,
        customerPhone: updatedOrder.customerPhone,
        packageName: updatedOrder.packageName,
        amountJustPaid: amount,
        totalPaidAmount: nextPaidAmount,
        requiredAmount,
        paymentStatus: nextPaymentStatus,
        provider: input.provider,
        gatewayTransactionId,
        reachedFullDeposit: isNowPaidEnough && !wasAlreadyPaidEnough,
      };

      return {
        success: true,
        alreadyProcessed: false,
        matched: true,
        transactionId: createdTx.id,
        orderId: updatedOrder.id,
        orderCode: updatedOrder.orderCode,
        paymentCode: updatedOrder.paymentCode || updatedOrder.orderCode,
        paymentStatus: nextPaymentStatus,
        paidAmount: nextPaidAmount,
        requiredAmount,
      };
    });

    // 5. Post-commit non-blocking email notifications
    const notifyInfo = postCommitNotify as PostCommitNotify | null;
    if (notifyInfo) {
      const info = notifyInfo;
      const fmtAmount = `${new Intl.NumberFormat('vi-VN').format(info.amountJustPaid)} VNĐ`;
      const fmtTotalPaid = `${new Intl.NumberFormat('vi-VN').format(info.totalPaidAmount)} VNĐ`;
      const statusLabel =
        info.paymentStatus === 'OVERPAID'
          ? 'ĐÃ ĐẶT CỌC ĐỦ (CHUYỂN THỪA)'
          : info.paymentStatus === 'PAID'
            ? 'ĐÃ ĐẶT CỌC ĐỦ'
            : 'ĐÃ NHẬN CỌC MỘT PHẦN';

      if (info.reachedFullDeposit && info.customerEmail && info.customerEmail.includes('@')) {
        sendOrderConfirmationEmail({
          customerEmail: info.customerEmail,
          customerName: info.customerName,
          packageName: info.packageName,
          packagePrice: fmtTotalPaid,
          phone: info.customerPhone,
          orderId: info.orderCode,
          notes: `Hệ thống đã xác nhận thanh toán thành công qua ${info.provider} (${fmtAmount}). Mã giao dịch: ${info.gatewayTransactionId}.`,
        }).catch((err) => {
          console.error('[LEDGER_CUSTOMER_EMAIL_ERR]:', err?.message || err);
        });
      }

      sendAdminBookingNotificationEmail({
        orderId: info.orderCode,
        customerName: info.customerName,
        phone: info.customerPhone,
        customerEmail: info.customerEmail,
        packageName: `${info.packageName} [${statusLabel} • ${info.provider}]`,
        estimatedBudget: `Vừa nhận ${fmtAmount} | Tổng đã nhận: ${fmtTotalPaid}`,
        notes: `Đối soát tự động qua ${info.provider}. Mã thanh toán: ${info.paymentCode} | Mã GD: ${info.gatewayTransactionId}`,
      }).catch((err) => {
        console.error('[LEDGER_ADMIN_EMAIL_ERR]:', err?.message || err);
      });
    }

    return result;
  } catch (err: any) {
    // Handle concurrent race condition where two identical webhooks hit unique constraint simultaneously
    if (err?.code === 'P2002') {
      const existing = await prisma.paymentTransaction.findUnique({
        where: { gatewayTransactionId },
        include: { order: true },
      });
      if (existing) {
        return {
          success: true,
          alreadyProcessed: true,
          matched: Boolean(existing.orderId),
          transactionId: existing.id,
          orderId: existing.orderId,
          orderCode: existing.order?.orderCode || null,
          paymentCode: existing.order?.paymentCode || existing.order?.orderCode || null,
          paymentStatus: (existing.order?.paymentStatus as OrderPaymentStatus) || undefined,
          paidAmount: existing.order?.paidAmount ?? undefined,
        };
      }
    }
    throw err;
  }
}

/**
 * Super Admin 1-Click Manual Reconciliation for UNMATCHED bank transactions.
 */
export async function reconcileUnmatchedTransaction(params: {
  transactionId: string;
  orderCodeOrId: string;
}) {
  const { transactionId, orderCodeOrId } = params;
  const cleanOrderRef = String(orderCodeOrId || '').trim();
  if (!cleanOrderRef) {
    throw new Error('Vui lòng chọn hoặc nhập mã đơn hàng cần gán.');
  }

  type ReconcileNotify = {
    orderCode: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    packageName: string;
    amount: number;
    totalPaid: number;
    gatewayTransactionId: string;
    provider: PaymentProvider;
    reachedFull: boolean;
  };

  let postNotify: ReconcileNotify | null = null;

  const output = await prisma.$transaction(async (tx) => {
    const paymentTx = await tx.paymentTransaction.findUnique({
      where: { id: transactionId },
    });

    if (!paymentTx) {
      throw new Error('Không tìm thấy bản ghi giao dịch trong Sổ cái.');
    }

    if (paymentTx.status === 'MATCHED' || paymentTx.orderId) {
      throw new Error('Giao dịch này đã được đối soát gán vào đơn hàng trước đó.');
    }

    const upper = cleanOrderRef.toUpperCase();
    const order = await tx.order.findFirst({
      where: {
        OR: [{ id: cleanOrderRef }, { orderCode: upper }, { paymentCode: upper }],
      },
    });

    if (!order) {
      throw new Error(`Không tìm thấy đơn hàng "${cleanOrderRef}" trên hệ thống.`);
    }

    const existingPayload =
      paymentTx.rawPayload && typeof paymentTx.rawPayload === 'object' && !Array.isArray(paymentTx.rawPayload)
        ? (paymentTx.rawPayload as Record<string, unknown>)
        : {};

    const updatedTx = await tx.paymentTransaction.update({
      where: { id: paymentTx.id },
      data: {
        orderId: order.id,
        status: PaymentTxStatus.MATCHED,
        verifiedAt: new Date(),
        rawPayload: {
          ...existingPayload,
          _reconciledByAdmin: true,
          _reconciledAt: new Date().toISOString(),
        } as Prisma.InputJsonValue,
      },
    });

    const nextPaidAmount = Math.max(0, order.paidAmount || 0) + paymentTx.amount;
    const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;
    const nextPaymentStatus = computePaymentStatus(nextPaidAmount, requiredAmount);
    const isNowPaidEnough = nextPaymentStatus === 'PAID' || nextPaymentStatus === 'OVERPAID';
    const wasAlreadyPaidEnough =
      order.paymentStatus === 'PAID' || order.paymentStatus === 'OVERPAID';

    const nextOrderStatus =
      isNowPaidEnough && (order.status === 'PENDING' || order.status === 'FAILED')
        ? 'PAID'
        : order.status;

    const updatedOrder = await tx.order.update({
      where: { id: order.id },
      data: {
        paidAmount: nextPaidAmount,
        paymentStatus: nextPaymentStatus,
        status: nextOrderStatus,
        paymentMethod: mapProviderToPaymentMethod(paymentTx.provider),
        transactionId: paymentTx.gatewayTransactionId,
        paidAt: isNowPaidEnough ? order.paidAt || new Date() : order.paidAt,
      },
    });

    postNotify = {
      orderCode: updatedOrder.orderCode,
      customerName: updatedOrder.customerName,
      customerEmail: updatedOrder.customerEmail,
      customerPhone: updatedOrder.customerPhone,
      packageName: updatedOrder.packageName,
      amount: paymentTx.amount,
      totalPaid: nextPaidAmount,
      gatewayTransactionId: paymentTx.gatewayTransactionId,
      provider: paymentTx.provider,
      reachedFull: isNowPaidEnough && !wasAlreadyPaidEnough,
    };

    return { transaction: updatedTx, order: updatedOrder };
  });

  const reconcileInfo = postNotify as ReconcileNotify | null;
  if (reconcileInfo) {
    const info = reconcileInfo;
    if (info.reachedFull && info.customerEmail && info.customerEmail.includes('@')) {
      sendOrderConfirmationEmail({
        customerEmail: info.customerEmail,
        customerName: info.customerName,
        packageName: info.packageName,
        packagePrice: `${new Intl.NumberFormat('vi-VN').format(info.totalPaid)} VNĐ`,
        phone: info.customerPhone,
        orderId: info.orderCode,
        notes: `Đơn hàng đã được xác nhận đặt cọc thành công sau khi đối soát giao dịch ${info.gatewayTransactionId}.`,
      }).catch(() => {});
    }
  }

  return output;
}
