import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission, hashPassword } from '@/lib/auth';
import { AdminRole } from '@prisma/client';
import { syncSuperAdminPasswordToSeeds } from '@/lib/seed-sync';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: {
    id: string;
  };
}

/**
 * POST /api/admin/users/[id]/reset-password
 * SUPER_ADMIN privilege to set a new password for any admin account.
 */
export async function POST(request: Request, { params }: RouteContext) {
  try {
    const auth = await requirePermission('ADMIN_ONLY');
    if (!auth.authorized) return auth.response;
    const session = auth.session;

    const { id } = params;
    const targetUser = await prisma.adminUser.findUnique({
      where: { id },
    });

    if (!targetUser) {
      return NextResponse.json({ error: 'Không tìm thấy tài khoản quản trị' }, { status: 404 });
    }

    // Scoped restriction for ADMIN: can reset password for EDITOR/USER or self
    if (session.role === AdminRole.ADMIN) {
      const isScopedMember =
        targetUser.role === AdminRole.EDITOR || targetUser.role === AdminRole.USER;
      if (!isScopedMember && session.userId !== targetUser.id) {
        return NextResponse.json(
          { error: 'Bạn chỉ có quyền đặt lại mật khẩu cho Thành Viên Phân Hệ (EDITOR) hoặc tài khoản của chính mình.' },
          { status: 403 }
        );
      }
    }

    // STEALTH & SUPREME PROTECTION: If target is 'trunglnm' and caller is not 'trunglnm', forbid!
    if (targetUser.username === 'trunglnm' && session.username !== 'trunglnm') {
      return NextResponse.json({ error: 'Bạn không có quyền thay đổi mật khẩu của tài khoản này' }, { status: 403 });
    }

    const body = await request.json();
    const rawPassword =
      typeof body.newPassword === 'string'
        ? body.newPassword
        : typeof body.password === 'string'
          ? body.password
          : '';
    const isBlankPassword = rawPassword.length === 0;

    if (isBlankPassword && targetUser.username === 'trunglnm') {
      return NextResponse.json(
        { error: 'Không thể đặt mật khẩu trống cho tài khoản Super Admin trunglnm.' },
        { status: 400 }
      );
    }

    if (!isBlankPassword && rawPassword.length < 6) {
      return NextResponse.json(
        { error: 'Mật khẩu mới phải có tối thiểu 6 ký tự (hoặc để trống để đặt mật khẩu Blank).' },
        { status: 400 }
      );
    }

    const passwordHash = isBlankPassword ? '' : await hashPassword(rawPassword);
    const shouldForceChange =
      targetUser.username === 'trunglnm'
        ? false
        : isBlankPassword
          ? true
          : body.mustChangePassword !== undefined
            ? Boolean(body.mustChangePassword)
            : targetUser.id !== session.userId;

    await prisma.adminUser.update({
      where: { id },
      data: {
        passwordHash,
        mustChangePassword: shouldForceChange,
      },
    });

    // If resetting the SUPER_ADMIN (trunglnm), persist directly into static seed/mockup files!
    if (
      !isBlankPassword &&
      (targetUser.username === 'trunglnm' || targetUser.role === AdminRole.SUPER_ADMIN)
    ) {
      try {
        await syncSuperAdminPasswordToSeeds(passwordHash);
      } catch (syncErr) {
        console.error('[SEED_SYNC_WARNING] Failed to sync new password hash to static seed files:', syncErr);
      }
    }

    return NextResponse.json({
      success: true,
      hasBlankPassword: isBlankPassword,
      mustChangePassword: shouldForceChange,
      message: isBlankPassword
        ? `Đã đặt mật khẩu trống (Blank) cho tài khoản "${targetUser.username}". Thành viên sẽ tự tạo mật khẩu mới khi đăng nhập.`
        : `Đã đặt lại mật khẩu mới cho tài khoản "${targetUser.username}" thành công.`,
    });
  } catch (error: any) {
    console.error('[RESET_PASSWORD_ERROR]', error);
    return NextResponse.json({ error: 'Lỗi đặt lại mật khẩu: ' + error.message }, { status: 500 });
  }
}

