import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';

export async function GET() {
  const modes = db.prepare(`SELECT m.*, COUNT(DISTINCT p.id) AS player_count,
    (SELECT COUNT(*) FROM tests x WHERE x.mode_id=m.id AND x.created_at >= datetime('now','-30 days')) AS tests_month
    FROM modes m LEFT JOIN tier_lists l ON l.mode_id=m.id LEFT JOIN tiers t ON t.tier_list_id=l.id
    LEFT JOIN players_in_tiers p ON p.tier_id=t.id GROUP BY m.id ORDER BY m.id`).all();
  return NextResponse.json({ modes });
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(request, ['Owner']); if (auth.response) return auth.response;
  try {
    const body = await request.json();
    const name = String(body.name ?? '').trim(); const description = String(body.description ?? '').trim();
    const slug = String(body.slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')).trim();
    const image_url = String(body.image_url ?? '').trim();
    if (!name || name.length > 48 || !slug || slug.length > 60) return jsonError('Mode name and slug are required.');
    const run = db.transaction(() => {
      const mode = db.prepare('INSERT INTO modes(name,slug,image_url,description) VALUES(?,?,?,?)').run(name, slug, image_url, description);
      const list = db.prepare('INSERT INTO tier_lists(mode_id,created_by) VALUES(?,?)').run(mode.lastInsertRowid, auth.user!.id);
      ['HT1','LT1','HT2','LT2','HT3','LT3','HT4','LT4','HT5','LT5'].forEach((tier, i) => db.prepare('INSERT INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)').run(list.lastInsertRowid, tier, i));
      return Number(mode.lastInsertRowid);
    });
    const id = run(); return NextResponse.json({ mode: db.prepare('SELECT * FROM modes WHERE id=?').get(id) }, { status: 201 });
  } catch (e: any) { return jsonError(e.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 'A mode with that name or slug already exists.' : 'Could not create mode.'); }
}
