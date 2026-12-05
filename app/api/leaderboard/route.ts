import { NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { pointsForTier, rankedTiers, tierRank } from '@/lib/points';

type Row = {
  player_name: string;
  mode_slug: string;
  mode_name: string;
  tier_name: string;
  status: string;
};

type Entry = {
  mode_slug: string;
  mode_name: string;
  tier_name: string;
  points: number;
  status: string;
};

type LeaderboardPlayer = {
  rank: number;
  name: string;
  points: number;
  mode_count: number;
  best_tier: string;
  best_mode: string;
  status: string;
  modes: { slug: string; name: string; tier: string; points: number }[];
};

export async function GET() {
  const placeholders = rankedTiers.map(() => '?').join(',');
  const rows = await db.prepare(`SELECT p.player_name,m.slug AS mode_slug,m.name AS mode_name,t.name AS tier_name,
      COALESCE(p.status,'active') AS status
    FROM players_in_tiers p
    JOIN tiers t ON t.id=p.tier_id
    JOIN tier_lists l ON l.id=t.tier_list_id
    JOIN modes m ON m.id=l.mode_id
    WHERE t.name IN (${placeholders})`).all(...rankedTiers) as Row[];

  const players = new Map<string, { name: string; entries: Map<string, Entry> }>();
  for (const row of rows) {
    const name = String(row.player_name || '').trim();
    if (!name) continue;
    const key = name.toLocaleLowerCase();
    const points = pointsForTier(row.tier_name);
    if (!points) continue;
    const player = players.get(key) || { name, entries: new Map<string, Entry>() };
    const current = player.entries.get(row.mode_slug);
    const next: Entry = {
      mode_slug: row.mode_slug,
      mode_name: row.mode_name,
      tier_name: row.tier_name,
      points,
      status: row.status || 'active',
    };
    if (!current || next.points > current.points || (next.points === current.points && tierRank(next.tier_name) < tierRank(current.tier_name))) {
      player.entries.set(row.mode_slug, next);
    }
    players.set(key, player);
  }

  const leaderboard: LeaderboardPlayer[] = Array.from(players.values()).map((player) => {
    const entries = Array.from(player.entries.values());
    const points = entries.reduce((sum, entry) => sum + entry.points, 0);
    const best = [...entries].sort((a, b) => b.points - a.points || tierRank(a.tier_name) - tierRank(b.tier_name))[0];
    const status = entries.some((entry) => entry.status === 'restricted')
      ? 'restricted'
      : entries.some((entry) => entry.status === 'retired')
        ? 'retired'
        : 'active';
    return {
      rank: 0,
      name: player.name,
      points,
      mode_count: entries.length,
      best_tier: best?.tier_name || '',
      best_mode: best?.mode_name || '',
      status,
      modes: entries
        .sort((a, b) => b.points - a.points || a.mode_name.localeCompare(b.mode_name))
        .map((entry) => ({ slug: entry.mode_slug, name: entry.mode_name, tier: entry.tier_name, points: entry.points })),
    };
  });

  leaderboard.sort((a, b) =>
    b.points - a.points ||
    b.mode_count - a.mode_count ||
    tierRank(a.best_tier) - tierRank(b.best_tier) ||
    a.name.localeCompare(b.name, 'ru'),
  );

  const top = leaderboard.slice(0, 100).map((player, index) => ({ ...player, rank: index + 1 }));
  const totalModes = new Set(rows.map((row) => row.mode_slug)).size;

  return NextResponse.json({
    leaderboard: top,
    totalPlayers: leaderboard.length,
    totalModes,
    points: rankedTiers.reduce<Record<string, number>>((result, tier) => {
      result[tier] = pointsForTier(tier);
      return result;
    }, {}),
  }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
}
