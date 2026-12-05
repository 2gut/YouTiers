import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import db from '@/lib/server/db';
import { issueSession, setSessionCookie, jsonError, type Role } from '@/lib/server/auth';
import { effectiveStaffRole } from '@/lib/server/staff';

export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const login = String(body.login ?? body.email ?? body.username ?? '').trim();
    const password = String(body.password ?? '');
    const user = await db.prepare('SELECT id,username,email,password_hash,role,tech_admin,support_role,avatar_url,banned FROM users WHERE username=? COLLATE NOCASE OR email=? COLLATE NOCASE').get(login, login) as any;
    if (!user || user.banned || !(await bcrypt.compare(password, user.password_hash))) return jsonError('Неверный никнейм/email или пароль.', 401);
    const safe = { id: user.id, username: user.username, email: user.email, role: effectiveStaffRole(user.role, user.tech_admin, user.support_role) as Role, avatar_url: user.avatar_url, isTechAdmin: Boolean(user.tech_admin), supportRole: user.support_role };
    const response = NextResponse.json({ user: safe });
    setSessionCookie(response, await issueSession(safe));
    return response;
  } catch { return jsonError('Could not sign in.', 500); }
}
