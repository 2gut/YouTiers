import db from './db';
import type { SessionUser } from './auth';

// Who may run a tier test. Support roles (Moderator/Helper) are intentionally absent.
export const testRoles = ['Tiertester', 'Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner'] as const;

export function canTestMode(role: string | undefined | null) {
  return Boolean(role && (testRoles as readonly string[]).includes(role));
}

// Owner, Admin and Tech Admin cover every mode automatically. Managers and
// Tiertesters only cover the modes picked for them in the admin panel, and an
// unassigned tester is treated as a fallback for every mode.
const networkWideTestRoles = ['Owner', 'Admin', 'Tech Admin'];

export async function canTakeTest(session: SessionUser | null, modeId: number) {
  if (!session || !canTestMode(session.role)) return false;
  if (networkWideTestRoles.includes(session.role)) return true;
  const rows = await db.prepare('SELECT mode_id FROM staff_modes WHERE user_id=?').all(session.id) as { mode_id: number }[];
  if (!rows.length) return true;
  if (rows.some((row) => Number(row.mode_id) === Number(modeId))) return true;
  // A mode without assignments is still open to every tester.
  const any = await db.prepare('SELECT COUNT(*) AS total FROM staff_modes WHERE mode_id=?').get(modeId) as
    | { total: number }
    | undefined;
  return !(any?.total ?? 0);
}

// Mode ids a tester is responsible for. An empty list means "every mode".
export async function testerModeIds(session: SessionUser | null) {
  if (!session || !canTestMode(session.role)) return [];
  if (networkWideTestRoles.includes(session.role)) return [];
  const rows = await db.prepare('SELECT mode_id FROM staff_modes WHERE user_id=?').all(session.id) as { mode_id: number }[];
  return rows.map((row) => Number(row.mode_id));
}
