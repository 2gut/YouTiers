import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { jsonError } from '@/lib/server/auth';
import { publicRoleLabel } from '@/lib/server/staff';

type Context = { params: { username: string } | Promise<{ username: string }> };

export async function GET(_request: NextRequest, context: Context) {
  const { username } = await context.params;
  const row = await db.prepare(`SELECT id,username,role,tech_admin,support_role,avatar_url,created_at,
    (SELECT COUNT(*) FROM tests t WHERE t.tester_id=users.id AND t.status='completed') AS tests_conducted
    FROM users WHERE username=? COLLATE NOCASE AND banned=0`).get(username) as
    | { id: number; username: string; role: string; tech_admin: number; support_role: string | null; avatar_url: string | null; created_at: string; tests_conducted: number }
    | undefined;
  if (!row) return jsonError('User not found.', 404);
  const { tech_admin, support_role, ...user } = row;
  return NextResponse.json({ user: { ...user, role: publicRoleLabel(user.role, tech_admin, support_role) } });
}
