import db from './db';
import { displayStaffRole, isStaffRole, staffRoleKey } from './staff';

export type CaseCard = {
  name: string;
  kind: 'player' | 'staff';
  tier: string | null;
  role: string | null;
  mode: string | null;
  rarity: 'rare' | 'epic' | 'legendary';
};

type PlayerRow = { player_name: string; mode_name: string; mode_slug: string };
type StaffRow = { id: number; username: string; role: string; tech_admin: number; support_role: string | null };

export type CasePool = {
  cards: CaseCard[];
  playerCount: number;
  staffCount: number;
};

function staffRarity(role: string) {
  if (role === 'Owner' || role === 'Tech Admin' || role === 'Admin') return 'legendary' as const;
  if (role === 'Senior Manager' || role === 'Manager') return 'epic' as const;
  return 'epic' as const;
}

export async function buildCasePool(): Promise<CasePool> {
  const [players, staff] = await Promise.all([
    db.prepare(`SELECT DISTINCT p.player_name,m.name AS mode_name,m.slug AS mode_slug
      FROM players_in_tiers p
      JOIN tiers t ON t.id=p.tier_id
      JOIN tier_lists l ON l.id=t.tier_list_id
      JOIN modes m ON m.id=l.mode_id
      WHERE t.name='LT3' AND COALESCE(p.status,'active')='active'
      ORDER BY p.player_name COLLATE NOCASE,m.id`).all() as Promise<PlayerRow[]>,
    db.prepare(`SELECT id,username,role,tech_admin,support_role FROM users
      WHERE banned=0 AND (tech_admin=1 OR support_role IN ('Moderator','Helper') OR role IN ('Owner','Admin','Senior Manager','Manager','Tiertester'))
      ORDER BY username COLLATE NOCASE`).all() as Promise<StaffRow[]>,
  ]);

  const playerModes = new Map<string, { name: string; modes: { name: string; slug: string }[] }>();
  for (const row of players) {
    const key = row.player_name.toLocaleLowerCase();
    const current = playerModes.get(key) || { name: row.player_name, modes: [] };
    if (!current.modes.some((mode) => mode.slug === row.mode_slug)) {
      current.modes.push({ name: row.mode_name, slug: row.mode_slug });
    }
    playerModes.set(key, current);
  }

  const cards: CaseCard[] = Array.from(playerModes.values()).map((player) => ({
    name: player.name,
    kind: 'player',
    tier: 'LT3',
    role: null,
    mode: player.modes[Math.floor(Math.random() * player.modes.length)]?.name || null,
    rarity: 'rare',
  }));

  for (const member of staff) {
    if (!isStaffRole(member.role, member.tech_admin, member.support_role)) continue;
    const key = staffRoleKey(member.role, member.tech_admin, member.support_role);
    cards.push({
      name: member.username,
      kind: 'staff',
      tier: null,
      role: displayStaffRole(member.role, member.tech_admin, member.support_role),
      mode: null,
      rarity: staffRarity(key),
    });
  }

  return {
    cards,
    playerCount: playerModes.size,
    staffCount: cards.length - playerModes.size,
  };
}

export function pickCaseCard(pool: CasePool) {
  if (!pool.cards.length) return null;
  return pool.cards[Math.floor(Math.random() * pool.cards.length)];
}

export function nextMoscowMidnightIso() {
  const now = new Date();
  const moscow = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  const next = Date.UTC(
    moscow.getUTCFullYear(),
    moscow.getUTCMonth(),
    moscow.getUTCDate() + 1,
  ) - 3 * 60 * 60 * 1000;
  return new Date(next).toISOString();
}

export function moscowTodaySql() {
  return "date('now','+3 hours')";
}
