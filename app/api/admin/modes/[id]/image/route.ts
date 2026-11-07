import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { requireRole, jsonError } from '@/lib/server/auth';

type Context = { params: { id: string } | Promise<{ id: string }> };
const extensions: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
export async function POST(request: NextRequest, context: Context) {
  const auth = await requireRole(request, ['Owner', 'Admin', 'Senior Manager', 'Manager', 'Tiertester']);
  if (auth.response) return auth.response;
  const { id } = await context.params;
  const mode = db.prepare('SELECT id FROM modes WHERE id=?').get(Number(id));
  if (!mode) return jsonError('Mode not found.', 404);
  try {
    const form = await request.formData();
    const file = form.get('image');
    if (!(file instanceof File)) return jsonError('Select an image file.');
    const extension = extensions[file.type];
    if (!extension) return jsonError('Use JPG, PNG, WebP, or GIF.');
    if (!file.size || file.size > 5 * 1024 * 1024) return jsonError('Image must be 5 MB or smaller.');
    const directory = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(directory, { recursive: true });
    const filename = `${randomUUID()}${extension}`;
    await fs.writeFile(path.join(directory, filename), Buffer.from(await file.arrayBuffer()), { flag: 'wx' });
    const image_url = `/uploads/${filename}`;
    db.prepare('UPDATE modes SET image_url=? WHERE id=?').run(image_url, Number(id));
    return NextResponse.json({ image_url });
  } catch { return jsonError('Could not upload image.'); }
}
