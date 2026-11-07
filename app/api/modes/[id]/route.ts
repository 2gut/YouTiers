import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
type Context = { params: { id: string } | Promise<{ id: string }> };
export async function GET(_req: NextRequest, context: Context) {
  const { id } = await context.params; const mode = db.prepare('SELECT * FROM modes WHERE id=? OR slug=?').get(Number(id) || -1, id) as any;
  if (!mode) return jsonError('Mode not found.', 404);
  return NextResponse.json({ mode });
}
export async function PATCH(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager', 'Manager', 'Tiertester']); if (auth.response) return auth.response;
  const { id } = await context.params; const mode = db.prepare('SELECT * FROM modes WHERE id=?').get(Number(id)) as any;
  if (!mode) return jsonError('Mode not found.', 404);
  try {
    const b = await request.json();
    const name = String(b.name ?? mode.name).trim(); const slug = String(b.slug ?? mode.slug).trim();
    const image = String(b.image_url ?? mode.image_url).trim(); const description = String(b.description ?? mode.description).trim();
    if (!name || name.length > 48 || !slug || slug.length > 60) return jsonError('Invalid mode name or slug.');
    db.prepare('UPDATE modes SET name=?,slug=?,image_url=?,description=? WHERE id=?').run(name, slug, image, description, mode.id);
    return NextResponse.json({ mode: db.prepare('SELECT * FROM modes WHERE id=?').get(mode.id) });
  } catch (e: any) { return jsonError(e.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 'Name or slug already in use.' : 'Could not update mode.'); }
}
export async function DELETE(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner']); if (auth.response) return auth.response;
  const { id } = await context.params; const result = db.prepare('DELETE FROM modes WHERE id=?').run(Number(id));
  return result.changes ? NextResponse.json({ ok: true }) : jsonError('Mode not found.', 404);
}
