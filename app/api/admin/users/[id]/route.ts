import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { roles, requireRole, jsonError } from '@/lib/server/auth';
type Context = { params: { id: string } | Promise<{ id: string }> };
export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner','Admin','Senior Manager']); if (auth.response) return auth.response;
  const { id } = await context.params; const target = await db.prepare('SELECT id,role FROM users WHERE id=?').get(Number(id)) as { id: number; role: string } | undefined;
  if (!target) return jsonError('User not found.', 404);
  try {
    const body = await request.json(); const actor = auth.user!;
    const updates: string[] = []; const values: (string | number)[] = [];
    if (body.role !== undefined) {
      if (!roles.includes(body.role)) return jsonError('Invalid role.');
      if (actor.role !== 'Owner' && (actor.role !== 'Senior Manager' || body.role !== 'Manager' || target.role === 'Owner')) return jsonError('Only the Owner can assign this role.', 403);
      updates.push('role=?'); values.push(body.role);
    }
    if (body.banned !== undefined) {
      if (actor.role === 'Senior Manager') return jsonError('Only Admin or Owner can ban users.', 403);
      if (target.role === 'Owner') return jsonError('The Owner account cannot be banned.', 403);
      updates.push('banned=?'); values.push(body.banned ? 1 : 0);
    }
    if (!updates.length) return jsonError('No supported changes supplied.');
    values.push(target.id); await db.prepare(`UPDATE users SET ${updates.join(',')} WHERE id=?`).run(...values);
    const user = await db.prepare('SELECT id,username,email,role,avatar_url,created_at,banned FROM users WHERE id=?').get(target.id);
    return NextResponse.json({ user });
  } catch { return jsonError('Could not update user.'); }
}
