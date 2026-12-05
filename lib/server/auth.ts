import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import db from './db';
import { effectiveStaffRole } from './staff';

export const COOKIE_NAME = 'atiers_session';
export const roles = ['User', 'Tiertester', 'Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Moderator', 'Helper', 'Owner'] as const;
export type Role = typeof roles[number];
export type SessionUser = { id: number; username: string; email: string; role: Role; avatar_url: string | null; isTechAdmin?: boolean; supportRole?: string | null };
const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'local-dev-secret-change-before-deploy-atiers');

export async function issueSession(user: SessionUser) {
  return new SignJWT({ username: user.username, role: user.role }).setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(user.id)).setIssuedAt().setExpirationTime('7d').sign(secret);
}

export async function getSession(request?: NextRequest): Promise<SessionUser | null> {
  try {
    const token = request?.cookies.get(COOKIE_NAME)?.value ?? (await cookies()).get(COOKIE_NAME)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret);
    const user = await db.prepare('SELECT id,username,email,role,avatar_url,tech_admin,support_role,banned FROM users WHERE id=?').get(Number(payload.sub)) as (Omit<SessionUser, 'role'> & { role: string; tech_admin: number; support_role: string | null; banned: number }) | undefined;
    if (!user || user.banned) return null;
    const isTechAdmin = Boolean(user.tech_admin);
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      role: effectiveStaffRole(user.role, user.tech_admin, user.support_role) as Role,
      avatar_url: user.avatar_url,
      isTechAdmin,
      supportRole: user.support_role,
    };
  } catch { return null; }
}

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireRole(request: NextRequest, allowed: Role[]) {
  const user = await getSession(request);
  if (!user) return { user: null, response: jsonError('Authentication required', 401) };
  // The Tech Admin is the technical owner of the site and has every right.
  if (user.role !== 'Tech Admin' && !allowed.includes(user.role)) return { user: null, response: jsonError('Insufficient permissions', 403) };
  return { user, response: null };
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(COOKIE_NAME, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 });
}
