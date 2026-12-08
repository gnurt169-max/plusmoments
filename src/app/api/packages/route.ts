import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const revalidate = 60;

export async function GET() {
  try {
    const packages = await prisma.servicePackage.findMany({
      where: { published: true },
      orderBy: { orderIndex: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        price: true,
        unit: true,
        isPopular: true,
      },
    });

    const serialized = packages.map((pkg) => ({
      id: pkg.id,
      name: pkg.name,
      slug: pkg.slug,
      category: pkg.category,
      price: pkg.price !== null && pkg.price !== undefined ? Number(pkg.price) : 0,
      unit: pkg.unit || 'trọn gói',
      isPopular: Boolean(pkg.isPopular),
    }));

    return NextResponse.json({
      success: true,
      packages: serialized,
    });
  } catch (error: any) {
    console.error('[GET /api/packages ERROR]:', error);
    return NextResponse.json(
      { success: false, packages: [], error: 'Không thể tải danh sách gói dịch vụ.' },
      { status: 500 }
    );
  }
}
