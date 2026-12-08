import { useEffect, useState, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { PermissionCheckResult,RoutePermissionChecker } from './permissionChecker';

export interface UseRouteProtectionOptions {
  redirectOnUnauthorized?: boolean;
  onUnauthorized?: (result: PermissionCheckResult) => void;
}

export function useRouteProtection(options: UseRouteProtectionOptions = {}) {
  const [isChecking, setIsChecking] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [permissionResult, setPermissionResult] = useState<PermissionCheckResult | null>(null);
  const hasRedirected = useRef(false);
  
  const pathname = usePathname();
  const router = useRouter();
  const { redirectOnUnauthorized = true, onUnauthorized } = options;

  useEffect(() => {
    hasRedirected.current = false;
  }, [pathname]);

  useEffect(() => {
    const checkPermission = () => {
      if (hasRedirected.current) return;
      
      setIsChecking(true);
      
      try {
        const result = RoutePermissionChecker.checkRoutePermission(pathname);
        setPermissionResult(result);
        setHasAccess(result.hasAccess);

        if (!result.hasAccess) {
          if (onUnauthorized) {
            onUnauthorized(result);
          }
          
          if (redirectOnUnauthorized && result.redirectTo && !hasRedirected.current) {
            hasRedirected.current = true;
            router.replace(result.redirectTo!);
            return;
          }
        }
      } catch (error) {
        console.error('Route permission check failed:', error);
        setHasAccess(false);
      } finally {
        setIsChecking(false);
      }
    };

    checkPermission();
  }, [pathname]); 

  return {
    isChecking,
    hasAccess,
    permissionResult,
    checkRoutePermission: RoutePermissionChecker.checkRoutePermission,
    canAccessRoute: RoutePermissionChecker.canAccessRoute,
    getUserAccessibleRoutes: RoutePermissionChecker.getUserAccessibleRoutes
  };
}