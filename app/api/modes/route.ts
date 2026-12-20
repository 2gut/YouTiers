import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError, getSession } from '@/lib/server/auth';
import { testerModeIds } from '@/lib/server/testPermissions';

export async function GET(request: NextRequest) {
  const modes = await db.prepare(`SELECT m.*, COUNT(DISTINCT p.id) AS player_count,
    (SELECT COUNT(*) FROM tests x WHERE x.mode_id=m.id AND x.status='completed' AND x.created_at >= datetime('now','-30 days')) AS tests_month
    FROM modes m LEFT JOIN tier_lists l ON l.mode_id=m.id LEFT JOIN tiers t ON t.tier_list_id=l.id
    LEFT JOIN players_in_tiers p ON p.tier_id=t.id GROUP BY m.id ORDER BY m.id`).all();
  // Testers only see the modes they were assigned to in the admin panel.
  const allowed = await testerModeIds(await getSession(request));
  return NextResponse.json({ modes, tester_modes: allowed });
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(request, ['Owner']); if (auth.response) return auth.response;
  return jsonError('Создание новых режимов отключено: на сайте доступен только Vanilla.', 403);
}
