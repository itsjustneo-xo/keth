import { routePermissions, roleDefaultPaths, RoutePermission } from './routeConfig';
import { ROLES,Role } from './roles'

export interface PermissionCheckResult {
  hasAccess: boolean;
  redirectTo?: string;
  reason?: 'unauthorized' | 'no_token' | 'invalid_role';
  isPublicRoute?: boolean;
}

export class RoutePermissionChecker {
  private static isPathMatch(pattern: string, pathname: string, exact: boolean = false): boolean {
    const normalize = (s: string) => {
      if (!s.startsWith('/')) s = '/' + s;
      if (s.length > 1 && s.endsWith('/')) s = s.slice(0, -1);
      return s;
    };

    pattern = normalize(pattern);
    pathname = normalize(pathname);

    if (exact) {
      return pattern === pathname;
    }

    if (pattern.endsWith('/*')) {
      const base = pattern.slice(0, -2); 
      return pathname === base || pathname.startsWith(base + '/');
    }

    if (pattern.includes('*')) {
      const escapeForRegex = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

      const regexSource = escapeForRegex(pattern).replace(/\*/g, (match, offset, str) => {
        if (offset === (str as string).length - 1) return '.*';
        return '[^/]+';
      });

      const regex = new RegExp(`^${regexSource}$`);
      return regex.test(pathname);
    }

    return pathname === pattern || pathname.startsWith(pattern + '/');
  }


  private static findMatchingPermission(pathname: string): RoutePermission | null {
    return routePermissions.find(permission => 
      this.isPathMatch(permission.pattern, pathname, permission.exact)
    ) || null;
  }

  public static checkRoutePermission(pathname: string): PermissionCheckResult {
    const matchingPermission = this.findMatchingPermission(pathname);
    
    const isPublicRoute = matchingPermission?.allowedRoles.length === 0;
    
    if (isPublicRoute) {
      return { 
        hasAccess: true, 
        isPublicRoute: true 
      };
    }
    const token = localStorage.getItem('access_token');
    const userRole = localStorage.getItem('current_role') as Role;

    if (!token) {
      return {
        hasAccess: false,
        redirectTo: '/login',
        reason: 'no_token'
      };
    }

    if (!userRole || !Object.values(ROLES).includes(userRole)) {
      return {
        hasAccess: false,
        redirectTo: '/login?invalid_role=True',
        reason: 'invalid_role'
      };
    }

    if (!matchingPermission) {
      return {
        hasAccess: false,
        redirectTo: roleDefaultPaths[userRole] || '/unauthorized',
        reason: 'unauthorized'
      };
    }

    const hasAccess = matchingPermission.allowedRoles.includes(userRole);

    if (!hasAccess) {
      return {
        hasAccess: false,
        redirectTo: matchingPermission.redirect || roleDefaultPaths[userRole] || '/dashboard',
        reason: 'unauthorized'
      };
    }

    return { hasAccess: true };
  }

  public static canAccessRoute(pathname: string, role?: Role): boolean {
    const matchingPermission = this.findMatchingPermission(pathname);
    
    if (matchingPermission?.allowedRoles.length === 0) {
      return true;
    }
    
    const userRole = role || localStorage.getItem('role') as Role;
    if (!userRole || !matchingPermission) return false;

    return matchingPermission.allowedRoles.includes(userRole);
  }

  public static getUserAccessibleRoutes(): string[] {
    const userRole = localStorage.getItem('role') as Role;
    if (!userRole) return [];

    return routePermissions
      .filter(permission => 
        permission.allowedRoles.includes(userRole) || 
        permission.allowedRoles.length === 0
      )
      .map(permission => permission.pattern);
  }
}