import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import { getApiKeyPoolSnapshot, testAllApiKeysInPool } from '@/lib/gemini-config';

export const dynamic = 'force-dynamic';

export async function POST() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Chưa đăng nhập.' }, { status: 401 });
    }
    if (!isSuperAdminUser(session) && !isAdsCopilotOwner(session)) {
      return NextResponse.json(
        { success: false, error: '403 Forbidden — Chỉ Super Admin mới có quyền kiểm tra Pool API Key.' },
        { status: 403 }
      );
    }

    const results = await testAllApiKeysInPool();
    const keyPool = await getApiKeyPoolSnapshot();
    const okCount = results.filter((r) => r.ok).length;

    return NextResponse.json({
      success: true,
      results,
      keyPool,
      message: `Hoàn tất kiểm tra ${results.length} API Key: ${okCount} key hoạt động bình thường, ${results.length - okCount} key gặp lỗi/hạn mức.`,
    });
  } catch (err: any) {
    console.error('[AI_MONITOR_TEST_KEYS_ERR]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Lỗi khi kiểm tra Pool API Key.' },
      { status: 500 }
    );
  }
}
