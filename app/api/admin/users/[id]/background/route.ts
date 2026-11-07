import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { jsonError, requireRole } from '@/lib/server/auth';

type Context = { params: { id: string } | Promise<{ id: string }> };
const extensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export async function POST(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager']);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId < 1) return jsonError('Invalid user.', 400);
  const target = db.prepare('SELECT id FROM users WHERE id=?').get(userId);
  if (!target) return jsonError('User not found.', 404);

  try {
    const form = await request.formData();
    const file = form.get('image');
    if (!(file instanceof File)) return jsonError('Select a background image.');
    const extension = extensions[file.type];
    if (!extension) return jsonError('Use JPG, PNG, or WebP.');
    if (!file.size || file.size > 8 * 1024 * 1024) return jsonError('Image must be 8 MB or smaller.');

    const directory = path.join(process.cwd(), 'public', 'uploads', 'profile-backgrounds');
    await fs.mkdir(directory, { recursive: true });
    const filename = `${randomUUID()}${extension}`;
    await fs.writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()), { flag: 'wx' });
    const profile_background_url = `/uploads/profile-backgrounds/${filename}`;
    const result = db.prepare('INSERT INTO user_profile_backgrounds(user_id,image_url) VALUES(?,?)').run(userId, profile_background_url);
    return NextResponse.json({ background: { id: Number(result.lastInsertRowid), image_url: profile_background_url } });
  } catch {
    return jsonError('Could not upload profile background.');
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager']);
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId < 1) return jsonError('Invalid user.', 400);
  const target = db.prepare('SELECT id FROM users WHERE id=?').get(userId);
  if (!target) return jsonError('User not found.', 404);
  db.transaction(() => {
    db.prepare('UPDATE users SET profile_background_url=NULL WHERE id=?').run(userId);
    db.prepare('DELETE FROM user_profile_backgrounds WHERE user_id=?').run(userId);
  })();
  return NextResponse.json({ profile_background_url: null, backgrounds: [] });
}
