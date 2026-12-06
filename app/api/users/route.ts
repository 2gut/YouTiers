import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession } from '@/lib/server/auth';
import { publicRoleLabel } from '@/lib/server/staff';

type Row = { id: number; username: string; role: string; tech_admin: number; support_role: string | null; avatar_url: string | null; created_at: string; email?: string; test_count: number };

export async function GET(request: NextRequest) {
  const signedIn = await getSession(request);
  const rows = await db.prepare(`SELECT u.id,u.username,u.role,u.tech_admin,u.support_role,u.avatar_url,u.created_at,${signedIn ? 'u.email,' : ''}
    (SELECT COUNT(*) FROM tests t WHERE t.tester_id=u.id AND t.status='completed') test_count FROM users u WHERE u.banned=0 ORDER BY u.username COLLATE NOCASE LIMIT 200`).all() as Row[];
  const users = rows.map(({ tech_admin, support_role, ...user }) => ({
    ...user,
    role: publicRoleLabel(user.role, tech_admin, support_role),
  }));
  return NextResponse.json({ users });
}
