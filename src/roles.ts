/*
 * Role model for the placement desk.
 *
 * Five roles sit across one workspace. Capabilities are additive and kept in
 * one place so navigation, guards and buttons cannot drift apart.
 */

export const ROLES = [
  'Super Admin',
  'Manager',
  'Resume Manager',
  'Quality Assurance',
  'Job search Data analyst',
] as const;

export type Role = (typeof ROLES)[number];

type RoleMeta = {
  short: string;
  description: string;
  tone: string;
  rank: number;
};

export const ROLE_META: Record<Role, RoleMeta> = {
  'Super Admin': {
    short: 'Owner',
    description: 'Full control: organisation settings, browsing policy, devices, roles and audit.',
    tone: 'ink',
    rank: 1,
  },
  Manager: {
    short: 'Manager',
    description: 'Runs the desk: team, clients, pipeline, reports and escalation.',
    tone: 'blue',
    rank: 2,
  },
  'Resume Manager': {
    short: 'Resume',
    description: 'Owns CV quality, client documents, rewrites and application preparation.',
    tone: 'green',
    rank: 3,
  },
  'Quality Assurance': {
    short: 'QA',
    description: 'Checks applications before they are filed, reviews audit trails and SLA breaches.',
    tone: 'amber',
    rank: 4,
  },
  'Job search Data analyst': {
    short: 'Analyst',
    description: 'Sources roles, keeps filters sharp and turns job-board data into desk insight.',
    tone: 'purple',
    rank: 5,
  },
};

export const isRole = (value: unknown): value is Role =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value);

export const roleLabel = (role: string) =>
  isRole(role) ? role : role || 'Team member';

/* Legacy seed labels map onto the five-role model. */
export const LEGACY_ROLE_MAP: Record<string, Role> = {
  Admin: 'Manager',
  'Team Lead': 'Resume Manager',
  Employee: 'Job search Data analyst',
};

export const normalizeRole = (role: string | null | undefined): Role => {
  if (isRole(role)) return role;
  if (role && LEGACY_ROLE_MAP[role]) return LEGACY_ROLE_MAP[role];
  return 'Job search Data analyst';
};

export type Capability =
  | 'manageOrg'
  | 'manageTeam'
  | 'manageClients'
  | 'editPolicy'
  | 'manageDevices'
  | 'viewAudit'
  | 'viewOverview'
  | 'viewLive'
  | 'viewAllClients'
  | 'uploadDocuments'
  | 'deleteDocuments'
  | 'reviewCv'
  | 'useChat';

const CAPABILITIES: Record<Role, Capability[]> = {
  'Super Admin': [
    'manageOrg', 'manageTeam', 'manageClients', 'editPolicy', 'manageDevices',
    'viewAudit', 'viewOverview', 'viewLive', 'viewAllClients', 'uploadDocuments',
    'deleteDocuments', 'reviewCv', 'useChat',
  ],
  Manager: [
    'manageTeam', 'manageClients', 'viewOverview', 'viewLive', 'viewAllClients',
    'uploadDocuments', 'deleteDocuments', 'reviewCv', 'useChat',
  ],
  'Resume Manager': [
    'uploadDocuments', 'deleteDocuments', 'reviewCv', 'useChat',
  ],
  'Quality Assurance': [
    'viewAudit', 'viewOverview', 'viewLive', 'viewAllClients', 'uploadDocuments',
    'reviewCv', 'useChat',
  ],
  'Job search Data analyst': ['uploadDocuments', 'useChat'],
};

export function can(role: string | null | undefined, capability: Capability): boolean {
  return CAPABILITIES[normalizeRole(role)].includes(capability);
}

export function landingPage(role: string | null | undefined): 'overview' | 'mydesk' {
  const normalized = normalizeRole(role);
  return normalized === 'Super Admin' || normalized === 'Manager' ? 'overview' : 'mydesk';
}

export function assignableRoles(): Role[] {
  return [...ROLES];
}
