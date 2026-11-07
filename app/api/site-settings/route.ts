import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';

const keys = ['total_players', 'total_tests', 'total_modes', 'current_mode_players', 'current_mode_tests'] as const;
export async function GET() {
  const rows = db.prepare('SELECT key,value FROM site_settings').all() as { key: string; value: string }[];
  const settings = Object.fromEntries(keys.map((key) => [key, rows.find((row) => row.key === key)?.value || '0']));
  return NextResponse.json({ settings });
}

export async function PUT(request: NextRequest) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager', 'Manager', 'Tiertester']);
  if (auth.response) return auth.response;
  try {
    const body = await request.json();
    const save = db.prepare('INSERT INTO site_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
    const update = db.transaction(() => keys.forEach((key) => save.run(key, String(body[key] ?? '').trim() || '0')));
    update();
    return GET();
  } catch { return jsonError('Could not save site settings.'); }
}
