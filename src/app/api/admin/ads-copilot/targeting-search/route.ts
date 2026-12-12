import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner } from '@/lib/rbac';
import { searchMetaTargetingLive } from '@/lib/meta-ads-copilot';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
      { status: 401 }
    );
  }
  if (!isAdsCopilotOwner(session)) {
    return NextResponse.json(
      {
        success: false,
        error: 'Quyền truy cập bị từ chối. Tính năng chỉ dành riêng cho Super Admin.',
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') || '').trim();
  if (q.length < 2) {
    return NextResponse.json({ success: true, results: [] });
  }

  const res = await searchMetaTargetingLive(q);
  if (!res.ok) {
    return NextResponse.json(
      { success: false, results: [], error: res.error || 'Không thể tìm kiếm từ khóa trên Meta.' },
      { status: 400 }
    );
  }

  return NextResponse.json({
    success: true,
    results: res.results,
  });
}
