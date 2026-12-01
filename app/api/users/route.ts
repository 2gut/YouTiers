import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession } from '@/lib/server/auth';
export async function GET(request: NextRequest) {
  const signedIn = await getSession(request);
  const users = await db.prepare(`SELECT u.id,u.username,u.role,u.avatar_url,u.created_at,${signedIn ? 'u.email,' : ''}
    (SELECT COUNT(*) FROM tests t WHERE t.tester_id=u.id) test_count FROM users u WHERE u.banned=0 ORDER BY u.username COLLATE NOCASE LIMIT 200`).all();
  return NextResponse.json({ users });
}
