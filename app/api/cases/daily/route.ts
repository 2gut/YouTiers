import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession } from '@/lib/server/auth';
import { nextMoscowMidnightIso } from '@/lib/server/cases';

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const existing = await db.prepare(`SELECT 1 FROM case_daily_claims
      WHERE user_id=? AND claim_date=date('now','+3 hours')
    UNION ALL
    SELECT 1 FROM cases
      WHERE user_id=? AND source='daily' AND date(created_at,'+3 hours')=date('now','+3 hours')
    LIMIT 1`).get(session.id, session.id);
  if (existing) {
    return NextResponse.json({
      error: 'Ежедневный кейс уже получен. Следующий будет доступен после полуночи по Москве.',
      nextClaimAt: nextMoscowMidnightIso(),
    }, { status: 409 });
  }

  const created = await db.prepare("INSERT INTO cases(user_id,source,status) VALUES(?,'daily','unopened')").run(session.id);
  await db.prepare("INSERT OR IGNORE INTO case_daily_claims(user_id,claim_date) VALUES(?,date('now','+3 hours'))").run(session.id);
  const item = await db.prepare(`SELECT id,source,status,card_name,card_kind,card_tier,card_role,card_mode,card_rarity,created_at,opened_at
    FROM cases WHERE id=?`).get(created.lastInsertRowid);

  return NextResponse.json({
    case: item,
    daily: { canClaim: false, nextClaimAt: nextMoscowMidnightIso() },
  }, { status: 201 });
}
