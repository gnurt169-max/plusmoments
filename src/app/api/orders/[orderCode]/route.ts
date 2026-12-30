import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSystemSettings } from '@/lib/settings';
import { getPublicPaymentOptions } from '@/lib/payments/config';
import { getWebhookVerifiedOrderPayment } from '@/lib/payments/ledger';
import { getCustomerSession } from '@/lib/customer-auth';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface Props {
  params: { orderCode: string };
}

function maskEmail(email: string): string {
  const [user, domain] = email.split('@');
  if (!user || !domain) return '***';
  const visible = user.slice(0, 2);
  return `${visible}***@${domain}`;
}

function maskPhone(phone: string): string {
  if (phone.length < 6) return '***';
  return `${phone.slice(0, 3)}****${phone.slice(-3)}`;
}

export async function GET(_request: Request, { params }: Props) {
  try {
    const { orderCode } = params;

    if (!orderCode) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã đơn hàng.' },
        { status: 400 }
      );
    }

    const [order, customerSession, adminSession] = await Promise.all([
      prisma.order.findFirst({
        where: {
          OR: [
            { orderCode: orderCode.toUpperCase() },
            { paymentCode: orderCode.toUpperCase() },
            { id: orderCode },
          ],
        },
        select: {
          id: true,
          orderCode: true,
          paymentCode: true,
          customerId: true,
          customerName: true,
          customerEmail: true,
          customerPhone: true,
          weddingDate: true,
          packageName: true,
          amount: true,
          paidAmount: true,
          basePrice: true,
          totalEstimatedPrice: true,
          voucherCode: true,
          discountAmount: true,
          shippingProvince: true,
          shippingDistrict: true,
          shippingAddress: true,
          shippingFee: true,
          deliveryStatus: true,
          selectedAddons: true,
          items: true,
          notes: true,
          status: true,
          paymentStatus: true,
          paymentMethod: true,
          paidAt: true,
          transactionId: true,
          createdAt: true,
        },
      }),
      getCustomerSession(),
      getAdminSession(),
    ]);

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy thông tin đơn hàng.' },
        { status: 404 }
      );
    }

    // IDOR Protection: if order belongs to a registered customer and another logged-in customer tries to access it, block with 403
    if (
      !adminSession &&
      order.customerId &&
      customerSession &&
      customerSession.customerId !== order.customerId
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Bạn không có quyền truy cập chi tiết đơn hàng của khách hàng khác (403 Forbidden).',
        },
        { status: 403 }
      );
    }

    const isAuthorizedOwner =
      Boolean(adminSession) ||
      (Boolean(customerSession) &&
        (!order.customerId || order.customerId === customerSession?.customerId));

    const safeOrder = isAuthorizedOwner
      ? order
      : {
          ...order,
          customerEmail: maskEmail(order.customerEmail),
          customerPhone: maskPhone(order.customerPhone),
          shippingAddress: order.shippingAddress ? 'Đã ẩn địa chỉ chi tiết (bảo vệ quyền riêng tư)' : null,
        };

    const requiredAmount = order.amount > 0 ? order.amount : order.totalEstimatedPrice || 0;

    const [settings, paymentMethods, webhookVerification] = await Promise.all([
      getSystemSettings().catch(() => null),
      getPublicPaymentOptions().catch(() => null),
      getWebhookVerifiedOrderPayment(order.id, requiredAmount),
    ]);

    const bank = {
      bankBin: settings?.bankBin || '970422',
      bankShortName: settings?.bankShortName || 'MBBank',
      bankAccountNumber: settings?.bankAccountNumber || '',
      bankAccountName: settings?.bankAccountName || '',
    };

    const tracking = {
      googleAdsId: settings?.googleAdsId || '',
      googleAdsPurchaseLabel:
        settings?.googleAdsPurchaseLabel || settings?.googleAdsConversionLabel || '',
    };

    return NextResponse.json({
      success: true,
      order: {
        ...safeOrder,
        paymentCode: safeOrder.paymentCode || safeOrder.orderCode,
      },
      bank,
      paymentMethods,
      tracking,
      webhookVerification,
    });
  } catch (error: any) {
    console.error('[GET_ORDER_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Lỗi lấy thông tin đơn hàng.' },
      { status: 500 }
    );
  }
}
