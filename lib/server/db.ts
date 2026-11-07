import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import fs from 'node:fs';
import { modes as siteModes } from '@/lib/data';

const dataDir = path.join(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'atiers.sqlite'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'User' CHECK(role IN ('Owner','Admin','Senior Manager','Manager','Tiertester','User')),
 avatar_url TEXT, profile_background_url TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, banned INTEGER NOT NULL DEFAULT 0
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
 player_name TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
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
`);

// Add the profile background column to databases created by older versions.
const userColumns = db.pragma('table_info(users)') as { name: string }[];
if (!userColumns.some((column) => column.name === 'profile_background_url')) {
  db.exec('ALTER TABLE users ADD COLUMN profile_background_url TEXT');
}

// Keep one tier row per label. Older local databases may have accumulated
// duplicates because SQLite's INSERT OR IGNORE needs a matching unique index.
const normalizeTiers = db.transaction(() => {
  db.prepare(`UPDATE players_in_tiers
    SET tier_id=(
      SELECT MIN(canonical.id)
      FROM tiers duplicate
      JOIN tiers canonical
        ON canonical.tier_list_id=duplicate.tier_list_id
       AND canonical.name=duplicate.name
      WHERE duplicate.id=players_in_tiers.tier_id
    )`).run();
  db.prepare(`DELETE FROM tiers
    WHERE id NOT IN (
      SELECT MIN(id) FROM tiers GROUP BY tier_list_id,name
    )`).run();
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS tiers_list_name_unique ON tiers(tier_list_id,name)');
});
normalizeTiers();

// Local demo credentials are intentionally unavailable in production.
if (process.env.NODE_ENV !== 'production') {
  const demo = db.prepare('SELECT id FROM users WHERE username=? COLLATE NOCASE').get('demo') as { id: number } | undefined;
  const passwordHash = bcrypt.hashSync('demo', 10);
  if (demo) {
    db.prepare("UPDATE users SET role='Owner',password_hash=? WHERE id=?").run(passwordHash, demo.id);
  } else {
    db.prepare("INSERT INTO users(username,email,password_hash,role) VALUES(?,?,?,'Owner')").run('demo', 'demo@local.test', passwordHash);
  }
}

const count = db.prepare('SELECT COUNT(*) n FROM modes').get() as { n: number };
if (!count.n) {
  const addMode = db.prepare('INSERT OR IGNORE INTO modes(name,slug,image_url,description) VALUES(?,?,?,?)');
  const addList = db.prepare('INSERT OR IGNORE INTO tier_lists(mode_id) VALUES(?)');
  const addTier = db.prepare('INSERT OR IGNORE INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)');
  const seed = db.transaction(() => {
    for (const [name, slug, image, desc] of [
      ['Sword UHC', 'suhc', 'https://images.unsplash.com/photo-1607513746994-51f730a44832?w=900&q=80', 'Classic sword combat with UHC mechanics.'],
      ['Crystal PvP', 'crystal', 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=900&q=80', 'High speed crystal PvP.'],
      ['UHC', 'uhc', 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=900&q=80', 'Survival combat with limited resources.'],
      ['Netherite Pot', 'nethpot', 'https://images.unsplash.com/photo-1511497584788-876760111969?w=900&q=80', 'Fast paced netherite potion combat.'],
    ]) {
      addMode.run(name, slug, image, desc);
      const modeId = (db.prepare('SELECT id FROM modes WHERE slug=?').get(slug) as {id:number}).id;
      addList.run(modeId);
      const listId = (db.prepare('SELECT id FROM tier_lists WHERE mode_id=?').get(modeId) as {id:number}).id;
      const tiers = ['HT1', 'LT1', 'HT2', 'LT2', 'HT3', 'LT3'];
      tiers.forEach((tier, i) => {
        addTier.run(listId, tier, i);
      });
    }
  });
  seed();
}

// Keep newly added public modes available to the API on existing local databases.
const ensureMode = db.prepare('INSERT OR IGNORE INTO modes(name,slug,image_url,description) VALUES(?,?,?,?)');
const ensureList = db.prepare('INSERT OR IGNORE INTO tier_lists(mode_id) VALUES(?)');
const findMode = db.prepare('SELECT id FROM modes WHERE slug=?') as Database.Statement;
const findList = db.prepare('SELECT id FROM tier_lists WHERE mode_id=?') as Database.Statement;
const addDefaultTier = db.prepare('INSERT OR IGNORE INTO tiers(tier_list_id,name,order_index) VALUES(?,?,?)');
const ensurePublicModes = db.transaction(() => {
  for (const mode of siteModes) {
    ensureMode.run(mode.name, mode.slug, mode.image, mode.desc);
    const row = findMode.get(mode.slug) as { id: number };
    ensureList.run(row.id);
    const list = findList.get(row.id) as { id: number };
    ['LT5','HT5','LT4','HT4','LT3','HT3','LT2','HT2','LT1','HT1'].forEach((name, order) => addDefaultTier.run(list.id, name, order));
  }
});
ensurePublicModes();

export default db;
