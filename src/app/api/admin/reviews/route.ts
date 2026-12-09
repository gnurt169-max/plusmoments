import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const reviews = await prisma.packageReview.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      package: { select: { id: true, name: true, slug: true } },
    },
    take: 100,
  });

  return NextResponse.json({ success: true, reviews });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const id = String(body.id || '').trim();
  if (!id) {
    return NextResponse.json({ success: false, error: 'Thiếu ID đánh giá.' }, { status: 400 });
  }

  const updated = await prisma.packageReview.update({
    where: { id },
    data: { isApproved: Boolean(body.isApproved) },
  });

  return NextResponse.json({ success: true, review: updated });
}

export async function DELETE(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, error: 'Thiếu ID đánh giá.' }, { status: 400 });
  }

  await prisma.packageReview.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
