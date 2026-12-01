import { NextRequest, NextResponse } from 'next/server';
import db, { withTransaction, txRun } from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
type Context = { params: { modeId: string } | Promise<{ modeId: string }> };
export async function GET(_request: NextRequest, context: Context) {
  const { modeId } = await context.params;
  const mode = await db.prepare('SELECT id FROM modes WHERE id=? OR slug=?').get(Number(modeId) || -1, modeId) as { id: number } | undefined;
  if (!mode) return jsonError('Mode not found.', 404);
  const rows = await db.prepare(`SELECT t.id,t.name,t.order_index,COALESCE(json_group_array(CASE WHEN p.id IS NULL THEN NULL ELSE json_object('id',p.id,'player_name',p.player_name,'position',p.position) END),'[]') players
    FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id LEFT JOIN players_in_tiers p ON p.tier_id=t.id
    WHERE l.mode_id=? GROUP BY t.id ORDER BY t.order_index`).all(mode.id) as any[];
  const tiers = rows.map((row: any) => ({ ...row, players: JSON.parse(row.players).filter(Boolean) }));
  return NextResponse.json({ tiers });
}

export async function PUT(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Tiertester','Manager','Senior Manager','Admin','Owner']); if (auth.response) return auth.response;
  const { modeId } = await context.params;
  const mode = await db.prepare('SELECT id FROM modes WHERE id=? OR slug=?').get(Number(modeId) || -1, modeId) as { id: number } | undefined;
  if (!mode) return jsonError('Mode not found.', 404);
  try {
    const body = await request.json(); const tiers = body.tiers;
    if (!Array.isArray(tiers) || tiers.length > 30) return jsonError('tiers must be an array of at most 30 tiers.');
    for (const tier of tiers) if (!String(tier.name ?? '').trim() || String(tier.name).length > 24 || !Array.isArray(tier.players) || tier.players.length > 1000 || tier.players.some((p: unknown) => typeof p !== 'string' || !p.trim() || p.length > 32)) return jsonError('Each tier needs a name and a list of player names.');
    const list = await db.prepare('SELECT id FROM tier_lists WHERE mode_id=?').get(mode.id) as { id: number } | undefined;
    await withTransaction(async (tx) => {
      let listId = list?.id ?? 0;
      if (!listId) {
        const created = await txRun(tx, 'INSERT INTO tier_lists(mode_id,created_by) VALUES(?,?)', mode.id, auth.user!.id);
        listId = created.lastInsertRowid;
      }
      await txRun(tx, 'DELETE FROM players_in_tiers WHERE tier_id IN (SELECT id FROM tiers WHERE tier_list_id=?)', listId);
      await txRun(tx, 'UPDATE tests SET result_tier_id=NULL WHERE result_tier_id IN (SELECT id FROM tiers WHERE tier_list_id=?)', listId);
      await txRun(tx, 'DELETE FROM tiers WHERE tier_list_id=?', listId);
      for (let i = 0; i < tiers.length; i++) {
        const tier = tiers[i];
        const created = await txRun(tx, 'INSERT INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)', listId, String(tier.name).trim(), i);
        for (let pos = 0; pos < tier.players.length; pos++) {
          await txRun(tx, 'INSERT INTO players_in_tiers(tier_id,player_name,position) VALUES(?,?,?)', created.lastInsertRowid, tier.players[pos].trim(), pos);
        }
      }
      await txRun(tx, 'UPDATE tier_lists SET updated_at=CURRENT_TIMESTAMP,created_by=? WHERE id=?', auth.user!.id, listId);
    });
    return GET(request, context);
  } catch { return jsonError('Could not save tier list.'); }
}
