import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import db from '@/lib/server/db';
import { issueSession, setSessionCookie, jsonError } from '@/lib/server/auth';
import { DELETED_ACCOUNT_USERNAME } from '@/lib/server/accounts';

export const runtime = 'nodejs';
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const username = String(body.username ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(username)) return jsonError('Username must be 3–16 letters, numbers, or underscores.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return jsonError('Enter a valid email address.');
    if (password.length < 8 || password.length > 128) return jsonError('Password must be at least 8 characters.');
    const usernameExists = await db.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE').get(username);
    const emailExists = await db.prepare('SELECT id FROM users WHERE email=? COLLATE NOCASE').get(email);
    if (usernameExists && emailExists) return jsonError('Этот ник и email уже заняты. Войдите в аккаунт или используйте другие данные.', 409);
    if (usernameExists) return jsonError('Этот ник уже зарегистрирован. Выберите другой.', 409);
    if (emailExists) return jsonError('Этот email уже привязан к аккаунту. Попробуйте войти по email.', 409);
    const first = ((await db.prepare('SELECT COUNT(*) n FROM users WHERE username<>?').get(DELETED_ACCOUNT_USERNAME)) as { n: number }).n === 0;
    const result = await db.prepare('INSERT INTO users(username,email,password_hash,role) VALUES(?,?,?,?)').run(username, email, await bcrypt.hash(password, 12), first ? 'Owner' : 'User');
    const user = { id: Number(result.lastInsertRowid), username, email, role: (first ? 'Owner' : 'User') as 'Owner' | 'User', avatar_url: null };
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, await issueSession(user));
    return response;
  } catch { return jsonError('Could not create account.', 500); }
}
