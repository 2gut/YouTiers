import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession } from '@/lib/server/auth';
import { publicRoleLabel } from '@/lib/server/staff';

type ProfileUser = {
  id: number;
  username: string;
  role: string;
  tech_admin?: number;
  support_role?: string | null;
  avatar_url: string | null;
  profile_background_url: string | null;
  created_at: string;
  email?: string;
  isRegistered?: boolean;
};

function publicRole(user: ProfileUser) {
  return publicRoleLabel(user.role, user.tech_admin, user.support_role);
}

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  const requestedPlayer = new URL(request.url).searchParams.get('player')?.trim() || '';

  let target: ProfileUser | undefined;
  let isRegistered = false;
  if (requestedPlayer) {
    target = await db.prepare(`SELECT id,username,role,tech_admin,support_role,avatar_url,profile_background_url,created_at
      FROM users WHERE username=? COLLATE NOCASE AND banned=0`).get(requestedPlayer) as ProfileUser | undefined;
    if (target) {
      isRegistered = true;
    } else {
      const knownPlayer = await db.prepare(`SELECT player_name,created_at FROM (
          SELECT player_name,created_at FROM players_in_tiers WHERE player_name=? COLLATE NOCASE
          UNION ALL
          SELECT player_name,created_at FROM tests WHERE player_name=? COLLATE NOCASE AND status='completed'
        ) ORDER BY created_at ASC LIMIT 1`).get(requestedPlayer, requestedPlayer) as {
          player_name: string;
          created_at: string;
        } | undefined;
      if (!knownPlayer) return NextResponse.json({ error: 'Игрок не найден.' }, { status: 404 });
      target = {
        id: 0,
        username: knownPlayer.player_name,
        role: 'Игрок',
        avatar_url: null,
        profile_background_url: null,
        created_at: knownPlayer.created_at,
      };
    }
  } else {
    if (!session) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    target = await db.prepare(`SELECT id,username,email,role,tech_admin,support_role,avatar_url,profile_background_url,created_at
      FROM users WHERE id=? AND banned=0`).get(session.id) as ProfileUser | undefined;
    if (!target) return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    isRegistered = true;
  }

  const isOwnProfile = Boolean(session && target.id > 0 && session.id === target.id);

  // Current tier per mode comes from players_in_tiers. Players who are not in a
  // tier list (for example after an admin removed them) still keep the result of
  // their latest completed test, but never both rows for the same mode.
  const ratings = await db.prepare(`SELECT m.slug,m.name AS mode_name,t.name AS tier_name
    FROM players_in_tiers p
    JOIN tiers t ON t.id=p.tier_id
    JOIN tier_lists l ON l.id=t.tier_list_id
    JOIN modes m ON m.id=l.mode_id
    WHERE p.player_name=? COLLATE NOCASE
    UNION ALL
    SELECT m.slug,m.name AS mode_name,t.name AS tier_name
    FROM tests x
    JOIN modes m ON m.id=x.mode_id
    JOIN tiers t ON t.id=x.result_tier_id
    WHERE x.player_name=? COLLATE NOCASE AND x.status='completed'
      AND x.id=(SELECT MAX(x2.id) FROM tests x2
        WHERE x2.player_name=x.player_name COLLATE NOCASE AND x2.mode_id=x.mode_id AND x2.status='completed')
      AND NOT EXISTS (SELECT 1 FROM players_in_tiers p2
        JOIN tiers t2 ON t2.id=p2.tier_id
        JOIN tier_lists l2 ON l2.id=t2.tier_list_id
        WHERE l2.mode_id=x.mode_id AND p2.player_name=x.player_name COLLATE NOCASE)
    ORDER BY mode_name,tier_name`).all(target.username, target.username);

  const tests = await db.prepare(`SELECT x.id,x.created_at,m.name AS mode_name,t.name AS tier_name,u.username AS tester
    FROM tests x
    JOIN modes m ON m.id=x.mode_id
    LEFT JOIN tiers t ON t.id=x.result_tier_id
    JOIN users u ON u.id=x.tester_id
    WHERE x.player_name=? COLLATE NOCASE AND x.status='completed'
    ORDER BY x.created_at DESC,x.id DESC LIMIT 8`).all(target.username);

  const counts = await db.prepare(`SELECT
      (SELECT COUNT(*) FROM tests WHERE player_name=? COLLATE NOCASE AND status='completed') AS tests_played,
      (SELECT COUNT(*) FROM tests WHERE tester_id=? AND status='completed') AS tests_conducted`).get(target.username, target.id) as {
        tests_played: number;
        tests_conducted: number;
      };

  const backgrounds = isOwnProfile
    ? await db.prepare(`SELECT id,image_url,created_at FROM user_profile_backgrounds
        WHERE user_id=? ORDER BY created_at DESC,id DESC`).all(target.id)
    : [];

  const user = isOwnProfile
    ? { ...target, role: publicRole(target), isRegistered }
    : {
        id: target.id,
        username: target.username,
        role: publicRole(target),
        avatar_url: target.avatar_url,
        profile_background_url: target.profile_background_url,
        created_at: target.created_at,
        isRegistered,
      };

  return NextResponse.json(
    { profile: { user, ratings, tests, counts, backgrounds, isOwnProfile } },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
