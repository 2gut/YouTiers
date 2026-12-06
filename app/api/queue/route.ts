import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/server/auth';
import { queueOverview } from '@/lib/server/queue';

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  const payload = await queueOverview(session);
  return NextResponse.json(payload, { headers: { 'Cache-Control': 'private, no-store' } });
}
