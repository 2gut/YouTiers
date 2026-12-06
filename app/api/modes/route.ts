import { NextRequest, NextResponse } from 'next/server';
import db, { withTransaction, txRun } from '@/lib/server/db';
import { requireRole, jsonError, getSession } from '@/lib/server/auth';
import { testerModeIds } from '@/lib/server/queue';

export async function GET(request: NextRequest) {
  const modes = await db.prepare(`SELECT m.*, COUNT(DISTINCT p.id) AS player_count,
    (SELECT COUNT(*) FROM tests x WHERE x.mode_id=m.id AND x.status='completed' AND x.created_at >= datetime('now','-30 days')) AS tests_month
    FROM modes m LEFT JOIN tier_lists l ON l.mode_id=m.id LEFT JOIN tiers t ON t.tier_list_id=l.id
    LEFT JOIN players_in_tiers p ON p.tier_id=t.id GROUP BY m.id ORDER BY m.id`).all();
  // Testers only see the modes they were assigned to in the admin panel.
  const allowed = await testerModeIds(await getSession(request));
  return NextResponse.json({ modes, tester_modes: allowed });
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(request, ['Owner']); if (auth.response) return auth.response;
  try {
    const body = await request.json();
    const name = String(body.name ?? '').trim(); const description = String(body.description ?? '').trim();
    const slug = String(body.slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')).trim();
    const image_url = String(body.image_url ?? '').trim();
    if (!name || name.length > 48 || !slug || slug.length > 60) return jsonError('Mode name and slug are required.');
    const id = await withTransaction(async (tx) => {
      const mode = await txRun(tx, 'INSERT INTO modes(name,slug,image_url,description) VALUES(?,?,?,?)', name, slug, image_url, description);
      const list = await txRun(tx, 'INSERT INTO tier_lists(mode_id,created_by) VALUES(?,?)', mode.lastInsertRowid, auth.user!.id);
      const defaultTiers = ['HT1', 'LT1', 'HT2', 'LT2', 'HT3', 'LT3', 'HT4', 'LT4', 'HT5', 'LT5'];
      for (let i = 0; i < defaultTiers.length; i++) {
        await txRun(tx, 'INSERT INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)', list.lastInsertRowid, defaultTiers[i], i);
      }
      await txRun(tx, "INSERT OR IGNORE INTO test_queues(mode_id,status,opened_at) VALUES(?,'open',CURRENT_TIMESTAMP)", mode.lastInsertRowid);
      return mode.lastInsertRowid;
    });
    const mode = await db.prepare('SELECT * FROM modes WHERE id=?').get(id);
    return NextResponse.json({ mode }, { status: 201 });
  } catch (e: any) {
    const code = `${e?.code ?? ''} ${e?.extendedCode ?? ''}`;
    return jsonError(code.includes('CONSTRAINT') ? 'A mode with that name or slug already exists.' : 'Could not create mode.');
  }
}
