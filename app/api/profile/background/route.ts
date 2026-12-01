import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/server/db';
import { getSession, jsonError } from '@/lib/server/auth';

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) return jsonError('Authentication required', 401);

  try {
    const body = await request.json();
    const backgroundId = body.background_id;
    if (backgroundId === null) {
      await db.prepare('UPDATE users SET profile_background_url=NULL WHERE id=?').run(session.id);
      return NextResponse.json({ profile_background_url: null }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    if (!Number.isInteger(backgroundId) || backgroundId < 1) return jsonError('Select an available background.');

    const background = await db.prepare('SELECT image_url FROM user_profile_backgrounds WHERE id=? AND user_id=?')
      .get(backgroundId, session.id) as { image_url: string } | undefined;
    if (!background) return jsonError('This background is not available for your account.', 404);

    await db.prepare('UPDATE users SET profile_background_url=? WHERE id=?').run(background.image_url, session.id);
    return NextResponse.json({ profile_background_url: background.image_url }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return jsonError('Could not update profile background.');
  }
}
