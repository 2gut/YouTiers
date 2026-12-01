import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession } from '@/lib/server/auth';

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const user = await db.prepare(`SELECT id,username,email,role,avatar_url,profile_background_url,created_at
    FROM users WHERE id=? AND banned=0`).get(session.id) as {
      id: number; username: string; email: string; role: string; avatar_url: string | null; profile_background_url: string | null; created_at: string;
    } | undefined;
  if (!user) return NextResponse.json({ error: 'Profile not found' }, { status: 404 });

  const ratings = await db.prepare(`SELECT DISTINCT m.slug,m.name AS mode_name,t.name AS tier_name
    FROM players_in_tiers p
    JOIN tiers t ON t.id=p.tier_id
    JOIN tier_lists l ON l.id=t.tier_list_id
    JOIN modes m ON m.id=l.mode_id
    WHERE p.player_name=? COLLATE NOCASE
    UNION
    SELECT DISTINCT m.slug,m.name AS mode_name,t.name AS tier_name
    FROM tests x
    JOIN modes m ON m.id=x.mode_id
    JOIN tiers t ON t.id=x.result_tier_id
    WHERE x.player_name=? COLLATE NOCASE
    ORDER BY mode_name,tier_name`).all(user.username, user.username);

  const tests = await db.prepare(`SELECT x.id,x.created_at,m.name AS mode_name,t.name AS tier_name,u.username AS tester
    FROM tests x
    JOIN modes m ON m.id=x.mode_id
    LEFT JOIN tiers t ON t.id=x.result_tier_id
    JOIN users u ON u.id=x.tester_id
    WHERE x.player_name=? COLLATE NOCASE
    ORDER BY x.created_at DESC,x.id DESC LIMIT 8`).all(user.username);

  const counts = await db.prepare(`SELECT
      (SELECT COUNT(*) FROM tests WHERE player_name=? COLLATE NOCASE) AS tests_played,
      (SELECT COUNT(*) FROM tests WHERE tester_id=?) AS tests_conducted`).get(user.username, user.id) as {
        tests_played: number; tests_conducted: number;
      };

  const backgrounds = await db.prepare(`SELECT id,image_url,created_at FROM user_profile_backgrounds
    WHERE user_id=? ORDER BY created_at DESC,id DESC`).all(user.id);

  return NextResponse.json({ profile: { user, ratings, tests, counts, backgrounds } }, { headers: { 'Cache-Control': 'private, no-store' } });
}
