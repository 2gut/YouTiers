import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/server/auth';
export async function GET(request: NextRequest) {
  const user = await getSession(request);
  return NextResponse.json({ user }, { headers: { 'Cache-Control': 'private, no-store, must-revalidate' } });
}
