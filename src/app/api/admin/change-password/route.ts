import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  createSessionToken,
  getFreshAdminSession,
  hashPassword,
  isPasswordHashBlank,
  setAdminSessionCookie,
  verifyPassword,
} from '@/lib/auth';
import { getDefaultHomeRouteForUser, sanitizePermissions } from '@/lib/rbac';
import { syncSuperAdminPasswordToSeeds } from '@/lib/seed-sync';
import { AdminRole } from '@prisma/client';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/change-password
 * Mandatory first-login password change & self-service password upgrade.
 * Enforces >= 8 chars, verifies current temp password, prevents reuse of temp password,
 * updates mustChangePassword = false, passwordChangedAt = now(), and refreshes JWT cookie.
 */
export async function POST(request: Request) {
  try {
    const session = await getFreshAdminSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    const confirmPassword =
      typeof body.confirmPassword === 'string' ? body.confirmPassword : newPassword;

    if (newPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { success: false, error: 'Mật khẩu xác nhận không khớp với mật khẩu mới.' },
        { status: 400 }
      );
    }

    const user = await prisma.adminUser.findUnique({
      where: { id: session.userId },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy tài khoản hợp lệ.' },
        { status: 404 }
      );
    }

    const isBlankPasswordAccount = await isPasswordHashBlank(user.passwordHash);

    if (!isBlankPasswordAccount) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, error: 'Vui lòng nhập mật khẩu tạm hiện tại.' },
          { status: 400 }
        );
      }

      if (newPassword === currentPassword) {
        return NextResponse.json(
          { success: false, error: 'Mật khẩu mới không được trùng với mật khẩu tạm hiện tại.' },
          { status: 400 }
        );
      }

      const isCurrentValid = await verifyPassword(currentPassword, user.passwordHash);
      if (!isCurrentValid) {
        return NextResponse.json(
          { success: false, error: 'Mật khẩu tạm hiện tại không chính xác.' },
          { status: 400 }
        );
      }
    }

    const passwordHash = await hashPassword(newPassword);

    const updatedUser = await prisma.adminUser.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        permissions: true,
        displayLabel: true,
      },
    });

    if (updatedUser.username === 'trunglnm' || updatedUser.role === AdminRole.SUPER_ADMIN) {
      try {
        await syncSuperAdminPasswordToSeeds(passwordHash);
      } catch (err) {
        console.error('[SEED_SYNC_WARNING]', err);
      }
    }

    // Refresh signed JWT session cookie with mustChangePassword: false
    const refreshedToken = await createSessionToken({
      userId: updatedUser.id,
      username: updatedUser.username,
      fullName: updatedUser.fullName,
      email: updatedUser.email,
      role: updatedUser.role,
      permissions: sanitizePermissions(updatedUser.permissions),
      displayLabel: updatedUser.displayLabel,
      mustChangePassword: false,
      hasBlankPassword: false,
    });

    const host = request.headers.get('host') || '';
    const forwardedProto = request.headers.get('x-forwarded-proto') || '';
    const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');
    const isHttps = !isLocalhost && (
      forwardedProto === 'https' ||
      (process.env.NODE_ENV === 'production' && forwardedProto !== 'http')
    );

    setAdminSessionCookie(refreshedToken, isHttps);

    const defaultRoute = getDefaultHomeRouteForUser(updatedUser);

    return NextResponse.json({
      success: true,
      message: 'Đổi mật khẩu và kích hoạt tài khoản thành công!',
      redirectTo: defaultRoute.href,
    });
  } catch (error: any) {
    console.error('[POST_ADMIN_CHANGE_PASSWORD_ERROR]', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi đổi mật khẩu.' },
      { status: 500 }
    );
  }
}
