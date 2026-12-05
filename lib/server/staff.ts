export const staffRoles = ['Owner', 'Tech Admin', 'Admin', 'Senior Manager', 'Manager', 'Tiertester'] as const;

export const staffRoleLabels: Record<string, string> = {
  Owner: 'Владелец Сети',
  'Tech Admin': 'Тех Админ',
  Admin: 'Администратор Сети',
  'Senior Manager': 'Менеджер Сети',
  Manager: 'Менеджер Сети',
  Tiertester: 'Тиртестер',
};

export const staffRoleOrder: Record<string, number> = {
  Owner: 0,
  'Tech Admin': 1,
  Admin: 2,
  'Senior Manager': 3,
  Manager: 4,
  Tiertester: 5,
};

export function isStaffRole(role: string, techAdmin?: number | boolean) {
  return Boolean(techAdmin) || (staffRoles as readonly string[]).includes(role);
}

export function displayStaffRole(role: string, techAdmin?: number | boolean) {
  if (techAdmin) return staffRoleLabels['Tech Admin'];
  return staffRoleLabels[role] || role;
}

export function staffRoleKey(role: string, techAdmin?: number | boolean) {
  return techAdmin ? 'Tech Admin' : role;
}
