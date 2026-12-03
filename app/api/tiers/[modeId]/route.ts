import { NextRequest, NextResponse } from 'next/server';
import db, { withTransaction, txRun } from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';

type Context = { params: { modeId: string } | Promise<{ modeId: string }> };

const playerStatuses = ['active', 'restricted', 'retired'] as const;
type PlayerStatus = (typeof playerStatuses)[number];
type NormalizedPlayer = { name: string; status: PlayerStatus };
type NormalizedTier = { name: string; players: NormalizedPlayer[] };

function normalizePlayer(value: unknown): NormalizedPlayer | null {
  if (typeof value === 'string') {
    const name = value.trim();
    return name && name.length <= 32 ? { name, status: 'active' } : null;
  }
  if (!value || typeof value !== 'object') return null;
  const input = value as Record<string, unknown>;
  const name = String(input.name ?? input.player_name ?? '').trim();
  const status = String(input.status ?? 'active');
  if (!name || name.length > 32 || !playerStatuses.includes(status as PlayerStatus)) return null;
  return { name, status: status as PlayerStatus };
}

export async function GET(_request: NextRequest, context: Context) {
  const { modeId } = await context.params;
  const mode = await db.prepare('SELECT id FROM modes WHERE id=? OR slug=?').get(Number(modeId) || -1, modeId) as { id: number } | undefined;
  if (!mode) return jsonError('Mode not found.', 404);
  const rows = await db.prepare(`SELECT t.id,t.name,t.order_index,COALESCE(json_group_array(CASE WHEN p.id IS NULL THEN NULL ELSE json_object('id',p.id,'player_name',p.player_name,'position',p.position,'status',COALESCE(p.status,'active')) END),'[]') players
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
    const body = await request.json();
    const tiers = body.tiers;
    if (!Array.isArray(tiers) || tiers.length > 30) return jsonError('tiers must be an array of at most 30 tiers.');

    const normalizedTiers: NormalizedTier[] = [];
    for (const tier of tiers) {
      const name = String(tier?.name ?? '').trim();
      if (!name || name.length > 24) return jsonError('Each tier needs a name of at most 24 characters.');
      if (!Array.isArray(tier?.players) || tier.players.length > 1000) {
        return jsonError('Each tier needs a list of players.');
      }
      const players: NormalizedPlayer[] = [];
      for (const entry of tier.players) {
        const player = normalizePlayer(entry);
        if (!player) return jsonError('Each player needs a name and a valid status.');
        players.push(player);
      }
      normalizedTiers.push({ name, players });
    }

    const uniqueNames = new Set(normalizedTiers.map((tier) => tier.name.toLocaleLowerCase()));
    if (uniqueNames.size !== normalizedTiers.length) return jsonError('Tier names must be unique.');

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
      for (let i = 0; i < normalizedTiers.length; i++) {
        const tier = normalizedTiers[i];
        const created = await txRun(tx, 'INSERT INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)', listId, tier.name, i);
        for (let pos = 0; pos < tier.players.length; pos++) {
          const player = tier.players[pos];
          await txRun(tx, 'INSERT INTO players_in_tiers(tier_id,player_name,position,status) VALUES(?,?,?,?)', created.lastInsertRowid, player.name, pos, player.status);
        }
      }
      await txRun(tx, 'UPDATE tier_lists SET updated_at=CURRENT_TIMESTAMP,created_by=? WHERE id=?', auth.user!.id, listId);
    });
    return GET(request, context);
  } catch { return jsonError('Could not save tier list.'); }
}
