import db from './db';
import type { Role } from './auth';

export const tournamentManagerRoles: Role[] = ['Manager', 'Senior Manager', 'Admin', 'Tech Admin', 'Owner'];
export const tournamentEditorRoles: Role[] = ['Senior Manager', 'Admin', 'Tech Admin', 'Owner'];

export const tournamentStatuses = ['draft', 'registration', 'ongoing', 'finished', 'cancelled'] as const;
export type TournamentStatus = (typeof tournamentStatuses)[number];

export type Tournament = {
  id: number;
  name: string;
  mode_id: number | null;
  format: string;
  description: string;
  prize: string;
  starts_at: string;
  max_participants: number | null;
  status: TournamentStatus;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  mode_name: string | null;
  mode_slug: string | null;
  organizer: string | null;
};

export type TournamentData = {
  name: string;
  mode_id: number | null;
  format: string;
  description: string;
  prize: string;
  starts_at: string;
  max_participants: number | null;
  status: TournamentStatus;
};

const selectSql = `SELECT t.id,t.name,t.mode_id,t.format,t.description,t.prize,t.starts_at,t.max_participants,t.status,
  t.created_by,t.created_at,t.updated_at,m.name AS mode_name,m.slug AS mode_slug,u.username AS organizer
  FROM tournaments t
  LEFT JOIN modes m ON m.id=t.mode_id
  LEFT JOIN users u ON u.id=t.created_by
  WHERE 1=1`;

export async function listTournaments(includeDrafts: boolean): Promise<Tournament[]> {
  const draftFilter = includeDrafts ? '' : " AND t.status <> 'draft'";
  return db
    .prepare(
      `${selectSql}${draftFilter}
       ORDER BY CASE t.status
         WHEN 'ongoing' THEN 0
         WHEN 'registration' THEN 1
         WHEN 'draft' THEN 2
         WHEN 'finished' THEN 3
         ELSE 4
       END, t.starts_at ASC, t.id DESC`,
    )
    .all<Tournament>();
}

export async function getTournamentById(id: number): Promise<Tournament | undefined> {
  return db.prepare(`${selectSql} AND t.id=?`).get<Tournament>(id);
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export async function validateTournamentInput(body: unknown): Promise<{ data?: TournamentData; error?: string }> {
  if (!body || typeof body !== 'object') return { error: 'Invalid tournament data.' };
  const input = body as Record<string, unknown>;

  const name = cleanText(input.name, 80);
  if (!name) return { error: 'Tournament name is required.' };

  const startsAtRaw = typeof input.starts_at === 'string' ? input.starts_at.trim() : '';
  const startsAt = startsAtRaw ? new Date(startsAtRaw) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) return { error: 'A valid start date is required.' };

  const statusValue = input.status == null || input.status === '' ? 'draft' : input.status;
  if (typeof statusValue !== 'string' || !tournamentStatuses.includes(statusValue as TournamentStatus)) {
    return { error: 'Invalid tournament status.' };
  }

  const rawMode = input.mode_id;
  const modeId = rawMode == null || rawMode === '' ? null : Number(rawMode);
  if (modeId !== null && (!Number.isInteger(modeId) || modeId <= 0)) return { error: 'Invalid mode.' };
  if (modeId !== null) {
    const mode = await db.prepare('SELECT id FROM modes WHERE id=?').get(modeId);
    if (!mode) return { error: 'Mode not found.' };
  }

  const rawMax = input.max_participants;
  const maxParticipants = rawMax == null || rawMax === '' ? null : Number(rawMax);
  if (maxParticipants !== null && (!Number.isInteger(maxParticipants) || maxParticipants < 2 || maxParticipants > 10000)) {
    return { error: 'Participant limit must be between 2 and 10000.' };
  }

  return {
    data: {
      name,
      mode_id: modeId,
      format: cleanText(input.format, 40),
      description: cleanText(input.description, 3000),
      prize: cleanText(input.prize, 200),
      starts_at: startsAt.toISOString(),
      max_participants: maxParticipants,
      status: statusValue as TournamentStatus,
    },
  };
}

export async function createTournament(data: TournamentData, userId: number): Promise<Tournament | undefined> {
  const created = await db
    .prepare(
      `INSERT INTO tournaments(name,mode_id,format,description,prize,starts_at,max_participants,status,created_by)
       VALUES(?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      data.name,
      data.mode_id,
      data.format,
      data.description,
      data.prize,
      data.starts_at,
      data.max_participants,
      data.status,
      userId,
    );
  return getTournamentById(created.lastInsertRowid);
}

export async function updateTournament(id: number, data: TournamentData): Promise<Tournament | undefined> {
  await db
    .prepare(
      `UPDATE tournaments
       SET name=?,mode_id=?,format=?,description=?,prize=?,starts_at=?,max_participants=?,status=?,updated_at=CURRENT_TIMESTAMP
       WHERE id=?`,
    )
    .run(
      data.name,
      data.mode_id,
      data.format,
      data.description,
      data.prize,
      data.starts_at,
      data.max_participants,
      data.status,
      id,
    );
  return getTournamentById(id);
}

export async function deleteTournament(id: number) {
  return db.prepare('DELETE FROM tournaments WHERE id=?').run(id);
}

export function canManageTournament(role: Role, createdBy: number | null, userId: number) {
  return tournamentEditorRoles.includes(role) || createdBy === userId;
}
