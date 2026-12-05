import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { roles, requireRole, jsonError } from '@/lib/server/auth';

type Context = { params: { id: string } | Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager']);
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const target = await db.prepare('SELECT id,role,tech_admin,support_role FROM users WHERE id=?').get(Number(id)) as
    | { id: number; role: string; tech_admin: number; support_role: string | null }
    | undefined;
  if (!target) return jsonError('User not found.', 404);

  try {
    const body = await request.json();
    const actor = auth.user!;
    const updates: string[] = [];
    const values: (string | number | null)[] = [];

    if (body.role !== undefined) {
      if (!roles.includes(body.role)) return jsonError('Invalid role.');
      const isOwner = actor.role === 'Owner' || actor.role === 'Tech Admin';
      const isSeniorManagerPromotion = actor.role === 'Senior Manager'
        && body.role === 'Manager'
        && !target.tech_admin
        && !target.support_role
        && ['User', 'Tiertester', 'Manager'].includes(target.role);
      if (!isOwner && !isSeniorManagerPromotion) return jsonError('Only the Owner can assign this role.', 403);
      if (body.role === 'Tech Admin') {
        updates.push('role=?', 'tech_admin=?', 'support_role=?');
        values.push('Admin', 1, null);
      } else if (body.role === 'Moderator' || body.role === 'Helper') {
        // Discord support roles do not grant access to the admin panel, so the
        // database role stays 'User' and only the support flag is set.
        updates.push('role=?', 'tech_admin=?', 'support_role=?');
        values.push('User', 0, body.role);
      } else {
        updates.push('role=?', 'tech_admin=?', 'support_role=?');
        values.push(body.role, 0, null);
      }
    }

    if (body.tech_admin !== undefined) {
      if (actor.role !== 'Owner' && actor.role !== 'Tech Admin') return jsonError('Only the Owner can manage Tech Admins.', 403);
      updates.push('tech_admin=?');
      values.push(body.tech_admin ? 1 : 0);
    }

    if (body.banned !== undefined) {
      if (actor.role === 'Senior Manager') return jsonError('Only Admin or Owner can ban users.', 403);
      if (target.role === 'Owner') return jsonError('The Owner account cannot be banned.', 403);
      updates.push('banned=?');
      values.push(body.banned ? 1 : 0);
    }

    if (!updates.length) return jsonError('No supported changes supplied.');
    values.push(target.id);
    await db.prepare(`UPDATE users SET ${updates.join(',')} WHERE id=?`).run(...values);
    const user = await db.prepare(`SELECT id,username,email,
      CASE WHEN tech_admin=1 THEN 'Tech Admin'
        WHEN support_role IN ('Moderator','Helper') THEN support_role
        ELSE role END AS role,
      tech_admin,support_role,avatar_url,created_at,banned FROM users WHERE id=?`).get(target.id);
    return NextResponse.json({ user });
  } catch {
    return jsonError('Could not update user.');
  }
}
