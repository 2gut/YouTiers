import { createClient as createWebClient, type Client, type InValue, type Transaction } from '@libsql/client/web';
import bcrypt from 'bcryptjs';
import { modes as siteModes } from '@/lib/data';

let client: Client | null = null;
let initPromise: Promise<void> | null = null;

async function getClient(): Promise<Client> {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error('TURSO_DATABASE_URL is not set. Add it to .env.local or your hosting environment.');
    // `file:` URLs are handy for local development and never used in production.
    // The Node client is loaded lazily so the Proxy bundle only needs the web
    // client, which also works on Vercel's Node.js runtime.
    if (url.startsWith('file:')) {
      const { createClient } = await import('@libsql/client');
      client = createClient({ url });
    } else {
      client = createWebClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
    }
  }
  return client;
}

export function ensureDb(): Promise<void> {
  if (!initPromise) {
    initPromise = initDb().catch((error) => {
      initPromise = null;
      throw error;
    });
  }
  return initPromise;
}

async function initDb() {
  const db = await getClient();

  await db.executeMultiple(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'User' CHECK(role IN ('Owner','Admin','Senior Manager','Manager','Tiertester','User')),
 avatar_url TEXT, profile_background_url TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, banned INTEGER NOT NULL DEFAULT 0,
 support_role TEXT
);
CREATE TABLE IF NOT EXISTS modes (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
 slug TEXT NOT NULL UNIQUE, image_url TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tier_lists (
 id INTEGER PRIMARY KEY AUTOINCREMENT, mode_id INTEGER NOT NULL UNIQUE REFERENCES modes(id) ON DELETE CASCADE,
 created_by INTEGER REFERENCES users(id) ON DELETE SET NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tiers (
 id INTEGER PRIMARY KEY AUTOINCREMENT, tier_list_id INTEGER NOT NULL REFERENCES tier_lists(id) ON DELETE CASCADE,
 name TEXT NOT NULL, order_index INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS players_in_tiers (
 id INTEGER PRIMARY KEY AUTOINCREMENT, tier_id INTEGER NOT NULL REFERENCES tiers(id) ON DELETE CASCADE,
 player_name TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','restricted','retired')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS tests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, mode_id INTEGER NOT NULL REFERENCES modes(id) ON DELETE CASCADE,
 player_name TEXT NOT NULL, tester_id INTEGER NOT NULL REFERENCES users(id), result_tier_id INTEGER REFERENCES tiers(id) ON DELETE SET NULL,
 status TEXT NOT NULL DEFAULT 'completed', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS site_settings (
 key TEXT PRIMARY KEY,
 value TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS user_profile_backgrounds (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 image_url TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id, image_url)
);
CREATE TABLE IF NOT EXISTS tournaments (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 mode_id INTEGER REFERENCES modes(id) ON DELETE SET NULL,
 format TEXT NOT NULL DEFAULT '',
 description TEXT NOT NULL DEFAULT '',
 prize TEXT NOT NULL DEFAULT '',
 starts_at TEXT NOT NULL,
 max_participants INTEGER,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','registration','ongoing','finished','cancelled')),
 created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS tournaments_status_date ON tournaments(status, starts_at);
CREATE TABLE IF NOT EXISTS staff_modes (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 mode_id INTEGER NOT NULL REFERENCES modes(id) ON DELETE CASCADE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id, mode_id)
);
CREATE TABLE IF NOT EXISTS cases (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 source TEXT NOT NULL DEFAULT 'daily' CHECK(source IN ('daily','admin')),
 granted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
 status TEXT NOT NULL DEFAULT 'unopened' CHECK(status IN ('unopened','opened')),
 card_name TEXT,
 card_kind TEXT CHECK(card_kind IN ('player','staff')),
 card_tier TEXT,
 card_role TEXT,
 card_mode TEXT,
 card_rarity TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 opened_at TEXT
);
CREATE INDEX IF NOT EXISTS cases_user_status ON cases(user_id, status);
CREATE INDEX IF NOT EXISTS cases_user_created ON cases(user_id, created_at);
CREATE TABLE IF NOT EXISTS case_daily_claims (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 claim_date TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id, claim_date)
);
CREATE TABLE IF NOT EXISTS test_queues (
 mode_id INTEGER PRIMARY KEY REFERENCES modes(id) ON DELETE CASCADE,
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','paused','closed')),
 capacity INTEGER NOT NULL DEFAULT 50,
 opened_at TEXT,
 closed_at TEXT,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS queue_entries (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 mode_id INTEGER NOT NULL REFERENCES modes(id) ON DELETE CASCADE,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 player_name TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','in_progress','done','left')),
 test_id INTEGER REFERENCES tests(id) ON DELETE SET NULL,
 tester_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
 joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS queue_entries_mode_status ON queue_entries(mode_id,status,id);
CREATE UNIQUE INDEX IF NOT EXISTS queue_entries_active_unique ON queue_entries(mode_id,user_id) WHERE status IN ('waiting','in_progress');
CREATE TABLE IF NOT EXISTS tester_queues (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 mode_id INTEGER NOT NULL REFERENCES modes(id) ON DELETE CASCADE,
 joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,mode_id)
);
CREATE INDEX IF NOT EXISTS tester_queues_mode ON tester_queues(mode_id);
-- Legacy from the first shift implementation (a single global online flag).
-- Tester presence is now per mode via tester_queues.
DROP TABLE IF EXISTS tester_shifts;
CREATE TABLE IF NOT EXISTS api_keys (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 name TEXT NOT NULL DEFAULT 'TierTagger',
 prefix TEXT NOT NULL,
 key_hash TEXT NOT NULL UNIQUE,
 scope TEXT NOT NULL DEFAULT 'read' CHECK(scope IN ('read','write')),
 last_used_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS api_keys_user ON api_keys(user_id,created_at);
`);

  // Add the profile background column to databases created by older versions.
  const userColumns = await db.execute('PRAGMA table_info(users)');
  if (!userColumns.rows.some((column) => String(column.name) === 'profile_background_url')) {
    await db.execute('ALTER TABLE users ADD COLUMN profile_background_url TEXT');
  }
  // Tech Admins keep the regular Admin role in SQLite (the original role CHECK
  // predates this role) and are identified by a dedicated flag instead.
  if (!userColumns.rows.some((column) => String(column.name) === 'tech_admin')) {
    await db.execute('ALTER TABLE users ADD COLUMN tech_admin INTEGER NOT NULL DEFAULT 0');
  }
  // Discord support roles (Network Moderator / Network Helper) are stored next
  // to the regular role because the original users.role CHECK cannot be widened
  // without rebuilding the table.
  if (!userColumns.rows.some((column) => String(column.name) === 'support_role')) {
    await db.execute('ALTER TABLE users ADD COLUMN support_role TEXT');
  }

  // Player statuses (Restricted / Retired) were added after the first release.
  const playerColumns = await db.execute('PRAGMA table_info(players_in_tiers)');
  if (!playerColumns.rows.some((column) => String(column.name) === 'status')) {
    await db.execute(
      "ALTER TABLE players_in_tiers ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','restricted','retired'))",
    );
  }

  // Keep one tier row per label. Older databases may have accumulated duplicates
  // because SQLite's INSERT OR IGNORE needs a matching unique index.
  await db.batch(
    [
      {
        sql: `UPDATE players_in_tiers
          SET tier_id=(
            SELECT MIN(canonical.id)
            FROM tiers duplicate
            JOIN tiers canonical
              ON canonical.tier_list_id=duplicate.tier_list_id
             AND canonical.name=duplicate.name
            WHERE duplicate.id=players_in_tiers.tier_id
          )`,
        args: [],
      },
      {
        sql: `DELETE FROM tiers
          WHERE id NOT IN (
            SELECT MIN(id) FROM tiers GROUP BY tier_list_id,name
          )`,
        args: [],
      },
      { sql: 'CREATE UNIQUE INDEX IF NOT EXISTS tiers_list_name_unique ON tiers(tier_list_id,name)', args: [] },
    ],
    'write',
  );

  // Local demo credentials are opt-in so they can never leak into production.
  if (process.env.SEED_DEMO_USER === 'true') {
    const passwordHash = bcrypt.hashSync('demo', 10);
    const demo = await db.execute({ sql: 'SELECT id FROM users WHERE username=? COLLATE NOCASE', args: ['demo'] });
    if (demo.rows[0]) {
      await db.execute({ sql: "UPDATE users SET role='Owner',password_hash=? WHERE id=?", args: [passwordHash, Number(demo.rows[0].id)] });
    } else {
      await db.execute({ sql: "INSERT INTO users(username,email,password_hash,role) VALUES(?,?,?,'Owner')", args: ['demo', 'demo@local.test', passwordHash] });
    }
  }

  await ensurePublicModes(db);
  await pruneNonSiteModes(db);
}

// Only the modes declared in lib/data.ts are supported. When a mode is removed
// from the site, drop its tier list, players, tests, queues and staff
// assignments from the database as well. Statements are explicit so the cleanup
// does not depend on SQLite foreign-key pragmas being enabled.
async function pruneNonSiteModes(db: Client) {
  const allowed = siteModes.map((mode) => mode.slug);
  const placeholders = allowed.map(() => '?').join(',');
  const rows = await db.execute({
    sql: `SELECT id FROM modes WHERE slug NOT IN (${placeholders})`,
    args: allowed,
  });
  const ids = rows.rows.map((row) => Number(row.id)).filter((id) => Number.isFinite(id) && id > 0);
  if (!ids.length) return;

  const idPlaceholders = ids.map(() => '?').join(',');
  const statements = [
    `UPDATE tournaments SET mode_id=NULL WHERE mode_id IN (${idPlaceholders})`,
    `UPDATE tests SET result_tier_id=NULL WHERE result_tier_id IN (SELECT t.id FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id WHERE l.mode_id IN (${idPlaceholders}))`,
    `UPDATE queue_entries SET test_id=NULL WHERE test_id IN (SELECT id FROM tests WHERE mode_id IN (${idPlaceholders}))`,
    `DELETE FROM queue_entries WHERE mode_id IN (${idPlaceholders})`,
    `DELETE FROM tester_queues WHERE mode_id IN (${idPlaceholders})`,
    `DELETE FROM staff_modes WHERE mode_id IN (${idPlaceholders})`,
    `DELETE FROM test_queues WHERE mode_id IN (${idPlaceholders})`,
    `DELETE FROM players_in_tiers WHERE tier_id IN (SELECT t.id FROM tiers t JOIN tier_lists l ON l.id=t.tier_list_id WHERE l.mode_id IN (${idPlaceholders}))`,
    `DELETE FROM tests WHERE mode_id IN (${idPlaceholders})`,
    `DELETE FROM tiers WHERE tier_list_id IN (SELECT id FROM tier_lists WHERE mode_id IN (${idPlaceholders}))`,
    `DELETE FROM tier_lists WHERE mode_id IN (${idPlaceholders})`,
    `DELETE FROM modes WHERE id IN (${idPlaceholders})`,
  ];
  await db.batch(statements.map((sql) => ({ sql, args: ids })), 'write');
}

async function ensurePublicModes(db: Client) {
  const defaultTiers = ['LT5', 'HT5', 'LT4', 'HT4', 'LT3', 'HT3', 'LT2', 'HT2', 'LT1', 'HT1'];

  for (const mode of siteModes) {
    await db.execute({
      sql: 'INSERT OR IGNORE INTO modes(name,slug,image_url,description) VALUES(?,?,?,?)',
      args: [mode.name, mode.slug, mode.image, mode.desc],
    });

    const modeRow = await db.execute({ sql: 'SELECT id FROM modes WHERE slug=?', args: [mode.slug] });
    const modeId = Number(modeRow.rows[0]?.id ?? 0);
    if (!modeId) continue;

    // Every mode gets a queue row so players can join a test right away.
    await db.execute({
      sql: 'INSERT OR IGNORE INTO test_queues(mode_id,status,opened_at) VALUES(?,?,CURRENT_TIMESTAMP)',
      args: [modeId, 'open'],
    });

    const listRow = await db.execute({ sql: 'SELECT id FROM tier_lists WHERE mode_id=?', args: [modeId] });
    if (listRow.rows[0]) continue;

    // Seed the default tiers only when a tier list is created. This keeps
    // tiers deleted by an admin from being recreated on the next cold start.
    const list = await db.execute({ sql: 'INSERT INTO tier_lists(mode_id) VALUES(?)', args: [modeId] });
    const listId = Number(list.lastInsertRowid ?? 0);
    if (!listId) continue;

    await db.batch(
      defaultTiers.map((tier, order) => ({
        sql: 'INSERT OR IGNORE INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)',
        args: [listId, tier, order],
      })),
      'write',
    );
  }
}

export async function dbGet<T = Record<string, unknown>>(sql: string, ...args: InValue[]): Promise<T | undefined> {
  await ensureDb();
  const result = await (await getClient()).execute({ sql, args });
  return result.rows[0] as T | undefined;
}

export async function dbAll<T = Record<string, unknown>>(sql: string, ...args: InValue[]): Promise<T[]> {
  await ensureDb();
  const result = await (await getClient()).execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function dbRun(sql: string, ...args: InValue[]): Promise<{ changes: number; lastInsertRowid: number }> {
  await ensureDb();
  const result = await (await getClient()).execute({ sql, args });
  return { changes: result.rowsAffected, lastInsertRowid: Number(result.lastInsertRowid ?? 0) };
}

export async function dbBatch(statements: { sql: string; args?: InValue[] }[]): Promise<void> {
  await ensureDb();
  await (await getClient()).batch(statements.map((statement) => ({ sql: statement.sql, args: statement.args ?? [] })), 'write');
}

export async function withTransaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  await ensureDb();
  const tx = await (await getClient()).transaction('write');
  try {
    const result = await fn(tx);
    await tx.commit();
    return result;
  } catch (error) {
    try {
      await tx.rollback();
    } catch {}
    throw error;
  } finally {
    tx.close();
  }
}

export async function txGet<T = Record<string, unknown>>(tx: Transaction, sql: string, ...args: InValue[]): Promise<T | undefined> {
  const result = await tx.execute({ sql, args });
  return result.rows[0] as T | undefined;
}

export async function txAll<T = Record<string, unknown>>(tx: Transaction, sql: string, ...args: InValue[]): Promise<T[]> {
  const result = await tx.execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function txRun(tx: Transaction, sql: string, ...args: InValue[]): Promise<{ changes: number; lastInsertRowid: number }> {
  const result = await tx.execute({ sql, args });
  return { changes: result.rowsAffected, lastInsertRowid: Number(result.lastInsertRowid ?? 0) };
}

// Compatibility wrapper so route code reads naturally with `await`.
export const db = {
  prepare(sql: string) {
    return {
      get: <T = Record<string, unknown>>(...args: InValue[]) => dbGet<T>(sql, ...args),
      all: <T = Record<string, unknown>>(...args: InValue[]) => dbAll<T>(sql, ...args),
      run: (...args: InValue[]) => dbRun(sql, ...args),
    };
  },
};

export default db;
