import { NextRequest, NextResponse } from 'next/server';
import { jsonError, requireRole } from '@/lib/server/auth';
import {
  createTournament,
  listTournaments,
  tournamentManagerRoles,
  validateTournamentInput,
} from '@/lib/server/tournaments';

export async function GET(request: NextRequest) {
  const scope = new URL(request.url).searchParams.get('scope');
  if (scope === 'admin') {
    const auth = await requireRole(request, tournamentManagerRoles);
    if (auth.response) return auth.response;
    return NextResponse.json({ tournaments: await listTournaments(true) });
  }
  return NextResponse.json({ tournaments: await listTournaments(false) });
}

export async function POST(request: NextRequest) {
  const auth = await requireRole(request, tournamentManagerRoles);
  if (auth.response) return auth.response;
  try {
    const parsed = await validateTournamentInput(await request.json());
    if (parsed.error || !parsed.data) return jsonError(parsed.error || 'Invalid tournament data.');
    const tournament = await createTournament(parsed.data, auth.user!.id);
    return NextResponse.json({ tournament }, { status: 201 });
  } catch {
    return jsonError('Could not create tournament.', 500);
  }
}
