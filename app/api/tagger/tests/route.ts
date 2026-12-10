import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireApiKey } from '@/lib/server/apiKeys';
import { canTakeQueueTest } from '@/lib/server/queue';
import { isOwnerOrTechAdmin } from '@/lib/server/staff';
import { assignTier } from '@/lib/server/tierAssignment';

export const runtime = 'nodejs';

type ModeRow = { id: number; name: string; slug: string };
type TierRow = { id: number; name: string };

export async function POST(request: NextRequest) {
  const auth = await requireApiKey(request, 'write');
  if (auth.response) return auth.response;
  if (!isOwnerOrTechAdmin(auth.user!.role)) {
    return NextResponse.json(
      { error: 'Выдавать тиры через API может только владелец сети или тех-админ.' },
      { status: 403 },
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const player = String(body.player ?? body.player_name ?? '').trim();
    const notes = String(body.notes ?? body.note ?? '').trim().slice(0, 500);
    const modeKey = String(body.mode ?? body.mode_slug ?? body.mode_id ?? '').trim();
    const tierKey = String(body.tier ?? body.tier_name ?? body.tier_id ?? '').trim();

    if (!player || player.length > 32) {
      return NextResponse.json({ error: 'Укажи ник игрока (до 32 символов).' }, { status: 400 });
    }
    if (!modeKey) return NextResponse.json({ error: 'Укажи режим: mode.' }, { status: 400 });
    if (!tierKey) return NextResponse.json({ error: 'Укажи тир: tier.' }, { status: 400 });

    const mode = await db.prepare(`SELECT id,name,slug FROM modes
      WHERE id=? OR slug=? COLLATE NOCASE OR name=? COLLATE NOCASE`)
      .get(Number(modeKey) || -1, modeKey, modeKey) as ModeRow | undefined;
    if (!mode) return NextResponse.json({ error: 'Режим не найден.' }, { status: 404 });

    const tier = await db.prepare(`SELECT t.id,t.name FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id
      WHERE l.mode_id=? AND (t.id=? OR t.name=? COLLATE NOCASE)`)
      .get(mode.id, Number(tierKey) || -1, tierKey) as TierRow | undefined;
    if (!tier) return NextResponse.json({ error: `В режиме ${mode.name} нет тира «${tierKey}».` }, { status: 404 });

    if (!(await canTakeQueueTest(auth.user!, mode.id))) {
      return NextResponse.json({ error: 'Ты не назначен на этот режим.' }, { status: 403 });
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
      { test, player: { name: player, mode: mode.slug, tier: tier.name } },
      { status: 201, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'Не удалось сохранить тест.' }, { status: 500 });
  }
}
