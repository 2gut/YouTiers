import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
import { canTakeQueueTest } from '@/lib/server/queue';
import { assignTier } from '@/lib/server/tierAssignment';
export async function POST(request: NextRequest) {
  const auth = await requireRole(request, ['Owner','Admin','Senior Manager','Manager','Tiertester']); if (auth.response) return auth.response;
  try {
    const body = await request.json(); const player = String(body.player_name ?? '').trim();
    const mode = await db.prepare('SELECT id FROM modes WHERE id=? OR slug=?').get(Number(body.mode_id) || -1, String(body.mode_id ?? body.mode ?? '')) as { id: number } | undefined;
    const tier = body.tier_id ? await db.prepare('SELECT t.id FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id WHERE t.id=? AND l.mode_id=?').get(Number(body.tier_id), mode?.id ?? -1) as { id: number } | undefined : undefined;
    if (!player || player.length > 32 || !mode) return jsonError('Valid player name and mode are required.');
    if (body.tier_id && !tier) return jsonError('Tier does not belong to the selected mode.');
    if (!(await canTakeQueueTest(auth.user!, mode.id))) return jsonError('Ты не назначен на этот режим.', 403);
    const id = await assignTier({ modeId: mode.id, playerName: player, tierId: tier?.id ?? null, testerId: auth.user!.id });
    const test = await db.prepare(`SELECT tests.*,m.name mode_name,t.name tier_name,u.username tester FROM tests JOIN modes m ON m.id=tests.mode_id LEFT JOIN tiers t ON t.id=tests.result_tier_id JOIN users u ON u.id=tests.tester_id WHERE tests.id=?`).get(id);
    return NextResponse.json({ test }, { status: 201 });
  } catch { return jsonError('Could not create test.'); }
}
export async function GET(request: NextRequest) {
  const auth = await requireRole(request, ['Owner','Admin','Senior Manager','Manager','Tiertester']); if (auth.response) return auth.response;
  const tests = await db.prepare(`SELECT x.id,x.player_name,x.created_at,m.name mode_name,t.name tier_name,u.username tester FROM tests x JOIN modes m ON m.id=x.mode_id LEFT JOIN tiers t ON t.id=x.result_tier_id JOIN users u ON u.id=x.tester_id WHERE x.status='completed' ORDER BY x.created_at DESC LIMIT 100`).all();
  return NextResponse.json({ tests });
}
