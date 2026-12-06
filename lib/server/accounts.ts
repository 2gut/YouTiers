import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { txGet, txRun } from './db';
import type { Transaction } from '@libsql/client/web';

// Tests keep pointing at this system account after the real user is deleted, so
// player history can still show "Тестер: Удалённый аккаунт" instead of losing
// the record. The account is banned, cannot be registered (Cyrillic + space)
// and is filtered out of every user-facing list.
export const DELETED_ACCOUNT_USERNAME = 'Удалённый аккаунт';
export const DELETED_ACCOUNT_EMAIL = 'deleted-account@youtiers.invalid';

export async function ensureDeletedAccountId(tx: Transaction): Promise<number> {
  const existing = await txGet<{ id: number }>(tx, 'SELECT id FROM users WHERE username=?', DELETED_ACCOUNT_USERNAME);
  if (existing?.id) return Number(existing.id);

  await txRun(
    tx,
    "INSERT OR IGNORE INTO users(username,email,password_hash,role,banned) VALUES(?,?,?,'User',1)",
    DELETED_ACCOUNT_USERNAME,
    DELETED_ACCOUNT_EMAIL,
    bcrypt.hashSync(randomUUID(), 10),
  );

  const created = await txGet<{ id: number }>(tx, 'SELECT id FROM users WHERE username=?', DELETED_ACCOUNT_USERNAME);
  if (!created?.id) throw new Error('Could not create the deleted-account placeholder.');
  return Number(created.id);
}
