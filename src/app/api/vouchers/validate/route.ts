import { NextResponse } from 'next/server';
import { z } from 'zod';
import { validateVoucherCode } from '@/lib/voucher';

export const dynamic = 'force-dynamic';

const validateSchema = z.object({
  code: z.string().min(1).max(40),
  subtotal: z.number().min(0),
  categories: z.array(z.string()).optional(),
});

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = validateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { valid: false, error: 'Dữ liệu kiểm tra mã giảm giá không hợp lệ.' },
        { status: 400 }
      );
    }

    const result = await validateVoucherCode(parsed.data);
    return NextResponse.json(result, { status: result.valid ? 200 : 400 });
  } catch (error: any) {
    console.error('[POST /api/vouchers/validate ERROR]:', error);
    return NextResponse.json(
      { valid: false, error: 'Không thể kiểm tra mã giảm giá lúc này.' },
      { status: 500 }
    );
  }
}
