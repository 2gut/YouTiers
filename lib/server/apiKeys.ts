import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import db from './db';
import { effectiveStaffRole, type SupportRole } from './staff';
import type { Role, SessionUser } from './auth';

export const apiKeyPrefix = 'ytt_';
export const apiKeyScopes = ['read', 'write'] as const;
export type ApiKeyScope = (typeof apiKeyScopes)[number];

export type ApiKeyRow = {
  id: number;
  user_id: number;
  name: string;
  prefix: string;
  scope: ApiKeyScope;
  last_used_at: string | null;
  created_at: string;
  revoked_at: string | null;
};

type ApiKeyWithUser = ApiKeyRow & {
  username: string;
  email: string;
  role: string;
  avatar_url: string | null;
  tech_admin: number;
  support_role: string | null;
  banned: number;
};

// Keys are only ever stored as a SHA-256 digest. The plain key is returned once
// when it is created and can never be recovered from the database.
export function hashApiKey(key: string) {
  return createHash('sha256').update(key, 'utf8').digest('hex');
}

export function generateApiKey() {
  const key = `${apiKeyPrefix}${randomBytes(32).toString('base64url')}`;
  return { key, prefix: key.slice(0, apiKeyPrefix.length + 8), key_hash: hashApiKey(key) };
}

export function isApiKeyScope(value: unknown): value is ApiKeyScope {
  return typeof value === 'string' && (apiKeyScopes as readonly string[]).includes(value);
}

export async function createApiKey(userId: number, name: string, scope: ApiKeyScope) {
  const { key, prefix, key_hash } = generateApiKey();
  const result = await db
    .prepare('INSERT INTO api_keys(user_id,name,prefix,key_hash,scope) VALUES(?,?,?,?,?)')
    .run(userId, name, prefix, key_hash, scope);
  const row = await db.prepare('SELECT id,user_id,name,prefix,scope,last_used_at,created_at,revoked_at FROM api_keys WHERE id=?')
    .get(result.lastInsertRowid) as ApiKeyRow;
  return { key, apiKey: row };
}

export async function listApiKeys(userId: number) {
  return db.prepare(`SELECT id,name,prefix,scope,last_used_at,created_at,revoked_at
    FROM api_keys WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 50`).all(userId) as Promise<
    Omit<ApiKeyRow, 'user_id'>[]
  >;
}

export async function revokeApiKey(userId: number, id: number) {
  const result = await db
    .prepare("UPDATE api_keys SET revoked_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=? AND revoked_at IS NULL")
    .run(id, userId);
  return result.changes > 0;
}

function keyFromRequest(request: NextRequest) {
  const authorization = request.headers.get('authorization') || '';
  if (authorization.toLowerCase().startsWith('bearer ')) return authorization.slice(7).trim();
  return (request.headers.get('x-api-key') || '').trim();
}

export async function authenticateApiKey(request: NextRequest): Promise<{ key: ApiKeyRow; user: SessionUser } | null> {
  const raw = keyFromRequest(request);
  if (!raw || !raw.startsWith(apiKeyPrefix) || raw.length > 128) return null;

  const row = await db.prepare(`SELECT k.id,k.user_id,k.name,k.prefix,k.scope,k.last_used_at,k.created_at,k.revoked_at,
      u.username,u.email,u.role,u.avatar_url,u.tech_admin,u.support_role,u.banned
    FROM api_keys k JOIN users u ON u.id=k.user_id
    WHERE k.key_hash=?`).get(hashApiKey(raw)) as ApiKeyWithUser | undefined;

  if (!row || row.revoked_at || row.banned) return null;

  // Touch the key at most once a minute so frequent reads stay cheap.
  await db.prepare(`UPDATE api_keys SET last_used_at=CURRENT_TIMESTAMP
    WHERE id=? AND (last_used_at IS NULL OR last_used_at < datetime('now','-60 seconds'))`).run(row.id);

  const user: SessionUser = {
    id: row.user_id,
    username: row.username,
    email: row.email,
    role: effectiveStaffRole(row.role, row.tech_admin, row.support_role) as Role,
    avatar_url: row.avatar_url,
    isTechAdmin: Boolean(row.tech_admin),
    supportRole: (row.support_role as SupportRole | null) ?? null,
  };

  return {
    user,
    key: {
      id: row.id,
      user_id: row.user_id,
      name: row.name,
      prefix: row.prefix,
      scope: row.scope,
      last_used_at: row.last_used_at,
      created_at: row.created_at,
      revoked_at: row.revoked_at,
    },
  };
}

export function apiKeyError(message: string, status = 401) {
  return NextResponse.json(
    { error: message },
    { status, headers: { 'WWW-Authenticate': 'Bearer realm="YouTiers TierTagger API"', 'Cache-Control': 'no-store' } },
  );
}

export async function requireApiKey(request: NextRequest, scope?: ApiKeyScope) {
  const auth = await authenticateApiKey(request);
  if (!auth) {
    return {
      key: null,
      user: null,
      response: apiKeyError('Неверный или отозванный API-ключ. Передай его в заголовке Authorization: Bearer <ключ>.'),
    };
  }
  if (scope && auth.key.scope !== scope && auth.key.scope !== 'write') {
    return {
      key: null,
      user: null,
      response: apiKeyError(`Ключу нужен доступ «${scope}». Создай новый ключ с этим доступом в профиле.`, 403),
    };
  }
  return { key: auth.key, user: auth.user, response: null };
}
