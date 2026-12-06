import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';
import { canTestQueue, setTesterShift, testerOnShift } from '@/lib/server/queue';

export const runtime = 'nodejs';

// The tester shift is global: while it is off the tester is hidden from the
// queue tester lists and cannot take new players, but keeps access to any test
// that is already in progress.
export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);
  if (!canTestQueue(session.role)) return jsonError('Этот аккаунт не проводит тир-тесты.', 403);
  return NextResponse.json(
    { online: await testerOnShift(session.id) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function PUT(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);
  if (!canTestQueue(session.role)) return jsonError('Этот аккаунт не проводит тир-тесты.', 403);

  try {
    const body = await request.json().catch(() => ({}));
    if (typeof body.online !== 'boolean') return jsonError('Укажи online: true или false.');

    if (!body.online) {
      const active = await db.prepare("SELECT COUNT(*) AS total FROM queue_entries WHERE tester_id=? AND status='in_progress'")
        .get(session.id) as { total: number } | undefined;
      if ((active?.total ?? 0) > 0) {
        return jsonError('Сначала заверши активный тест, потом уходи со смены.', 400);
      }
    }

    const online = await setTesterShift(session.id, body.online);
    return NextResponse.json(
      { online },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return jsonError('Не удалось изменить смену.');
  }
}
