import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { prisma } from './prisma';
import { resolveAppSecret } from './security';
import { getServerAuthSession, syncOAuthUserToCustomer } from './next-auth';

const CUSTOMER_COOKIE_NAME = 'pm_customer_session';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function getJwtSecret(): Uint8Array {
  const secret = resolveAppSecret(
    'CUSTOMER_JWT_SECRET',
    'customer-session-jwt',
    'plusmoments-customer-session-dev-only'
  );
  return new TextEncoder().encode(secret);
}

export interface CustomerSessionPayload {
  customerId: string;
  email: string;
  fullName: string;
}

export async function hashCustomerPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyCustomerPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createCustomerSessionToken(
  payload: CustomerSessionPayload
): Promise<string> {
  return new SignJWT({
    customerId: payload.customerId,
    email: payload.email,
    fullName: payload.fullName,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(getJwtSecret());
}

export async function setCustomerSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearCustomerSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(CUSTOMER_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function getCustomerSession(): Promise<CustomerSessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(CUSTOMER_COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload?.customerId || typeof payload.customerId !== 'string') {
      return null;
    }

    return {
      customerId: payload.customerId,
      email: String(payload.email || ''),
      fullName: String(payload.fullName || ''),
    };
  } catch {
    return null;
  }
}

export async function getAuthenticatedCustomer() {
  // 1. Check Email/Password Customer session cookie first
  const session = await getCustomerSession();
  if (session) {
    const customer = await prisma.customer.findUnique({
      where: { id: session.customerId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        weddingDate: true,
        address: true,
        createdAt: true,
      },
    });
    if (customer) return customer;
  }

  // 2. Seamless Bridge: if logged in via Google / Facebook OAuth (NextAuth),
  // automatically resolve & return the synchronized Customer profile
  try {
    const oauthSession = await getServerAuthSession();
    const oauthEmail = oauthSession?.user?.email?.trim().toLowerCase();
    if (oauthEmail) {
      return await syncOAuthUserToCustomer({
        email: oauthEmail,
        name: oauthSession?.user?.name || null,
      });
    }
  } catch {
    // Non-fatal if OAuth session cannot be read
  }

  return null;
}
