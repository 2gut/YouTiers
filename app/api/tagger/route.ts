import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireApiKey } from '@/lib/server/apiKeys';
import { testerModeIds } from '@/lib/server/testPermissions';
import { isOwnerOrTechAdmin } from '@/lib/server/staff';

export const runtime = 'nodejs';

// Handshake endpoint for TierTagger: confirms the key, the account and the
// endpoints available to this key.
export async function GET(request: NextRequest) {
  const auth = await requireApiKey(request);
  if (auth.response) return auth.response;

  const modeIds = await testerModeIds(auth.user!);
  const modes = await db.prepare('SELECT id,slug,name FROM modes ORDER BY id').all() as {
    id: number;
    slug: string;
    name: string;
  }[];
  const allowed = modeIds.length ? modes.filter((mode) => modeIds.includes(Number(mode.id))) : modes;

  return NextResponse.json(
    {
      api: {
        name: 'YouTiers TierTagger API',
        version: 1,
        docs: '/tagger',
        auth: 'Authorization: Bearer <ключ>',
      },
      user: {
        id: auth.user!.id,
        username: auth.user!.username,
        role: auth.user!.role,
      },
      key: {
        id: auth.key!.id,
        name: auth.key!.name,
        prefix: auth.key!.prefix,
        scope: auth.key!.scope,
      },
      capabilities: {
        read: true,
        write: auth.key!.scope === 'write' && isOwnerOrTechAdmin(auth.user!.role),
      },
      modes: allowed,
      endpoints: [
        { method: 'GET', path: '/api/tagger', description: 'Проверка ключа и список доступных режимов.' },
        { method: 'GET', path: '/api/tagger/tiers', description: 'Тир-лист Vanilla (?mode=vanilla).' },
        { method: 'GET', path: '/api/tagger/profile?player=Nick', description: 'Тиры, очки и место игрока в общем топе.' },
        { method: 'POST', path: '/api/tagger/tests', description: 'Завершить тест и выдать тир. Только владелец сети или тех-админ, ключ с доступом write.' },
        { method: 'POST', path: '/api/discord/tests', description: 'Выдать тир через Discord-бота. Только пользователь 2gut, ключ с доступом write.' },
      ],
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
