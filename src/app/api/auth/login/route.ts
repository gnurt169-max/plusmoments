import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  verifyPassword,
  isPasswordHashBlank,
  createSessionToken,
  setAdminSessionCookie,
} from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const ADMIN_LOGIN_MAX_ATTEMPTS = 10;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function extractClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

async function recordLoginLog(params: {
  userId?: string | null;
  username: string;
  fullName?: string | null;
  status: 'SUCCESS' | 'FAILED_PASSWORD' | 'USER_NOT_FOUND' | 'BLOCKED';
  ipAddress: string;
  userAgent: string;
}) {
  try {
    await prisma.loginLog.create({
      data: {
        userId: params.userId || null,
        username: params.username.slice(0, 120),
        fullName: params.fullName || null,
        status: params.status,
        ipAddress: params.ipAddress.slice(0, 100),
        userAgent: params.userAgent.slice(0, 400),
      },
    });
  } catch (err) {
    console.error('[LOGIN_LOG_WRITE_ERROR]', err);
  }
}

export async function POST(request: Request) {
  const ipAddress = extractClientIp(request);
  const userAgent = request.headers.get('user-agent') || 'unknown';

  // Brute-force protection: max 10 login attempts / 15 minutes per client IP
  const rl = checkRateLimit(`admin-login:${ipAddress}`, ADMIN_LOGIN_MAX_ATTEMPTS, ADMIN_LOGIN_WINDOW_MS);
  if (!rl.allowed) {
    await recordLoginLog({
      username: 'rate_limited',
      status: 'BLOCKED',
      ipAddress,
      userAgent,
    });
    return NextResponse.json(
      {
        success: false,
        error: `Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ${rl.resetInSeconds} giây.`,
      },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const { username } = body;
    const rawPassword = typeof body.password === 'string' ? body.password : '';

    if (!username || typeof username !== 'string' || !username.trim()) {
      return NextResponse.json(
        { success: false, error: 'Vui lòng nhập tên đăng nhập.' },
        { status: 400 }
      );
    }

    const cleanUsername = String(username).trim().toLowerCase();

    // 1. Find user in database (supports username or email login)
    const user = await prisma.adminUser.findFirst({
      where: {
        OR: [
          { username: cleanUsername },
          { email: { equals: cleanUsername, mode: 'insensitive' } },
        ],
      },
    });

    if (!user) {
      await recordLoginLog({
        username: cleanUsername,
        status: 'USER_NOT_FOUND',
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { success: false, error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' },
        { status: 401 }
      );
    }

    // 2. Check if account is active
    if (!user.isActive) {
      await recordLoginLog({
        userId: user.id,
        username: user.username,
        fullName: user.fullName,
        status: 'BLOCKED',
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        {
          success: false,
          error: 'Tài khoản quản trị này đã bị khóa hoặc tạm ngưng hoạt động. Vui lòng liên hệ SUPER_ADMIN.',
        },
        { status: 403 }
      );
    }

    // 3. Verify password hash (supports blank first-time login for both raw "" and bcrypt-hashed "")
    const isBlankPasswordAccount =
      user.username.toLowerCase() !== 'trunglnm' &&
      (await isPasswordHashBlank(user.passwordHash));

    if (isBlankPasswordAccount) {
      if (rawPassword.length > 0) {
        await recordLoginLog({
          userId: user.id,
          username: user.username,
          fullName: user.fullName,
          status: 'FAILED_PASSWORD',
          ipAddress,
          userAgent,
        });
        return NextResponse.json(
          {
            success: false,
            error: 'Tài khoản này đang có mật khẩu trống. Vui lòng để trống ô mật khẩu và bấm Đăng nhập.',
          },
          { status: 401 }
        );
      }
    } else {
      if (!rawPassword) {
        await recordLoginLog({
          userId: user.id,
          username: user.username,
          fullName: user.fullName,
          status: 'FAILED_PASSWORD',
          ipAddress,
          userAgent,
        });
        return NextResponse.json(
          { success: false, error: 'Vui lòng nhập mật khẩu.' },
          { status: 401 }
        );
      }

      const isValidPassword = await verifyPassword(rawPassword, user.passwordHash);
      if (!isValidPassword) {
        await recordLoginLog({
          userId: user.id,
          username: user.username,
          fullName: user.fullName,
          status: 'FAILED_PASSWORD',
          ipAddress,
          userAgent,
        });
        return NextResponse.json(
          { success: false, error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' },
          { status: 401 }
        );
      }
    }

    // 4. Update lastLoginAt timestamp & log SUCCESS
    await Promise.all([
      prisma.adminUser.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      }),
      recordLoginLog({
        userId: user.id,
        username: user.username,
        fullName: user.fullName,
        status: 'SUCCESS',
        ipAddress,
        userAgent,
      }),
    ]);

    const mustChangePassword =
      user.username.toLowerCase() === 'trunglnm'
        ? false
        : Boolean(user.mustChangePassword || isBlankPasswordAccount);

    // 5. Generate signed JWT session token
    const token = await createSessionToken({
      userId: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      permissions: (user.permissions || []) as any,
      displayLabel: user.displayLabel || null,
      mustChangePassword,
      hasBlankPassword: isBlankPasswordAccount,
    });

    // 6. Set HTTP-only cookie
    const host = request.headers.get('host') || '';
    const forwardedProto = request.headers.get('x-forwarded-proto') || '';
    const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');
    const isHttps = !isLocalhost && (
      forwardedProto === 'https' ||
      (process.env.NODE_ENV === 'production' && forwardedProto !== 'http')
    );

    setAdminSessionCookie(token, isHttps);

    return NextResponse.json({
      success: true,
      mustChangePassword,
      message: `Chào mừng ${user.fullName} trở lại hệ thống quản trị PlusMoments!`,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        permissions: user.permissions || [],
        displayLabel: user.displayLabel || null,
        mustChangePassword,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi hệ thống trong quá trình đăng nhập.' },
      { status: 500 }
    );
  }
}
