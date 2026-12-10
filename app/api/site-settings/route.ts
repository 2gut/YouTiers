import { NextRequest, NextResponse } from 'next/server';
import db, { dbBatch } from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';
import { isOwnerOrTechAdmin } from '@/lib/server/staff';
import { invalidateSiteLockdownCache } from '@/lib/server/siteLockdown';

const keys = ['total_players', 'total_tests', 'total_modes', 'current_mode_players', 'current_mode_tests', 'maintenance_banner', 'site_lockdown'] as const;
const restrictedKeys = new Set(['maintenance_banner', 'site_lockdown']);

export async function GET() {
  const rows = await db.prepare('SELECT key,value FROM site_settings').all() as { key: string; value: string }[];
  const settings = Object.fromEntries(keys.map((key) => [key, rows.find((row) => row.key === key)?.value || '0']));
  return NextResponse.json({ settings });
}

export async function PUT(request: NextRequest) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager', 'Manager', 'Tiertester']);
  if (auth.response) return auth.response;
  try {
    const body = await request.json();
    const canManageSiteAccess = isOwnerOrTechAdmin(auth.user!.role);
    const requested = keys.filter((key) => Object.prototype.hasOwnProperty.call(body, key));
    if (!canManageSiteAccess && requested.some((key) => restrictedKeys.has(key))) {
      return jsonError('Закрывать сайт и включать баннер технических работ может только владелец сети или тех-админ.', 403);
    }
    const allowedKeys = requested.filter((key) => !restrictedKeys.has(key) || canManageSiteAccess);
    if (allowedKeys.length) {
      await dbBatch(allowedKeys.map((key) => ({
        sql: 'INSERT INTO site_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
        args: [key, restrictedKeys.has(key)
          ? ([true, 1, '1', 'true', 'on'].includes(body[key]) ? '1' : '0')
          : (String(body[key] ?? '').trim() || '0')],
      })));
      if (allowedKeys.includes('site_lockdown')) invalidateSiteLockdownCache();
    }
    return GET();
  } catch {
    return jsonError('Could not save site settings.');
  }
}
