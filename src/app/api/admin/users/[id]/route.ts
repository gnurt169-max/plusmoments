import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';
import { sanitizePermissions } from '@/lib/rbac';
import { AdminRole } from '@prisma/client';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: {
    id: string;
  };
}

/**
 * PUT /api/admin/users/[id]
 * Updates admin user info or status.
 */
export async function PUT(request: Request, { params }: RouteContext) {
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

    // STEALTH & SUPREME PROTECTION:
    // If target is 'trunglnm' and caller is not 'trunglnm', pretend it doesn't exist or forbid
    if (targetUser.username === 'trunglnm' && session.username !== 'trunglnm') {
      return NextResponse.json({ error: 'Bạn không có quyền chỉnh sửa tài khoản này' }, { status: 403 });
    }

    // If caller is ADMIN, they can manage EDITOR & USER accounts (plus self)
    if (session.role === AdminRole.ADMIN) {
      const isScopedMember =
        targetUser.role === AdminRole.EDITOR || targetUser.role === AdminRole.USER;
      if (!isScopedMember && session.userId !== targetUser.id) {
        return NextResponse.json(
          { error: 'Bạn chỉ có quyền quản lý tài khoản Thành Viên Phân Hệ (EDITOR).' },
          { status: 403 }
        );
      }
    } else if (session.role !== AdminRole.SUPER_ADMIN && session.userId !== targetUser.id) {
      return NextResponse.json({ error: 'Bạn không có quyền chỉnh sửa tài khoản khác' }, { status: 403 });
    }

    const body = await request.json();
    const { fullName, email, role, isActive, permissions, displayLabel } = body;

    const updateData: any = {};

    if (typeof fullName === 'string' && fullName.trim()) {
      updateData.fullName = fullName.trim();
    }

    if (email !== undefined) {
      updateData.email = typeof email === 'string' && email.trim() ? email.trim() : null;
    }

    // Role modification check
    if (role && role !== targetUser.role) {
      const isAdminSwitchingEditorUser =
        session.role === AdminRole.ADMIN &&
        (role === AdminRole.EDITOR || role === AdminRole.USER) &&
        (targetUser.role === AdminRole.EDITOR || targetUser.role === AdminRole.USER);

      if (session.role !== AdminRole.SUPER_ADMIN && !isAdminSwitchingEditorUser) {
        return NextResponse.json({ error: 'Chỉ Super Admin mới có quyền thay đổi cấp bậc Quản Trị' }, { status: 403 });
      }
      // Never downgrade trunglnm
      if (targetUser.username === 'trunglnm' && role !== AdminRole.SUPER_ADMIN) {
        return NextResponse.json({ error: 'Không thể hạ cấp vai trò của tài khoản Super Admin mặc định' }, { status: 403 });
      }
      updateData.role = role;
    }

    if (permissions !== undefined) {
      const effectiveRole = updateData.role || targetUser.role;
      updateData.permissions =
        effectiveRole === AdminRole.SUPER_ADMIN || effectiveRole === AdminRole.ADMIN
          ? []
          : sanitizePermissions(permissions);
    }

    if (displayLabel !== undefined) {
      updateData.displayLabel =
        typeof displayLabel === 'string' && displayLabel.trim()
          ? displayLabel.trim().slice(0, 100)
          : null;
    }

    // Active status modification check
    if (isActive !== undefined) {
      if (session.role !== AdminRole.SUPER_ADMIN && session.role !== AdminRole.ADMIN) {
        return NextResponse.json({ error: 'Bạn không có quyền thay đổi trạng thái hoạt động' }, { status: 403 });
      }
      // Never deactivate trunglnm
      if (targetUser.username === 'trunglnm' && isActive === false) {
        return NextResponse.json({ error: 'Không thể khóa tài khoản Super Admin mặc định' }, { status: 403 });
      }
      updateData.isActive = Boolean(isActive);
    }

    // Password modification check (if updated via PUT/PATCH)
    const rawPassword = body.password || body.newPassword;
    if (rawPassword && typeof rawPassword === 'string') {
      if (rawPassword.length < 6) {
        return NextResponse.json({ error: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự' }, { status: 400 });
      }
      const bcrypt = (await import('bcryptjs')).default;
      updateData.passwordHash = await bcrypt.hash(rawPassword, 12);
    }

    const updatedUser = await prisma.adminUser.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        permissions: true,
        displayLabel: true,
        isActive: true,
        lastLoginAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error: any) {
    console.error('[PUT_ADMIN_USER_ERROR]', error);
    return NextResponse.json({ error: 'Lỗi cập nhật tài khoản: ' + error.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/users/[id]
 * Alias for PUT to support both REST conventions.
 */
export async function PATCH(request: Request, context: RouteContext) {
  return PUT(request, context);
}

/**
 * DELETE /api/admin/users/[id]
 * Deletes an admin user.
 */
export async function DELETE(_request: Request, { params }: RouteContext) {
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

    // Protection for trunglnm
    if (targetUser.username === 'trunglnm') {
      return NextResponse.json({ error: 'Tài khoản Super Admin tối cao không thể bị xóa' }, { status: 403 });
    }

    // Scoped restriction for ADMIN: can only delete EDITOR / USER
    if (session.role === AdminRole.ADMIN) {
      if (targetUser.role !== AdminRole.EDITOR && targetUser.role !== AdminRole.USER) {
        return NextResponse.json(
          { error: 'Bạn chỉ có quyền xóa tài khoản Thành Viên Phân Hệ (EDITOR).' },
          { status: 403 }
        );
      }
    }

    // Cannot delete self
    if (targetUser.id === session.userId) {
      return NextResponse.json({ error: 'Bạn không thể tự xóa tài khoản đang đăng nhập' }, { status: 400 });
    }

    await prisma.adminUser.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: 'Đã xóa tài khoản thành công' });
  } catch (error: any) {
    console.error('[DELETE_ADMIN_USER_ERROR]', error);
    return NextResponse.json({ error: 'Lỗi xóa tài khoản: ' + error.message }, { status: 500 });
  }
}

