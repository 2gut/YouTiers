import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';
import { buildCasePool, pickCaseCard } from '@/lib/server/cases';

type Context = { params: { id: string } | Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Context) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);

  const { id } = await context.params;
  const caseId = Number(id);
  if (!Number.isInteger(caseId) || caseId <= 0) return jsonError('Case not found.', 404);

  const item = await db.prepare(`SELECT id,user_id,status FROM cases WHERE id=? AND user_id=?`).get(caseId, session.id) as
    | { id: number; user_id: number; status: string }
    | undefined;
  if (!item) return jsonError('Case not found.', 404);
  if (item.status !== 'unopened') return jsonError('Этот кейс уже открыт.', 409);

  const pool = await buildCasePool();
  const card = pickCaseCard(pool);
  if (!card) return jsonError('В кейсах пока нет карточек. Добавьте игроков LT3 или стафф.', 409);

  const updated = await db.prepare(`UPDATE cases SET status='opened',card_name=?,card_kind=?,card_tier=?,card_role=?,card_mode=?,card_rarity=?,opened_at=CURRENT_TIMESTAMP
    WHERE id=? AND user_id=? AND status='unopened'`).run(card.name, card.kind, card.tier, card.role, card.mode, card.rarity, caseId, session.id);
  if (!updated.changes) return jsonError('Этот кейс уже открыт.', 409);

  const opened = await db.prepare(`SELECT id,source,status,card_name,card_kind,card_tier,card_role,card_mode,card_rarity,created_at,opened_at
    FROM cases WHERE id=?`).get(caseId);

  return NextResponse.json({ case: opened, card });
}
