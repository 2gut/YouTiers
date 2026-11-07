import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
export async function POST(request: NextRequest) {
  const auth = await requireRole(request, ['Owner','Admin','Senior Manager','Manager','Tiertester']); if (auth.response) return auth.response;
  try {
    const body = await request.json(); const player = String(body.player_name ?? '').trim();
    const mode = db.prepare('SELECT id FROM modes WHERE id=? OR slug=?').get(Number(body.mode_id) || -1, String(body.mode_id ?? body.mode ?? '')) as { id: number } | undefined;
    const tier = body.tier_id ? db.prepare('SELECT t.id FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id WHERE t.id=? AND l.mode_id=?').get(Number(body.tier_id), mode?.id) as { id: number } | undefined : undefined;
    if (!player || player.length > 32 || !mode) return jsonError('Valid player name and mode are required.');
    if (body.tier_id && !tier) return jsonError('Tier does not belong to the selected mode.');
    const run = db.transaction(() => {
      const result = db.prepare("INSERT INTO tests(mode_id,player_name,tester_id,result_tier_id,notes) VALUES(?,?,?,?,'')").run(mode.id, player, auth.user!.id, tier?.id ?? null);
      if (tier) {
        const max = (db.prepare('SELECT COALESCE(MAX(position),-1)+1 n FROM players_in_tiers WHERE tier_id=?').get(tier.id) as { n: number }).n;
        const found = db.prepare('SELECT id FROM players_in_tiers WHERE tier_id=? AND player_name=? COLLATE NOCASE').get(tier.id, player) as { id: number } | undefined;
        if (found) db.prepare('UPDATE players_in_tiers SET position=? WHERE id=?').run(max, found.id);
        else db.prepare('INSERT INTO players_in_tiers(tier_id,player_name,position) VALUES(?,?,?)').run(tier.id, player, max);
        db.prepare('UPDATE tier_lists SET updated_at=CURRENT_TIMESTAMP WHERE mode_id=?').run(mode.id);
      }
      return Number(result.lastInsertRowid);
    });
    const id = run(); return NextResponse.json({ test: db.prepare(`SELECT tests.*,m.name mode_name,t.name tier_name,u.username tester FROM tests JOIN modes m ON m.id=tests.mode_id LEFT JOIN tiers t ON t.id=tests.result_tier_id JOIN users u ON u.id=tests.tester_id WHERE tests.id=?`).get(id) }, { status: 201 });
  } catch { return jsonError('Could not create test.'); }
}
export async function GET(request: NextRequest) {
  const auth = await requireRole(request, ['Owner','Admin','Senior Manager','Manager','Tiertester']); if (auth.response) return auth.response;
  const tests = db.prepare(`SELECT x.id,x.player_name,x.created_at,m.name mode_name,t.name tier_name,u.username tester FROM tests x JOIN modes m ON m.id=x.mode_id LEFT JOIN tiers t ON t.id=x.result_tier_id JOIN users u ON u.id=x.tester_id ORDER BY x.created_at DESC LIMIT 100`).all();
  return NextResponse.json({ tests });
}
