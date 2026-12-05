import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';

type Context = { params: { id: string } | Promise<{ id: string }> };

export async function DELETE(request: NextRequest, context: Context) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);

  const { id } = await context.params;
  const caseId = Number(id);
  if (!Number.isInteger(caseId) || caseId <= 0) return jsonError('Карточка не найдена.', 404);

  const item = await db.prepare("SELECT id,source,created_at FROM cases WHERE id=? AND user_id=? AND status='opened'").get(caseId, session.id) as
    | { id: number; source: 'daily' | 'admin'; created_at: string }
    | undefined;
  if (!item) return jsonError('Карточка не найдена или ещё не открыта.', 404);

  await db.prepare('DELETE FROM cases WHERE id=? AND user_id=?').run(caseId, session.id);

  // Keep the daily claim for that Moscow day so deleting the card does not
  // unlock a second free case.
  if (item.source === 'daily') {
    await db.prepare(`INSERT OR IGNORE INTO case_daily_claims(user_id,claim_date)
      SELECT ?,date(?,'+3 hours')`).run(session.id, item.created_at);
  }

  return NextResponse.json({ deleted: true, id: caseId });
}
