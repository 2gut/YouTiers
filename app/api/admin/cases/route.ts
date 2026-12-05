import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';

async function ownerSession(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return { session: null, response: jsonError('Authentication required', 401) };
  if (session.role !== 'Owner') return { session: null, response: jsonError('Only the network owner can manage cases.', 403) };
  return { session, response: null };
}

export async function GET(request: NextRequest) {
  const auth = await ownerSession(request);
  if (auth.response) return auth.response;

  const cases = await db.prepare(`SELECT c.id,c.source,c.status,c.card_name,c.card_kind,c.card_tier,c.card_role,c.card_mode,c.card_rarity,
      c.created_at,c.opened_at,u.username,g.username AS granted_by_name
    FROM cases c
    JOIN users u ON u.id=c.user_id
    LEFT JOIN users g ON g.id=c.granted_by
    ORDER BY c.id DESC LIMIT 120`).all();

  const stats = await db.prepare(`SELECT
      (SELECT COUNT(*) FROM cases) AS total,
      (SELECT COUNT(*) FROM cases WHERE status='unopened') AS unopened,
      (SELECT COUNT(*) FROM cases WHERE status='opened') AS opened,
      (SELECT COUNT(*) FROM cases WHERE source='daily') AS daily,
      (SELECT COUNT(*) FROM cases WHERE source='admin') AS granted`).get();

  return NextResponse.json({ cases, stats });
}

export async function POST(request: NextRequest) {
  const auth = await ownerSession(request);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();
    const username = String(body.username ?? '').trim();
    const amount = Math.min(50, Math.max(1, Math.round(Number(body.amount) || 1)));
    if (!username) return jsonError('Укажите ник игрока.');
    const target = await db.prepare('SELECT id,username FROM users WHERE username=? COLLATE NOCASE AND banned=0').get(username) as
      | { id: number; username: string }
      | undefined;
    if (!target) return jsonError('Игрок с таким ником не найден.', 404);

    for (let index = 0; index < amount; index++) {
      await db.prepare("INSERT INTO cases(user_id,source,status,granted_by) VALUES(?,'admin','unopened',?)").run(target.id, auth.session!.id);
    }

    return NextResponse.json({ granted: amount, username: target.username }, { status: 201 });
  } catch {
    return jsonError('Не удалось выдать кейсы.');
  }
}
