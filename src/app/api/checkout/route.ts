import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getCustomerSession } from '@/lib/customer-auth';
import { validateVoucherCode } from '@/lib/voucher';
import { calculateShippingFee } from '@/lib/shipping';
import { sanitizePlainText, verifySameOrigin } from '@/lib/security';
import {
  isValidEmailAddress,
  sendAdminBookingNotificationEmail,
  sendOrderConfirmationEmail,
} from '@/lib/mail';
import {
  generateUniquePaymentCode,
  getPaymentGatewayConfig,
} from '@/lib/payments/config';
import {
  WeddingDateValidationError,
  WeddingSlotConflictError,
  assertWeddingDateSlotAvailable,
} from '@/lib/wedding-calendar-server';

export const dynamic = 'force-dynamic';

const checkoutItemSchema = z.object({
  id: z.string().min(1).max(120),
  type: z.enum(['PACKAGE', 'ADDON', 'INVITATION']).default('PACKAGE'),
  name: z.string().min(1).max(200),
  slug: z.string().max(200).optional(),
  price: z.number().min(0).optional(),
  quantity: z.number().int().min(1).max(20).optional().default(1),
  coverImage: z.string().max(600).optional(),
});

const checkoutBodySchema = z.object({
  customerName: z.string().min(2).max(120).optional(),
  fullName: z.string().min(2).max(120).optional(),
  customerEmail: z.string().max(160).optional(),
  email: z.string().max(160).optional(),
  customerPhone: z.string().max(30).optional(),
  phone: z.string().max(30).optional(),
  weddingDate: z.string().max(40).optional().nullable(),
  notes: z.string().max(1500).optional().nullable(),
  voucherCode: z.string().max(40).optional().nullable(),
  paymentMethod: z
    .enum([
      'VIETQR_SEPAY',
      'VIETQR_CASSO',
      'PAYOS',
      'VNPAY',
      'MOMO',
      'MANUAL',
      'STUDIO_DIRECT',
      'VIETQR',
      'VNPAY_SANDBOX',
      'MOMO_SANDBOX',
    ])
    .optional()
    .default('VIETQR_SEPAY'),
  shippingProvince: z.string().max(160).optional().nullable(),
  shippingDistrict: z.string().max(160).optional().nullable(),
  shippingAddress: z.string().max(300).optional().nullable(),
  items: z.array(checkoutItemSchema).min(1),
});

class VoucherLimitExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VoucherLimitExceededError';
  }
}

export async function POST(request: Request) {
  try {
    const csrf = verifySameOrigin(request);
    if (!csrf.ok) return csrf.response;

    const rawJson = await request.json();
    const parsed = checkoutBodySchema.safeParse(rawJson);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Thông tin đặt dịch vụ chưa hợp lệ. Vui lòng kiểm tra lại.',
        },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const customerName = sanitizePlainText(body.customerName || body.fullName || '', 120);
    const customerEmail = String(body.customerEmail || body.email || '').trim().toLowerCase();
    const customerPhone = String(body.customerPhone || body.phone || '')
      .replace(/[^0-9+]/g, '')
      .trim();
    const weddingDate = body.weddingDate ? sanitizePlainText(body.weddingDate, 40) : null;
    const notes = body.notes ? sanitizePlainText(body.notes, 1500) : null;
    const rawVoucher = body.voucherCode ? String(body.voucherCode).trim().toUpperCase() : '';
    const paymentMethod = body.paymentMethod;
    const shippingProvince = body.shippingProvince
      ? sanitizePlainText(body.shippingProvince, 160)
      : 'TP. Hồ Chí Minh (Nội thành)';
    const shippingDistrict = body.shippingDistrict
      ? sanitizePlainText(body.shippingDistrict, 160)
      : null;
    const shippingAddress = body.shippingAddress
      ? sanitizePlainText(body.shippingAddress, 300)
      : null;

    if (customerName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập họ tên đầy đủ.' },
        { status: 400 }
      );
    }
    if (!isValidEmailAddress(customerEmail)) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập địa chỉ email hợp lệ để nhận xác nhận đơn.' },
        { status: 400 }
      );
    }
    if (customerPhone.length < 9 || customerPhone.length > 15) {
      return NextResponse.json(
        { success: false, error: 'Số điện thoại không hợp lệ.' },
        { status: 400 }
      );
    }

    // Re-verify real prices from PostgreSQL so totals are 100% server-authoritative
    const packageIds = body.items.filter((i) => i.type === 'PACKAGE').map((i) => i.id);
    const addonIds = body.items.filter((i) => i.type === 'ADDON').map((i) => i.id);

    const [dbPackages, dbAddons, session] = await Promise.all([
      packageIds.length > 0
        ? prisma.servicePackage.findMany({
            where: { id: { in: packageIds } },
            select: {
              id: true,
              name: true,
              slug: true,
              category: true,
              price: true,
              coverImage: true,
            },
          })
        : Promise.resolve([]),
      addonIds.length > 0
        ? prisma.packageAddon.findMany({
            where: { id: { in: addonIds }, isActive: true },
            select: { id: true, name: true, price: true, unit: true },
          })
        : Promise.resolve([]),
      getCustomerSession(),
    ]);

    const pkgMap = new Map(dbPackages.map((p) => [p.id, p]));
    const addonMap = new Map(dbAddons.map((a) => [a.id, a]));

    // Strictly reject any unknown / spoofed item IDs — NEVER trust client-supplied prices
    const unknownItems = body.items.filter((item) => {
      if (item.type === 'PACKAGE') return !pkgMap.has(item.id);
      if (item.type === 'ADDON') return !addonMap.has(item.id);
      return true;
    });
    if (unknownItems.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Một hoặc nhiều dịch vụ trong giỏ hàng không tồn tại hoặc đã ngừng cung cấp. Vui lòng tải lại trang và chọn lại.',
        },
        { status: 400 }
      );
    }

    const normalizedItems = body.items.map((item) => {
      const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
      if (item.type === 'PACKAGE') {
        const dbPkg = pkgMap.get(item.id)!;
        return {
          id: dbPkg.id,
          type: 'PACKAGE' as const,
          name: dbPkg.name,
          slug: dbPkg.slug,
          category: dbPkg.category,
          price: Number(dbPkg.price || 0),
          quantity: qty,
          coverImage: dbPkg.coverImage || '',
        };
      }
      const dbAddon = addonMap.get(item.id)!;
      return {
        id: dbAddon.id,
        type: 'ADDON' as const,
        name: dbAddon.name,
        slug: '',
        category: 'ADDON',
        price: Number(dbAddon.price || 0),
        quantity: qty,
        coverImage: '',
      };
    });

    const subtotal = normalizedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const categories = normalizedItems.map((i) => i.category).filter(Boolean);

    // Server-side Shipping / Travel Surcharge calculation
    const { fee: shippingFee } = calculateShippingFee(shippingProvince);

    // Server-side DB Voucher validation
    let discountAmount = 0;
    let appliedVoucherCode: string | null = null;
    let appliedVoucherId: string | null = null;
    let appliedVoucherUsageLimit = 0;

    if (rawVoucher) {
      const voucherCheck = await validateVoucherCode({
        code: rawVoucher,
        subtotal,
        categories,
      });
      if (!voucherCheck.valid) {
        return NextResponse.json(
          { success: false, error: voucherCheck.error || 'Mã giảm giá không hợp lệ.' },
          { status: 400 }
        );
      }
      discountAmount = voucherCheck.discountAmount;
      appliedVoucherCode = voucherCheck.voucher?.code || rawVoucher;
      appliedVoucherId = voucherCheck.voucher?.id || null;
      if (appliedVoucherId) {
        const vMeta = await prisma.voucher.findUnique({
          where: { id: appliedVoucherId },
          select: { usageLimit: true },
        });
        appliedVoucherUsageLimit = vMeta?.usageLimit ?? 0;
      }
    }

    const totalEstimatedPrice = Math.max(0, subtotal - discountAmount + shippingFee);
    // Deposit amount: 30% of total (min 1,000,000 VND when total > 0)
    const depositAmount =
      totalEstimatedPrice > 0
        ? Math.min(totalEstimatedPrice, Math.max(1_000_000, Math.round(totalEstimatedPrice * 0.3)))
        : 0;

    const primaryPkg = normalizedItems.find((i) => i.type === 'PACKAGE') || normalizedItems[0];
    const summaryName =
      normalizedItems.length === 1
        ? primaryPkg.name
        : `${primaryPkg.name} (+${normalizedItems.length - 1} dịch vụ)`;

    const orderCode = await generateUniquePaymentCode();
    const paymentCode = orderCode;
    const gwConfig = await getPaymentGatewayConfig().catch(() => null);
    const resolvedPaymentMethod =
      paymentMethod === 'VIETQR'
        ? gwConfig?.vietqrProvider === 'PAYOS'
          ? 'PAYOS'
          : gwConfig?.vietqrProvider === 'CASSO'
            ? 'VIETQR_CASSO'
            : 'VIETQR_SEPAY'
        : paymentMethod === 'STUDIO_DIRECT'
          ? 'MANUAL'
          : paymentMethod;

    const order = await prisma.$transaction(async (tx) => {
      if (weddingDate) {
        await assertWeddingDateSlotAvailable(tx, weddingDate);
      }

      if (appliedVoucherId) {
        const nowTx = new Date();
        // Atomic conditional increment prevents concurrent race conditions from exceeding usageLimit
        const updated = await tx.voucher.updateMany({
          where: {
            id: appliedVoucherId,
            isActive: true,
            startDate: { lte: nowTx },
            endDate: { gte: nowTx },
            ...(appliedVoucherUsageLimit > 0
              ? { usedCount: { lt: appliedVoucherUsageLimit } }
              : {}),
          },
          data: { usedCount: { increment: 1 } },
        });
        if (updated.count === 0) {
          throw new VoucherLimitExceededError(
            `Mã giảm giá "${appliedVoucherCode}" vừa hết lượt sử dụng hoặc đã hết hiệu lực. Vui lòng thử mã khác.`
          );
        }
      }

      return tx.order.create({
        data: {
          orderCode,
          paymentCode,
          customerId: session?.customerId || null,
          customerName,
          customerEmail,
          customerPhone,
          weddingDate,
          packageId:
            primaryPkg.type === 'PACKAGE' && pkgMap.has(primaryPkg.id)
              ? primaryPkg.id
              : null,
          packageName: summaryName,
          amount: depositAmount,
          paidAmount: 0,
          basePrice: subtotal,
          totalEstimatedPrice,
          voucherId: appliedVoucherId,
          voucherCode: appliedVoucherCode,
          discountAmount,
          shippingProvince,
          shippingDistrict,
          shippingAddress,
          shippingFee,
          deliveryStatus: 'PREPARING',
          status: 'PENDING',
          paymentStatus: 'UNPAID',
          paymentMethod: resolvedPaymentMethod,
          notes,
          items: normalizedItems as any,
          selectedAddons: normalizedItems.filter((i) => i.type === 'ADDON') as any,
        },
      });
    });

    const formattedPrice =
      totalEstimatedPrice > 0
        ? `${new Intl.NumberFormat('vi-VN').format(totalEstimatedPrice)}đ`
        : 'Báo giá thiết kế riêng (Bespoke)';

    await Promise.allSettled([
      sendOrderConfirmationEmail({
        customerEmail,
        customerName,
        phone: customerPhone,
        orderId: order.orderCode,
        packageName: summaryName,
        packagePrice: formattedPrice,
        bookingDate: weddingDate || 'Đang trao đổi',
        notes: notes || undefined,
      }),
      sendAdminBookingNotificationEmail({
        orderId: order.orderCode,
        customerName,
        phone: customerPhone,
        customerEmail,
        packageName: summaryName,
        weddingDate,
        estimatedBudget: formattedPrice,
        notes,
      }),
    ]);

    return NextResponse.json(
      {
        success: true,
        order: {
          id: order.id,
          orderCode: order.orderCode,
          paymentCode: order.paymentCode || order.orderCode,
          status: order.status,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          amount: order.amount,
          paidAmount: order.paidAmount,
          shippingFee: order.shippingFee,
          totalEstimatedPrice: order.totalEstimatedPrice,
          discountAmount: order.discountAmount,
          voucherCode: order.voucherCode,
          deliveryStatus: order.deliveryStatus,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error instanceof VoucherLimitExceededError) {
      return NextResponse.json(
        { success: false, error: error.message, code: 'VOUCHER_LIMIT_EXCEEDED' },
        { status: 409 }
      );
    }
    if (error instanceof WeddingDateValidationError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: 'INVALID_WEDDING_DATE',
        },
        { status: 400 }
      );
    }
    if (error instanceof WeddingSlotConflictError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code,
          holdExpiresAt: error.holdExpiresAt,
        },
        { status: 409 }
      );
    }
    console.error('[POST /api/checkout ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể khởi tạo đơn đặt dịch vụ lúc này.' },
      { status: 500 }
    );
  }
}
