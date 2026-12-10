import { NextRequest, NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/server/auth';
import { isOwnerOrTechAdmin } from '@/lib/server/staff';
import { createApiKey, isApiKeyScope, listApiKeys } from '@/lib/server/apiKeys';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return jsonError('Authentication required', 401);
  const keys = await listApiKeys(user.id);
  return NextResponse.json(
    { keys, canWrite: isOwnerOrTechAdmin(user.role) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function POST(request: NextRequest) {
  const user = await getSession(request);
  if (!user) return jsonError('Authentication required', 401);
  try {
    const body = await request.json().catch(() => ({}));
    const name = String(body.name ?? 'TierTagger').trim().slice(0, 40) || 'TierTagger';
    const scope = body.scope ?? 'read';
    if (!isApiKeyScope(scope)) return jsonError('Неизвестный уровень доступа ключа.');
    if (scope === 'write' && !isOwnerOrTechAdmin(user.role)) {
      return jsonError('Ключ с правом выдачи тиров может создать только владелец сети или тех-админ.', 403);
    }
    const active = await listApiKeys(user.id);
    if (active.filter((key) => !key.revoked_at).length >= 10) {
      return jsonError('Достигнут лимит: 10 активных ключей. Отзови один из старых.', 400);
    }
    const created = await createApiKey(user.id, name, scope);
    return NextResponse.json(
      {
        key: created.key,
        api_key: created.apiKey,
        warning: 'Ключ показывается только один раз. Сохрани его сейчас.',
      },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return jsonError('Не удалось создать API-ключ.');
  }
}
