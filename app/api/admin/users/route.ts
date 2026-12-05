import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole } from '@/lib/server/auth';
export async function GET(request: NextRequest) {
  const auth = await requireRole(request, ['Owner','Admin','Senior Manager']); if (auth.response) return auth.response;
  const users = await db.prepare(`SELECT u.id,u.username,u.email,
    CASE WHEN u.tech_admin=1 THEN 'Tech Admin'
      WHEN u.support_role IN ('Moderator','Helper') THEN u.support_role
      ELSE u.role END AS role,
    u.tech_admin,u.support_role,u.avatar_url,u.profile_background_url,u.created_at,u.banned,
    (SELECT COUNT(*) FROM user_profile_backgrounds b WHERE b.user_id=u.id) AS background_count
    FROM users u ORDER BY u.created_at DESC`).all();
  return NextResponse.json({ users });
}
