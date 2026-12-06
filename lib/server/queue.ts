import db from './db';
import type { SessionUser } from './auth';

// Who may run a test. Support roles (Moderator/Helper) are intentionally absent.
export const queueTestRoles = ['Tiertester', 'Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner'] as const;
// Who may open, pause or close a queue.
export const queueManageRoles = ['Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner'] as const;

export function canTestQueue(role: string | undefined | null) {
  return Boolean(role && (queueTestRoles as readonly string[]).includes(role));
}

export function canManageQueue(role: string | undefined | null) {
  return Boolean(role && (queueManageRoles as readonly string[]).includes(role));
}

// Owner, Admin and Tech Admin cover every mode automatically. Managers and
// Tiertesters only cover the modes picked for them in the admin panel, and an
// unassigned tester is treated as a fallback for every mode.
const networkWideTestRoles = ['Owner', 'Admin', 'Tech Admin'];

export async function canTakeQueueTest(session: SessionUser | null, modeId: number) {
  if (!session || !canTestQueue(session.role)) return false;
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
  if (!session || !canTestQueue(session.role)) return [];
  if (networkWideTestRoles.includes(session.role)) return [];
  const rows = await db.prepare('SELECT mode_id FROM staff_modes WHERE user_id=?').all(session.id) as { mode_id: number }[];
  return rows.map((row) => Number(row.mode_id));
}

export type QueueMode = {
  id: number;
  name: string;
  slug: string;
  image_url: string;
  description: string;
};

export type QueueMe = {
  id: number;
  mode_id: number;
  mode_slug: string;
  status: 'waiting' | 'in_progress';
  position: number | null;
  tester: string | null;
};

type ModeRow = QueueMode & {
  queue_status: string;
  capacity: number;
  waiting: number;
  in_progress: number;
  tests_month: number;
};

type MeRow = QueueMe & { tester: string | null };

const testerFilter = "u.banned=0 AND (u.tech_admin=1 OR u.role IN ('Owner','Admin','Senior Manager','Manager','Tiertester'))";

// A tester is "on shift" only while they are registered in at least one mode
// queue. Presence is per mode: joining Mace does not make a tester visible (or
// available) in Sword. Nobody is on shift by default.
export async function testerInQueue(userId: number, modeId: number) {
  const row = await db.prepare('SELECT 1 AS ok FROM tester_queues WHERE user_id=? AND mode_id=?')
    .get(userId, modeId);
  return Boolean(row);
}

// Mode ids where the tester is standing in the tester queue and is still
// allowed to work the mode. This is the single source of truth for "on shift".
export async function testerShiftModes(session: SessionUser | null) {
  if (!session || !canTestQueue(session.role)) return [];
  const rows = await db.prepare('SELECT mode_id FROM tester_queues WHERE user_id=?')
    .all(session.id) as { mode_id: number }[];
  const modes: number[] = [];
  for (const row of rows) {
    const modeId = Number(row.mode_id);
    if (await canTakeQueueTest(session, modeId)) modes.push(modeId);
  }
  return modes;
}

export async function setTesterQueue(userId: number, modeId: number, joined: boolean) {
  if (joined) {
    await db.prepare('INSERT OR IGNORE INTO tester_queues(user_id,mode_id) VALUES(?,?)').run(userId, modeId);
  } else {
    await db.prepare('DELETE FROM tester_queues WHERE user_id=? AND mode_id=?').run(userId, modeId);
  }
  return joined;
}

export async function queueOverview(session: SessionUser | null) {
  const modes = await db.prepare(`SELECT m.id,m.name,m.slug,m.image_url,m.description,
      COALESCE(q.status,'open') AS queue_status,
      COALESCE(q.capacity,50) AS capacity,
      (SELECT COUNT(*) FROM queue_entries e WHERE e.mode_id=m.id AND e.status='waiting') AS waiting,
      (SELECT COUNT(*) FROM queue_entries e WHERE e.mode_id=m.id AND e.status='in_progress') AS in_progress,
      (SELECT COUNT(*) FROM tests x WHERE x.mode_id=m.id AND x.status='completed' AND x.created_at>=datetime('now','-30 days')) AS tests_month
    FROM modes m LEFT JOIN test_queues q ON q.mode_id=m.id
    ORDER BY m.id`).all() as ModeRow[];

  const assignments = await db.prepare('SELECT mode_id,COUNT(*) AS total FROM staff_modes GROUP BY mode_id')
    .all() as { mode_id: number; total: number }[];
  const hasAssignment = new Set(assignments.map((row) => Number(row.mode_id)));
  // Testers only count while they are registered in that mode queue, so a mode
  // can be open with zero testers until somebody joins it.
  const joined = await db.prepare(`SELECT tq.mode_id,u.id AS user_id,u.role,u.tech_admin,
      EXISTS (SELECT 1 FROM staff_modes sm WHERE sm.user_id=u.id AND sm.mode_id=tq.mode_id) AS assigned
    FROM tester_queues tq JOIN users u ON u.id=tq.user_id
    WHERE ${testerFilter}`).all() as {
      mode_id: number; user_id: number; role: string; tech_admin: number; assigned: number;
    }[];
  const perMode = new Map<number, Set<number>>();
  const myModes = new Set<number>();
  for (const row of joined) {
    const modeId = Number(row.mode_id);
    const allowed = !hasAssignment.has(modeId) || Boolean(row.tech_admin) || row.role === 'Owner' || row.role === 'Admin' || Boolean(row.assigned);
    if (allowed) {
      const set = perMode.get(modeId) ?? new Set<number>();
      set.add(Number(row.user_id));
      perMode.set(modeId, set);
      if (session && Number(row.user_id) === session.id) myModes.add(modeId);
    }
  }
  const testerCount = (modeId: number) => perMode.get(Number(modeId))?.size ?? 0;

  const me = session
    ? await db.prepare(`SELECT e.id,e.mode_id,m.slug AS mode_slug,e.status,
        CASE WHEN e.status='waiting'
          THEN (SELECT COUNT(*) FROM queue_entries w WHERE w.mode_id=e.mode_id AND w.status='waiting' AND w.id<=e.id)
          ELSE NULL END AS position,
        u.username AS tester
      FROM queue_entries e
      JOIN modes m ON m.id=e.mode_id
      LEFT JOIN users u ON u.id=e.tester_id
      WHERE e.user_id=? AND e.status IN ('waiting','in_progress')`).all(session.id) as MeRow[]
    : [];
  const meByMode = new Map(me.map((entry) => [entry.mode_id, entry]));

  return {
    modes: modes.map((mode) => ({
      id: mode.id,
      name: mode.name,
      slug: mode.slug,
      image_url: mode.image_url,
      description: mode.description,
      status: mode.queue_status,
      capacity: mode.capacity,
      waiting: mode.waiting,
      in_progress: mode.in_progress,
      testers: testerCount(mode.id),
      joined: myModes.has(mode.id),
      tests_month: mode.tests_month,
      me: meByMode.get(mode.id) ?? null,
    })),
    permissions: {
      authenticated: Boolean(session),
      canTest: canTestQueue(session?.role),
      canManage: canManageQueue(session?.role),
      onShift: myModes.size > 0,
    },
  };
}

export async function queueDetail(slug: string, session: SessionUser | null) {
  const mode = await db.prepare('SELECT id,name,slug,image_url,description FROM modes WHERE slug=? OR CAST(id AS TEXT)=?')
    .get(slug, slug) as QueueMode | undefined;
  if (!mode) return null;

  const queueRow = await db.prepare('SELECT status,capacity,opened_at,closed_at FROM test_queues WHERE mode_id=?')
    .get(mode.id) as { status: string; capacity: number; opened_at: string | null; closed_at: string | null } | undefined;

  const entries = await db.prepare(`SELECT e.id,e.user_id,e.player_name,e.joined_at,u.avatar_url,
      (SELECT COUNT(*) FROM queue_entries w WHERE w.mode_id=e.mode_id AND w.status='waiting' AND w.id<=e.id) AS position
    FROM queue_entries e LEFT JOIN users u ON u.id=e.user_id
    WHERE e.mode_id=? AND e.status='waiting'
    ORDER BY e.id`).all(mode.id) as {
      id: number; user_id: number; player_name: string; joined_at: string; avatar_url: string | null; position: number;
    }[];

  const active = await db.prepare(`SELECT e.id,e.user_id,e.player_name,e.joined_at,e.test_id,e.tester_id,
      tu.username AS tester,tu.avatar_url AS tester_avatar,tr.name AS tier_name,x.status AS test_status
    FROM queue_entries e
    LEFT JOIN users tu ON tu.id=e.tester_id
    LEFT JOIN tests x ON x.id=e.test_id
    LEFT JOIN tiers tr ON tr.id=x.result_tier_id
    WHERE e.mode_id=? AND e.status='in_progress'
    ORDER BY e.id`).all(mode.id) as {
      id: number; user_id: number; player_name: string; joined_at: string; test_id: number | null;
      tester_id: number | null; tester: string | null; tester_avatar: string | null; tier_name: string | null; test_status: string | null;
    }[];

  // Testers assigned to this mode plus the network-wide staff. A mode nobody
  // was assigned to yet stays open to every tester so it is still testable.
  const modeAssigned = await db.prepare('SELECT COUNT(*) AS total FROM staff_modes WHERE mode_id=?').get(mode.id) as
    | { total: number }
    | undefined;
  const assignedTotal = modeAssigned?.total ?? 0;
  // Only testers who joined this mode queue are shown and can take players.
  const testers = assignedTotal
    ? await db.prepare(`SELECT DISTINCT u.id,u.username,u.avatar_url,u.role
        FROM tester_queues tq JOIN users u ON u.id=tq.user_id
        WHERE tq.mode_id=? AND ${testerFilter} AND (u.tech_admin=1 OR u.role IN ('Owner','Admin')
          OR EXISTS (SELECT 1 FROM staff_modes sm WHERE sm.user_id=u.id AND sm.mode_id=tq.mode_id))
        ORDER BY CASE u.role WHEN 'Owner' THEN 0 WHEN 'Admin' THEN 1 WHEN 'Senior Manager' THEN 2 WHEN 'Manager' THEN 3 ELSE 4 END,
          u.username COLLATE NOCASE`).all(mode.id) as { id: number; username: string; avatar_url: string | null; role: string }[]
    : await db.prepare(`SELECT u.id,u.username,u.avatar_url,u.role
        FROM tester_queues tq JOIN users u ON u.id=tq.user_id
        WHERE tq.mode_id=? AND ${testerFilter}
        ORDER BY CASE u.role WHEN 'Owner' THEN 0 WHEN 'Admin' THEN 1 WHEN 'Senior Manager' THEN 2 WHEN 'Manager' THEN 3 ELSE 4 END,
          u.username COLLATE NOCASE`).all(mode.id) as { id: number; username: string; avatar_url: string | null; role: string }[];

  const me = session
    ? await db.prepare(`SELECT e.id,e.mode_id,m.slug AS mode_slug,e.status,
        CASE WHEN e.status='waiting'
          THEN (SELECT COUNT(*) FROM queue_entries w WHERE w.mode_id=e.mode_id AND w.status='waiting' AND w.id<=e.id)
          ELSE NULL END AS position,
        u.username AS tester
      FROM queue_entries e JOIN modes m ON m.id=e.mode_id LEFT JOIN users u ON u.id=e.tester_id
      WHERE e.user_id=? AND e.mode_id=? AND e.status IN ('waiting','in_progress')`)
      .get(session.id, mode.id) as MeRow | undefined
    : undefined;

  const canTake = await canTakeQueueTest(session, mode.id);
  // Standing in the tester queue only counts if the tester may actually work
  // this mode, so a revoked assignment does not leave a phantom shift.
  const inQueue = canTake && session ? await testerInQueue(session.id, mode.id) : false;

  const tiers = await db.prepare(`SELECT t.id,t.name,t.order_index
    FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id
    WHERE l.mode_id=? ORDER BY t.order_index`).all(mode.id) as { id: number; name: string; order_index: number }[];

  return {
    mode,
    queue: {
      status: queueRow?.status ?? 'open',
      capacity: queueRow?.capacity ?? 50,
      opened_at: queueRow?.opened_at ?? null,
      closed_at: queueRow?.closed_at ?? null,
      waiting: entries.length,
      in_progress: active.length,
    },
    entries: entries.map((entry) => ({
      ...entry,
      is_me: Boolean(session && session.id === entry.user_id),
    })),
    active: active.map((entry) => ({
      ...entry,
      is_me: Boolean(session && session.id === entry.user_id),
      is_mine: Boolean(session && session.id === entry.tester_id),
    })),
    testers: testers.map((tester) => ({
      ...tester,
      is_me: Boolean(session && session.id === tester.id),
    })),
    tiers: tiers.map((tier) => tier.name),
    me: me ?? null,
    permissions: {
      authenticated: Boolean(session),
      canTest: canTestQueue(session?.role),
      canTake,
      canManage: canManageQueue(session?.role),
      inQueue,
      onShift: inQueue || (session ? (await testerShiftModes(session)).length > 0 : false),
    },
  };
}
