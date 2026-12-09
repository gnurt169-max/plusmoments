import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const voucherCreateSchema = z.object({
  code: z.string().min(3).max(32),
  description: z.string().max(255).optional().nullable(),
  discountType: z.enum(['PERCENT', 'FIXED']).default('PERCENT'),
  discountValue: z.number().int().min(1),
  minOrderAmount: z.number().int().min(0).default(0),
  maxDiscountAmount: z.number().int().min(0).optional().nullable(),
  startDate: z.string(),
  endDate: z.string(),
  usageLimit: z.number().int().min(1).default(100),
  applicableTo: z.string().max(60).optional().default('ALL'),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requirePermission('PACKAGES');
  if (!auth.authorized) return auth.response;

  const vouchers = await prisma.voucher.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return NextResponse.json({ success: true, vouchers });
}

export async function POST(request: Request) {
  const auth = await requirePermission('PACKAGES');
  if (!auth.authorized) return auth.response;

  try {
    const json = await request.json();
    const parsed = voucherCreateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Thông tin mã giảm giá không hợp lệ.' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const code = data.code.trim().toUpperCase().replace(/\s+/g, '');
    if (data.discountType === 'PERCENT' && data.discountValue > 80) {
      return NextResponse.json(
        { success: false, error: 'Mức giảm phần trăm tối đa là 80%.' },
        { status: 400 }
      );
    }

    const voucher = await prisma.voucher.create({
      data: {
        code,
        description: data.description || null,
        discountType: data.discountType,
        discountValue: data.discountValue,
        minOrderAmount: data.minOrderAmount,
        maxDiscountAmount: data.maxDiscountAmount || null,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        usageLimit: data.usageLimit,
        applicableTo: data.applicableTo || 'ALL',
        isActive: data.isActive,
      },
    });

    return NextResponse.json({ success: true, voucher }, { status: 201 });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { success: false, error: 'Mã giảm giá này đã tồn tại.' },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Không thể tạo mã giảm giá.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requirePermission('PACKAGES');
  if (!auth.authorized) return auth.response;

  try {
    const body = await request.json();
    const id = String(body.id || '');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Thiếu ID voucher.' }, { status: 400 });
    }

    const updateData: any = {};
    if (typeof body.isActive === 'boolean') updateData.isActive = body.isActive;
    if (typeof body.usageLimit === 'number') updateData.usageLimit = Math.max(1, body.usageLimit);
    if (typeof body.discountValue === 'number') updateData.discountValue = Math.max(1, body.discountValue);
    if (typeof body.minOrderAmount === 'number') updateData.minOrderAmount = Math.max(0, body.minOrderAmount);
    if (body.endDate) updateData.endDate = new Date(body.endDate);

    const voucher = await prisma.voucher.update({
      where: { id },
      data: updateData,
    });
    return NextResponse.json({ success: true, voucher });
  } catch {
    return NextResponse.json({ success: false, error: 'Cập nhật voucher thất bại.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requirePermission('PACKAGES');
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Thiếu ID voucher.' }, { status: 400 });
    }
    await prisma.voucher.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: 'Xóa voucher thất bại.' }, { status: 500 });
  }
}
