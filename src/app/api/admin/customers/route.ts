import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';

export const dynamic = 'force-dynamic';

const PAID_STATUSES = new Set(['PAID', 'IN_PROGRESS', 'COMPLETED']);

/**
 * GET /api/admin/customers
 * Lists registered e-commerce customers (Customer model) with order & spend metrics.
 * Protected by RBAC ADMIN_ONLY.
 */
export async function GET(request: Request) {
  try {
    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();

    const whereClause = search
      ? {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
            { phone: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const customers = await prisma.customer.findMany({
      where: whereClause,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        weddingDate: true,
        address: true,
        createdAt: true,
        orders: {
          select: {
            id: true,
            orderCode: true,
            status: true,
            totalEstimatedPrice: true,
            paidAmount: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        _count: {
          select: {
            orders: true,
            reviews: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    const formatted = customers.map((c) => {
      const paidOrders = c.orders.filter((o) => PAID_STATUSES.has(o.status));
      const totalPaidSpend = paidOrders.reduce(
        (sum, o) => sum + Number(o.totalEstimatedPrice || 0),
        0
      );
      return {
        id: c.id,
        fullName: c.fullName,
        email: c.email,
        phone: c.phone,
        weddingDate: c.weddingDate,
        address: c.address,
        createdAt: c.createdAt.toISOString(),
        ordersCount: c._count.orders,
        paidOrdersCount: paidOrders.length,
        totalPaidSpend,
        reviewsCount: c._count.reviews,
        latestOrderCode: c.orders[0]?.orderCode || null,
      };
    });

    const summary = {
      totalCustomers: formatted.length,
      payingCustomers: formatted.filter((c) => c.paidOrdersCount > 0).length,
      totalMemberRevenue: formatted.reduce((s, c) => s + c.totalPaidSpend, 0),
    };

    return NextResponse.json({
      success: true,
      customers: formatted,
      summary,
    });
  } catch (error) {
    console.error('[GET /api/admin/customers ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải danh sách khách hàng.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/customers?id=<customerId>
 * Removes a registered customer account (associated Orders keep customerId=null via SetNull).
 */
export async function DELETE(request: Request) {
  try {
    const csrf = verifySameOrigin(request);
    if (!csrf.ok) return csrf.response;

    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = (searchParams.get('id') || '').trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Thiếu mã khách hàng cần xóa.' },
        { status: 400 }
      );
    }

    await prisma.customer.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy tài khoản khách hàng.' },
        { status: 404 }
      );
    }
    console.error('[DELETE /api/admin/customers ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể xóa tài khoản khách hàng.' },
      { status: 500 }
    );
  }
}
