import { timingSafeEqual } from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import { requireEnv } from './env';
import { HttpError } from './http';
import { loadSettings } from './settings';
import { SESSION_MAX_AGE_MS } from './session-limits';

export const ADMIN_COOKIE = 'pp_admin';
export const SUPER_COOKIE = 'pp_super';
export const SESSION_MAX_AGE_S = SESSION_MAX_AGE_MS / 1000;
const MAX_AGE_S = SESSION_MAX_AGE_S;
const SUPER_MAX_AGE_S = SESSION_MAX_AGE_S;

const secretKey = () => new TextEncoder().encode(requireEnv('SESSION_SECRET'));

/**
 * Password admin: hash di database (setelah diganti lewat Pengaturan),
 * atau ADMIN_PASSWORD dari env selama belum pernah diganti.
 */
export async function verifyAdminPassword(password: string): Promise<boolean> {
  const s = await loadSettings();
  if (s.adminPasswordHash) return bcrypt.compare(password, s.adminPasswordHash);
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const a = Buffer.from(password);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Super admin secret is stored as a deployment secret and compared in constant time. */
export function verifySuperAdminPassword(password: string): boolean {
  const expected = process.env.SUPER_ADMIN_PASSWORD;
  if (!expected) return false;
  const actualBytes = Buffer.from(password);
  const expectedBytes = Buffer.from(expected);
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

export async function createAdminSession() {
  const { adminPwVersion } = await loadSettings();
  const issuedAt = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ role: 'admin', pv: adminPwVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(issuedAt)
    .setExpirationTime(`${MAX_AGE_S}s`)
    .sign(secretKey());
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_S,
  });
  return (issuedAt + MAX_AGE_S) * 1000;
}

export async function clearAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

async function readAdminSessionExpiry(): Promise<number | null> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] });
    if (payload.role !== 'admin' || typeof payload.iat !== 'number' || typeof payload.exp !== 'number' || payload.exp - payload.iat > MAX_AGE_S) return null;
    const { adminPwVersion } = await loadSettings();
    return payload.pv === adminPwVersion ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const getAdminSessionExpiry = cache(readAdminSessionExpiry);
const checkAdminCookie = async () => (await readAdminSessionExpiry()) !== null;

/** Untuk Server Components (satu pengecekan per request). */
export const isAdmin = cache(checkAdminCookie);

/** Untuk route handler (tanpa cache). */
export const checkAdmin = checkAdminCookie;

/** Untuk route handler: lempar 401 jika bukan admin. */
export async function requireAdmin() {
  if (!(await checkAdminCookie())) throw new HttpError(401, 'Sesi admin berakhir. Masuk lagi sebagai admin.');
}

/* ------------------------------ super admin ------------------------------ */

export const isSuperAdminConfigured = () => Boolean(process.env.SUPER_ADMIN_PASSWORD);

export async function createSuperAdminSession() {
  const now = Math.floor(Date.now() / 1000);
  const token = await new SignJWT({ role: 'super' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(now)
    .setExpirationTime(`${SUPER_MAX_AGE_S}s`)
    .sign(secretKey());
  (await cookies()).set(SUPER_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SUPER_MAX_AGE_S,
  });
  return (now + SUPER_MAX_AGE_S) * 1000;
}

export async function clearSuperAdminSession() {
  (await cookies()).delete(SUPER_COOKIE);
}

async function readSuperSessionExpiry(): Promise<number | null> {
  const token = (await cookies()).get(SUPER_COOKIE)?.value;
  if (!token || !isSuperAdminConfigured()) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ['HS256'] });
    if (payload.role !== 'super' || typeof payload.iat !== 'number' || typeof payload.exp !== 'number' || payload.exp - payload.iat > SUPER_MAX_AGE_S) return null;
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

export const getSuperSessionExpiry = cache(readSuperSessionExpiry);
const checkSuperCookie = async () => (await readSuperSessionExpiry()) !== null;

/** Untuk Server Components (satu pengecekan per request). */
export const isSuperAdmin = cache(checkSuperCookie);

/** Untuk route handler: lempar 401 jika sesi super admin tidak ada atau habis. */
export async function requireSuperAdmin() {
  if (!(await checkSuperCookie())) throw new HttpError(401, 'Sesi super admin berakhir. Buka kunci Super Admin lagi.');
}

export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const comparePassword = (password: string, hash: string) => bcrypt.compare(password, hash);
