import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
type Context = { params: { modeId: string } | Promise<{ modeId: string }> };
export async function GET(_request: NextRequest, context: Context) {
  const { modeId } = await context.params;
  const mode = db.prepare('SELECT id FROM modes WHERE id=? OR slug=?').get(Number(modeId) || -1, modeId) as { id: number } | undefined;
  if (!mode) return jsonError('Mode not found.', 404);
  const tiers = db.prepare(`SELECT t.id,t.name,t.order_index,COALESCE(json_group_array(CASE WHEN p.id IS NULL THEN NULL ELSE json_object('id',p.id,'player_name',p.player_name,'position',p.position) END),'[]') players
    FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id LEFT JOIN players_in_tiers p ON p.tier_id=t.id
    WHERE l.mode_id=? GROUP BY t.id ORDER BY t.order_index`).all(mode.id).map((row: any) => ({ ...row, players: JSON.parse(row.players).filter(Boolean) }));
  return NextResponse.json({ tiers });
}

export async function PUT(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Tiertester','Manager','Senior Manager','Admin','Owner']); if (auth.response) return auth.response;
  const { modeId } = await context.params;
  const mode = db.prepare('SELECT id FROM modes WHERE id=? OR slug=?').get(Number(modeId) || -1, modeId) as { id: number } | undefined;
  if (!mode) return jsonError('Mode not found.', 404);
  try {
    const body = await request.json(); const tiers = body.tiers;
    if (!Array.isArray(tiers) || tiers.length > 30) return jsonError('tiers must be an array of at most 30 tiers.');
    for (const tier of tiers) if (!String(tier.name ?? '').trim() || String(tier.name).length > 24 || !Array.isArray(tier.players) || tier.players.length > 1000 || tier.players.some((p: unknown) => typeof p !== 'string' || !p.trim() || p.length > 32)) return jsonError('Each tier needs a name and a list of player names.');
    const list = db.prepare('SELECT id FROM tier_lists WHERE mode_id=?').get(mode.id) as { id: number } | undefined;
    const run = db.transaction(() => {
      let listId = list?.id;
      if (!listId) listId = Number(db.prepare('INSERT INTO tier_lists(mode_id,created_by) VALUES(?,?)').run(mode.id, auth.user!.id).lastInsertRowid);
      db.prepare('DELETE FROM tiers WHERE tier_list_id=?').run(listId);
      const addTier = db.prepare('INSERT INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)');
      const addPlayer = db.prepare('INSERT INTO players_in_tiers(tier_id,player_name,position) VALUES(?,?,?)');
      tiers.forEach((tier: any, i: number) => { const tid = addTier.run(listId, String(tier.name).trim(), i).lastInsertRowid; tier.players.forEach((name: string, pos: number) => addPlayer.run(tid, name.trim(), pos)); });
      db.prepare("UPDATE tier_lists SET updated_at=CURRENT_TIMESTAMP,created_by=? WHERE id=?").run(auth.user!.id, listId);
    });
    run(); return GET(request, context);
  } catch { return jsonError('Could not save tier list.'); }
}
