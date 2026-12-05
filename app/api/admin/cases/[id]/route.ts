import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';

type Context = { params: { id: string } | Promise<{ id: string }> };

export async function DELETE(request: NextRequest, context: Context) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);
  if (session.role !== 'Owner') return jsonError('Only the network owner can manage cases.', 403);

  const { id } = await context.params;
  const caseId = Number(id);
  if (!Number.isInteger(caseId) || caseId <= 0) return jsonError('Кейс не найден.', 404);

  const deleted = await db.prepare('DELETE FROM cases WHERE id=?').run(caseId);
  if (!deleted.changes) return jsonError('Кейс не найден.', 404);

  return NextResponse.json({ deleted: true, id: caseId });
}
