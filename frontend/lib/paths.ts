// Base Path (same as next.config.ts)
export const APP_BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "/keth";

// Standard Absolute Path
export const ROUTES = {
  LOGIN: `${APP_BASE_PATH}/login`,
  DASHBOARD: `${APP_BASE_PATH}/dashboard`,
};

//Helper to format any path to prevent double prefixes
export function formatAppPath(path: string | null | undefined): string {
  const defaultPath = ROUTES.DASHBOARD;

  // Fallback for empty or invalid paths
  if (!path || path === '/' || path === '/login' || path === ROUTES.LOGIN) {
    return defaultPath;
  }

  // If it already has the prefix, return it as-is
  if (path.startsWith(APP_BASE_PATH)) {
    return path;
  }

  // Otherwise, add the prefix
  return `${APP_BASE_PATH}${path.startsWith('/') ? path : `/${path}`}`;
}

// Hard Browser Redirects
export function hardRedirect(path: string) {
  if (typeof window !== 'undefined') {
    window.location.assign(formatAppPath(path));
  }
}
