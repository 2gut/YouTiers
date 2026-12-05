import { NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { displayStaffRole, isStaffRole, staffRoleKey, staffRoleOrder } from '@/lib/server/staff';

type StaffRow = {
  id: number;
  username: string;
  role: string;
  tech_admin: number;
  support_role: string | null;
  avatar_url: string | null;
};

type ModeRow = { id: number; name: string; slug: string };
type AssignmentRow = { user_id: number; mode_id: number; mode_name: string; mode_slug: string };

export async function GET() {
  const [modes, users, assignments] = await Promise.all([
    db.prepare('SELECT id,name,slug FROM modes ORDER BY id').all() as Promise<ModeRow[]>,
    db.prepare(`SELECT id,username,role,tech_admin,support_role,avatar_url FROM users
      WHERE banned=0 AND (tech_admin=1 OR support_role IN ('Moderator','Helper') OR role IN ('Owner','Admin','Senior Manager','Manager','Tiertester'))
      ORDER BY username COLLATE NOCASE`).all() as Promise<StaffRow[]>,
    db.prepare(`SELECT sm.user_id,sm.mode_id,m.name AS mode_name,m.slug AS mode_slug
      FROM staff_modes sm JOIN modes m ON m.id=sm.mode_id
      ORDER BY m.id`).all() as Promise<AssignmentRow[]>,
  ]);

  const assignmentsByUser = new Map<number, { id: number; name: string; slug: string }[]>();
  for (const assignment of assignments) {
    const list = assignmentsByUser.get(assignment.user_id) || [];
    list.push({ id: assignment.mode_id, name: assignment.mode_name, slug: assignment.mode_slug });
    assignmentsByUser.set(assignment.user_id, list);
  }

  const staff = users
    .filter((user) => isStaffRole(user.role, user.tech_admin, user.support_role))
    .map((user) => {
      const key = staffRoleKey(user.role, user.tech_admin, user.support_role);
      return {
        id: user.id,
        username: user.username,
        role: key,
        display_role: displayStaffRole(user.role, user.tech_admin, user.support_role),
        avatar_url: user.avatar_url,
        network_wide: ['Owner', 'Admin', 'Tech Admin', 'Moderator', 'Helper'].includes(key),
        modes: assignmentsByUser.get(user.id) || [],
      };
    })
    .sort((a, b) =>
      (staffRoleOrder[a.role] ?? 99) - (staffRoleOrder[b.role] ?? 99) ||
      a.username.localeCompare(b.username, 'ru'),
    );

  return NextResponse.json({ modes, staff }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
}
