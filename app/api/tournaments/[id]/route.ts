import { NextRequest, NextResponse } from 'next/server';
import { jsonError, requireRole } from '@/lib/server/auth';
import {
  canManageTournament,
  deleteTournament,
  getTournamentById,
  tournamentManagerRoles,
  updateTournament,
  validateTournamentInput,
} from '@/lib/server/tournaments';

type Context = { params: { id: string } | Promise<{ id: string }> };

async function findTournament(context: Context) {
  const { id } = await context.params;
  const tournamentId = Number(id);
  if (!Number.isInteger(tournamentId) || tournamentId <= 0) return null;
  const tournament = await getTournamentById(tournamentId);
  if (!tournament) return null;
  return { tournamentId, tournament };
}

export async function PUT(request: NextRequest, context: Context) {
  const auth = await requireRole(request, tournamentManagerRoles);
  if (auth.response) return auth.response;
  const found = await findTournament(context);
  if (!found) return jsonError('Tournament not found.', 404);
  if (!canManageTournament(auth.user!.role, found.tournament.created_by, auth.user!.id)) {
    return jsonError('You can only edit tournaments you created.', 403);
  }
  try {
    const parsed = await validateTournamentInput(await request.json());
    if (parsed.error || !parsed.data) return jsonError(parsed.error || 'Invalid tournament data.');
    const tournament = await updateTournament(found.tournamentId, parsed.data);
    return NextResponse.json({ tournament });
  } catch {
    return jsonError('Could not update tournament.', 500);
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  const auth = await requireRole(request, tournamentManagerRoles);
  if (auth.response) return auth.response;
  const found = await findTournament(context);
  if (!found) return jsonError('Tournament not found.', 404);
  if (!canManageTournament(auth.user!.role, found.tournament.created_by, auth.user!.id)) {
    return jsonError('You can only delete tournaments you created.', 403);
  }
  await deleteTournament(found.tournamentId);
  return NextResponse.json({ ok: true });
}
