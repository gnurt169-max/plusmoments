import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { verifySameOrigin } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requirePermission('PACKAGES');
  if (!auth.authorized) return auth.response;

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
  const csrf = verifySameOrigin(request);
  if (!csrf.ok) return csrf.response;

  const auth = await requirePermission('PACKAGES');
  if (!auth.authorized) return auth.response;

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
  const csrf = verifySameOrigin(request);
  if (!csrf.ok) return csrf.response;

  const auth = await requirePermission('PACKAGES');
  if (!auth.authorized) return auth.response;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, error: 'Thiếu ID đánh giá.' }, { status: 400 });
  }

  await prisma.packageReview.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
