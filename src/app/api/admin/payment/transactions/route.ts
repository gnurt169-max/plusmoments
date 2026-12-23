import { NextResponse } from 'next/server';
import { AdminRole, PaymentTxStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertRole, getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/**
 * Super Admin Exclusive: Fetch PaymentTransaction ledger & open orders for 1-click manual reconciliation.
 */
export async function GET(request: Request) {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(request.url);
    const statusParam = (searchParams.get('status') || 'ALL').toUpperCase();
    const q = (searchParams.get('q') || '').trim();

    const where: any = {};
    if (['MATCHED', 'UNMATCHED', 'FAILED'].includes(statusParam)) {
      where.status = statusParam as PaymentTxStatus;
    }
    if (q) {
      where.OR = [
        { gatewayTransactionId: { contains: q, mode: 'insensitive' } },
        { transferContent: { contains: q, mode: 'insensitive' } },
        { order: { orderCode: { contains: q, mode: 'insensitive' } } },
        { order: { paymentCode: { contains: q, mode: 'insensitive' } } },
        { order: { customerName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [transactions, counts, openOrders] = await Promise.all([
      prisma.paymentTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              paymentCode: true,
              customerName: true,
              customerPhone: true,
              packageName: true,
              amount: true,
              paidAmount: true,
              paymentStatus: true,
              status: true,
            },
          },
        },
      }),
      prisma.paymentTransaction.groupBy({
        by: ['status'],
        _count: { _all: true },
        _sum: { amount: true },
      }),
      prisma.order.findMany({
        where: {
          paymentStatus: { in: ['UNPAID', 'PARTIAL', 'PENDING'] },
          status: { notIn: ['CANCELLED'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          orderCode: true,
          paymentCode: true,
          customerName: true,
          customerPhone: true,
          packageName: true,
          amount: true,
          paidAmount: true,
          paymentStatus: true,
          createdAt: true,
        },
      }),
    ]);

    const summary = {
      total: 0,
      matched: 0,
      unmatched: 0,
      failed: 0,
      matchedAmount: 0,
      unmatchedAmount: 0,
    };

    for (const c of counts) {
      summary.total += c._count._all;
      if (c.status === 'MATCHED') {
        summary.matched = c._count._all;
        summary.matchedAmount = c._sum.amount || 0;
      } else if (c.status === 'UNMATCHED') {
        summary.unmatched = c._count._all;
        summary.unmatchedAmount = c._sum.amount || 0;
      } else if (c.status === 'FAILED') {
        summary.failed = c._count._all;
      }
    }

    return NextResponse.json({
      success: true,
      summary,
      transactions,
      openOrders,
    });
  } catch (error: any) {
    console.error('[GET /api/admin/payment/transactions ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải Sổ cái biến động giao dịch.' },
      { status: 500 }
    );
  }
}
