import { NextRequest, NextResponse } from 'next/server';
import db, { withTransaction, txRun } from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
import { DELETED_ACCOUNT_USERNAME, ensureDeletedAccountId } from '@/lib/server/accounts';

export async function GET(request: NextRequest) {
  const auth = await requireRole(request, ['Owner','Admin','Senior Manager']); if (auth.response) return auth.response;
  const users = await db.prepare(`SELECT u.id,u.username,u.email,
    CASE WHEN u.tech_admin=1 THEN 'Tech Admin'
      WHEN u.support_role IN ('Moderator','Helper') THEN u.support_role
      ELSE u.role END AS role,
    u.tech_admin,u.support_role,u.avatar_url,u.profile_background_url,u.created_at,u.banned,
    (SELECT COUNT(*) FROM user_profile_backgrounds b WHERE b.user_id=u.id) AS background_count
    FROM users u WHERE u.username<>? ORDER BY u.created_at DESC`).all(DELETED_ACCOUNT_USERNAME);
  return NextResponse.json({ users });
}

// Permanently removes an account by nickname. Tests the account conducted are
// kept and reassigned to the "Удалённый аккаунт" placeholder, everything else
// (cases, backgrounds, staff modes, daily claims) is deleted by the schema.
export async function DELETE(request: NextRequest) {
  const auth = await requireRole(request, ['Owner']);
  if (auth.response) return auth.response;

  const username = new URL(request.url).searchParams.get('username')?.trim() || '';
  if (!username) return jsonError('Укажите ник аккаунта для удаления.');
  if (username === DELETED_ACCOUNT_USERNAME) return jsonError('Системный аккаунт нельзя удалить.');

  const target = await db.prepare('SELECT id,username,role,tech_admin FROM users WHERE username=? COLLATE NOCASE').get(username) as
    | { id: number; username: string; role: string; tech_admin: number }
    | undefined;
  if (!target) return jsonError('Аккаунт с таким ником не найден.', 404);
  if (target.id === auth.user!.id) return jsonError('Нельзя удалить собственный аккаунт.');
  if (target.role === 'Owner') return jsonError('Аккаунт владельца удалить нельзя.', 403);
  if (auth.user!.role === 'Tech Admin' && target.tech_admin) return jsonError('Тех-админа может удалить только владелец.', 403);

  try {
    await withTransaction(async (tx) => {
      const placeholderId = await ensureDeletedAccountId(tx);
      await txRun(tx, 'UPDATE tests SET tester_id=? WHERE tester_id=?', placeholderId, target.id);
      await txRun(tx, 'DELETE FROM users WHERE id=?', target.id);
    });
  } catch {
    return jsonError('Не удалось удалить аккаунт. Попробуйте ещё раз.', 500);
  }

  return NextResponse.json({ deleted: { id: target.id, username: target.username } });
}
