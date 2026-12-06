import { NextRequest, NextResponse } from 'next/server';
import db, { withTransaction, txGet, txRun } from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';
import { canManageQueue, canTakeQueueTest, canTestQueue, queueDetail, setTesterQueue, testerInQueue } from '@/lib/server/queue';

type Context = { params: { slug: string } | Promise<{ slug: string }> };

async function resolveMode(slug: string) {
  const row = await db.prepare('SELECT id,name,slug FROM modes WHERE slug=? OR CAST(id AS TEXT)=?')
    .get(slug, slug);
  return row as { id: number; name: string; slug: string } | undefined;
}

export async function GET(request: NextRequest, context: Context) {
  const { slug } = await context.params;
  const session = await getSession(request);
  const payload = await queueDetail(slug, session);
  if (!payload) return jsonError('Mode not found.', 404);
  return NextResponse.json(payload, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(request: NextRequest, context: Context) {
  const { slug } = await context.params;
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);

  const mode = await resolveMode(slug);
  if (!mode) return jsonError('Mode not found.', 404);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid request.');
  }
  const action = String(body.action ?? '');

  const queueRow = await db.prepare('SELECT status,capacity FROM test_queues WHERE mode_id=?')
    .get(mode.id) as { status: string; capacity: number } | undefined;
  const queueStatus = queueRow?.status ?? 'open';
  const capacity = queueRow?.capacity ?? 50;

  try {
    if (action === 'join') {
      if (queueStatus !== 'open') return jsonError('Очередь сейчас закрыта.', 400);
      const existing = await db.prepare("SELECT id FROM queue_entries WHERE mode_id=? AND user_id=? AND status IN ('waiting','in_progress')")
        .get(mode.id, session.id);
      if (existing) return jsonError('Ты уже в очереди этого режима.', 400);
      const waiting = await db.prepare("SELECT COUNT(*) AS n FROM queue_entries WHERE mode_id=? AND status='waiting'")
        .get(mode.id) as { n: number } | undefined;
      if ((waiting?.n ?? 0) >= capacity) return jsonError('Очередь заполнена.', 400);
      await db.prepare('INSERT INTO queue_entries(mode_id,user_id,player_name) VALUES(?,?,?)')
        .run(mode.id, session.id, session.username);
      return NextResponse.json({ ok: true });
    }

    if (action === 'leave') {
      const result = await db.prepare("UPDATE queue_entries SET status='left',updated_at=CURRENT_TIMESTAMP WHERE mode_id=? AND user_id=? AND status='waiting'")
        .run(mode.id, session.id);
      if (!result.changes) return jsonError('Ты не стоишь в очереди.', 400);
      return NextResponse.json({ ok: true });
    }

    if (action === 'tester_join' || action === 'tester_leave') {
      if (!canTestQueue(session.role)) return jsonError('Этот аккаунт не проводит тир-тесты.', 403);
      if (action === 'tester_join') {
        if (!(await canTakeQueueTest(session, mode.id))) return jsonError('Ты не назначен на этот режим.', 403);
        await setTesterQueue(session.id, mode.id, true);
        return NextResponse.json({ ok: true, joined: true });
      }
      const busy = await db.prepare("SELECT id FROM queue_entries WHERE mode_id=? AND tester_id=? AND status='in_progress' LIMIT 1")
        .get(mode.id, session.id);
      if (busy) return jsonError('Сначала заверши активный тест в этом режиме.', 400);
      await setTesterQueue(session.id, mode.id, false);
      return NextResponse.json({ ok: true, joined: false });
    }

    if (action === 'take') {
      if (!canTestQueue(session.role)) return jsonError('Insufficient permissions', 403);
      if (!(await canTakeQueueTest(session, mode.id))) return jsonError('Ты не назначен на этот режим.', 403);
      if (!(await testerInQueue(session.id, mode.id))) return jsonError('Сначала встань в очередь тестеров этого режима.', 403);
      if (queueStatus !== 'open') return jsonError('Очередь сейчас закрыта.', 400);
      const busy = await db.prepare("SELECT id FROM queue_entries WHERE tester_id=? AND status='in_progress' LIMIT 1").get(session.id);
      if (busy) return jsonError('Сначала заверши текущий тест.', 400);

      const entryId = Number(body.entryId) || 0;
      const entry = entryId
        ? await db.prepare("SELECT id,user_id,player_name FROM queue_entries WHERE id=? AND mode_id=? AND status='waiting'")
          .get(entryId, mode.id) as { id: number; user_id: number; player_name: string } | undefined
        : await db.prepare("SELECT id,user_id,player_name FROM queue_entries WHERE mode_id=? AND status='waiting' AND user_id<>? ORDER BY id LIMIT 1")
          .get(mode.id, session.id) as { id: number; user_id: number; player_name: string } | undefined;
      if (!entry) return jsonError('В очереди нет игроков.', 400);
      if (entry.user_id === session.id) return jsonError('Нельзя тестировать самого себя.', 400);

      const testId = await withTransaction(async (tx) => {
        const test = await txRun(tx,
          "INSERT INTO tests(mode_id,player_name,tester_id,result_tier_id,status,notes) VALUES(?,?,?,NULL,'in_progress','')",
          mode.id, entry.player_name, session.id);
        const updated = await txRun(tx,
          "UPDATE queue_entries SET status='in_progress',tester_id=?,test_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='waiting'",
          session.id, test.lastInsertRowid, entry.id);
        if (!updated.changes) throw new Error('TAKEN');
        return test.lastInsertRowid;
      });
      return NextResponse.json({ ok: true, testId });
    }

    if (action === 'complete') {
      if (!canTestQueue(session.role)) return jsonError('Insufficient permissions', 403);
      const entryId = Number(body.entryId) || 0;
      const tierName = String(body.tier ?? '').trim().toUpperCase();
      const notes = String(body.notes ?? '').trim().slice(0, 500);
      const entry = await db.prepare("SELECT id,player_name,test_id,tester_id FROM queue_entries WHERE id=? AND mode_id=? AND status='in_progress'")
        .get(entryId, mode.id) as { id: number; player_name: string; test_id: number | null; tester_id: number | null } | undefined;
      if (!entry) return jsonError('Активный тест не найден.', 404);
      if (entry.tester_id !== session.id && !canManageQueue(session.role)) {
        return jsonError('Этот тест ведёт другой тестер.', 403);
      }
      const tier = await db.prepare(`SELECT t.id,t.name FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id
        WHERE l.mode_id=? AND t.name=? COLLATE NOCASE`).get(mode.id, tierName) as { id: number; name: string } | undefined;
      if (!tier) return jsonError('Выбери тир из списка режима.', 400);

      await withTransaction(async (tx) => {
        let testId = entry.test_id;
        if (testId) {
          await txRun(tx, "UPDATE tests SET result_tier_id=?,status='completed',notes=? WHERE id=?", tier.id, notes, testId);
        } else {
          const created = await txRun(tx,
            "INSERT INTO tests(mode_id,player_name,tester_id,result_tier_id,status,notes) VALUES(?,?,?,?,'completed',?)",
            mode.id, entry.player_name, session.id, tier.id, notes);
          testId = created.lastInsertRowid;
        }
        // A player can only be in one tier per mode. Re-testing moves them.
        await txRun(tx, `DELETE FROM players_in_tiers WHERE player_name=? COLLATE NOCASE AND tier_id IN (
          SELECT t.id FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id WHERE l.mode_id=?)`, entry.player_name, mode.id);
        const maxRow = await txGet<{ n: number }>(tx, 'SELECT COALESCE(MAX(position),-1)+1 AS n FROM players_in_tiers WHERE tier_id=?', tier.id);
        await txRun(tx, "INSERT INTO players_in_tiers(tier_id,player_name,position,status) VALUES(?,?,?,'active')",
          tier.id, entry.player_name, maxRow?.n ?? 0);
        await txRun(tx, 'UPDATE tier_lists SET updated_at=CURRENT_TIMESTAMP WHERE mode_id=?', mode.id);
        await txRun(tx, "UPDATE queue_entries SET status='done',test_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?", testId, entry.id);
      });
      return NextResponse.json({ ok: true, tier: tier.name });
    }

    if (action === 'cancel') {
      if (!canTestQueue(session.role)) return jsonError('Insufficient permissions', 403);
      const entryId = Number(body.entryId) || 0;
      const entry = await db.prepare("SELECT id,test_id,tester_id FROM queue_entries WHERE id=? AND mode_id=? AND status='in_progress'")
        .get(entryId, mode.id) as { id: number; test_id: number | null; tester_id: number | null } | undefined;
      if (!entry) return jsonError('Активный тест не найден.', 404);
      if (entry.tester_id !== session.id && !canManageQueue(session.role)) {
        return jsonError('Этот тест ведёт другой тестер.', 403);
      }
      await withTransaction(async (tx) => {
        if (entry.test_id) await txRun(tx, "DELETE FROM tests WHERE id=? AND status='in_progress'", entry.test_id);
        await txRun(tx, "UPDATE queue_entries SET status='waiting',tester_id=NULL,test_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?", entry.id);
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'open' || action === 'pause' || action === 'close') {
      if (!canManageQueue(session.role)) return jsonError('Insufficient permissions', 403);
      if (action === 'open') {
        await db.prepare(`INSERT INTO test_queues(mode_id,status,opened_at,updated_at) VALUES(?,'open',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
          ON CONFLICT(mode_id) DO UPDATE SET status='open',opened_at=CURRENT_TIMESTAMP,closed_at=NULL,updated_at=CURRENT_TIMESTAMP`).run(mode.id);
      } else if (action === 'pause') {
        await db.prepare(`INSERT INTO test_queues(mode_id,status,updated_at) VALUES(?,'paused',CURRENT_TIMESTAMP)
          ON CONFLICT(mode_id) DO UPDATE SET status='paused',updated_at=CURRENT_TIMESTAMP`).run(mode.id);
      } else {
        await withTransaction(async (tx) => {
          await txRun(tx, `INSERT INTO test_queues(mode_id,status,closed_at,updated_at) VALUES(?,'closed',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
            ON CONFLICT(mode_id) DO UPDATE SET status='closed',closed_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP`, mode.id);
          await txRun(tx, "UPDATE queue_entries SET status='left',updated_at=CURRENT_TIMESTAMP WHERE mode_id=? AND status='waiting'", mode.id);
        });
      }
      return NextResponse.json({ ok: true });
    }

    return jsonError('Unknown action.');
  } catch (error: any) {
    if (error?.message === 'TAKEN') return jsonError('Этого игрока уже взял другой тестер.', 409);
    return jsonError('Не удалось выполнить действие.');
  }
}
