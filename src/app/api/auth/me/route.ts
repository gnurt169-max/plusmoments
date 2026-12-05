import { NextResponse } from 'next/server';
import { getFreshAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getFreshAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, user: null }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      hasBlankPassword: Boolean(session.hasBlankPassword),
      user: {
        ...session,
        hasBlankPassword: Boolean(session.hasBlankPassword),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi kiểm tra phiên đăng nhập.' },
      { status: 500 }
    );
  }
}
