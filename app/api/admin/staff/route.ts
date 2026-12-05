import { NextRequest, NextResponse } from 'next/server';
import db, { withTransaction, txRun } from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
import { displayStaffRole, isStaffRole, isSupportRole, staffRoleKey, staffRoleOrder } from '@/lib/server/staff';

type StaffRow = {
  id: number;
  username: string;
  role: string;
  tech_admin: number;
  support_role: string | null;
  avatar_url: string | null;
};

type ModeRow = { id: number; name: string; slug: string };

export async function GET(request: NextRequest) {
  const auth = await requireRole(request, ['Owner', 'Admin']);
  if (auth.response) return auth.response;

  const [modes, users, assignments] = await Promise.all([
    db.prepare('SELECT id,name,slug FROM modes ORDER BY id').all() as Promise<ModeRow[]>,
    db.prepare(`SELECT id,username,role,tech_admin,support_role,avatar_url FROM users
      WHERE banned=0 AND (tech_admin=1 OR support_role IN ('Moderator','Helper') OR role IN ('Owner','Admin','Senior Manager','Manager','Tiertester'))
      ORDER BY username COLLATE NOCASE`).all() as Promise<StaffRow[]>,
    db.prepare('SELECT user_id,mode_id FROM staff_modes').all() as Promise<{ user_id: number; mode_id: number }[]>,
  ]);

  const assignmentsByUser = new Map<number, number[]>();
  for (const assignment of assignments) {
    const list = assignmentsByUser.get(assignment.user_id) || [];
    list.push(assignment.mode_id);
    assignmentsByUser.set(assignment.user_id, list);
  }

  const staff = users
    .filter((user) => isStaffRole(user.role, user.tech_admin, user.support_role))
    .map((user) => ({
      id: user.id,
      username: user.username,
      role: staffRoleKey(user.role, user.tech_admin, user.support_role),
      display_role: displayStaffRole(user.role, user.tech_admin, user.support_role),
      avatar_url: user.avatar_url,
      mode_ids: assignmentsByUser.get(user.id) || [],
    }))
    .sort((a, b) =>
      (staffRoleOrder[a.role] ?? 99) - (staffRoleOrder[b.role] ?? 99) ||
      a.username.localeCompare(b.username, 'ru'),
    );

  return NextResponse.json({ modes, staff });
}

export async function PUT(request: NextRequest) {
  const auth = await requireRole(request, ['Owner', 'Admin']);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();
    const userId = Number(body.user_id);
    if (!Number.isInteger(userId) || userId <= 0) return jsonError('Invalid user.');
    const target = await db.prepare('SELECT id,role,tech_admin,support_role FROM users WHERE id=? AND banned=0').get(userId) as
      | { id: number; role: string; tech_admin: number; support_role: string | null }
      | undefined;
    if (!target || !isStaffRole(target.role, target.tech_admin, target.support_role)) return jsonError('User is not a staff member.', 404);
    if (isSupportRole(target.support_role) && !target.tech_admin) {
      return jsonError('Роли поддержки сети не привязаны к режимам.', 400);
    }

    const modeIds: number[] = [];
    for (const value of Array.isArray(body.mode_ids) ? body.mode_ids : []) {
      const modeId = Number(value);
      if (Number.isInteger(modeId) && modeId > 0 && !modeIds.includes(modeId)) modeIds.push(modeId);
    }
    const modes = await db.prepare('SELECT id FROM modes').all() as { id: number }[];
    const validModes = new Set(modes.map((mode) => mode.id));
    if (modeIds.some((modeId) => !validModes.has(modeId))) return jsonError('Invalid mode.');

    await withTransaction(async (tx) => {
      await txRun(tx, 'DELETE FROM staff_modes WHERE user_id=?', userId);
      for (const modeId of modeIds) {
        await txRun(tx, 'INSERT INTO staff_modes(user_id,mode_id) VALUES(?,?)', userId, modeId);
      }
    });

    return NextResponse.json({ user_id: userId, mode_ids: modeIds });
  } catch {
    return jsonError('Could not update staff modes.');
  }
}
