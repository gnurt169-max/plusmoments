import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { AdminRole } from '@prisma/client';
import {
  hasModulePermission,
  sanitizePermissions,
  type ModulePermission,
  type RouteAccessScope,
} from '@/lib/rbac';

export interface SessionUser {
  userId: string;
  username: string;
  fullName: string;
  email?: string | null;
  role: AdminRole;
  permissions?: ModulePermission[];
  displayLabel?: string | null;
  mustChangePassword?: boolean;
  hasBlankPassword?: boolean;
}

export const SESSION_COOKIE_NAME = 'admin_session';
export const SESSION_DURATION = 60 * 60 * 8; // 8 hours in seconds

const DEFAULT_FALLBACK_SECRET = 'plusmoments_super_secure_random_key_2026_xyz';
let hasWarnedMissingSecret = false;

function getSecretKey(): Uint8Array {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (
    process.env.NODE_ENV === 'production' &&
    (!envSecret || envSecret === DEFAULT_FALLBACK_SECRET) &&
    !hasWarnedMissingSecret
  ) {
    hasWarnedMissingSecret = true;
    console.error(
      '[SECURITY WARNING] SESSION_SECRET is missing in production! Please configure a strong random secret in .env'
    );
  }
  const secret = envSecret || DEFAULT_FALLBACK_SECRET;
  return new TextEncoder().encode(secret);
}

/**
 * Checks if the given session belongs exclusively to Super Admin 'trunglnm'
 */
export function isSuperAdminTrunglnm(session: SessionUser | null | undefined): boolean {
  if (!session) return false;
  const username = (session.username || '').trim().toLowerCase();
  const email = (session.email || '').trim().toLowerCase();
  return username === 'trunglnm' || email.startsWith('trunglnm');
}

/**
 * Asserts that the session exists and the user has one of the required roles.
 * Returns { authorized: true, session } if authorized,
 * or { authorized: false, response: NextResponse } with status 401 or 403.
 */
export function assertRole(
  session: SessionUser | null,
  allowedRoles: AdminRole[]
): { authorized: true; session: SessionUser } | { authorized: false; response: NextResponse } {
  if (!session) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn' },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(session.role)) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          success: false,
          error: `Bạn không có quyền thực hiện hành động này. Yêu cầu quyền: ${allowedRoles.join(', ')}`,
        },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, session };
}

/**
 * Hashes a plaintext password using bcrypt with salt factor 12
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(password, salt);
}

/**
 * Compares plaintext password against a bcrypt hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Accurately detects whether a stored passwordHash represents a blank/empty password:
 * covers null/undefined, raw empty string "", whitespace, AND bcrypt-hashed empty string "".
 */
export async function isPasswordHashBlank(
  passwordHash: string | null | undefined
): Promise<boolean> {
  if (!passwordHash || passwordHash.trim() === '') return true;
  try {
    return await bcrypt.compare('', passwordHash);
  } catch {
    return false;
  }
}

/**
 * Creates a signed JWT session token (HS256) valid for 8 hours
 */
export async function createSessionToken(user: SessionUser): Promise<string> {
  return new SignJWT({
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    email: user.email || null,
    role: user.role,
    permissions: sanitizePermissions(user.permissions),
    displayLabel: user.displayLabel || null,
    mustChangePassword:
      user.username?.toLowerCase() === 'trunglnm' ? false : Boolean(user.mustChangePassword),
    hasBlankPassword:
      user.username?.toLowerCase() === 'trunglnm' ? false : Boolean(user.hasBlankPassword),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION}s`)
    .sign(getSecretKey());
}

/**
 * Verifies a JWT session token in Node.js or Edge Runtime
 */
export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  if (!token || typeof token !== 'string') return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const username = payload.username as string;
    return {
      userId: payload.userId as string,
      username,
      fullName: payload.fullName as string,
      email: (payload.email as string) || null,
      role: payload.role as AdminRole,
      permissions: sanitizePermissions(payload.permissions),
      displayLabel: (payload.displayLabel as string) || null,
      mustChangePassword:
        username?.toLowerCase() === 'trunglnm' ? false : Boolean(payload.mustChangePassword),
      hasBlankPassword:
        username?.toLowerCase() === 'trunglnm' ? false : Boolean(payload.hasBlankPassword),
    };
  } catch {
    return null;
  }
}

/**
 * Retrieves the current session in Server Components and Route Handlers
 */
export async function getAdminSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifySessionToken(token);
  } catch {
    return null;
  }
}

/**
 * Loads fresh role, permissions, displayLabel and active status from PostgreSQL
 * so permission edits take effect immediately without waiting for JWT expiry.
 */
export async function getFreshAdminSession(): Promise<SessionUser | null> {
  const session = await getAdminSession();
  if (!session) return null;

  try {
    const { prisma } = await import('@/lib/prisma');
    const dbUser = await prisma.adminUser.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        username: true,
        fullName: true,
        email: true,
        role: true,
        permissions: true,
        displayLabel: true,
        passwordHash: true,
        mustChangePassword: true,
        isActive: true,
      },
    });
    if (!dbUser || !dbUser.isActive) return null;

    const isOwner = dbUser.username.toLowerCase() === 'trunglnm';
    const hasBlankPassword = isOwner ? false : await isPasswordHashBlank(dbUser.passwordHash);
    return {
      userId: dbUser.id,
      username: dbUser.username,
      fullName: dbUser.fullName,
      email: dbUser.email,
      role: dbUser.role,
      permissions: sanitizePermissions(dbUser.permissions),
      displayLabel: dbUser.displayLabel,
      mustChangePassword: isOwner ? false : Boolean(dbUser.mustChangePassword || hasBlankPassword),
      hasBlankPassword,
    };
  } catch {
    return session;
  }
}

/**
 * Enforces module-level permission in Admin API Route Handlers.
 * Returns HTTP 401 if unauthenticated, or HTTP 403 if lacking required scope.
 */
export async function requirePermission(
  scope: RouteAccessScope
): Promise<
  | { authorized: true; session: SessionUser }
  | { authorized: false; response: NextResponse }
> {
  const session = await getFreshAdminSession();
  if (!session) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
        { status: 401 }
      ),
    };
  }

  if (session.mustChangePassword) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          success: false,
          mustChangePassword: true,
          error: 'Vui lòng đổi mật khẩu lần đầu để kích hoạt tài khoản trước khi thực hiện thao tác.',
        },
        { status: 403 }
      ),
    };
  }

  if (!hasModulePermission(session, scope)) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          success: false,
          error: 'Bạn không có quyền thực hiện thao tác trên phân hệ này.',
        },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, session };
}

/**
 * Strict guard for destructive Media delete / original file download endpoints.
 * Only SUPER_ADMIN & ADMIN may delete or download original studio media assets.
 */
export async function requireMediaAdminAction(): Promise<
  | { authorized: true; session: SessionUser }
  | { authorized: false; response: NextResponse }
> {
  const session = await getFreshAdminSession();
  if (!session) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: 'Chưa đăng nhập hoặc phiên làm việc đã hết hạn.' },
        { status: 401 }
      ),
    };
  }

  if (!hasModulePermission(session, 'ADMIN_ONLY')) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          success: false,
          error: 'Chỉ Quản trị tổng mới có quyền xóa hoặc tải tài nguyên gốc',
        },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, session };
}

/**
 * Sets the secure HTTP-Only admin session cookie
 * Automatically sets secure: false when accessed via http://localhost or unencrypted HTTP
 */
export function setAdminSessionCookie(token: string, forceSecure?: boolean) {
  const cookieStore = cookies();
  const secure =
    typeof forceSecure === 'boolean'
      ? forceSecure
      : process.env.NODE_ENV === 'production';

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: secure,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION,
  });
}

/**
 * Clears the admin session cookie on logout
 */
export function clearAdminSessionCookie(forceSecure?: boolean) {
  const cookieStore = cookies();
  const secure =
    typeof forceSecure === 'boolean'
      ? forceSecure
      : process.env.NODE_ENV === 'production';

  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

