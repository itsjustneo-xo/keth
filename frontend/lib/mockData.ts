import type {
  AppUser,
  NotificationItem,
  RoleName,
  Task,
} from '@/lib/types';

export const roles: RoleName[] = ['Super Admin', 'Project Manager', 'Resource'];

export const users: AppUser[] = [
  {
    id: 'u1',
    name: 'Aarav Singh',
    email: 'aarav@mockup.local',
    role: 'Super Admin',
  },
  {
    id: 'u2',
    name: 'Priya Nair',
    email: 'priya@mockup.local',
    role: 'Project Manager',
  },
  {
    id: 'u3',
    name: 'Rahul Mehta',
    email: 'rahul@mockup.local',
    role: 'Resource',
  },
  {
    id: 'u4',
    name: 'Nina Das',
    email: 'nina@mockup.local',
    role: 'Resource',
  },
];

export const projects: any[] = [
  {
    id: 'p1',
    code: 'TC-101',
    name: 'Finance Ticket Revamp',
    description:
      'Modernize the finance ticketing system with improved UI and workflow automation.',
    ownerId: 'u2',
    status: 'Active',
    teamSize: 6,
    dueDate: '2026-07-05',
    createdAt: '2026-06-01',
  },
  {
    id: 'p2',
    code: 'TC-102',
    name: 'SLA Automation',
    description:
      'Implement automated SLA tracking and escalation rules for service tickets.',
    ownerId: 'u1',
    status: 'Planning',
    teamSize: 4,
    dueDate: '2026-07-22',
    createdAt: '2026-06-05',
  },
  {
    id: 'p3',
    code: 'TC-103',
    name: 'Audit Workflow',
    description:
      'Create comprehensive audit trail and compliance reporting for all ticket actions.',
    ownerId: 'u2',
    status: 'On Hold',
    teamSize: 3,
    dueDate: '2026-08-01',
    createdAt: '2026-06-10',
  },
];

export const tasks: any[] = [
  {
    id: 't1',
    title: 'Design role matrix screen',
    description:
      'Create UI mockups for the RBAC role assignment interface including role creation, editing, and permission mapping.',
    projectId: 'p1',
    assigneeId: 'u3',
    createdById: 'u2',
    priority: 'High',
    status: 'IN-PROGRESS',
    dueDate: '2026-06-20',
    startDate: '2026-06-10',
    reviewers: ['u4'],
    delegatedToId: 'u4',
    updatedAt: '2026-06-16',
  },
  {
    id: 't2',
    title: 'Build approval workflow',
    description:
      'Implement backend approval routing for ticket escalations with multi-level sign-off support.',
    projectId: 'p1',
    assigneeId: 'u4',
    createdById: 'u2',
    priority: 'Critical',
    status: 'TESTING',
    dueDate: '2026-06-21',
    startDate: '2026-06-08',
    reviewers: ['u4'],
    updatedAt: '2026-06-16',
  },
  {
    id: 't3',
    title: 'Refactor search index',
    description:
      'Optimize database search indexing for faster ticket lookups and filtering.',
    projectId: 'p2',
    assigneeId: 'u3',
    createdById: 'u1',
    priority: 'Medium',
    status: 'TO-DO',
    dueDate: '2026-06-24',
    startDate: '2026-06-18',
    reviewers: [],
    updatedAt: '2026-06-14',
  },
  {
    id: 't4',
    title: 'Close pilot defects',
    description:
      'Resolve and verify all defects identified during pilot testing phase.',
    projectId: 'p3',
    assigneeId: 'u4',
    createdById: 'u1',
    priority: 'Low',
    status: 'COMPLETED',
    dueDate: '2026-06-11',
    startDate: '2026-06-01',
    reviewers: ['u4'],
    updatedAt: '2026-06-11',
  },
  {
    id: 't5',
    title: 'Delegate triage queue',
    description:
      'Set up automated task delegation rules for ticket triage based on priority and category.',
    projectId: 'p2',
    assigneeId: 'u3',
    createdById: 'u2',
    priority: 'High',
    status: 'TO-DO',
    dueDate: '2026-06-23',
    startDate: '2026-06-17',
    reviewers: ['u4'],
    delegatedToId: 'u4',
    updatedAt: '2026-06-15',
  },
];

export const notificationsByUser: Record<string, NotificationItem[]> = {
  u1: [
    {
      id: 'n1',
      title: 'Project TT-102 updated',
      detail: 'Project Manager changed timeline.',
      link: '/projects',
      unread: true,
    },
  ],
  u2: [
    {
      id: 'n2',
      title: 'Task delegated',
      detail: 'Task t1 delegated to Nina.',
      link: '/tasks',
      unread: true,
    },
  ],
  u3: [
    {
      id: 'n3',
      title: 'Status requested',
      detail: 'Update progress for TT-101.',
      link: '/tasks',
      unread: false,
    },
  ],
  u4: [
    {
      id: 'n4',
      title: 'New assignment',
      detail: 'You are assigned to approval workflow.',
      link: '/tasks',
      unread: true,
    },
  ],
};

export const dashboardSeries = [
  {
    name: 'Created',
    data: { Mon: 3, Tue: 5, Wed: 4, Thu: 6, Fri: 7 },
  },
  {
    name: 'Closed',
    data: { Mon: 1, Tue: 2, Wed: 2, Thu: 3, Fri: 4 },
  },
];

export function getUserById(userId: string) {
  return users.find((u) => u.id === userId);
}

export function getProjectById(projectId: string) {
  return projects.find((p) => p.id === projectId);
}

export function getTasksByProject(projectId: string) {
  return tasks.filter((t) => t.projectId === projectId);
}

export function getTasksByStatus(projectId: string, status: Task['status']) {
  return getTasksByProject(projectId).filter((t) => t.status === status);
}
