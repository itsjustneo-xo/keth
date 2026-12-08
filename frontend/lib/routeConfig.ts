import { ROLES,Role } from "./roles";

export interface RoutePermission {
  pattern: string;
  allowedRoles: Role[];
  exact?: boolean;
  redirect?: string;
}

// In route configuration order matters. More specific routes should come first
export const routePermissions: RoutePermission[] = [
  // Public routes(no role required but token MAYBE required)
  {
    pattern: '/login',
    allowedRoles: [], 
    exact: true
  },
  
  // Most specific routes first
  {
    pattern: '/requests/add',
    allowedRoles: [ROLES.SUPER_ADMIN,ROLES.CLIENT_ADMIN,ROLES.REQUESTER],
  },
  {
    pattern: '/requests/drafts',
    allowedRoles: [ROLES.SUPER_ADMIN,ROLES.CLIENT_ADMIN,ROLES.REQUESTER],
  },
  
  // Pattern based routes
  {
    pattern: '/roles',
    allowedRoles: [ROLES.SUPER_ADMIN],
  },
  {
    pattern: '/permissions',
    allowedRoles: [ROLES.SUPER_ADMIN],
  },
  {
    pattern: '/users',
    allowedRoles: [ROLES.SUPER_ADMIN],
  },
  {
    pattern: '/clients',
    allowedRoles: [ROLES.SUPER_ADMIN],
  },
  {
    pattern: '/requests',
    allowedRoles: [
      ROLES.SUPER_ADMIN,
      ROLES.CLIENT_ADMIN,
      ROLES.REQUESTER,
      ROLES.COORDINATOR,
      ROLES.REVIEWER,
      ROLES.SECURITY_MANAGER,
      ROLES.SECURITY_ANALYST,
      ROLES.SECURITY_ARCHITECT,
      ROLES.PRIVACY_ANALYST,
      ROLES.PRIVACY_OFFICER,
      ROLES.SECURE_CODE_CONTACT,
      ROLES.PRIYACY_LEAD,
      ROLES.PEN_TEST_TEAM,
      ROLES.SECURITY_OFFICER,
      ROLES.SUPPORT,
      ROLES.READ_ONLY_LEADERSHIP
    ],
    redirect: '/unauthorized'
  },
  {
    pattern: '/',
    allowedRoles: [
      ROLES.SUPER_ADMIN,
      ROLES.CLIENT_ADMIN,
      ROLES.REQUESTER,
      ROLES.COORDINATOR,
      ROLES.REVIEWER,
      ROLES.SECURITY_MANAGER,
      ROLES.SECURITY_ANALYST,
      ROLES.SECURITY_ARCHITECT,
      ROLES.PRIVACY_ANALYST,
      ROLES.PRIVACY_OFFICER,
      ROLES.SECURE_CODE_CONTACT,
      ROLES.PRIYACY_LEAD,
      ROLES.PEN_TEST_TEAM,
      ROLES.SECURITY_OFFICER,
      ROLES.SUPPORT,
      ROLES.READ_ONLY_LEADERSHIP
    ],
  },
  {
    pattern: '/*',
    allowedRoles: [
      ROLES.SUPER_ADMIN,
      ROLES.CLIENT_ADMIN,
      ROLES.REQUESTER,
      ROLES.COORDINATOR,
      ROLES.REVIEWER,
      ROLES.SECURITY_MANAGER,
      ROLES.SECURITY_ANALYST,
      ROLES.SECURITY_ARCHITECT,
      ROLES.PRIVACY_ANALYST,
      ROLES.PRIVACY_OFFICER,
      ROLES.SECURE_CODE_CONTACT,
      ROLES.PRIYACY_LEAD,
      ROLES.PEN_TEST_TEAM,
      ROLES.SECURITY_OFFICER,
      ROLES.SUPPORT,
      ROLES.READ_ONLY_LEADERSHIP
    ],
  },
  {
    pattern: '/password',
    allowedRoles: [
      ROLES.SUPER_ADMIN,
      ROLES.CLIENT_ADMIN,
      ROLES.REQUESTER,
      ROLES.COORDINATOR,
      ROLES.REVIEWER,
      ROLES.SECURITY_MANAGER,
      ROLES.SECURITY_ANALYST,
      ROLES.SECURITY_ARCHITECT,
      ROLES.PRIVACY_ANALYST,
      ROLES.PRIVACY_OFFICER,
      ROLES.SECURE_CODE_CONTACT,
      ROLES.PRIYACY_LEAD,
      ROLES.PEN_TEST_TEAM,
      ROLES.SECURITY_OFFICER,
      ROLES.SUPPORT,
      ROLES.READ_ONLY_LEADERSHIP
    ],
  },
];

export const roleDefaultPaths: Record<Role, '/unauthorized'> =
  (Object.values(ROLES) as Role[]).reduce((acc, role) => {
    acc[role] = '/unauthorized';
    return acc;
  }, {} as Record<Role, '/unauthorized'>);
