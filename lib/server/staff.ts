export const staffRoles = ['Owner', 'Tech Admin', 'Admin', 'Senior Manager', 'Manager', 'Tiertester', 'Moderator', 'Helper'] as const;

// Support roles live in users.support_role instead of users.role because the
// original role CHECK cannot be widened without rebuilding the table.
export const supportRoles = ['Moderator', 'Helper'] as const;
export type SupportRole = typeof supportRoles[number];

export const staffRoleLabels: Record<string, string> = {
  Owner: 'Владелец Сети',
  'Tech Admin': 'Тех Админ',
  Admin: 'Администратор Сети',
  'Senior Manager': 'Менеджер Сети',
  Manager: 'Менеджер Сети',
  Tiertester: 'Тиртестер',
  Moderator: 'Модератор Сети',
  Helper: 'Хелпер Сети',
};

export const staffRoleOrder: Record<string, number> = {
  Owner: 0,
  'Tech Admin': 1,
  Admin: 2,
  'Senior Manager': 3,
  Manager: 4,
  Tiertester: 5,
  Moderator: 6,
  Helper: 7,
};

export function isSupportRole(value: unknown): value is SupportRole {
  return typeof value === 'string' && (supportRoles as readonly string[]).includes(value);
}

// Tier-granting through the public TierTagger API is reserved for the two
// accounts that own the network and its infrastructure.
export function isOwnerOrTechAdmin(role: string) {
  return role === 'Owner' || role === 'Tech Admin';
}

export function effectiveStaffRole(role: string, techAdmin?: number | boolean | null, supportRole?: string | null) {
  if (techAdmin) return 'Tech Admin';
  if (isSupportRole(supportRole)) return supportRole;
  return role;
}

export function isStaffRole(role: string, techAdmin?: number | boolean | null, supportRole?: string | null) {
  return (staffRoles as readonly string[]).includes(effectiveStaffRole(role, techAdmin, supportRole));
}

export function displayStaffRole(role: string, techAdmin?: number | boolean | null, supportRole?: string | null) {
  const key = effectiveStaffRole(role, techAdmin, supportRole);
  return staffRoleLabels[key] || role;
}

export function staffRoleKey(role: string, techAdmin?: number | boolean | null, supportRole?: string | null) {
  return effectiveStaffRole(role, techAdmin, supportRole);
}

export function publicRoleLabel(role: string, techAdmin?: number | boolean | null, supportRole?: string | null) {
  const key = effectiveStaffRole(role, techAdmin, supportRole);
  if (key === 'User') return 'Игрок';
  return staffRoleLabels[key] || key;
}
