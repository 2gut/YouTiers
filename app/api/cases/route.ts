import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession } from '@/lib/server/auth';
import { buildCasePool, nextMoscowMidnightIso } from '@/lib/server/cases';

type CaseRow = {
  id: number;
  source: 'daily' | 'admin';
  status: 'unopened' | 'opened';
  card_name: string | null;
  card_kind: 'player' | 'staff' | null;
  card_tier: string | null;
  card_role: string | null;
  card_mode: string | null;
  card_rarity: 'rare' | 'epic' | 'legendary' | null;
  created_at: string;
  opened_at: string | null;
};

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const rows = await db.prepare(`SELECT id,source,status,card_name,card_kind,card_tier,card_role,card_mode,card_rarity,created_at,opened_at
    FROM cases WHERE user_id=? ORDER BY id DESC LIMIT 300`).all(session.id) as CaseRow[];
  // The daily claim is tracked separately so deleting an opened daily card
  // does not give the player a second free case on the same day.
  const dailyClaim = await db.prepare(`SELECT 1 FROM case_daily_claims
      WHERE user_id=? AND claim_date=date('now','+3 hours')
    UNION ALL
    SELECT 1 FROM cases
      WHERE user_id=? AND source='daily' AND date(created_at,'+3 hours')=date('now','+3 hours')
    LIMIT 1`).get(session.id, session.id);
  const pool = await buildCasePool();

  return NextResponse.json({
    cases: rows,
    unopened: rows.filter((row) => row.status === 'unopened'),
    collection: rows.filter((row) => row.status === 'opened'),
    daily: {
      canClaim: !dailyClaim,
      nextClaimAt: dailyClaim ? nextMoscowMidnightIso() : null,
    },
    pool: {
      players: pool.playerCount,
      staff: pool.staffCount,
      total: pool.cards.length,
    },
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
