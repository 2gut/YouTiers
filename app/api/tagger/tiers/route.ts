import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireApiKey } from '@/lib/server/apiKeys';

export const runtime = 'nodejs';

type Row = {
  mode_id: number;
  mode_slug: string;
  mode_name: string;
  tier_id: number | null;
  tier_name: string | null;
  order_index: number | null;
  player_name: string | null;
  position: number | null;
  status: string | null;
};

type ApiTier = {
  id: number;
  name: string;
  order: number;
  players: { name: string; status: string; position: number }[];
};

export async function GET(request: NextRequest) {
  const auth = await requireApiKey(request, 'read');
  if (auth.response) return auth.response;

  const requested = new URL(request.url).searchParams.get('mode')?.trim() || '';
  const rows = await db.prepare(`SELECT m.id AS mode_id,m.slug AS mode_slug,m.name AS mode_name,
      t.id AS tier_id,t.name AS tier_name,t.order_index,
      p.player_name,p.position,COALESCE(p.status,'active') AS status
    FROM modes m
    LEFT JOIN tier_lists l ON l.mode_id=m.id
    LEFT JOIN tiers t ON t.tier_list_id=l.id
    LEFT JOIN players_in_tiers p ON p.tier_id=t.id
    ORDER BY m.id,t.order_index,p.position,p.player_name COLLATE NOCASE`).all() as Row[];

  const modes = new Map<number, { id: number; slug: string; name: string; tiers: ApiTier[] }>();
  const tiers = new Map<number, ApiTier>();
  for (const row of rows) {
    if (!modes.has(row.mode_id)) {
      modes.set(row.mode_id, { id: row.mode_id, slug: row.mode_slug, name: row.mode_name, tiers: [] });
    }
    if (row.tier_id == null) continue;
    let tier = tiers.get(row.tier_id);
    if (!tier) {
      tier = { id: row.tier_id, name: row.tier_name || '', order: Number(row.order_index ?? 0), players: [] };
      tiers.set(row.tier_id, tier);
      modes.get(row.mode_id)!.tiers.push(tier);
    }
    if (row.player_name) {
      tier.players.push({
        name: row.player_name,
        status: row.status || 'active',
        position: Number(row.position ?? 0),
      });
    }
  }

  const all = Array.from(modes.values());
  if (requested) {
    const needle = requested.toLowerCase();
    const match = all.find(
      (mode) => mode.slug.toLowerCase() === needle || mode.name.toLowerCase() === needle || String(mode.id) === requested,
    );
    if (!match) return NextResponse.json({ error: 'Режим не найден.' }, { status: 404 });
    return NextResponse.json(
      { mode: { id: match.id, slug: match.slug, name: match.name }, tiers: match.tiers },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  return NextResponse.json({ modes: all }, { headers: { 'Cache-Control': 'no-store' } });
}
