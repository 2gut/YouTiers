import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';

type SummaryRow = {
  username: string;
  cards: number;
  epic: number;
  legendary: number;
};

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);

  const query = (request.nextUrl.searchParams.get('q') || '').trim().slice(0, 32);

  const rows = await db.prepare(`SELECT u.username,
      COUNT(c.id) AS cards,
      SUM(CASE WHEN c.card_rarity='epic' THEN 1 ELSE 0 END) AS epic,
      SUM(CASE WHEN c.card_rarity='legendary' THEN 1 ELSE 0 END) AS legendary
    FROM users u
    JOIN cases c ON c.user_id=u.id AND c.status='opened'
    WHERE u.banned=0${query ? ' AND u.username LIKE ?' : ''}
    GROUP BY u.id
    ORDER BY cards DESC, u.username COLLATE NOCASE
    LIMIT 24`).all(...(query ? [`%${query}%`] : [])) as SummaryRow[];

  return NextResponse.json({
    users: rows.map((row) => ({
      username: row.username,
      cards: Number(row.cards) || 0,
      epic: Number(row.epic) || 0,
      legendary: Number(row.legendary) || 0,
    })),
    me: session.username,
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
