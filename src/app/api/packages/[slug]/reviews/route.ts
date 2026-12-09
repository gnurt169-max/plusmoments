import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getCustomerSession } from '@/lib/customer-auth';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { slug: string };
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const slug = (params?.slug || '').trim();
    const pkg = await prisma.servicePackage.findUnique({
      where: { slug },
      select: { id: true, name: true },
    });

    if (!pkg) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy gói dịch vụ.' },
        { status: 404 }
      );
    }

    const reviews = await prisma.packageReview.findMany({
      where: { packageId: pkg.id, isApproved: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const totalCount = reviews.length;
    const avgRating =
      totalCount > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / totalCount).toFixed(1))
        : 0;

    return NextResponse.json({
      success: true,
      stats: { totalCount, avgRating },
      reviews,
    });
  } catch (error: any) {
    console.error('[GET /api/packages/[slug]/reviews ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể tải danh sách đánh giá.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const slug = (params?.slug || '').trim();
    const pkg = await prisma.servicePackage.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (!pkg) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy gói dịch vụ.' },
        { status: 404 }
      );
    }

    const body = await request.json();
    const session = await getCustomerSession();

    const authorName = String(body.authorName || session?.fullName || '').trim();
    const authorEmail = String(body.authorEmail || session?.email || '').trim() || null;
    const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating) || 5)));
    const comment = String(body.comment || '').trim();

    if (authorName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập tên của bạn (tối thiểu 2 ký tự).' },
        { status: 400 }
      );
    }
    if (comment.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng chia sẻ cảm nhận chi tiết hơn (tối thiểu 8 ký tự).' },
        { status: 400 }
      );
    }

    const review = await prisma.packageReview.create({
      data: {
        packageId: pkg.id,
        customerId: session?.customerId || null,
        authorName,
        authorEmail,
        rating,
        comment,
        isApproved: true,
      },
    });

    return NextResponse.json({ success: true, review }, { status: 201 });
  } catch (error: any) {
    console.error('[POST /api/packages/[slug]/reviews ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể gửi đánh giá lúc này.' },
      { status: 500 }
    );
  }
}
