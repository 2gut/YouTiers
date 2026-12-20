import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireApiKey } from '@/lib/server/apiKeys';
import { assignTier } from '@/lib/server/tierAssignment';

export const runtime = 'nodejs';

// The Discord bot grants tiers on behalf of the network owner. Access is bound
// to the API key of the single account "2gut": every other key is rejected even
// if its owner is an Owner or Tech Admin.
const DISCORD_BOT_ACCOUNT = '2gut';

type ModeRow = { id: number; name: string; slug: string };
type TierRow = { id: number; name: string };

export async function POST(request: NextRequest) {
  const auth = await requireApiKey(request, 'write');
  if (auth.response) return auth.response;
  if (auth.user!.username.toLowerCase() !== DISCORD_BOT_ACCOUNT) {
    return NextResponse.json(
      { error: 'Выдавать тиры через Discord API может только пользователь 2gut.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const player = String(body.player ?? body.player_name ?? body.nick ?? body.nickname ?? '').trim();
    const notes = String(body.notes ?? body.note ?? body.reason ?? '').trim().slice(0, 500);
    const modeKey = String(body.mode ?? body.mode_slug ?? body.mode_id ?? 'vanilla').trim() || 'vanilla';
    const tierKey = String(body.tier ?? body.tier_name ?? body.tier_id ?? '').trim();

    if (!player || player.length > 32) {
      return NextResponse.json(
        { error: 'Укажи ник игрока (до 32 символов).' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (!tierKey) {
      return NextResponse.json(
        { error: 'Укажи тир: tier.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const mode = await db.prepare(`SELECT id,name,slug FROM modes
      WHERE id=? OR slug=? COLLATE NOCASE OR name=? COLLATE NOCASE`)
      .get(Number(modeKey) || -1, modeKey, modeKey) as ModeRow | undefined;
    if (!mode) {
      return NextResponse.json(
        { error: 'Режим не найден.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const tier = await db.prepare(`SELECT t.id,t.name FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id
      WHERE l.mode_id=? AND (t.id=? OR t.name=? COLLATE NOCASE)`)
      .get(mode.id, Number(tierKey) || -1, tierKey) as TierRow | undefined;
    if (!tier) {
      const available = await db.prepare(`SELECT t.name FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id
        WHERE l.mode_id=? ORDER BY t.order_index`).all(mode.id) as { name: string }[];
      const list = available.map((row) => row.name).join(', ');
      return NextResponse.json(
        { error: `В режиме ${mode.name} нет тира «${tierKey}».${list ? ` Доступные тиры: ${list}.` : ''}` },
        { status: 404, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const testId = await assignTier({
      modeId: mode.id,
      playerName: player,
      tierId: tier.id,
      testerId: auth.user!.id,
      notes,
    });

    const test = await db.prepare(`SELECT x.id,x.player_name,x.notes,x.created_at,
        m.name AS mode,m.slug AS mode_slug,t.name AS tier,u.username AS tester
      FROM tests x
      JOIN modes m ON m.id=x.mode_id
      JOIN tiers t ON t.id=x.result_tier_id
      JOIN users u ON u.id=x.tester_id
      WHERE x.id=?`).get(testId);

    return NextResponse.json(
      { ok: true, test, player: { name: player, mode: mode.slug, tier: tier.name } },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'Не удалось сохранить тест.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
