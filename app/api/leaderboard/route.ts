import { NextResponse } from 'next/server';
import { computeLeaderboard } from '@/lib/server/leaderboard';
import { pointsForTier, rankedTiers } from '@/lib/points';

export async function GET() {
  const { leaderboard, totalPlayers, totalModes } = await computeLeaderboard();

  return NextResponse.json({
    leaderboard: leaderboard.slice(0, 100),
    totalPlayers,
    totalModes,
    points: rankedTiers.reduce<Record<string, number>>((result, tier) => {
      result[tier] = pointsForTier(tier);
      return result;
    }, {}),
  }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
}
