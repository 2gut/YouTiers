import { NextRequest, NextResponse } from 'next/server';
import db, { withTransaction, txAll, txRun } from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
type Context = { params: { id: string } | Promise<{ id: string }> };
export async function GET(_req: NextRequest, context: Context) {
  const { id } = await context.params; const mode = await db.prepare('SELECT * FROM modes WHERE id=? OR slug=?').get(Number(id) || -1, id) as any;
  if (!mode) return jsonError('Mode not found.', 404);
  return NextResponse.json({ mode });
}
export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager', 'Manager', 'Tiertester']); if (auth.response) return auth.response;
  const { id } = await context.params; const mode = await db.prepare('SELECT * FROM modes WHERE id=?').get(Number(id)) as any;
  if (!mode) return jsonError('Mode not found.', 404);
  try {
    const b = await request.json();
    const name = String(b.name ?? mode.name).trim(); const slug = String(b.slug ?? mode.slug).trim();
    const image = String(b.image_url ?? mode.image_url).trim(); const description = String(b.description ?? mode.description).trim();
    if (!name || name.length > 48 || !slug || slug.length > 60) return jsonError('Invalid mode name or slug.');
    if (mode.slug === 'vanilla' && slug !== 'vanilla') return jsonError('Slug режима Vanilla изменить нельзя.');
    await db.prepare('UPDATE modes SET name=?,slug=?,image_url=?,description=? WHERE id=?').run(name, slug, image, description, mode.id);
    const updated = await db.prepare('SELECT * FROM modes WHERE id=?').get(mode.id);
    return NextResponse.json({ mode: updated });
  } catch (e: any) {
    const code = `${e?.code ?? ''} ${e?.extendedCode ?? ''}`;
    return jsonError(code.includes('CONSTRAINT') ? 'Name or slug already in use.' : 'Could not update mode.');
  }
}
export async function DELETE(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner']); if (auth.response) return auth.response;
  const { id } = await context.params;
  const modeId = Number(id);
  const existing = await db.prepare('SELECT id,slug FROM modes WHERE id=?').get(modeId) as { id: number; slug: string } | undefined;
  if (!existing) return jsonError('Mode not found.', 404);
  if (existing.slug === 'vanilla') return jsonError('Режим Vanilla удалить нельзя.', 400);
  const changes = await withTransaction(async (tx) => {
    await txRun(tx, 'UPDATE tournaments SET mode_id=NULL WHERE mode_id=?', modeId);
    const tierIds = await txAll<{ id: number }>(tx, 'SELECT t.id FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id WHERE l.mode_id=?', modeId);
    if (tierIds.length) {
      const placeholders = tierIds.map(() => '?').join(',');
      const ids = tierIds.map((tier) => tier.id);
      await txRun(tx, `DELETE FROM players_in_tiers WHERE tier_id IN (${placeholders})`, ...ids);
      await txRun(tx, `UPDATE tests SET result_tier_id=NULL WHERE result_tier_id IN (${placeholders})`, ...ids);
    }
    await txRun(tx, 'UPDATE queue_entries SET test_id=NULL WHERE test_id IN (SELECT id FROM tests WHERE mode_id=?)', modeId);
    await txRun(tx, 'DELETE FROM queue_entries WHERE mode_id=?', modeId);
    await txRun(tx, 'DELETE FROM tester_queues WHERE mode_id=?', modeId);
    await txRun(tx, 'DELETE FROM staff_modes WHERE mode_id=?', modeId);
    await txRun(tx, 'DELETE FROM test_queues WHERE mode_id=?', modeId);
    await txRun(tx, 'DELETE FROM tests WHERE mode_id=?', modeId);
    await txRun(tx, 'DELETE FROM tiers WHERE tier_list_id IN (SELECT id FROM tier_lists WHERE mode_id=?)', modeId);
    await txRun(tx, 'DELETE FROM tier_lists WHERE mode_id=?', modeId);
    const result = await txRun(tx, 'DELETE FROM modes WHERE id=?', modeId);
    return result.changes;
  });
  return changes ? NextResponse.json({ ok: true }) : jsonError('Mode not found.', 404);
}
