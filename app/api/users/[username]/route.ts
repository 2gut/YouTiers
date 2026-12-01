import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { jsonError } from '@/lib/server/auth';
type Context = { params: { username: string } | Promise<{ username: string }> };
export async function GET(_request: NextRequest, context: Context) {
  const { username } = await context.params;
  const user = await db.prepare(`SELECT id,username,role,avatar_url,created_at,
    (SELECT COUNT(*) FROM tests t WHERE t.tester_id=users.id) AS tests_conducted
    FROM users WHERE username=? COLLATE NOCASE AND banned=0`).get(username);
  return user ? NextResponse.json({ user }) : jsonError('User not found.', 404);
}
