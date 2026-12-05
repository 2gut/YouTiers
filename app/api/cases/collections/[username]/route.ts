import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';

type Context = { params: { username: string } | Promise<{ username: string }> };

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

export async function GET(request: NextRequest, context: Context) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);

  const { username } = await context.params;
  const name = decodeURIComponent(username || '').trim();
  if (!name) return jsonError('Игрок не найден.', 404);

  const user = await db.prepare('SELECT id,username FROM users WHERE username=? COLLATE NOCASE AND banned=0').get(name) as
    | { id: number; username: string }
    | undefined;
  if (!user) return jsonError('Игрок не найден.', 404);

  const collection = await db.prepare(`SELECT id,source,status,card_name,card_kind,card_tier,card_role,card_mode,card_rarity,created_at,opened_at
    FROM cases WHERE user_id=? AND status='opened' ORDER BY id DESC LIMIT 300`).all(user.id) as CaseRow[];

  const stats = { total: collection.length, rare: 0, epic: 0, legendary: 0 };
  for (const card of collection) {
    if (card.card_rarity === 'legendary') stats.legendary += 1;
    else if (card.card_rarity === 'epic') stats.epic += 1;
    else stats.rare += 1;
  }

  return NextResponse.json({
    username: user.username,
    collection,
    stats,
    isSelf: user.id === session.id,
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
