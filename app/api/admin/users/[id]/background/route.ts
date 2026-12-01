import { NextRequest, NextResponse } from 'next/server';
import db, { dbBatch } from '@/lib/server/db';
import { jsonError, requireRole } from '@/lib/server/auth';
import { storeImage } from '@/lib/server/storage';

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
  const target = await db.prepare('SELECT id FROM users WHERE id=?').get(userId);
  if (!target) return jsonError('User not found.', 404);

  try {
    const form = await request.formData();
    const file = form.get('image');
    if (!(file instanceof File)) return jsonError('Select a background image.');
    const extension = extensions[file.type];
    if (!extension) return jsonError('Use JPG, PNG, or WebP.');
    if (!file.size || file.size > 8 * 1024 * 1024) return jsonError('Image must be 8 MB or smaller.');

    const profile_background_url = await storeImage(file, 'profile-backgrounds', extension);
    const result = await db.prepare('INSERT INTO user_profile_backgrounds(user_id,image_url) VALUES(?,?)').run(userId, profile_background_url);
    return NextResponse.json({ background: { id: result.lastInsertRowid, image_url: profile_background_url } });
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
  const target = await db.prepare('SELECT id FROM users WHERE id=?').get(userId);
  if (!target) return jsonError('User not found.', 404);
  await dbBatch([
    { sql: 'UPDATE users SET profile_background_url=NULL WHERE id=?', args: [userId] },
    { sql: 'DELETE FROM user_profile_backgrounds WHERE user_id=?', args: [userId] },
  ]);
  return NextResponse.json({ profile_background_url: null, backgrounds: [] });
}
