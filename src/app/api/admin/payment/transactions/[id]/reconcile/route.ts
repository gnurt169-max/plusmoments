import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AdminRole } from '@prisma/client';
import { assertRole, getAdminSession } from '@/lib/auth';
import { reconcileUnmatchedTransaction } from '@/lib/payments/ledger';

export const dynamic = 'force-dynamic';

const reconcileSchema = z.object({
  orderCodeOrId: z.string().min(2).max(80),
});

interface Props {
  params: { id: string };
}

/**
 * Super Admin Exclusive: Assign an UNMATCHED bank transaction to an Order atomically in 1 click.
 */
export async function POST(request: Request, { params }: Props) {
  try {
    const session = await getAdminSession();
    const authCheck = assertRole(session, [AdminRole.SUPER_ADMIN]);
    if (!authCheck.authorized) return authCheck.response;

    const json = await request.json();
    const parsed = reconcileSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng chọn hoặc nhập mã đơn hàng hợp lệ.' },
        { status: 400 }
      );
    }

    const result = await reconcileUnmatchedTransaction({
      transactionId: params.id,
      orderCodeOrId: parsed.data.orderCodeOrId,
    });

    return NextResponse.json({
      success: true,
      message: `Đã gán giao dịch vào đơn #${result.order.orderCode} thành công! Trạng thái: ${result.order.paymentStatus}.`,
      transaction: result.transaction,
      order: {
        id: result.order.id,
        orderCode: result.order.orderCode,
        paymentCode: result.order.paymentCode,
        paidAmount: result.order.paidAmount,
        amount: result.order.amount,
        paymentStatus: result.order.paymentStatus,
        status: result.order.status,
      },
    });
  } catch (error: any) {
    console.error('[POST /api/admin/payment/transactions/[id]/reconcile ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Không thể đối soát giao dịch.' },
      { status: 400 }
    );
  }
}
