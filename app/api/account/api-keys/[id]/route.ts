import { NextRequest, NextResponse } from 'next/server';
import { getSession, jsonError } from '@/lib/server/auth';
import { revokeApiKey } from '@/lib/server/apiKeys';

type Context = { params: { id: string } | Promise<{ id: string }> };

export const runtime = 'nodejs';

export async function DELETE(request: NextRequest, context: Context) {
  const user = await getSession(request);
  if (!user) return jsonError('Authentication required', 401);
  const { id } = await context.params;
  const keyId = Number(id);
  if (!Number.isInteger(keyId) || keyId <= 0) return jsonError('Ключ не найден.', 404);
  const revoked = await revokeApiKey(user.id, keyId);
  if (!revoked) return jsonError('Ключ не найден или уже отозван.', 404);
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } });
}
