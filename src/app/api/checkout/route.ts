import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCustomerSession } from '@/lib/customer-auth';
import {
  isValidEmailAddress,
  sendAdminBookingNotificationEmail,
  sendOrderConfirmationEmail,
} from '@/lib/mail';

export const dynamic = 'force-dynamic';

interface CheckoutItemInput {
  id: string;
  type: 'PACKAGE' | 'ADDON' | 'INVITATION';
  name: string;
  slug?: string;
  price?: number;
  quantity?: number;
  coverImage?: string;
}

const VOUCHER_RULES: Record<string, { type: 'PERCENT' | 'FIXED'; value: number; label: string }> = {
  ATELIER5: { type: 'PERCENT', value: 5, label: 'Ưu đãi thành viên Atelier 5%' },
  VIP10: { type: 'PERCENT', value: 10, label: 'Ưu đãi đặt sớm 10%' },
};

function generateOrderCode(): string {
  const rand = Math.floor(10000 + Math.random() * 90000);
  return `PM${rand}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const customerName = String(body.customerName || body.fullName || '').trim();
    const customerEmail = String(body.customerEmail || body.email || '').trim().toLowerCase();
    const customerPhone = String(body.customerPhone || body.phone || '').replace(/[^0-9+]/g, '').trim();
    const weddingDate = body.weddingDate ? String(body.weddingDate).trim() : null;
    const notes = body.notes ? String(body.notes).trim() : null;
    const rawVoucher = body.voucherCode ? String(body.voucherCode).trim().toUpperCase() : '';
    const paymentMethod = String(body.paymentMethod || 'VIETQR').trim().toUpperCase();
    const rawItems: CheckoutItemInput[] = Array.isArray(body.items) ? body.items : [];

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
    if (rawItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Giỏ dịch vụ đang trống. Vui lòng chọn ít nhất 1 gói dịch vụ.' },
        { status: 400 }
      );
    }

    // Re-verify real prices from PostgreSQL so totals are server-authoritative
    const packageIds = rawItems.filter((i) => i.type === 'PACKAGE').map((i) => i.id);
    const addonIds = rawItems.filter((i) => i.type === 'ADDON').map((i) => i.id);

    const [dbPackages, dbAddons, session] = await Promise.all([
      packageIds.length > 0
        ? prisma.servicePackage.findMany({
            where: { id: { in: packageIds } },
            select: { id: true, name: true, slug: true, price: true, coverImage: true },
          })
        : Promise.resolve([]),
      addonIds.length > 0
        ? prisma.packageAddon.findMany({
            where: { id: { in: addonIds } },
            select: { id: true, name: true, price: true, unit: true },
          })
        : Promise.resolve([]),
      getCustomerSession(),
    ]);

    const pkgMap = new Map(dbPackages.map((p) => [p.id, p]));
    const addonMap = new Map(dbAddons.map((a) => [a.id, a]));

    const normalizedItems = rawItems.map((item) => {
      const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
      if (item.type === 'PACKAGE' && pkgMap.has(item.id)) {
        const dbPkg = pkgMap.get(item.id)!;
        return {
          id: dbPkg.id,
          type: 'PACKAGE' as const,
          name: dbPkg.name,
          slug: dbPkg.slug,
          price: Number(dbPkg.price || 0),
          quantity: qty,
          coverImage: dbPkg.coverImage || item.coverImage || '',
        };
      }
      if (item.type === 'ADDON' && addonMap.has(item.id)) {
        const dbAddon = addonMap.get(item.id)!;
        return {
          id: dbAddon.id,
          type: 'ADDON' as const,
          name: dbAddon.name,
          slug: '',
          price: Number(dbAddon.price || 0),
          quantity: qty,
          coverImage: '',
        };
      }
      return {
        id: item.id,
        type: item.type || ('PACKAGE' as const),
        name: String(item.name || 'Dịch vụ cưới PlusMoments').trim(),
        slug: item.slug || '',
        price: Math.max(0, Math.floor(Number(item.price) || 0)),
        quantity: qty,
        coverImage: item.coverImage || '',
      };
    });

    const subtotal = normalizedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

    let discountAmount = 0;
    let appliedVoucher: string | null = null;
    if (rawVoucher && VOUCHER_RULES[rawVoucher]) {
      const rule = VOUCHER_RULES[rawVoucher];
      appliedVoucher = rawVoucher;
      discountAmount =
        rule.type === 'PERCENT'
          ? Math.round((subtotal * rule.value) / 100)
          : Math.min(subtotal, rule.value);
    }

    const totalEstimatedPrice = Math.max(0, subtotal - discountAmount);
    // Deposit amount: 30% of total (minimum 1,000,000 VND if total > 0, or 0 for bespoke consultation orders)
    const depositAmount =
      totalEstimatedPrice > 0
        ? Math.min(totalEstimatedPrice, Math.max(1_000_000, Math.round(totalEstimatedPrice * 0.3)))
        : 0;

    const primaryPkg = normalizedItems.find((i) => i.type === 'PACKAGE') || normalizedItems[0];
    const summaryName =
      normalizedItems.length === 1
        ? primaryPkg.name
        : `${primaryPkg.name} (+${normalizedItems.length - 1} dịch vụ)`;

    const orderCode = generateOrderCode();
    const order = await prisma.order.create({
      data: {
        orderCode,
        customerId: session?.customerId || null,
        customerName,
        customerEmail,
        customerPhone,
        weddingDate,
        packageId: primaryPkg.type === 'PACKAGE' && pkgMap.has(primaryPkg.id) ? primaryPkg.id : null,
        packageName: summaryName,
        amount: depositAmount,
        basePrice: subtotal,
        totalEstimatedPrice,
        voucherCode: appliedVoucher,
        discountAmount,
        status: 'PENDING',
        paymentMethod,
        notes,
        items: normalizedItems as any,
        selectedAddons: normalizedItems.filter((i) => i.type === 'ADDON') as any,
      },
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
          status: order.status,
          amount: order.amount,
          totalEstimatedPrice: order.totalEstimatedPrice,
          discountAmount: order.discountAmount,
          voucherCode: order.voucherCode,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[POST /api/checkout ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể khởi tạo đơn đặt dịch vụ lúc này.' },
      { status: 500 }
    );
  }
}
