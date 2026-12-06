import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireApiKey } from '@/lib/server/apiKeys';
import { computeLeaderboard } from '@/lib/server/leaderboard';
import { publicRoleLabel } from '@/lib/server/staff';

export const runtime = 'nodejs';

type UserRow = {
  id: number;
  username: string;
  role: string;
  tech_admin: number;
  support_role: string | null;
  avatar_url: string | null;
};

export async function GET(request: NextRequest) {
  const auth = await requireApiKey(request, 'read');
  if (auth.response) return auth.response;

  const player = new URL(request.url).searchParams.get('player')?.trim() || '';
  if (!player || player.length > 32) {
    return NextResponse.json({ error: 'Укажи ник игрока: /api/tagger/profile?player=Nick' }, { status: 400 });
  }

  const user = await db.prepare(`SELECT id,username,role,tech_admin,support_role,avatar_url
    FROM users WHERE username=? COLLATE NOCASE AND banned=0`).get(player) as UserRow | undefined;

  const known = await db.prepare(`SELECT player_name FROM (
      SELECT player_name FROM players_in_tiers WHERE player_name=? COLLATE NOCASE
      UNION ALL
      SELECT player_name FROM tests WHERE player_name=? COLLATE NOCASE AND status='completed'
    ) LIMIT 1`).get(player, player) as { player_name: string } | undefined;

  if (!user && !known) return NextResponse.json({ error: 'Игрок не найден.' }, { status: 404 });

  const name = user?.username || known?.player_name || player;
  const [ranking, counts] = await Promise.all([
    computeLeaderboard(),
    db.prepare(`SELECT
        (SELECT COUNT(*) FROM tests WHERE player_name=? COLLATE NOCASE AND status='completed') AS tests_played,
        (SELECT COUNT(*) FROM tests WHERE tester_id=? AND status='completed') AS tests_conducted`)
      .get(name, user?.id ?? -1) as Promise<{ tests_played: number; tests_conducted: number }>,
  ]);

  const entry = ranking.leaderboard.find((row) => row.name.toLocaleLowerCase() === name.toLocaleLowerCase());

  return NextResponse.json(
    {
      player: {
        name,
        registered: Boolean(user),
        role: user ? publicRoleLabel(user.role, user.tech_admin, user.support_role) : 'Игрок',
        avatar_url: user?.avatar_url ?? null,
      },
      ratings: (entry?.modes || []).map((mode) => ({
        mode: mode.name,
        slug: mode.slug,
        tier: mode.tier,
        points: mode.points,
      })),
      points: entry?.points ?? 0,
      rank: entry?.rank ?? null,
      total_players: ranking.totalPlayers,
      best_tier: entry?.best_tier ?? null,
      status: entry?.status ?? 'active',
      counts,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
