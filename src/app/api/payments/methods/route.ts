import { NextResponse } from 'next/server';
import { getPublicPaymentOptions } from '@/lib/payments/config';

export const dynamic = 'force-dynamic';

/**
 * Public non-secret endpoint returning currently enabled payment methods
 * for Checkout & Order Payment pages.
 */
export async function GET() {
  try {
    const methods = await getPublicPaymentOptions();
    return NextResponse.json({
      success: true,
      methods,
    });
  } catch (error: any) {
    console.error('[GET /api/payments/methods ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải danh sách phương thức thanh toán.' },
      { status: 500 }
    );
  }
}
