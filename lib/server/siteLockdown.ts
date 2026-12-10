import { createClient as createWebClient, type Client } from '@libsql/client/web';

// The Proxy runs before the application code, so it cannot use the regular db
// wrapper (which may initialise the whole schema). This tiny reader only needs
// the single site_settings row and caches it for a few seconds so every page
// request does not hit Turso.
const cacheMs = 4000;
let clientPromise: Promise<Client> | null = null;
let cachedLocked = false;
let cachedUntil = 0;
let pending: Promise<boolean> | null = null;

async function getClient(): Promise<Client> {
  if (!clientPromise) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url) throw new Error('TURSO_DATABASE_URL is not set.');
    if (url.startsWith('file:')) {
      clientPromise = import('@libsql/client').then(({ createClient }) => createClient({ url }));
    } else {
      clientPromise = Promise.resolve(createWebClient({ url, authToken: process.env.TURSO_AUTH_TOKEN }));
    }
  }
  return clientPromise;
}

export function invalidateSiteLockdownCache() {
  cachedUntil = 0;
}

// A JWT can outlive a demotion, so while the site is locked we re-check the
// current role in the database before letting a session through.
export async function currentLockdownRole(userId: number): Promise<string | null> {
  try {
    const client = await getClient();
    const result = await client.execute({
      sql: 'SELECT role,tech_admin,support_role,banned FROM users WHERE id=?',
      args: [userId],
    });
    const row = result.rows[0];
    if (!row || Number(row.banned)) return null;
    if (Number(row.tech_admin)) return 'Tech Admin';
    if (row.support_role === 'Moderator' || row.support_role === 'Helper') return String(row.support_role);
    return String(row.role);
  } catch {
    return null;
  }
}

export async function isSiteLocked(): Promise<boolean> {
  const now = Date.now();
  if (now < cachedUntil) return cachedLocked;
  if (pending) return pending;

  pending = (async () => {
    let locked = false;
    try {
      const client = await getClient();
      const result = await client.execute({
        sql: "SELECT value FROM site_settings WHERE key='site_lockdown'",
        args: [],
      });
      locked = String(result.rows[0]?.value ?? '') === '1';
    } catch {
      // If the setting cannot be read, keep the site available rather than
      // locking everyone out because of a transient database error.
      locked = false;
    }
    cachedLocked = locked;
    cachedUntil = Date.now() + cacheMs;
    pending = null;
    return locked;
  })();

  return pending;
}
