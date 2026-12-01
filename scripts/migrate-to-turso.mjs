import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createClient } from '@libsql/client/web';

function readEnv(path) {
  const values = {};
  for (const line of fs.readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (match) values[match[1]] = match[2];
  }
  return values;
}

const env = readEnv('.env.local');
if (!env.TURSO_DATABASE_URL) throw new Error('TURSO_DATABASE_URL is missing from .env.local');
if (!env.TURSO_AUTH_TOKEN) throw new Error('TURSO_AUTH_TOKEN is missing from .env.local');

const local = new DatabaseSync('data/atiers.sqlite', { readOnly: true });
const remote = createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN });

const tableOrder = ['users', 'modes', 'tier_lists', 'tiers', 'players_in_tiers', 'tests', 'site_settings', 'user_profile_backgrounds'];
const schema = Object.fromEntries(
  local.prepare("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map((row) => [row.name, row.sql]),
);
const indexes = local
  .prepare("SELECT sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL")
  .all()
  .map((row) => row.sql);

const owner = local.prepare("SELECT * FROM users WHERE username='2gut' COLLATE NOCASE").get();
if (!owner) throw new Error('The 2gut account is missing from the local database.');

function insertStatements(table, rows) {
  if (!rows.length) return [];
  const columns = Object.keys(rows[0]);
  const sql = `INSERT INTO ${table}(${columns.join(',')}) VALUES(${columns.map(() => '?').join(',')})`;
  return rows.map((row) => ({ sql, args: columns.map((column) => row[column]) }));
}

// Rebuild the remote schema so a rerun starts from a clean, predictable state.
const dropStatements = [...tableOrder].reverse().map((table) => ({ sql: `DROP TABLE IF EXISTS ${table}` }));
await remote.batch(dropStatements, 'write');

const setupStatements = [
  ...tableOrder.map((table) => ({ sql: schema[table] })),
  ...indexes.map((sql) => ({ sql })),
];
await remote.batch(setupStatements, 'write');

const statements = [];

statements.push(...insertStatements('users', [owner]));

statements.push(...insertStatements('modes', local.prepare('SELECT * FROM modes ORDER BY id').all()));

const tierLists = local
  .prepare('SELECT * FROM tier_lists ORDER BY id')
  .all()
  .map((row) => ({
    ...row,
    // Only the 2gut account is migrated, so keep ownership inside that account.
    created_by: row.created_by == null ? null : owner.id,
  }));
statements.push(...insertStatements('tier_lists', tierLists));

const tiers = local.prepare('SELECT * FROM tiers ORDER BY id').all();
statements.push(...insertStatements('tiers', tiers));

const tierIds = new Set(tiers.map((row) => row.id));
const players = local
  .prepare('SELECT * FROM players_in_tiers ORDER BY id')
  .all()
  .filter((row) => tierIds.has(row.tier_id));
statements.push(...insertStatements('players_in_tiers', players));

const tests = local
  .prepare('SELECT * FROM tests WHERE tester_id=? ORDER BY id')
  .all(owner.id)
  .filter((row) => tierIds.has(row.result_tier_id));
statements.push(...insertStatements('tests', tests));

statements.push(...insertStatements('site_settings', local.prepare('SELECT * FROM site_settings ORDER BY key').all()));

const backgrounds = local
  .prepare('SELECT * FROM user_profile_backgrounds WHERE user_id=? ORDER BY id')
  .all(owner.id);
statements.push(...insertStatements('user_profile_backgrounds', backgrounds));

await remote.batch(statements, 'write');

const checks = await remote.batch(
  [
    'SELECT COUNT(*) AS n FROM users',
    'SELECT COUNT(*) AS n FROM modes',
    'SELECT COUNT(*) AS n FROM tier_lists',
    'SELECT COUNT(*) AS n FROM tiers',
    'SELECT COUNT(*) AS n FROM players_in_tiers',
    'SELECT COUNT(*) AS n FROM tests',
    'SELECT COUNT(*) AS n FROM site_settings',
    'SELECT COUNT(*) AS n FROM user_profile_backgrounds',
  ].map((sql) => ({ sql })),
  'read',
);

console.log(
  JSON.stringify(
    {
      users: checks[0].rows[0].n,
      modes: checks[1].rows[0].n,
      tier_lists: checks[2].rows[0].n,
      tiers: checks[3].rows[0].n,
      players: checks[4].rows[0].n,
      tests: checks[5].rows[0].n,
      site_settings: checks[6].rows[0].n,
      backgrounds: checks[7].rows[0].n,
      migratedUser: owner.username,
      migratedUserId: owner.id,
    },
    null,
    2,
  ),
);
